import json
import struct
import unittest
from pathlib import Path

PLUGIN = Path(__file__).resolve().parents[1] / 'plugin'


class Publication(unittest.TestCase):
    def test_listing(self):
        package = json.loads((PLUGIN / '.codex-plugin/plugin.json').read_text())
        listing = package['interface']
        self.assertTrue(package['requires_local_executor'])
        for key in ['shortDescription', 'displayName']:
            self.assertLessEqual(len(listing[key]), 30)
        for key in ['logo', 'composerIcon']:
            image = (PLUGIN / listing[key]).read_bytes()
            width, height = struct.unpack('>II', image[16:24])
            self.assertEqual(width, height)
        for lang in ('en', 'zh'):
            self.assertTrue((PLUGIN.parent / 'docs' / f'privacy-{lang}.md').is_file())

    def test_original_sample(self):
        demo = json.loads((PLUGIN / 'demo.json').read_text())
        sentences = demo['chapters'][0]['paragraphs']
        self.assertEqual(demo['title'], 'The Last Ferry')
        self.assertEqual(len(demo['help']), len(sentences))
        self.assertEqual(len(set(sentences)), 8)
        for sentence, note in zip(sentences, demo['help']):
            for mode in ['chunks','vocab','simple','zh','grammar','context']:
                self.assertTrue(note[mode].strip())
            self.assertEqual(' '.join(x.strip() for x in note['chunks'].split('|')), sentence)
