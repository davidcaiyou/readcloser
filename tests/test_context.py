import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'plugin'))
import reader


class BookContext(unittest.TestCase):
    def test_same_sentence_in_different_books(self):
        reader.tutor.cache_clear()
        self.addCleanup(reader.tutor.cache_clear)
        data = dict(mode='context', sentence=next(iter(reader.NOTES)),
                    before='It was cold.', after='The train stopped.')
        with patch.object(reader, 'run_codex', side_effect=['one','two','three']) as model:
            for title, chapter, expected in [('The Valley', 1, 'one'), ('The Coast', 1, 'two'),
                                             ('The Coast', 2, 'three')]:
                book = dict(title=title, author='Test Author', chapter='The Trip',
                            chapterNumber=chapter)
                data['book'] = dict(book, path='/private/book.epub', fullText='SECRET')
                for _ in range(2):
                    self.assertEqual(reader.explain(data, True), expected)
                prompt = model.call_args.args[0]
                self.assertNotIn('SECRET', prompt)
                self.assertNotIn('/private/book.epub', prompt)
                payload = json.loads(prompt.splitlines()[-1])
                self.assertEqual(payload['book'], book)
                self.assertEqual(payload['before'], data['before'])
            self.assertEqual(model.call_count, 3)
            self.assertEqual(reader.explain(data, False), reader.NOTES[data['sentence']]['context'])

    def test_translation_omits_book(self):
        with patch.object(reader,'tutor',return_value='ok') as tutor:
            reader.explain(dict(mode='zh',sentence='Just then, it began to rain.',
                                book={'title':'Hidden Title'}), True)
            self.assertNotIn('Hidden Title', tutor.call_args.args[1])
