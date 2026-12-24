"""Local lookup history, saved words, and source passages."""
import csv
import html
import re
import sqlite3
import tempfile
import threading
import unicodedata
import warnings
from contextlib import closing
from datetime import date, datetime, timezone
from pathlib import Path


def _text(data, key, limit):
    value = data.get(key) if isinstance(data, dict) else None
    if (not isinstance(value, str) or not value.strip() or len(value) > limit
            or '\x00' in value or re.search(r'[\ud800-\udfff]', value)):
        raise ValueError(f'生词字段无效（{key}）。')
    return value.strip()


def _lemma(data):
    value = unicodedata.normalize('NFKC', _text(data, 'lemma', 160))
    value = ' '.join(value.replace('’', "'").casefold().split())
    if not any(c.isalpha() for c in value):
        raise ValueError('请提供有效的单词。')
    return value


def _now():
    return datetime.now(timezone.utc).isoformat(timespec='microseconds')


def _languages(data):
    pair = data.get('language', 'en'), data.get('helper', 'zh')
    if any(code not in ('zh', 'en', 'ja', 'fr', 'es') for code in pair):
        raise ValueError('语言无效。')
    return pair


def _context(data):
    lemma = _lemma(data if isinstance(data, dict) and data.get('lemma')
                   else {'lemma': _text(data, 'word', 160)})
    for key in ('index', 'position'):
        if type(data.get(key)) is not int or not 0 <= data[key] <= 2**31-1:
            raise ValueError('原文位置无效。')
    return (*_languages(data), lemma, _text(data, 'bookId', 1024), data['index'], data['position'],
            _text(data, 'sentence', 8000))


