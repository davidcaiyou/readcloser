"""Read text in EPUB spine order without extracting files or loading resources."""

import io
import posixpath
import re
import zipfile
import zlib
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

MIB = 1024 * 1024
MAX_INPUT = 64 * MIB
MAX_FILE = 4 * MIB
MAX_MARKUP = 32 * MIB


def _path(base, href):
    url = urlsplit(href)
    name = unquote(url.path, errors="strict")
    path = posixpath.normpath(posixpath.join(base, name))
    if (url.scheme or url.netloc or not name or path.startswith(("/", "../"))
            or path == ".." or "\\" in path or "\x00" in path):
        raise ValueError("EPUB 包含无效的文件路径。")
    return path


def _decode(data):
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16")
    if b"\x00" in data:
        raise ValueError("无法识别 EPUB 文本编码。")
    return data.decode("utf-8-sig")


def _xml(data):
    source = _decode(data)
    if "<!ENTITY" in source:
        raise ValueError("不支持包含自定义 XML 实体的 EPUB。")
    return ET.fromstring(source)


def _clean(text):
    return " ".join(text.replace("\u00ad", "").split())


class _Chapter(HTMLParser):
    blocks = set("p div section article blockquote br hr li tr dt dd pre figure figcaption".split())
    headings = set("h1 h2 h3 h4 h5 h6".split())
    hidden = set("script style svg math nav audio video iframe template noscript rt rp rtc".split())

    def __init__(self):
        super().__init__()
        self.parts = []
        self.paragraphs = []
        self.skip = []
        self.heading = False
        self.title = ""
        self.in_title = False
        self.fallback = []

    def flush(self):
        text = _clean("".join(self.parts))
        self.parts.clear()
        if text:
            if self.heading and not self.paragraphs:
                self.title = text
            self.paragraphs.append(text)

    def handle_starttag(self, tag, attrs):
        tag = tag.split(":")[-1]
        if tag in self.hidden:
            self.skip.append(tag)
        elif not self.skip:
            if tag == "title":
                self.in_title = True
            elif tag in self.blocks or tag in self.headings:
                self.flush()
                if tag in self.headings:
                    self.heading = True
            elif tag in ("td", "th"):
                self.parts.append(" ")

    def handle_endtag(self, tag):
        tag = tag.split(":")[-1]
        if self.skip:
            if tag == self.skip[-1]:
                self.skip.pop()
        elif tag == "title":
            self.in_title = False
        elif tag in self.blocks or tag in self.headings:
            self.flush()
            if tag in self.headings:
                self.heading = False

    def handle_data(self, data):
        if not self.skip:
            (self.fallback if self.in_title else self.parts).append(data)

    def result(self, number):
        self.close()
        self.flush()
        if self.title and len(self.paragraphs) > 1:
            self.paragraphs.pop(0)
        return {"title": self.title or _clean("".join(self.fallback)) or f"章节 {number}",
                "paragraphs": self.paragraphs}


# Use OPF language tags when available. A short sample from across the spine
# also handles books whose title page is in a different language from the text.
_LANGUAGE_CODES = {
    'en':'en', 'eng':'en', 'es':'es', 'spa':'es', 'fr':'fr', 'fra':'fr', 'fre':'fr',
    'zh':'zh', 'zho':'zh', 'chi':'zh', 'cmn':'zh', 'ja':'ja', 'jpn':'ja',
}
_MARKERS = {
    'en': set('the a and or of is in to he she we it on as her this they that but for you with was had from there not were at my his their'.split()),
    'es': set('el la los las y o por que del de se un una en es su era al con sus como para no pero muy había más está yo él ella ellos mi mis nos todo'.split()),
    'fr': set('le la les l d qu et ou de du des une un en est sont avec par pas dans ne se qui que pour sur était il elle ce au aux nous vous ils ses mon je à mais'.split()),
}


def book_language(tags, chapters):
    declared = set()
    for tag in tags:
        value = _LANGUAGE_CODES.get(tag.lower().split('-')[0].split('_')[0])
        if value:
            declared.add(value)
    if len(declared) == 1:
        return next(iter(declared))

    samples = []
    for chapter in chapters[::max(1, len(chapters)//10)][:12]:
        pieces = []
        size = 0
        for para in chapter['paragraphs']:
            pieces.append(para[:2000-size])
            size += len(pieces[-1])
            if size >= 2000:
                break
        samples.append(' '.join(pieces))
    body = ' '.join(samples).casefold()
    kana = len(re.findall(r'[ぁ-ゖァ-ヺー]', body))
    han = len(re.findall(r'[一-鿿㐀-䶿]', body))
    latin = len(re.findall(r'[a-zà-ÿ]', body))
    if (kana+han)*3 > latin:
        return 'ja' if kana else 'zh'
    words = re.findall(r'[a-zà-ÿ]+', body)
    scores = {lang:sum(w in markers for w in words) for lang, markers in _MARKERS.items()}
    scores['es'] += 2 * len(re.findall('[¿¡ñáíóú]', body))
    scores['fr'] += 2 * len(re.findall('[œçèàùâêîôû]', body))
    return max(scores, key=scores.get)


def _book(archive):
    if len(archive.infolist()) > 10000:
        raise ValueError("EPUB 内部文件过多。")
    remaining = MAX_MARKUP

    def read(name):
        nonlocal remaining
        entry = archive.getinfo(name)
        if entry.flag_bits & 1:
            raise ValueError("不支持加密的 EPUB。")
        if entry.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
            raise ValueError("不支持此 EPUB 的压缩格式。")
        if entry.file_size > min(remaining, MAX_FILE):
            raise ValueError("EPUB 文本过大（单文件 4 MiB，累计 32 MiB）。")
        remaining -= entry.file_size
        return archive.read(entry)

    container = _xml(read("META-INF/container.xml"))
    roots = container.findall(".//{*}rootfile")
    if not roots:
        raise ValueError("找不到 EPUB 内容索引。")
    package = _path("", roots[0].attrib["full-path"])
    opf = _xml(read(package))

    def metadata(field):
        return [_clean("".join(el.itertext()))
                for el in opf.findall("./{*}metadata/{*}" + field)]

    items = {el.attrib["id"]: el for el in opf.findall("./{*}manifest/{*}item")}
    chapters = []
    seen = set()
    for ref in opf.findall("./{*}spine/{*}itemref"):
        item = items[ref.attrib["idref"]]
        if "nav" in item.get("properties", "").split():
            continue
        if item.get("media-type") not in ("application/xhtml+xml", "text/html"):
            continue
        name = _path(posixpath.dirname(package), item.attrib["href"])
        if name in seen:
            continue
        seen.add(name)
        parser = _Chapter()
        parser.feed(_decode(read(name)))
        chapter = parser.result(len(chapters) + 1)
        if chapter["paragraphs"]:
            chapters.append(chapter)
    if not chapters:
        raise ValueError("未找到可读文字，请选择含文字正文的未加密 EPUB。")
    return {"title": next(filter(None, metadata("title")), "未命名"),
            "author": ", ".join(filter(None, metadata("creator"))),
            "language": book_language(metadata("language"), chapters),
            "chapters": chapters}


def parse_epub(data):
    """Return book metadata and plain-text chapters, or raise ValueError."""
    if len(data) > MAX_INPUT:
        raise ValueError("EPUB 文件超过 64 MiB。")
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            return _book(archive)
    except (zipfile.BadZipFile, KeyError, ET.ParseError, UnicodeError,
            RuntimeError, EOFError, OSError, zlib.error, AssertionError) as exc:
        raise ValueError("无法读取 EPUB，请检查文件是否完整且未加密。") from exc
