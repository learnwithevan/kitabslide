"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  GitMerge,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  SECTION_LABELS,
  type KitabPage,
  type SectionType,
  type TextBlock,
} from "@/types/project";
import { createId } from "@/lib/utils";

interface EditorTabProps {
  pages: KitabPage[];
  activePageNumber: number;
  isRunningOcr: boolean;
  onSelectPage: (pageNumber: number) => void;
  onUpdatePageBlocks: (pageNumber: number, blocks: TextBlock[]) => void;
  onRetryPageOcr: (pageNumber: number) => void;
  onGoToUpload: () => void;
  onGoToDiscussion: () => void;
}

export function EditorTab({
  pages,
  activePageNumber,
  isRunningOcr,
  onSelectPage,
  onUpdatePageBlocks,
  onRetryPageOcr,
  onGoToUpload,
  onGoToDiscussion,
}: EditorTabProps) {
  const [zoom, setZoom] = useState(1);

  if (pages.length === 0) {
    return (
      <section className="rounded-xl border border-border-warm bg-surface p-10 text-center">
        <h2 className="text-lg font-semibold text-ink">Belum Ada Halaman Kitab</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Unggah potongan PDF hasil scan kitab di tab Upload terlebih dahulu untuk mulai memeriksa dan mengedit teks Arab beserta terjemahannya.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 min-h-[44px] rounded-lg bg-emerald-deep px-5 text-sm font-medium text-white hover:bg-emerald-hover"
        >
          Ke Tab Upload & Scan
        </button>
      </section>
    );
  }

  const pageIndex = Math.max(
    0,
    pages.findIndex((p) => p.pageNumber === activePageNumber)
  );
  const activePage = pages[pageIndex];

  const handleUpdateBlock = (blockId: string, patch: Partial<TextBlock>) => {
    const next = activePage.blocks.map((b) =>
      b.id === blockId ? { ...b, ...patch } : b
    );
    onUpdatePageBlocks(activePage.pageNumber, next);
  };

  const handleAddBlock = () => {
    const next: TextBlock[] = [
      ...activePage.blocks,
      {
        id: createId(),
        arabic_text: "",
        literal_translation: "",
        section_type: "matan",
      },
    ];
    onUpdatePageBlocks(activePage.pageNumber, next);
  };

  const handleDeleteBlock = (blockId: string) => {
    const next = activePage.blocks.filter((b) => b.id !== blockId);
    onUpdatePageBlocks(activePage.pageNumber, next);
  };

  const handleMoveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activePage.blocks.length) return;
    const next = [...activePage.blocks];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onUpdatePageBlocks(activePage.pageNumber, next);
  };

  const handleMergeWithNext = (index: number) => {
    if (index >= activePage.blocks.length - 1) return;
    const current = activePage.blocks[index];
    const following = activePage.blocks[index + 1];
    const merged: TextBlock = {
      ...current,
      arabic_text: [current.arabic_text.trim(), following.arabic_text.trim()]
        .filter(Boolean)
        .join(" "),
      literal_translation: [
        current.literal_translation.trim(),
        following.literal_translation.trim(),
      ]
        .filter(Boolean)
        .join(" "),
    };
    const next = [...activePage.blocks];
    next.splice(index, 2, merged);
    onUpdatePageBlocks(activePage.pageNumber, next);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar navigasi halaman */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-warm bg-surface px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectPage(pages[Math.max(0, pageIndex - 1)].pageNumber)}
            disabled={pageIndex === 0}
            aria-label="Halaman sebelumnya"
            className="inline-flex min-h-[40px] w-10 items-center justify-center rounded-lg border border-border-warm text-ink hover:bg-parchment disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <label htmlFor="editor-page-select" className="sr-only">
            Pilih halaman kitab
          </label>
          <select
            id="editor-page-select"
            value={activePage.pageNumber}
            onChange={(e) => onSelectPage(Number(e.target.value))}
            className="min-h-[40px] rounded-lg border border-border-warm bg-parchment/50 px-3 text-sm font-medium text-ink"
          >
            {pages.map((p) => (
              <option key={p.pageNumber} value={p.pageNumber}>
                Halaman {p.pageNumber} ({p.blocks.length} blok)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              onSelectPage(pages[Math.min(pages.length - 1, pageIndex + 1)].pageNumber)
            }
            disabled={pageIndex === pages.length - 1}
            aria-label="Halaman berikutnya"
            className="inline-flex min-h-[40px] w-10 items-center justify-center rounded-lg border border-border-warm text-ink hover:bg-parchment disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          {activePage.modelUsed && (
            <span className="ml-2 hidden rounded-md border border-border-warm bg-parchment px-2.5 py-1 text-xs text-ink-muted sm:inline-block">
              Model: {activePage.modelUsed}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRetryPageOcr(activePage.pageNumber)}
            disabled={isRunningOcr || !activePage.imageDataUrl}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border-warm bg-surface px-3 text-xs font-medium text-ink hover:bg-parchment disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Proses Ulang Halaman
          </button>

          <button
            type="button"
            onClick={onGoToDiscussion}
            className="min-h-[40px] rounded-lg bg-emerald-deep px-4 text-xs font-medium text-white hover:bg-emerald-hover"
          >
            Lanjut ke Pembahasan
          </button>
        </div>
      </div>

      {/* Penanda jika harakat dilengkapi AI */}
      {activePage.harakatCompleted && (
        <div className="flex items-start gap-2.5 rounded-lg border border-brass/30 bg-brass-soft px-4 py-3 text-sm text-brass">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Halaman ini diproses dengan opsi <strong>lengkapi harakat (tasykil) AI</strong>. Mohon periksa kembali kebenaran bacaan nahwu/sharf terhadap scan asli sebelum diekspor.
          </p>
        </div>
      )}

      {/* Workspace Side-by-Side */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Panel Kiri: Scan Asli */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-border-warm bg-surface lg:col-span-5">
          <div className="flex items-center justify-between border-b border-border-warm px-4 py-2.5">
            <h2 className="text-sm font-semibold text-ink">
              Scan Asli (Hlm. {activePage.pageNumber})
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                aria-label="Perkecil gambar scan"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm text-ink-muted hover:bg-parchment hover:text-ink"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-[44px] text-center text-xs font-medium text-ink-muted">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                aria-label="Perbesar gambar scan"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm text-ink-muted hover:bg-parchment hover:text-ink"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-[72vh] overflow-auto bg-[#F0ECE3] p-4">
            {activePage.imageDataUrl ? (
              <div
                style={{ width: `${Math.round(zoom * 100)}%` }}
                className="mx-auto transition-[width]"
              >
                <img
                  src={activePage.imageDataUrl}
                  alt={`Scan kitab asli halaman ${activePage.pageNumber}`}
                  width={activePage.width ?? 800}
                  height={activePage.height ?? 1100}
                  className="h-auto w-full rounded border border-border-warm bg-white shadow-sm"
                />
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border-warm bg-surface p-6 text-center text-sm text-ink-muted">
                Gambar scan tidak tersedia (file proyek dimuat tanpa gambar scan).
              </div>
            )}
          </div>
        </section>

        {/* Panel Kanan: Blok Teks Arab + Terjemahan */}
        <section className="flex flex-col rounded-xl border border-border-warm bg-surface lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border-warm px-4 py-2.5">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Blok Teks & Terjemahan ({activePage.blocks.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={handleAddBlock}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-deep px-3 text-xs font-medium text-emerald-deep hover:bg-emerald-soft"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Tambah Blok
            </button>
          </div>

          <div className="max-h-[72vh] space-y-4 overflow-y-auto p-4">
            {activePage.ocrStatus === "processing" && (
              <div className="flex items-center gap-3 rounded-lg border border-emerald-deep/20 bg-emerald-soft p-4 text-sm text-emerald-deep">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Sedang membaca gambar dan menyusun terjemahan literal untuk halaman ini...
              </div>
            )}

            {activePage.ocrStatus === "error" && activePage.ocrError && (
              <div
                role="alert"
                className="rounded-lg border border-danger/30 bg-danger-soft p-4 text-sm text-danger"
              >
                {activePage.ocrError}
              </div>
            )}

            {activePage.blocks.length === 0 && activePage.ocrStatus !== "processing" && (
              <div className="rounded-lg border border-dashed border-border-warm bg-parchment/50 p-8 text-center">
                <p className="text-sm text-ink-muted">
                  Belum ada blok teks untuk halaman ini. Jalankan OCR dari tab Upload atau tambah blok secara manual.
                </p>
                <button
                  type="button"
                  onClick={handleAddBlock}
                  className="mt-4 min-h-[40px] rounded-lg border border-border-warm bg-surface px-4 text-xs font-medium text-ink hover:bg-parchment"
                >
                  Tambah Blok Manual
                </button>
              </div>
            )}

            {activePage.blocks.map((block, index) => (
              <article
                key={block.id}
                className="rounded-xl border border-border-warm bg-parchment/40 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ink-muted">
                      Blok #{index + 1}
                    </span>
                    <label htmlFor={`section-${block.id}`} className="sr-only">
                      Jenis blok #{index + 1}
                    </label>
                    <select
                      id={`section-${block.id}`}
                      value={block.section_type}
                      onChange={(e) =>
                        handleUpdateBlock(block.id, {
                          section_type: e.target.value as SectionType,
                        })
                      }
                      className="min-h-[34px] rounded-md border border-border-warm bg-surface px-2.5 text-xs font-medium text-ink"
                    >
                      {(Object.keys(SECTION_LABELS) as SectionType[]).map((key) => (
                        <option key={key} value={key}>
                          {SECTION_LABELS[key]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveBlock(index, -1)}
                      disabled={index === 0}
                      aria-label={`Pindah blok ${index + 1} ke atas`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm bg-surface text-ink-muted hover:bg-parchment hover:text-ink disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveBlock(index, 1)}
                      disabled={index === activePage.blocks.length - 1}
                      aria-label={`Pindah blok ${index + 1} ke bawah`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm bg-surface text-ink-muted hover:bg-parchment hover:text-ink disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    {index < activePage.blocks.length - 1 && (
                      <button
                        type="button"
                        onClick={() => handleMergeWithNext(index)}
                        title="Gabung dengan blok berikutnya"
                        aria-label={`Gabung blok ${index + 1} dengan blok berikutnya`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm bg-surface text-ink-muted hover:bg-parchment hover:text-ink"
                      >
                        <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteBlock(block.id)}
                      aria-label={`Hapus blok ${index + 1}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm bg-surface text-ink-muted hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={`arabic-${block.id}`}
                      className="mb-1 block text-xs font-medium text-ink-muted"
                    >
                      Teks Arab (RTL)
                    </label>
                    <textarea
                      id={`arabic-${block.id}`}
                      dir="rtl"
                      rows={3}
                      value={block.arabic_text}
                      onChange={(e) =>
                        handleUpdateBlock(block.id, { arabic_text: e.target.value })
                      }
                      className="font-arabic w-full resize-y rounded-lg border border-border-warm bg-surface px-3.5 py-2.5 text-xl text-ink"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`trans-${block.id}`}
                      className="mb-1 block text-xs font-medium text-ink-muted"
                    >
                      Terjemahan Tekstual (LTR)
                    </label>
                    <textarea
                      id={`trans-${block.id}`}
                      dir="ltr"
                      rows={3}
                      value={block.literal_translation}
                      onChange={(e) =>
                        handleUpdateBlock(block.id, {
                          literal_translation: e.target.value,
                        })
                      }
                      className="w-full resize-y rounded-lg border border-border-warm bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
