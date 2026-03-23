"""
PDF to Word Converter — Flask Backend
Uses pdfplumber for extraction + python-docx for Word generation.
No data stored — files are converted in-memory and streamed back.
"""

import os
import io
import re
import tempfile
from flask import Flask, request, send_file, jsonify
from functools import wraps

import pdfplumber
from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn


app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50 MB limit


# ── Simple CORS (no flask-cors needed) ──────────────────────────────────────

def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
    return response

app.after_request(add_cors_headers)


@app.route('/', methods=['GET'])
def health():
    return jsonify({"status": "ok", "message": "PDF to Word Converter API"})


@app.route('/convert', methods=['POST', 'OPTIONS'])
def convert_pdf():
    if request.method == 'OPTIONS':
        return ('', 204)

    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files['file']
    if not file.filename.lower().endswith('.pdf'):
        return jsonify({"error": "Only PDF files are accepted"}), 400

    # Derive output name from input
    base_name = os.path.splitext(file.filename)[0]
    output_name = f"{base_name}.docx"

    try:
        pdf_bytes = file.read()
        docx_bytes = pdf_to_docx(pdf_bytes)

        return send_file(
            io.BytesIO(docx_bytes),
            mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            as_attachment=True,
            download_name=output_name,
        )
    except Exception as e:
        return jsonify({"error": f"Conversion failed: {str(e)}"}), 500


# ── Conversion Engine ───────────────────────────────────────────────────────

def pdf_to_docx(pdf_bytes: bytes) -> bytes:
    """Convert a PDF (as bytes) into a .docx (as bytes)."""
    doc = Document()

    # Set default style
    style = doc.styles['Normal']
    font = style.font
    font.name = 'Calibri'
    font.size = Pt(11)

    # Adjust default margins
    for section in doc.sections:
        section.top_margin = Cm(2.54)
        section.bottom_margin = Cm(2.54)
        section.left_margin = Cm(2.54)
        section.right_margin = Cm(2.54)

    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        total_pages = len(pdf.pages)

        for page_idx, page in enumerate(pdf.pages):
            page_width = page.width
            page_height = page.height

            # ── 1. Find tables and their bounding boxes ────────────────
            tables = page.extract_tables()
            table_bboxes = []
            table_entries = []  # (top_y, 'table', data)

            found_tables = page.find_tables() if tables else []
            for idx, ft in enumerate(found_tables):
                table_bboxes.append(ft.bbox)
                if idx < len(tables):
                    data = tables[idx]
                    if data and not all(
                        all(cell is None or cell.strip() == '' for cell in row)
                        for row in data
                    ):
                        table_entries.append((ft.bbox[1], 'table', data))

            # ── 2. Extract text with positioning ───────────────────────
            words = page.extract_words(
                keep_blank_chars=True,
                x_tolerance=3,
                y_tolerance=3,
                extra_attrs=['fontname', 'size'],
            )

            # Filter out words that fall inside table regions
            filtered_words = []
            for w in words:
                inside_table = False
                for bbox in table_bboxes:
                    if (w['x0'] >= bbox[0] - 2 and w['top'] >= bbox[1] - 2
                            and w['x1'] <= bbox[2] + 2 and w['bottom'] <= bbox[3] + 2):
                        inside_table = True
                        break
                if not inside_table:
                    filtered_words.append(w)

            # Group words into lines, then paragraphs
            lines = _group_into_lines(filtered_words)
            paragraphs = _group_into_paragraphs(lines)

            # Build para entries with y-position
            para_entries = []
            for para_lines in paragraphs:
                if not para_lines:
                    continue
                top_y = min(w['top'] for w in para_lines[0])
                para_entries.append((top_y, 'para', para_lines))

            # ── 3. Extract images ──────────────────────────────────────
            image_entries = []
            try:
                images = page.images
                for img in images:
                    try:
                        img_bbox = (img['x0'], img['top'], img['x1'], img['bottom'])
                        cropped = page.crop(img_bbox)
                        pil_img = cropped.to_image(resolution=150).original

                        img_buffer = io.BytesIO()
                        pil_img.save(img_buffer, format='PNG')
                        img_buffer.seek(0)

                        img_width_inches = min(
                            (img['x1'] - img['x0']) / 72.0, 6.0
                        )
                        image_entries.append((img['top'], 'image', (img_buffer, img_width_inches)))
                    except Exception:
                        pass
            except Exception:
                pass

            # ── 4. Merge all entries sorted by vertical position ───────
            all_entries = table_entries + para_entries + image_entries
            all_entries.sort(key=lambda e: e[0])

            for _, entry_type, data in all_entries:
                if entry_type == 'table':
                    _add_table(doc, data)
                    doc.add_paragraph('')  # spacing after table
                elif entry_type == 'para':
                    _add_paragraph(doc, data, page_width)
                elif entry_type == 'image':
                    img_buf, width_in = data
                    doc.add_picture(img_buf, width=Inches(width_in))

            # Page break (except last page)
            if page_idx < total_pages - 1:
                doc.add_page_break()

    # Save to bytes
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()


