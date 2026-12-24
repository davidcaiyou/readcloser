import io
import unittest
from zipfile import ZIP_DEFLATED, ZipFile

if __package__:
    from .epub import MAX_FILE, parse_epub
else:
    from epub import MAX_FILE, parse_epub


def fixture(content="<p>Hello</p>", href="../Text/One%20day.xhtml#top", prefix=""):
    data = io.BytesIO()
    with ZipFile(data, "w", ZIP_DEFLATED) as z:
        z.writestr("META-INF/container.xml", prefix + """
        <container xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
        <rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>""")
        z.writestr("OPS/book.opf", f"""
        <package xmlns="http://www.idpf.org/2007/opf">
          <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
            <dc:title>Test</dc:title><dc:creator>Writer</dc:creator></metadata>
          <manifest>
            <item id="b" href="last.xhtml" media-type="application/xhtml+xml"/>
            <item id="a" href="{href}" media-type="application/xhtml+xml"/>
            <item id="toc" properties="nav" href="toc.xhtml" media-type="application/xhtml+xml"/>
          </manifest>
          <spine><itemref idref="toc"/><itemref idref="a"/><itemref idref="b"/></spine>
        </package>""")
        z.writestr("Text/One day.xhtml", content)
        z.writestr("OPS/last.xhtml", "<title>End</title><p>Done.</p>")
    return data.getvalue()


class EpubTests(unittest.TestCase):
    def test_spine(self):
        book = parse_epub(fixture("""
            <html><head><title>Original</title><style>bad</style></head>
            <body><h1>One</h1><script>bad</script><p>Hello <em>dear</em>&nbsp;reader!</p>
            <div>A &amp; B<br/>C</div></body></html>"""))
        self.assertEqual(book, {"title": "Test", "author": "Writer", "language": "en", "chapters": [
            {"title": "One", "paragraphs": ["Hello dear reader!", "A & B", "C"]},
            {"title": "End", "paragraphs": ["Done."]}]})

    def test_invalid(self):
        for data in [b"oops", fixture(href="../../etc/passwd"), fixture(href="https://example.org"),
                     fixture(prefix='<!DOCTYPE container [<!ENTITY name "value">]>'),
                     fixture("x" * (MAX_FILE + 1)), fixture(href="missing")]:
            with self.assertRaises(ValueError):
                parse_epub(data)

    def test_utf16(self):
        self.assertEqual(parse_epub(fixture("<p>Hi</p>".encode("utf-16")))["chapters"][0]["paragraphs"], ["Hi"])


if __name__ == "__main__":
    unittest.main()
