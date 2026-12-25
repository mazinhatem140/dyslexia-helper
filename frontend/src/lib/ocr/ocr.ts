import { createWorker } from "tesseract.js";
import { cleanExtractedText } from "./text";

export type OcrLanguageOption = "eng+ara" | "eng" | "ara";

export interface OcrProgress {
  stage: "loading" | "recognizing";
  progress: number; // 0..1
}

export async function extractTextFromImage(
  image: File | Blob | HTMLCanvasElement,
  lang: OcrLanguageOption = "eng+ara",
  onProgress?: (p: OcrProgress) => void
): Promise<string> {
  const worker = await createWorker(lang, 1, {
    logger: (msg: { status?: string; progress?: number }) => {
      if (!onProgress) return;
      if (msg.status === "recognizing text") {
        onProgress({ stage: "recognizing", progress: msg.progress ?? 0 });
      } else {
        onProgress({ stage: "loading", progress: msg.progress ?? 0 });
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(image);
    return cleanExtractedText(text);
  } finally {
    await worker.terminate();
  }
}
