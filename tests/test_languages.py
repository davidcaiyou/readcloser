"""Exercise all language pairings without contacting an external model."""
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'plugin'))
import reader
from epub import parse_epub
from test_epub import fixture


SAMPLES = {
    'en': 'The moon shone on the quiet street.',
    'zh': '月光洒在安静的街上。',
    'ja': '月の光が静かな通りを照らした。',
    'es': 'La luna iluminaba la calle en la que vivíamos.',
    'fr': 'La lune brillait sur la rue où nous habitions.',
}


class Languages(unittest.TestCase):
    def setUp(self):
        reader.tutor.cache_clear()
        self.addCleanup(reader.tutor.cache_clear)

    def test_automatic_detection_without_tags(self):
        for code, sentence in SAMPLES.items():
            with self.subTest(code=code):
                self.assertEqual(parse_epub(fixture(f'<p>{sentence}</p>'))['language'], code)

    def test_opf_metadata_and_ruby(self):
        data = io.BytesIO()
        text = '<p><ruby>雪国<rp>(</rp><rt>ゆきぐに</rt><rp>)</rp></ruby>。</p>'
        with ZipFile(io.BytesIO(fixture(text))) as src, ZipFile(data, 'w') as dst:
            for name in src.namelist():
                part = src.read(name)
                if name.endswith('.opf'):
                    part = part.replace(b'</metadata>', b'<dc:language>ja-JP</dc:language></metadata>')
                dst.writestr(name, part)
        book = parse_epub(data.getvalue())
        self.assertEqual(book['language'], 'ja')
        self.assertEqual(book['chapters'][0]['paragraphs'], ['雪国。'])

    @patch.object(reader, 'run_codex', return_value='ok')
    def test_all_pairs(self, model):
        for source, sentence in SAMPLES.items():
            for helper, name in reader.LANGUAGES.items():
                with self.subTest(source=source, helper=helper):
                    data = dict(mode='zh', sentence=sentence, language=source, helper=helper, level='A2')
                    for _ in range(2):
                        self.assertEqual(reader.explain(data, True), 'ok')
                    prompt = model.call_args.args[0]
                    self.assertIn('translation of the sentence into '+name, prompt)
                    self.assertIn('A2', prompt)
                    self.assertEqual(json.loads(prompt.splitlines()[-1])['sentence'], sentence)
        self.assertEqual(model.call_count, 25)

    @patch.object(reader, 'run_codex', return_value='ok')
    def test_japanese_to_spanish_and_preference_cache(self, model):
        data = dict(mode='vocab', sentence=SAMPLES['ja'], word='月', language='ja', helper='es')
        reader.explain(data, True)
        prompt = model.call_args.args[0]
        self.assertIn('hiragana', prompt)
        self.assertIn('romaji', prompt)
        self.assertIn('simple Japanese', prompt)
        self.assertIn('meaning in Spanish', prompt)
        reader.explain(dict(data, preferTarget=False), True)
        self.assertNotIn('simple Japanese', model.call_args.args[0])
        self.assertIn('definition in Spanish', model.call_args.args[0])
        for mode in ('simple','ask','grammar','context'):
            reader.explain(dict(data,mode=mode), True)
            self.assertIn('Explanation language: Spanish', model.call_args.args[0])
        self.assertEqual(model.call_count, 6)

    def test_chunks(self):
        self.assertEqual(reader.checked_chunks('月の光が降る。', '月の光が | 降る。'), '月の光が|降る。')
        self.assertEqual(reader.checked_chunks('Au fond du bois.', 'Aufond|du bois.'), 'Au fond|du bois.')
        for answer in ['月の光が|降る', '月|が降る。', 'La lune brille.']:
            with self.assertRaises(ValueError):
                reader.checked_chunks('月の光が降る。', answer)

    def test_invalid_preferences_and_demo(self):
        data = dict(mode='simple',sentence=next(iter(reader.NOTES)))
        self.assertEqual(reader.explain(data, False), reader.NOTES[data['sentence']]['simple'])
        with self.assertRaises(ValueError):
            reader.explain(dict(data,helper='fr'), False)
        for field, value in [('language', []),('helper','German'),('preferTarget','yes'),('level','A7')]:
            with self.assertRaises(ValueError):
                reader.explain(dict(data, **{field:value}), True)
