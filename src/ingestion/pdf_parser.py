"""
PDF parser for any domain (research papers, contracts, manuals, reports, etc.).

Features:
- Validates empty, encrypted, oversized, and scanned (image-only) PDFs.
- Extracts body text and tables (converted to Markdown + structured rows).
- Derives metadata from the PDF itself: title, entity/author, sections/TOC,
  page count, word count, and table count.
"""

from pathlib import Path
from typing import Dict, Any, List
import pymupdf

from config import MAX_UPLOAD_MB, MAX_PAGES, MIN_TEXT_CHARS


def _table_to_markdown(rows: List[List[Any]]) -> str:
    """Convert a 2D list of table cells into a simple Markdown table."""
    clean_rows = []
    for row in rows:
        if not row:
            continue
        cleaned = [str(cell).replace("\n", " ").strip() if cell is not None else "" for cell in row]
        if any(cleaned):
            clean_rows.append(cleaned)
    if not clean_rows:
        return ""

    num_cols = max(len(r) for r in clean_rows)
    padded = [r + [""] * (num_cols - len(r)) for r in clean_rows]
    header = "| " + " | ".join(padded[0]) + " |"
    separator = "| " + " | ".join(["---"] * num_cols) + " |"
    body = ["| " + " | ".join(r) + " |" for r in padded[1:]]
    return "\n".join([header, separator] + body)


def _detect_sections(doc: pymupdf.Document, pages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Derive document sections from the PDF table of contents (TOC).
    If the PDF has no TOC bookmarks, fall back to short heading-like lines.
    """
    sections = []
    toc = doc.get_toc() or []
    if toc:
        for entry in toc[:40]:
            level, title, page_num = entry[0], str(entry[1]).strip(), int(entry[2])
            if title:
                sections.append({"title": title, "page_number": page_num, "level": level})
        return sections

    # Simple heading fallback: short lines near the top of pages
    seen = set()
    for p in pages:
        lines = [ln.strip() for ln in p["text"].splitlines() if ln.strip()]
        for ln in lines[:4]:
            if 4 <= len(ln) <= 70 and ln not in seen and not ln.endswith("."):
                seen.add(ln)
                sections.append({"title": ln, "page_number": p["page_number"], "level": 1})
                break
        if len(sections) >= 20:
            break
    return sections


def _derive_title_and_entity(doc: pymupdf.Document, pages: List[Dict[str, Any]], filename: str):
    """Infer document title and author/entity from PDF metadata or page 1 text."""
    meta = doc.metadata or {}
    title = (meta.get("title") or "").strip()
    entity = (meta.get("author") or meta.get("creator") or "").strip()

    # Fallback title: first non-empty meaningful line on page 1
    if not title and pages:
        for ln in pages[0]["text"].splitlines():
            candidate = ln.strip()
            if 4 <= len(candidate) <= 100:
                title = candidate
                break

    if not title:
        title = Path(filename).stem.replace("_", " ").replace("-", " ").strip()

    if not entity:
        entity = "Unknown Author / Organization"

    return title, entity


def extract_pdf_data(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    """
    Validate and parse a PDF from raw bytes.
    Raises ValueError with a clear message for empty, encrypted, oversized,
    corrupted, or scanned (image-only) PDFs.
    """
    if not file_bytes:
        raise ValueError("The uploaded PDF file is empty.")

    size_mb = len(file_bytes) / (1024 * 1024)
    if size_mb > MAX_UPLOAD_MB:
        raise ValueError(
            f"PDF is too large ({size_mb:.1f} MB). Maximum allowed size is {MAX_UPLOAD_MB} MB."
        )

    try:
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    except Exception as exc:
        raise ValueError(f"Could not open PDF (file may be corrupted): {exc}") from exc

    try:
        if doc.is_encrypted:
            raise ValueError(
                "This PDF is password-protected/encrypted. Please upload an unlocked copy."
            )

        num_pages = len(doc)
        if num_pages == 0:
            raise ValueError("This PDF contains zero pages.")

        if num_pages > MAX_PAGES:
            raise ValueError(
                f"This PDF has {num_pages} pages, which exceeds the limit of {MAX_PAGES} pages."
            )

        pages: List[Dict[str, Any]] = []
        tables: List[Dict[str, Any]] = []
        total_chars = 0

        for page_idx in range(num_pages):
            page = doc[page_idx]
            page_num = page_idx + 1
            text = (page.get_text("text") or "").strip()

            # Extract structured tables if present on this page
            page_tables_md = []
            try:
                found = page.find_tables()
                for t_idx, table in enumerate(found.tables if found else [], start=1):
                    raw_rows = table.extract() or []
                    md = _table_to_markdown(raw_rows)
                    if md:
                        page_tables_md.append(md)
                        clean_rows = [
                            [str(c).replace("\n", " ").strip() if c is not None else "" for c in r]
                            for r in raw_rows
                            if r and any(str(c or "").strip() for c in r)
                        ]
                        if len(clean_rows) >= 2:
                            tables.append({
                                "id": f"p{page_num}_t{t_idx}",
                                "name": f"Page {page_num} — Table {t_idx}",
                                "page_number": page_num,
                                "headers": clean_rows[0],
                                "rows": clean_rows[1:],
                                "row_count": len(clean_rows) - 1,
                                "col_count": len(clean_rows[0]),
                            })
            except Exception:
                # Continue with text extraction even if table detection fails on a page
                pass

            combined_text = text
            if page_tables_md:
                combined_text = (text + "\n\n" + "\n\n".join(page_tables_md)).strip()

            total_chars += len(combined_text)
            pages.append({
                "page_number": page_num,
                "text": combined_text,
                "word_count": len(combined_text.split()),
                "table_count": len(page_tables_md),
                "source": filename,
            })

        if total_chars < MIN_TEXT_CHARS:
            raise ValueError(
                "No readable text was found in this PDF. It appears to be scanned/image-only "
                "and requires OCR before uploading."
            )

        sections = _detect_sections(doc, pages)
        title, entity = _derive_title_and_entity(doc, pages, filename)

        return {
            "filename": filename,
            "title": title,
            "entity": entity,
            "num_pages": num_pages,
            "word_count": sum(p["word_count"] for p in pages),
            "table_count": len(tables),
            "sections": sections,
            "pages": pages,
            "tables": tables,
        }
    finally:
        doc.close()


def extract_pdf(pdf_path: str) -> List[Dict[str, Any]]:
    """Backwards-compatible helper to extract pages from a PDF path on disk."""
    path = Path(pdf_path)
    return extract_pdf_data(path.read_bytes(), path.name)["pages"]
