"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Download, Loader2 } from "lucide-react";
import type { ExportTheme, KitabSlideProject } from "@/types/project";
import { exportProjectToPptx } from "@/lib/pptx";

interface ExportTabProps {
  project: KitabSlideProject;
  onThemeChange: (theme: ExportTheme) => void;
}

export function ExportTab({ project, onThemeChange }: ExportTabProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportedFilename, setExportedFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalBlocks = project.pages.reduce((sum, p) => sum + p.blocks.length, 0);
  const totalPagesWithText = project.pages.filter((p) => p.blocks.length > 0).length;
  const totalDiscussion = project.discussionSlides.length;

  const handleExport = async () => {
    setError(null);
    setExportedFilename(null);

    if (totalBlocks === 0 && totalDiscussion === 0) {
      setError("Belum ada konten teks kitab maupun slide pembahasan untuk diekspor.");
      return;
    }

    setIsExporting(true);
    try {
      const filename = await exportProjectToPptx(project);
      setExportedFilename(filename);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal membuat file PowerPoint (.pptx)."
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Kolom Kiri: Pengaturan Ekspor */}
      <section className="space-y-6 rounded-xl border border-border-warm bg-surface p-6 lg:col-span-5">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Ekspor PowerPoint (.pptx)
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Dioptimalkan untuk Google Slides dan Keynote (rasio 16:9, layout Kanan-Kiri, font Arab Amiri).
          </p>
        </div>

        {/* Pilihan Tema */}
        <div>
          <span className="block text-sm font-medium text-ink">Tema Slide</span>
          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onThemeChange("light")}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                project.options.exportTheme === "light"
                  ? "border-emerald-deep bg-emerald-soft"
                  : "border-border-warm bg-surface hover:bg-parchment"
              }`}
            >
              <div className="mb-2 h-8 w-full rounded border border-[#E5DFD3] bg-[#FBF9F4] p-1.5">
                <div className="h-1.5 w-1/2 rounded bg-[#14532D]" />
              </div>
              <span className="block text-sm font-semibold text-ink">Terang</span>
              <span className="block text-xs text-ink-muted">Krem & zamrud</span>
            </button>

            <button
              type="button"
              onClick={() => onThemeChange("dark")}
              className={`rounded-xl border p-3.5 text-left transition-colors ${
                project.options.exportTheme === "dark"
                  ? "border-emerald-deep bg-emerald-soft"
                  : "border-border-warm bg-surface hover:bg-parchment"
              }`}
            >
              <div className="mb-2 h-8 w-full rounded border border-[#313834] bg-[#141715] p-1.5">
                <div className="h-1.5 w-1/2 rounded bg-[#6EE7B7]" />
              </div>
              <span className="block text-sm font-semibold text-ink">Gelap</span>
              <span className="block text-xs text-ink-muted">Arang & mint</span>
            </button>
          </div>
        </div>

        {/* Ringkasan Isi Deck */}
        <dl className="space-y-2 rounded-lg border border-border-warm bg-parchment/60 p-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Judul Kitab</dt>
            <dd className="font-medium text-ink">
              {project.metadata.bookTitle || "(belum diisi)"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Halaman Berisi Teks</dt>
            <dd className="font-medium text-ink">{totalPagesWithText}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Total Blok Arab & Terjemahan</dt>
            <dd className="font-medium text-ink">{totalBlocks}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Slide Pembahasan</dt>
            <dd className="font-medium text-ink">{totalDiscussion}</dd>
          </div>
        </dl>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}

        {exportedFilename && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-deep/30 bg-emerald-soft p-3 text-sm text-emerald-deep">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              File berhasil dibuat dan diunduh: <strong>{exportedFilename}</strong>
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleExport}
          disabled={isExporting}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-deep px-5 text-sm font-semibold text-white hover:bg-emerald-hover disabled:opacity-60"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Menyusun file .pptx...
            </>
          ) : (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              Unduh PowerPoint (.pptx)
            </>
          )}
        </button>
      </section>

      {/* Kolom Kanan: Pratinjau Struktur Slide Kanan-Kiri */}
      <section className="rounded-xl border border-border-warm bg-surface p-6 lg:col-span-7">
        <h2 className="text-base font-semibold text-ink">
          Pratinjau Layout Slide Teks Kitab (16:9)
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Teks Arab (RTL, font Amiri) berada di kolom kanan dan terjemahan tekstual (LTR) di kolom kiri. Blok panjang otomatis dibagi lintas slide.
        </p>

        <div
          className={`mt-5 aspect-[16/9] w-full overflow-hidden rounded-xl border p-5 transition-colors ${
            project.options.exportTheme === "dark"
              ? "border-[#313834] bg-[#141715] text-[#F5F2EB]"
              : "border-border-warm bg-[#FBF9F4] text-[#1C1917]"
          }`}
        >
          <div
            className={`flex items-center justify-between border-b pb-2 text-[11px] ${
              project.options.exportTheme === "dark"
                ? "border-[#313834] text-[#A8A29E]"
                : "border-[#D6CFC2] text-[#57534E]"
            }`}
          >
            <span className="truncate font-semibold">
              {project.metadata.bookTitle || "Nama Kitab"}
              {project.metadata.chapterOrPages
                ? ` - ${project.metadata.chapterOrPages}`
                : ""}
            </span>
            <span
              className={
                project.options.exportTheme === "dark"
                  ? "text-[#6EE7B7]"
                  : "text-[#14532D]"
              }
            >
              Halaman 1
            </span>
          </div>

          <div className="mt-3 grid h-[82%] grid-cols-2 gap-4">
            {/* Kiri: Terjemahan */}
            <div
              className={`border-r pr-4 text-left ${
                project.options.exportTheme === "dark"
                  ? "border-[#313834]"
                  : "border-[#D6CFC2]"
              }`}
            >
              <span
                className={`block text-[9px] font-bold tracking-widest ${
                  project.options.exportTheme === "dark"
                    ? "text-[#A8A29E]"
                    : "text-[#57534E]"
                }`}
              >
                TERJEMAHAN TEKSTUAL
              </span>
              <p className="mt-2 line-clamp-6 text-xs leading-relaxed sm:text-sm">
                {project.pages.flatMap((p) => p.blocks)[0]?.literal_translation ||
                  "Contoh terjemahan tekstual bahasa Indonesia yang sejajar dengan blok teks Arab di kolom kanan."}
              </p>
            </div>

            {/* Kanan: Arab */}
            <div className="pl-1 text-right" dir="rtl">
              <span
                className={`font-arabic block text-xs font-bold ${
                  project.options.exportTheme === "dark"
                    ? "text-[#6EE7B7]"
                    : "text-[#14532D]"
                }`}
              >
                النص العربي
              </span>
              <p className="font-arabic mt-1.5 line-clamp-4 text-base sm:text-xl">
                {project.pages.flatMap((p) => p.blocks)[0]?.arabic_text ||
                  "بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ، اَلْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِيْنَ"}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
