import type { KitabPage } from "@/types/project";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface PdfRenderOptions {
  scale?: number;
  jpegQuality?: number;
  onProgress?: (current: number, total: number) => void;
}

export async function renderPdfToPages(
  file: File,
  options: PdfRenderOptions = {}
): Promise<KitabPage[]> {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    throw new Error("File harus berformat PDF (.pdf).");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("Ukuran file PDF melebihi batas 25 MB. Bagi PDF menjadi potongan lebih kecil (5-8 halaman).");
  }

  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const scale = options.scale ?? 2.0;
  const jpegQuality = options.jpegQuality ?? 0.85;
  const pages: KitabPage[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Gagal membuat canvas browser untuk merender halaman PDF.");
    }

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    // Isi latar putih agar scan transparan tetap bersih saat diubah ke JPEG
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: context,
      viewport,
    }).promise;

    const imageDataUrl = canvas.toDataURL("image/jpeg", jpegQuality);
    pages.push({
      pageNumber: i,
      imageDataUrl,
      width: canvas.width,
      height: canvas.height,
      ocrStatus: "idle",
      harakatCompleted: false,
      blocks: [],
    });

    canvas.width = 0;
    canvas.height = 0;
    options.onProgress?.(i, pdf.numPages);
  }

  return pages;
}

export async function compressDataUrlForExport(
  dataUrl: string,
  maxWidth = 1100,
  quality = 0.65
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