def _group_into_lines(words, y_tolerance=3):
    """Group words into lines based on y-position."""
    if not words:
        return []

    sorted_words = sorted(words, key=lambda w: (w['top'], w['x0']))
    lines = []
    current_line = [sorted_words[0]]

    for w in sorted_words[1:]:
        if abs(w['top'] - current_line[0]['top']) <= y_tolerance:
            current_line.append(w)
        else:
            current_line.sort(key=lambda x: x['x0'])
            lines.append(current_line)
            current_line = [w]

    if current_line:
        current_line.sort(key=lambda x: x['x0'])
        lines.append(current_line)

    return lines


def _group_into_paragraphs(lines, gap_threshold=5):
    """Group lines into paragraphs based on vertical spacing."""
    if not lines:
        return []

    paragraphs = [[lines[0]]]

    for i in range(1, len(lines)):
        prev_bottom = max(w['bottom'] for w in lines[i - 1])
        curr_top = min(w['top'] for w in lines[i])
        gap = curr_top - prev_bottom

        avg_size = sum(w.get('size', 11) for w in lines[i]) / len(lines[i])

        if gap > avg_size * 0.8:
            paragraphs.append([lines[i]])
        else:
            paragraphs[-1].append(lines[i])

    return paragraphs


def _add_paragraph(doc, para_lines, page_width):
    """Add a paragraph to the document, preserving basic alignment/font."""
    p = doc.add_paragraph()

    # Margins (typical PDF: 72pt = 1 inch each side)
    left_margin = 72
    right_margin = page_width - 72
    content_width = right_margin - left_margin

    # Analyse all lines for alignment detection
    first_line = para_lines[0]
    first_x = min(w['x0'] for w in first_line)
    last_x = max(w['x1'] for w in first_line)
    line_center = (first_x + last_x) / 2
    page_center = page_width / 2

    # For multi-line paragraphs, check if lines are justified (all reach right margin)
    right_edges = [max(w['x1'] for w in line) for line in para_lines]
    left_edges = [min(w['x0'] for w in line) for line in para_lines]

    # Thresholds (in points)
    margin_tolerance = 15  # how close to margin counts as "at margin"
    center_tolerance = page_width * 0.06

    at_left = first_x < (left_margin + margin_tolerance)
    at_right = last_x > (right_margin - margin_tolerance)

    # Check if right-aligned: right edge near right margin, left edge varies/far from left
    right_aligned = (
        last_x > (right_margin - margin_tolerance) and
        first_x > (left_margin + content_width * 0.3)
    )

    # Check if centered: line center near page center, but NOT spanning full width
    centered = (
        abs(line_center - page_center) < center_tolerance and
        not (at_left and at_right)
    )

    # Check if justified: multi-line, most lines reach right margin
    justified = False
    if len(para_lines) >= 2:
        full_lines = sum(1 for re in right_edges[:-1] if re > (right_margin - margin_tolerance))
        if full_lines >= len(para_lines) - 1 and at_left:
            justified = True

    # Apply detected alignment
    if right_aligned and not justified:
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    elif centered:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif justified:
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    else:
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT

        # Set left indent if text is indented beyond normal margin
        if first_x > (left_margin + margin_tolerance):
            indent_inches = (first_x - left_margin) / 72.0
            p.paragraph_format.left_indent = Inches(indent_inches)

    # Paragraph spacing — estimate from line positions
    if len(para_lines) >= 2:
        # Calculate line spacing from the paragraph's own lines
        line_gaps = []
        for li in range(1, len(para_lines)):
            prev_b = max(w['bottom'] for w in para_lines[li - 1])
            curr_t = min(w['top'] for w in para_lines[li])
            line_gaps.append(curr_t - prev_b)
        if line_gaps:
            avg_gap = sum(line_gaps) / len(line_gaps)
            avg_font = sum(w.get('size', 11) for w in para_lines[0]) / len(para_lines[0])
            # Set line spacing if noticeably different from single-space
            line_ratio = (avg_gap + avg_font) / avg_font
            if line_ratio > 1.6:
                p.paragraph_format.line_spacing = Pt(avg_font * line_ratio)

    # Add a small space after each paragraph
    p.paragraph_format.space_after = Pt(4)

    # Detect heading-like text (larger font)
    avg_size = 0
    total_words = 0
    for line in para_lines:
        for w in line:
            avg_size += w.get('size', 11)
            total_words += 1
    avg_size = avg_size / max(total_words, 1)

    # Build paragraph text with runs for font styling
    for line_idx, line in enumerate(para_lines):
        if line_idx > 0:
            p.add_run(' ')  # space between lines

        for word_idx, w in enumerate(line):
            text = w['text']
            if word_idx < len(line) - 1:
                next_w = line[word_idx + 1]
                space_gap = next_w['x0'] - w['x1']
                if space_gap > w.get('size', 11) * 0.5:
                    text += '  '  # larger gap → double space
                else:
                    text += ' '

            run = p.add_run(text)
            font_size = w.get('size', 11)
            run.font.size = Pt(font_size)

            fontname = w.get('fontname', '')
            if 'Bold' in fontname or 'bold' in fontname:
                run.bold = True
            if 'Italic' in fontname or 'italic' in fontname or 'Oblique' in fontname:
                run.italic = True

    # Style heading-like paragraphs
    if avg_size >= 16 and total_words < 20:
        p.style = doc.styles['Heading 1']
    elif avg_size >= 14 and total_words < 25:
        p.style = doc.styles['Heading 2']
    elif avg_size >= 12.5 and total_words < 30:
        p.style = doc.styles['Heading 3']


def _add_table(doc, table_data):
    """Add a table to the document."""
    if not table_data:
        return

    # Clean data
    rows = []
    max_cols = 0
    for row in table_data:
        if row is None:
            continue
        cleaned = [cell if cell else '' for cell in row]
        rows.append(cleaned)
        max_cols = max(max_cols, len(cleaned))

    if not rows or max_cols == 0:
        return

    # Normalize column count
    for i in range(len(rows)):
        while len(rows[i]) < max_cols:
            rows[i].append('')

    table = doc.add_table(rows=len(rows), cols=max_cols)
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    for i, row in enumerate(rows):
        for j, cell_text in enumerate(row):
            cell = table.cell(i, j)
            cell.text = str(cell_text).strip()
            # Style first row as header
            if i == 0:
                for paragraph in cell.paragraphs:
                    for run in paragraph.runs:
                        run.bold = True
                        run.font.size = Pt(10)
            else:
                for paragraph in cell.paragraphs:
                    for run in paragraph.runs:
                        run.font.size = Pt(10)


# ── Run ─────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
