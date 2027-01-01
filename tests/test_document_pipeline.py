"""
Domain-agnostic pipeline tests covering:
- Three unrelated PDFs (research paper, legal contract, product manual)
- Document isolation (queries against one PDF never return chunks from another)
- Edge cases (empty, corrupted, encrypted, scanned/image-only)
"""

import shutil
import tempfile
import unittest
from pathlib import Path
import pymupdf

import config
from src.ingestion.pdf_parser import extract_pdf_data
from src.ingestion.chunker import create_chunks
from src.retrieval.search import search_document
from backend.doc_store import add_uploaded_pdf, get_document, delete_uploaded_doc


def _make_pdf(pages, title="", author="", encrypt_password=None, add_table=False):
    doc = pymupdf.open()
    if title or author:
        doc.set_metadata({"title": title, "author": author})
    for text in pages:
        page = doc.new_page()
        if text:
            page.insert_text((50, 72), text)
    if add_table and len(doc) > 0:
        # Draw a simple 2x2 bordered table so PyMuPDF find_tables detects it
        p = doc[0]
        x0, y0, w, h = 50, 150, 180, 28
        for r in range(3):
            p.draw_line((x0, y0 + r * h), (x0 + 2 * w, y0 + r * h))
        for c in range(3):
            p.draw_line((x0 + c * w, y0), (x0 + c * w, y0 + 2 * h))
        p.insert_text((x0 + 8, y0 + 18), "Parameter")
        p.insert_text((x0 + w + 8, y0 + 18), "Value")
        p.insert_text((x0 + 8, y0 + h + 18), "Accuracy")
        p.insert_text((x0 + w + 8, y0 + h + 18), "94.2%")
    if encrypt_password:
        data = doc.tobytes(encryption=pymupdf.PDF_ENCRYPT_AES_256, user_pw=encrypt_password, owner_pw=encrypt_password)
    else:
        data = doc.tobytes()
    doc.close()
    return data


class TestDocumentPipeline(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = Path(tempfile.mkdtemp())
        self.orig_storage = config.STORAGE_DIR
        config.STORAGE_DIR = self.tmp_dir
        import backend.doc_store as ds
        ds.STORAGE_DIR = self.tmp_dir

    def tearDown(self):
        config.STORAGE_DIR = self.orig_storage
        import backend.doc_store as ds
        ds.STORAGE_DIR = self.orig_storage
        shutil.rmtree(self.tmp_dir, ignore_errors=True)

    def test_three_unrelated_pdfs_and_isolation(self):
        # 1. Research paper (with table)
        paper_bytes = _make_pdf(
            ["Quantum Error Correction Survey\nSurface codes reduce logical error rates substantially."],
            title="Quantum Error Correction Survey",
            author="Dr. Elena Vance",
            add_table=True,
        )
        # 2. Legal contract
        contract_bytes = _make_pdf(
            ["Master Services Agreement\nTermination requires 30 days written notice. Governing law: Delaware."],
            title="Master Services Agreement",
            author="Northwind Legal",
        )
        # 3. Product manual
        manual_bytes = _make_pdf(
            ["SolarPump X200 User Manual\nOperating voltage is 24V DC. Flush the intake valve every 90 days."],
            title="SolarPump X200 Manual",
            author="HelioTech Systems",
        )

        d_paper = add_uploaded_pdf("quantum_paper.pdf", paper_bytes)
        d_contract = add_uploaded_pdf("msa_contract.pdf", contract_bytes)
        d_manual = add_uploaded_pdf("solarpump_manual.pdf", manual_bytes)

        self.assertEqual(d_paper["title"], "Quantum Error Correction Survey")
        self.assertEqual(d_paper["entity"], "Dr. Elena Vance")
        self.assertGreaterEqual(d_paper["table_count"], 1)
        self.assertEqual(d_contract["title"], "Master Services Agreement")
        self.assertEqual(d_manual["title"], "SolarPump X200 Manual")

        # Verify strict isolation across documents
        paper_rec = get_document(d_paper["doc_id"])
        contract_rec = get_document(d_contract["doc_id"])
        manual_rec = get_document(d_manual["doc_id"])

        res_paper = search_document(d_paper["doc_id"], "surface codes", paper_rec["chunks"])
        res_contract = search_document(d_contract["doc_id"], "termination notice", contract_rec["chunks"])
        res_manual = search_document(d_manual["doc_id"], "operating voltage", manual_rec["chunks"])

        self.assertIn("Surface codes", res_paper["documents"][0][0])
        self.assertNotIn("Delaware", res_paper["documents"][0][0])
        self.assertIn("30 days", res_contract["documents"][0][0])
        self.assertIn("24V DC", res_manual["documents"][0][0])

        self.assertTrue(delete_uploaded_doc(d_paper["doc_id"]))
        self.assertIsNone(get_document(d_paper["doc_id"]))

    def test_edge_case_pdfs(self):
        # Empty bytes
        with self.assertRaises(ValueError):
            extract_pdf_data(b"", "empty.pdf")

        # Corrupted file
        with self.assertRaises(ValueError):
            extract_pdf_data(b"not a real pdf", "broken.pdf")

        # Encrypted PDF
        enc = _make_pdf(["Secret content"], encrypt_password="secret")
        with self.assertRaises(ValueError) as ctx:
            extract_pdf_data(enc, "locked.pdf")
        self.assertIn("password-protected", str(ctx.exception).lower())

        # Scanned / blank text PDF
        blank = _make_pdf([""])
        with self.assertRaises(ValueError) as ctx:
            extract_pdf_data(blank, "scanned.pdf")
        self.assertIn("scanned", str(ctx.exception).lower())


if __name__ == "__main__":
    unittest.main()
