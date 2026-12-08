"""Build the editable proposal from docs/proposal/proposal.md."""
from pathlib import Path
import re

from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'docs' / 'proposal' / 'proposal.md'
OUTPUT = SOURCE.with_suffix('.docx')


def add_text(paragraph, text):
    for index, part in enumerate(text.split('**')):
        run = paragraph.add_run(part)
        run.bold = bool(index % 2)


def build():
    doc = Document()
    section = doc.sections[0]
    section.top_margin = section.bottom_margin = Inches(1)
    section.left_margin = section.right_margin = Inches(1)
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    for name in ['Normal', 'Title', 'Subtitle', 'Heading 1', 'Heading 2',
                 'List Bullet', 'List Number', 'Footer']:
        style = doc.styles[name]
        style.font.name = 'Times New Roman'
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.font.size = Pt(12)
        fonts = style.element.get_or_add_rPr().get_or_add_rFonts()
        for attr in ['asciiTheme', 'hAnsiTheme', 'eastAsiaTheme', 'cstheme']:
            fonts.attrib.pop(qn('w:' + attr), None)
    normal = doc.styles['Normal'].paragraph_format
    normal.line_spacing = 1.1
    normal.space_after = Pt(6)
    doc.styles['Title'].font.size = Pt(18)
    for name, size in [('Heading 1', 15), ('Heading 2', 13)]:
        style = doc.styles[name]
        style.font.size = Pt(size)
        style.font.bold = True
        style.paragraph_format.space_before = Pt(12)
        style.paragraph_format.space_after = Pt(6)
        style.paragraph_format.keep_with_next = True
    for border in doc.styles['Title'].element.xpath('./w:pPr/w:pBdr/w:bottom'):
        border.set(qn('w:val'), 'nil')
    lines = SOURCE.read_text(encoding='utf-8').splitlines()
    index = 0
    while index < len(lines):
        line = lines[index]
        if not line.strip():
            index += 1
            continue
        if line.startswith('```'):
            block = []
            index += 1
            while index < len(lines) and not lines[index].startswith('```'):
                block.append(lines[index])
                index += 1
            p = doc.add_paragraph()
            p.paragraph_format.line_spacing = 1
            run = p.add_run('\n'.join(block))
            run.font.name = 'Consolas'
            run.font.size = Pt(9)
        elif line.startswith('|'):
            rows = []
            while index < len(lines) and lines[index].startswith('|'):
                values = [x.strip() for x in lines[index].strip('|').split('|')]
                if not all(re.fullmatch(r':?-+:?', x) for x in values):
                    rows.append(values)
                index += 1
            table = doc.add_table(rows=1, cols=len(rows[0]))
            table.autofit = False
            table.style = 'Table Grid'
            for row_index, values in enumerate(rows):
                cells = table.rows[0].cells if row_index == 0 else table.add_row().cells
                for cell, value in zip(cells, values):
                    cell.vertical_alignment = 0
                    p = cell.paragraphs[0]
                    p.paragraph_format.space_after = Pt(4)
                    p.paragraph_format.space_before = Pt(4)
                    add_text(p, value)
                    for run in p.runs:
                        run.font.size = Pt(11)
                        if row_index == 0:
                            run.bold = True
                    if row_index == 0:
                        shade = OxmlElement('w:shd')
                        shade.set(qn('w:fill'), 'EDEDED')
                        cell._tc.get_or_add_tcPr().append(shade)
                cant_split = OxmlElement('w:cantSplit')
                table.rows[row_index]._tr.get_or_add_trPr().append(cant_split)
            header = OxmlElement('w:tblHeader')
            table.rows[0]._tr.get_or_add_trPr().append(header)
            index -= 1
        elif line.startswith('# '):
            doc.add_paragraph(line[2:], 'Title')
        elif line.startswith('## NHẬP'):
            doc.add_paragraph(line[3:], 'Subtitle')
        elif line.startswith('### '):
            doc.add_heading(line[4:], 2)
        elif line.startswith('## '):
            doc.add_heading(line[3:], 1)
        elif line.startswith('- '):
            add_text(doc.add_paragraph(style='List Bullet'), line[2:])
        elif re.match(r'^\d+\. ', line):
            add_text(doc.add_paragraph(style='List Number'), re.sub(r'^\d+\. ', '', line))
        else:
            add_text(doc.add_paragraph(), line)
        index += 1
    footer = section.footer.paragraphs[0]
    footer.alignment = 1
    run = footer.add_run('MAT3390 — ')
    run.font.size = Pt(10)
    field = OxmlElement('w:fldSimple')
    field.set(qn('w:instr'), 'PAGE')
    footer._p.append(field)
    doc.core_properties.title = 'Đề xuất project MAT3390: Tái dựng mạng phát sinh chủng loài'
    doc.core_properties.subject = 'Normal, time-consistent, tối đa một nút lai'
    doc.core_properties.author = ''
    doc.save(OUTPUT)
    print(OUTPUT)


if __name__ == '__main__':
    build()
