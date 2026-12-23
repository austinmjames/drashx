"""Pure local parser rejection/Unicode-preservation checks; no corpus networking."""
import importlib.util
import pathlib
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
def load(name,filename):
    spec=importlib.util.spec_from_file_location(name,pathlib.Path(__file__).with_name(filename))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
legacy=load("legacy","prepare-quran-import.py")
cairo=load("cairo","prepare-quran-cairo-import.py")
class ParserTest(unittest.TestCase):
    def test_preserve_word_characters(self):
        # Synthetic individual characters, not claimed scripture.
        text="1|1|س\u0651\u064e\u200c  & ’\r\n# source notice\r\n"
        rows,notice=legacy.numbered(text.encode())
        self.assertEqual(rows[(1,1)],"س\u0651\u064e\u200c  & ’")
        self.assertEqual(notice,"# source notice")
    def test_duplicate_unknown_and_post_notice_rejected(self):
        for content in (b"1|1|one\n1|1|two",b"0|1|bad",b"1|0|bad",b"1|1| \n",b"# notice\n1|1|body",b"1|1|a\x00b"):
            with self.subTest(content=content):
                with self.assertRaises(ValueError): legacy.numbered(content)
    def test_source_digest_and_metadata(self):
        with tempfile.TemporaryDirectory() as d:
            file=pathlib.Path(d)/"synthetic";file.write_bytes(b"test")
            self.assertEqual(legacy.checked(file,legacy.digest(b"test")),b"test")
            with self.assertRaises(ValueError): legacy.checked(file,legacy.ARABIC_SHA)
        with self.assertRaises(ValueError): legacy.metadata(b'<quran version="1.0" license="cc-by"><suras/></quran>')
    def test_partial_tei_fail_closed(self):
        text=b'<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><div type="arabic_text"><lg n="1" xml:id="sura-001"><lg n="1" xml:id="verse-001-001"><l><w xml:id="w-001-001-001">fixture</w></l></lg></lg></div></body></text></TEI>'
        with self.assertRaisesRegex(ValueError,"expected 114/6236/77432"): cairo.cairo_words(text)
if __name__=="__main__": unittest.main()