class Vocabulary:
    def __init__(self, directory: Path):
        self.directory = Path(directory)
        self.directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        with tempfile.TemporaryFile(dir=self.directory):
            pass
        self.path = self.directory / 'vocabulary.db'
        self.lock = threading.RLock()
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute('PRAGMA foreign_keys=ON')
            # Rebuild the old primary keys in one transaction. A separate
            # snapshot lets the previous release recover the original format.
            if self._legacy(db):
                self._backup(db, 'before-languages')
            db.execute('BEGIN IMMEDIATE')
            migrate = self._legacy(db)
            if migrate:
                db.execute('ALTER TABLE words RENAME TO words_legacy')
                db.execute('ALTER TABLE examples RENAME TO examples_legacy')
            db.execute("""
                CREATE TABLE IF NOT EXISTS words (
                    language TEXT NOT NULL, lemma TEXT NOT NULL,
                    saved INTEGER NOT NULL DEFAULT 0, updated TEXT NOT NULL,
                    PRIMARY KEY (language, lemma)
                )""")
            db.execute("""
                CREATE TABLE IF NOT EXISTS examples (
                    language TEXT NOT NULL, helper TEXT NOT NULL, lemma TEXT NOT NULL,
                    word TEXT NOT NULL, meaning TEXT NOT NULL, sentence TEXT NOT NULL,
                    bookId TEXT NOT NULL, title TEXT NOT NULL, chapter TEXT NOT NULL,
                    chapterIndex INTEGER NOT NULL, position INTEGER NOT NULL,
                    count INTEGER NOT NULL DEFAULT 1, updated TEXT NOT NULL,
                    PRIMARY KEY (language, helper, lemma, bookId, chapterIndex, position, sentence),
                    FOREIGN KEY (language, lemma) REFERENCES words(language, lemma)
                )""")
            if migrate:
                db.execute("""INSERT INTO words
                              SELECT 'en', lemma, saved, updated FROM words_legacy""")
                db.execute("""INSERT INTO examples
                              SELECT 'en', 'zh', lemma, word, meaning, sentence, bookId, title,
                                     chapter, chapterIndex, position, count, updated FROM examples_legacy""")
                db.execute('DROP TABLE examples_legacy')
                db.execute('DROP TABLE words_legacy')

    @staticmethod
    def _legacy(db):
        columns = {row[1] for row in db.execute('PRAGMA table_info(words)')}
        return bool(columns) and 'language' not in columns

    def _backup(self, db, label=None):
        folder = self.directory / 'backups'
        path = folder / f'vocabulary-{label or date.today()}.db'
        if path.exists():
            return
        folder.mkdir(mode=0o700, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=folder) as staging:
            tmp = Path(staging) / path.name
            with closing(sqlite3.connect(tmp)) as copy:
                db.backup(copy)
            tmp.replace(path)

    def _write(self, statements):
        with self.lock, closing(sqlite3.connect(self.path)) as db:
            db.execute('PRAGMA foreign_keys=ON')
            with db:
                for sql, values in statements:
                    if not db.execute(sql, values).rowcount:
                        raise ValueError('未找到这个单词，请先查词。')
            try:
                self._backup(db)
            except (OSError, sqlite3.Error) as exc:
                # The transaction was committed. Do not encourage duplicate retries.
                warnings.warn(f'生词已保存，但当日备份失败：{exc}')
            return self.list()

    def record(self, data):
        word = _text(data, 'word', 160)
        language, helper, lemma, book, chapter, position, sentence = _context(data)
        now = _now()
        meaning = data.get('meaning', '')
        if not isinstance(meaning, str) or meaning.strip():
            meaning = _text(data, 'meaning', 16000)
        values = (language, helper, lemma, word, meaning.strip(), sentence, book, _text(data, 'title', 2048),
                  _text(data, 'chapter', 2048), chapter, position, now)
        return self._write([
            ("""INSERT INTO words(language, lemma, updated) VALUES (?, ?, ?)
                ON CONFLICT(language, lemma) DO UPDATE SET updated=excluded.updated""", (language, lemma, now)),
            ("""INSERT INTO examples
                (language, helper, lemma, word, meaning, sentence, bookId, title, chapter, chapterIndex, position, updated)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(language, helper, lemma, bookId, chapterIndex, position, sentence)
                DO UPDATE SET count=count+1, word=excluded.word,
                meaning=COALESCE(NULLIF(excluded.meaning,''), examples.meaning),
                title=excluded.title, chapter=excluded.chapter, updated=excluded.updated""", values)
        ])

    def meaning(self, data):
        values = (_text(data, 'meaning', 16000), *_context(data))
        with self.lock, closing(sqlite3.connect(self.path)) as db, db:
            db.execute("""UPDATE examples SET meaning=?
                          WHERE language=? AND helper=? AND lemma=? AND bookId=? AND chapterIndex=? AND position=?
                            AND sentence=?""", values)

    def favorite(self, data):
        lemma = _lemma(data)
        if type(data.get('saved')) is not bool:
            raise ValueError('收藏状态无效。')
        return self._write([('UPDATE words SET saved=?, updated=? WHERE language=? AND lemma=?',
                             (data['saved'], _now(), _languages(data)[0], lemma))])

    def list(self):
        words = {}
        with closing(sqlite3.connect(self.path)) as db:
            db.row_factory = sqlite3.Row
            for row in db.execute("""
                SELECT w.language, e.helper, w.lemma, w.saved, w.updated, e.word, e.meaning, e.sentence,
                       e.bookId, e.title, e.chapter, e.chapterIndex AS "index", e.position, e.count
                FROM words w JOIN examples e USING (language, lemma)
                ORDER BY w.updated DESC, e.updated DESC
            """):
                example = dict(row)
                key = example['language'], example.pop('lemma')
                entry = words.setdefault(key, dict(
                    language=key[0], lemma=key[1], saved=bool(example.pop('saved')), updated=example.pop('updated'),
                    count=0, meaning=example['meaning'], examples=[]))
                entry['count'] += example['count']
                if not entry['meaning']:
                    entry['meaning'] = example['meaning']
                entry['examples'].append(example)
        return {'words': list(words.values())}

    def export(self, fmt):
        if fmt not in ('csv', 'md'):
            raise ValueError('仅支持 CSV 或 Markdown。')
        words = [w for w in self.list()['words'] if w['saved']]
        if not words:
            raise ValueError('请先收藏单词。')
        folder = self.directory / 'exports'
        folder.mkdir(mode=0o700, exist_ok=True)
        path = folder / f"vocabulary-{datetime.now():%Y%m%d-%H%M%S-%f}.{fmt}"
        with path.open('x', encoding='utf-8-sig' if fmt == 'csv' else 'utf-8', newline='') as f:
            if fmt == 'csv':
                writer = csv.writer(f)
                writer.writerow(['原形', '原词', '释义', '原句', '书名', '章节', '查词次数', '阅读语言', '辅助语言'])
                for word in words:
                    for e in word['examples']:
                        cells = [word['lemma'], e['word'], e['meaning'], e['sentence'],
                                 e['title'], e['chapter']]
                        writer.writerow([("'" + v if v.startswith(('=', '+', '-', '@')) else v)
                                         for v in cells] + [e['count'], e['language'], e['helper']])
            else:
                def escape(value):
                    return re.sub(r'([\\`*_\[\]#|])', r'\\\1', html.escape(' '.join(value.split()), quote=False))

                f.write('# 我的生词\n')
                for word in words:
                    f.write(f"\n## {escape(word['lemma'])} ({word['language']})\n")
                    for e in word['examples']:
                        f.write(f"\n**{escape(e['word'])}** · ({e['helper']}) {escape(e['meaning'])}\n\n"
                                f"> {escape(e['sentence'])}\n\n"
                                f"《{escape(e['title'])}》 · {escape(e['chapter'])}\n")
        return {'path': str(path)}
