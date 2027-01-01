"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  Play,
  RotateCcw,
  Square,
  Trash2,
} from "lucide-react";
import type { KitabPage, SessionMetadata } from "@/types/project";

interface UploadTabProps {
  metadata: SessionMetadata;
  pages: KitabPage[];
  completeHarakat: boolean;
  isRenderingPdf: boolean;
  renderProgress: { current: number; total: number } | null;
  isRunningOcr: boolean;
  ocrProgress: { current: number; total: number } | null;
  uploadError: string | null;
  onMetadataChange: (next: SessionMetadata) => void;
  onCompleteHarakatChange: (value: boolean) => void;
  onPdfSelected: (file: File) => void;
  onRemovePage: (pageNumber: number) => void;
  onStartOcrAll: () => void;
  onStopOcr: () => void;
  onRetryPageOcr: (pageNumber: number) => void;
  onGoToEditor: (pageNumber?: number) => void;
}

export function UploadTab({
  metadata,
  pages,
  completeHarakat,
  isRenderingPdf,
  renderProgress,
  isRunningOcr,
  ocrProgress,
  uploadError,
  onMetadataChange,
  onCompleteHarakatChange,
  onPdfSelected,
  onRemovePage,
  onStartOcrAll,
  onStopOcr,
  onRetryPageOcr,
  onGoToEditor,
}: UploadTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const pendingCount = pages.filter((p) => p.ocrStatus !== "done").length;
  const doneCount = pages.filter((p) => p.ocrStatus === "done").length;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onPdfSelected(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onPdfSelected(file);
    }
  };

  return (
    <div className="space-y-8">
      {/* Baris atas: Metadata + Opsi Harakat */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-border-warm bg-surface p-6 lg:col-span-8">
          <h2 className="text-base font-semibold text-ink">Metadata Pertemuan</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Informasi ini tampil pada slide judul dan header file PowerPoint hasil ekspor.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="book-title" className="block text-sm font-medium text-ink">
                Nama Kitab
              </label>
              <input
                id="book-title"
                type="text"
                value={metadata.bookTitle}
                onChange={(e) => onMetadataChange({ ...metadata, bookTitle: e.target.value })}
                placeholder="Contoh: Ta'lim al-Muta'allim"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-warm bg-parchment/50 px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
              />
            </div>

            <div>
              <label htmlFor="chapter-pages" className="block text-sm font-medium text-ink">
                Bab / Rentang Halaman
              </label>
              <input
                id="chapter-pages"
                type="text"
                value={metadata.chapterOrPages}
                onChange={(e) => onMetadataChange({ ...metadata, chapterOrPages: e.target.value })}
                placeholder="Contoh: Fasal Niat (hlm. 12-17)"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-warm bg-parchment/50 px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
              />
            </div>

            <div>
              <label htmlFor="session-date" className="block text-sm font-medium text-ink">
                Tanggal Kajian
              </label>
              <input
                id="session-date"
                type="date"
                value={metadata.date}
                onChange={(e) => onMetadataChange({ ...metadata, date: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-warm bg-parchment/50 px-3.5 text-sm text-ink"
              />
            </div>

            <div>
              <label htmlFor="teacher-name" className="block text-sm font-medium text-ink">
                Nama Pengajar <span className="font-normal text-ink-muted">(opsional)</span>
              </label>
              <input
                id="teacher-name"
                type="text"
                value={metadata.teacherName ?? ""}
                onChange={(e) => onMetadataChange({ ...metadata, teacherName: e.target.value })}
                placeholder="Contoh: Ust. Ahmad"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-border-warm bg-parchment/50 px-3.5 text-sm text-ink placeholder:text-ink-muted/70"
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border-warm bg-surface p-6 lg:col-span-4">
          <h2 className="text-base font-semibold text-ink">Opsi Pembacaan Arab</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Khusus kitab satu kolom tanpa hamisy (gundul maupun berharakat).
          </p>

          <div className="mt-5 rounded-lg border border-border-warm bg-parchment p-4">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={completeHarakat}
                onChange={(e) => onCompleteHarakatChange(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#14532d]"
              />
              <span className="text-sm leading-relaxed text-ink">
                <span className="font-medium">Lengkapi harakat (tasykil) dengan AI</span>
                <span className="mt-1 block text-xs text-ink-muted">
                  Default nonaktif (persis gambar asli). Jika diaktifkan, AI melengkapi harakat pada teks gundul dan editor akan menampilkan penanda verifikasi.
                </span>
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* Area Upload PDF */}
      <section className="rounded-xl border border-border-warm bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Unggah Potongan PDF Scan</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Target 5 sampai 8 halaman per sesi (maksimal 25 MB). Seluruh halaman dirender langsung di browser Anda.
            </p>
          </div>

          {pages.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {!isRunningOcr ? (
                <button
                  type="button"
                  onClick={onStartOcrAll}
                  disabled={isRenderingPdf || pages.length === 0}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-deep px-5 text-sm font-medium text-white hover:bg-emerald-hover disabled:opacity-60"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {doneCount === pages.length
                    ? "Proses Ulang Semua OCR"
                    : pendingCount < pages.length
                    ? `Lanjutkan OCR (${pendingCount} halaman)`
                    : `Proses OCR & Terjemahan (${pages.length} halaman)`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStopOcr}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-danger bg-danger-soft px-5 text-sm font-medium text-danger hover:bg-red-100"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  Hentikan Antrean
                </button>
              )}

              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={() => onGoToEditor()}
                  className="min-h-[44px] rounded-lg border border-border-warm bg-surface px-4 text-sm font-medium text-ink hover:bg-parchment"
                >
                  Buka Editor Side-by-Side
                </button>
              )}
            </div>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-5 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            isDragging
              ? "border-emerald-deep bg-emerald-soft"
              : "border-border-warm bg-parchment/50"
          }`}
        >
          <FileUp className="h-8 w-8 text-emerald-deep" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-ink">
            Tarik dan lepas file PDF ke sini, atau pilih dari komputer
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Format .pdf maksimal 25 MB. Direkomendasikan hasil scan jelas agar akurasi pembacaan Arab optimal.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isRenderingPdf || isRunningOcr}
            className="mt-4 min-h-[44px] rounded-lg border border-emerald-deep bg-surface px-5 text-sm font-medium text-emerald-deep hover:bg-emerald-soft disabled:opacity-60"
          >
            {pages.length > 0 ? "Ganti File PDF" : "Pilih File PDF"}
          </button>
        </div>

        {/* Status Render PDF */}
        {isRenderingPdf && renderProgress && (
          <div className="mt-5 rounded-lg border border-border-warm bg-parchment p-4">
            <div className="flex items-center justify-between text-sm text-ink">
              <span className="inline-flex items-center gap-2 font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-deep" aria-hidden="true" />
                Merender halaman PDF ke gambar tajam...
              </span>
              <span>
                {renderProgress.current} / {renderProgress.total}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border-warm">
              <div
                className="h-full bg-emerald-deep transition-all"
                style={{
                  width: `${Math.round((renderProgress.current / renderProgress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Status Antrean OCR */}
        {isRunningOcr && ocrProgress && (
          <div className="mt-5 rounded-lg border border-emerald-deep/30 bg-emerald-soft p-4">
            <div className="flex items-center justify-between text-sm text-emerald-deep">
              <span className="inline-flex items-center gap-2 font-medium">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Memproses OCR berurutan (satu halaman per request)...
              </span>
              <span className="font-medium">
                {ocrProgress.current} / {ocrProgress.total}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-deep/20">
              <div
                className="h-full bg-emerald-deep transition-all"
                style={{
                  width: `${Math.round((ocrProgress.current / ocrProgress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Error Global */}
        {uploadError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3 rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{uploadError}</p>
          </div>
        )}

        {/* Daftar Thumbnail Halaman */}
        {pages.length > 0 && (
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="font-medium text-ink">
                Halaman Terbaca ({pages.length})
              </span>
              <span className="text-ink-muted">
                Selesai OCR: {doneCount} dari {pages.length}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {pages.map((page) => (
                <article
                  key={page.pageNumber}
                  className="flex flex-col overflow-hidden rounded-xl border border-border-warm bg-parchment/40"
                >
                  <button
                    type="button"
                    onClick={() => onGoToEditor(page.pageNumber)}
                    className="relative aspect-[3/4] w-full overflow-hidden border-b border-border-warm bg-white text-left"
                    aria-label={`Buka halaman ${page.pageNumber} di editor`}
                  >
                    {page.imageDataUrl ? (
                      <img
                        src={page.imageDataUrl}
                        alt={`Scan kitab halaman ${page.pageNumber}`}
                        width={page.width ?? 600}
                        height={page.height ?? 800}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-4 text-center text-xs text-ink-muted">
                        Gambar scan tidak tersimpan di file proyek ini.
                      </div>
                    )}
                    <span className="absolute left-2 top-2 rounded bg-ink/85 px-2 py-0.5 text-xs font-medium text-white">
                      Hlm. {page.pageNumber}
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium">
                        {page.ocrStatus === "done" && (
                          <span className="inline-flex items-center gap-1 text-emerald-deep">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Selesai ({page.blocks.length} blok)
                          </span>
                        )}
                        {page.ocrStatus === "processing" && (
                          <span className="inline-flex items-center gap-1 text-brass">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            Memproses...
                          </span>
                        )}
                        {page.ocrStatus === "error" && (
                          <span className="inline-flex items-center gap-1 text-danger">
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Gagal OCR
                          </span>
                        )}
                        {page.ocrStatus === "idle" && (
                          <span className="text-ink-muted">Menunggu OCR</span>
                        )}
                      </div>

                      {page.modelUsed && (
                        <p className="truncate text-[11px] text-ink-muted" title={page.modelUsed}>
                          Model: {page.modelUsed}
                        </p>
                      )}
                      {page.ocrError && (
                        <p className="line-clamp-2 text-[11px] text-danger" title={page.ocrError}>
                          {page.ocrError}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onRetryPageOcr(page.pageNumber)}
                        disabled={isRunningOcr || !page.imageDataUrl}
                        aria-label={`Proses ulang OCR halaman ${page.pageNumber}`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-border-warm bg-surface px-2.5 text-xs font-medium text-ink hover:bg-parchment disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Ulang
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemovePage(page.pageNumber)}
                        disabled={isRunningOcr}
                        aria-label={`Hapus halaman ${page.pageNumber}`}
                        className="inline-flex min-h-[36px] w-9 items-center justify-center rounded-md border border-border-warm bg-surface text-ink-muted hover:border-danger/40 hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
