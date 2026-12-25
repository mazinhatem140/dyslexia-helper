import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import pdfWorkerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { extractTextFromImage, type OcrLanguageOption } from "./ocr";
import { cleanExtractedText } from "./text";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  text: string;
  usedOcr: boolean;
  pageCount: number;
}

export async function extractTextFromPdf(
  file: File,
  ocrLang: OcrLanguageOption = "eng+ara",
  onProgress?: (label: string, fraction: number) => void
): Promise<PdfExtractionResult> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pageCount = pdf.numPages;

  const textPages: string[] = [];
  for (let i = 1; i <= pageCount; i++) {
    onProgress?.(`Reading PDF page ${i}/${pageCount}`, i / Math.max(1, pageCount));
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();
    if (pageText) textPages.push(pageText);
  }

  const combined = cleanExtractedText(textPages.join("\n\n"));
  // If enough embedded text exists, return immediately without OCR
  if (combined.replace(/\s+/g, "").length >= 25) {
    return { text: combined, usedOcr: false, pageCount };
  }

  // Scanned/image-only PDF: render pages to canvas and run OCR (FR-04)
  const ocrPages: string[] = [];
  const pagesToOcr = Math.min(pageCount, 12);
  for (let i = 1; i <= pagesToOcr; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.8 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const text = await extractTextFromImage(canvas, ocrLang, (p) => {
      onProgress?.(`OCR page ${i}/${pagesToOcr}`, (i - 1 + p.progress) / pagesToOcr);
    });
    if (text) ocrPages.push(text);
  }

  return {
    text: cleanExtractedText(ocrPages.join("\n\n")),
    usedOcr: true,
    pageCount,
  };
}
