export function sanitizeFilename(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-_]/gi, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export function buildProjectFilename(
  bookTitle: string,
  chapterOrPages: string,
  date: string,
  ext: "pptx" | "json"
): string {
  const parts = [
    sanitizeFilename(bookTitle || "kitabslide"),
    sanitizeFilename(chapterOrPages || "pertemuan"),
    sanitizeFilename(date || new Date().toISOString().slice(0, 10)),
  ].filter(Boolean);

  return `${parts.join("-")}.${ext}`;
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Format data gambar tidak valid.");
  }
  return { mimeType: match[1], base64: match[2] };
}
