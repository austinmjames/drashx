#!/usr/bin/env python3
import importlib.util, json, tempfile, unittest, sys
sys.dont_write_bytecode=True
from pathlib import Path
spec=importlib.util.spec_from_file_location('lds_review',str(Path(__file__).with_name('prepare-lds-corpora.py')))
module=importlib.util.module_from_spec(spec); spec.loader.exec_module(module)

class CorpusReviewTests(unittest.TestCase):
    def test_blocked_sources(self):
        state=json.loads(module.REVIEW.read_text())
        self.assertEqual(state['bookOfMormon']['status'],'blocked')
        self.assertEqual(state['doctrineAndCovenants']['status'],'blocked')
        self.assertFalse(state['publicationApproved'])
        with self.assertRaisesRegex(ValueError,'Corpus import blocked'):module.reject_real_import()
    def test_tampered_source_rejects(self):
        with tempfile.TemporaryDirectory() as root:
            p=Path(root)/'data';p.mkdir();(p/'contents.json').write_text('{}')
            with self.assertRaisesRegex(ValueError,'Source hash mismatch'):module.prepare(Path(root))
    def test_fixture_only(self):
        sql=module.make_fixture_sql()
        self.assertIn("'qa-lds-historical-fixture'",sql)
        self.assertNotIn("'book-of-mormon-1830'",sql)
        self.assertNotIn('Doctrine and Covenants',sql)
        self.assertIn('begin;',sql);self.assertTrue(sql.endswith('commit;\n'))
        self.assertEqual(sql.count('insert into public.section_texts'),3)
        self.assertEqual(module.sql_literal("O'Neil"),"'O''Neil'")
        with self.assertRaises(ValueError):module.sql_literal('bad\x00text')

if __name__=='__main__':unittest.main()
