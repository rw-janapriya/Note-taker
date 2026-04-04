/**
 * Export Module - Manages exporting notes to various formats
 */

import * as docx from 'https://cdn.jsdelivr.net/npm/docx@8.2.3/+esm';


export function exportAsTxt(title, content, filename) {
    const textToSave = `${title}\n\n${content}`;
    const blob = new Blob([textToSave], { type: "text/plain;charset=utf-8" });
    window.saveAs(blob, `${filename}.txt`);
}

export async function exportAsPdf(title, content, filename) {
    try {
        let pdfInstance;
        if (typeof window.jspdf !== 'undefined' && window.jspdf.jsPDF) {
            pdfInstance = new window.jspdf.jsPDF();
        } else if (typeof window.jsPDF !== 'undefined') {
            pdfInstance = new window.jsPDF();
        } else {
            throw new Error("jsPDF library not found.");
        }

        const doc = pdfInstance;
        const margin = 20;
        const pageWidth = doc.internal.pageSize.width;
        const maxLineWidth = pageWidth - margin * 2;
        let cursorY = margin;

        doc.setFontSize(18);
        doc.setFont("helvetica", "bold");
        const titleLines = doc.splitTextToSize(title, maxLineWidth);
        titleLines.forEach(line => {
            if (cursorY > 280) { doc.addPage(); cursorY = margin; }
            doc.text(line, margin, cursorY);
            cursorY += 8;
        });
        cursorY += 5;

        doc.setFontSize(12);
        doc.setFont("helvetica", "normal");
        const contentLines = doc.splitTextToSize(content || "", maxLineWidth);
        contentLines.forEach(line => {
            if (cursorY > 280) { doc.addPage(); cursorY = margin; }
            doc.text(line, margin, cursorY);
            cursorY += 6;
        });

        const blob = doc.output('blob');
        window.saveAs(blob, `${filename}.pdf`);
    } catch (err) {
        console.error("PDF Export Error:", err);
        alert("Failed to export PDF: " + err.message);
    }
}

export async function exportAsDocx(title, content, filename) {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docx;
    
    const paragraphs = content.split('\n').map(text => {
        return new Paragraph({
            children: [new TextRun(text)],
            spacing: { after: 200 }
        });
    });

    const doc = new Document({
        sections: [{
            properties: {},
            children: [
                new Paragraph({
                    text: title,
                    heading: HeadingLevel.HEADING_1,
                    spacing: { after: 400 }
                }),
                ...paragraphs
            ]
        }]
    });

    const blob = await Packer.toBlob(doc);
    window.saveAs(blob, `${filename}.docx`);
}
