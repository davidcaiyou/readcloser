import csv
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path

from plugin.vocabulary import Vocabulary


class VocabularyTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name) / 'data'
        self.db = Vocabulary(self.folder)
        self.sample = dict(word='Pitched', lemma='Pitch', meaning='threw', sentence='He pitched it.',
                           bookId='1', title='My Book', chapter='One', index=0, position=1)

    def save(self):
        return self.db.favorite(dict(lemma='pitch', saved=True))

    def test_contexts_persistence_and_backup(self):
        self.assertFalse(self.db.record(self.sample)['words'][0]['saved'])
        self.save()
        self.db.record(dict(self.sample, meaning=''))
        self.db.record(dict(self.sample, word='pitch', sentence='I pitch.', bookId='2',
                            title='Other', meaning='throw'))
        word, = Vocabulary(self.folder).list()['words']
        self.assertEqual((word['lemma'], word['saved'], word['count']), ('pitch', True, 3))
        self.assertEqual([(e['bookId'], e['count'], e['meaning']) for e in word['examples']],
                         [('2', 1, 'throw'), ('1', 2, 'threw')])
        self.assertEqual(word['examples'][0]['position'], 1)
        self.assertFalse(self.db.favorite(dict(lemma='PITCH', saved=False))['words'][0]['saved'])
        backup, = (self.folder / 'backups').glob('*.db')
        with closing(sqlite3.connect(backup)) as db:
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone(), ('ok',))
            self.assertEqual(db.execute('SELECT lemma FROM words').fetchone(), ('pitch',))

    def test_late_meaning_changes_only_matching_example(self):
        self.db.record(dict(self.sample, meaning=''))
        before, = self.db.record(dict(self.sample, position=2, meaning=''))['words']
        self.db.meaning(self.sample)
        self.db.meaning(dict(self.sample, position=3))
        after, = self.db.list()['words']
        self.assertEqual(after['updated'], before['updated'])
        self.assertEqual(after['count'], 2)
        self.assertEqual([(e['position'], e['meaning']) for e in after['examples']],
                         [(2, ''), (1, 'threw')])

    def test_exports_only_favorites(self):
        self.db.record(dict(self.sample, title='=1+1', chapter='<script>', meaning='throw, toss'))
        self.save()
        self.db.record(dict(self.sample, lemma='other', word='other', sentence='Not saved.'))
        md = Path(self.db.export('md')['path']).read_text()
        self.assertIn('He pitched it.', md)
        self.assertIn('&lt;script&gt;', md)
        self.assertNotIn('Not saved.', md)
        with Path(self.db.export('csv')['path']).open(encoding='utf-8-sig') as f:
            header, row = csv.reader(f)
            self.assertEqual(len(header), len(row))
            self.assertEqual(row[4], "'=1+1")
            self.assertEqual(row[2], 'throw, toss')

    def test_validation(self):
        for patch in [dict(position=-1), dict(index=True), dict(word=''), dict(bookId='a'*1025),
                      dict(meaning=[]), dict(sentence='\x00')]:
            with self.assertRaises(ValueError):
                self.db.record(dict(self.sample, **patch))
        with self.assertRaises(ValueError):
            self.db.export('../md')
        with self.assertRaises(ValueError):
            self.save()
        self.assertEqual(self.db.list(), {'words': []})

    def test_concurrent_updates(self):
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(self.db.record, [self.sample]*8))
        self.assertEqual(self.db.list()['words'][0]['count'], 8)

    def test_legacy_upgrade_and_reopen(self):
        legacy = self.folder/'legacy'
        legacy.mkdir()
        with closing(sqlite3.connect(legacy/'vocabulary.db')) as db:
            db.executescript("""
                CREATE TABLE words(lemma TEXT PRIMARY KEY, saved INTEGER, updated TEXT);
                CREATE TABLE examples(lemma TEXT REFERENCES words(lemma), word TEXT,
                    meaning TEXT, sentence TEXT, bookId TEXT, title TEXT, chapter TEXT,
                    chapterIndex INTEGER, position INTEGER, count INTEGER, updated TEXT,
                    PRIMARY KEY(lemma,bookId,chapterIndex,position,sentence));
                INSERT INTO words VALUES('pitch',1,'old');
                INSERT INTO examples VALUES('pitch','pitched','扔','He pitched it.',
                    '1','My Book','One',0,1,4,'old');
            """)
        restored = Vocabulary(legacy)
        before = restored.list()
        self.assertEqual(before, Vocabulary(legacy).list())
        entry, = before['words']
        self.assertEqual((entry['language'], entry['saved'], entry['count']), ('en', True, 4))
        self.assertEqual(entry['examples'][0]['helper'], 'zh')
        restored.record(dict(self.sample, language='en', helper='zh'))
        self.assertEqual(restored.list()['words'][0]['count'], 5)
        with closing(sqlite3.connect(legacy/'backups'/'vocabulary-before-languages.db')) as old:
            self.assertEqual(old.execute('SELECT * FROM words').fetchone(), ('pitch', 1, 'old'))
            self.assertEqual(old.execute('SELECT meaning,count FROM examples').fetchone(), ('扔', 4))

    def test_language_isolation_and_multiple_helpers(self):
        same = dict(self.sample, word='pain', lemma='pain', sentence='Pain.')
        self.db.record(dict(same, language='en', helper='zh', meaning='痛苦'))
        self.db.record(dict(same, language='fr', helper='en', meaning='bread'))
        self.db.record(dict(same, language='fr', helper='es', meaning=''))
        self.db.meaning(dict(same, language='fr', helper='es', meaning='pan'))
        self.db.favorite(dict(lemma='pain', language='fr', saved=True))
        entries = {w['language']: w for w in self.db.list()['words']}
        self.assertFalse(entries['en']['saved'])
        self.assertTrue(entries['fr']['saved'])
        self.assertEqual(entries['fr']['count'], 2)
        self.assertEqual({ex['helper']:ex['meaning'] for ex in entries['fr']['examples']},
                         {'en':'bread','es':'pan'})
        with Path(self.db.export('csv')['path']).open(encoding='utf-8-sig') as f:
            self.assertEqual({tuple(row[-2:]) for row in list(csv.reader(f))[1:]},
                             {('fr','en'), ('fr','es')})
        self.assertIn('(fr)', Path(self.db.export('md')['path']).read_text())
        self.assertEqual(entries['en']['meaning'], '痛苦')
        self.db.record(dict(self.sample, language='ja', helper='es', word='雪国', lemma='雪国',
                            meaning='región nevada', sentence='雪国であった。'))
        self.db.record(dict(self.sample, language='zh', helper='ja', word='雪国', lemma='雪国',
                            meaning='ゆきぐに', sentence='北方的雪国。'))
        self.assertEqual(len(self.db.list()['words']), 4)
        for bad in [dict(language='invalid'), dict(helper=[])]:
            with self.assertRaises(ValueError):
                self.db.record(dict(self.sample, **bad))

    def test_migration_rolls_back_if_legacy_schema_incomplete(self):
        legacy = self.folder/'damaged'
        legacy.mkdir()
        path = legacy/'vocabulary.db'
        with closing(sqlite3.connect(path)) as db, db:
            db.execute('CREATE TABLE words(lemma TEXT PRIMARY KEY, saved INTEGER, updated TEXT)')
            db.execute("INSERT INTO words VALUES('pitch',1,'old')")
        with self.assertRaises(sqlite3.OperationalError):
            Vocabulary(legacy)
        with closing(sqlite3.connect(path)) as db:
            self.assertEqual(db.execute('SELECT * FROM words').fetchall(), [('pitch', 1, 'old')])
