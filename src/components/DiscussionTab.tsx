"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  BookOpenText,
  Trash2,
} from "lucide-react";
import {
  DISCUSSION_CATEGORY_LABELS,
  type DiscussionCategory,
  type DiscussionSlide,
  type KitabPage,
  type SessionMetadata,
} from "@/types/project";
import { createId } from "@/lib/utils";

interface DiscussionTabProps {
  metadata: SessionMetadata;
  pages: KitabPage[];
  discussionSlides: DiscussionSlide[];
  discussionModelUsed?: string;
  onUpdateSlides: (slides: DiscussionSlide[], modelUsed?: string) => void;
  onGoToExport: () => void;
}

const ALL_CATEGORIES: DiscussionCategory[] = [
  "summary",
  "modern_context",
  "theory",
  "case_study",
  "reflection",
];

export function DiscussionTab({
  metadata,
  pages,
  discussionSlides,
  discussionModelUsed,
  onUpdateSlides,
  onGoToExport,
}: DiscussionTabProps) {
  const allBlocks = useMemo(
    () =>
      pages.flatMap((p) =>
        p.blocks.map((b) => ({ ...b, pageNumber: p.pageNumber }))
      ),
    [pages]
  );

  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>(() =>
    allBlocks.map((b) => b.id)
  );
  const [selectedCategories, setSelectedCategories] = useState<DiscussionCategory[]>(
    ALL_CATEGORIES
  );
  const [topicNote, setTopicNote] = useState("");
  const [slideCountMode, setSlideCountMode] = useState<"auto" | "custom">("auto");
  const [customSlideCount, setCustomSlideCount] = useState(5);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleBlock = (id: string) => {
    setSelectedBlockIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleCategory = (cat: DiscussionCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const handleGenerate = async () => {
    setError(null);
    const chosenBlocks = allBlocks.filter((b) => selectedBlockIds.includes(b.id));
    if (chosenBlocks.length === 0 && !topicNote.trim()) {
      setError("Pilih minimal satu blok teks rujukan atau isi catatan fokus topik pembahasan.");
      return;
    }

    if (selectedCategories.length === 0) {
      setError("Pilih minimal satu komponen pembahasan.");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch("/api/discussion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metadata,
          blocks: chosenBlocks.map(({ pageNumber: _page, ...rest }) => rest),
          topicNote,
          categories: selectedCategories,
          slideCountMode,
          customSlideCount: slideCountMode === "custom" ? customSlideCount : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Gagal menyusun slide pembahasan.");
      }

      onUpdateSlides(data.slides ?? [], data.model_used);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memanggil API pembahasan."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddManualSlide = () => {
    onUpdateSlides([
      ...discussionSlides,
      {
        id: createId(),
        category: "modern_context",
        title: "Judul Pembahasan Baru",
        bullets: ["Poin utama pembahasan"],
        key_takeaway: "",
        source_block_ids: [],
      },
    ]);
  };

  const handleUpdateSlide = (id: string, patch: Partial<DiscussionSlide>) => {
    onUpdateSlides(
      discussionSlides.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      discussionModelUsed
    );
  };

  const handleDeleteSlide = (id: string) => {
    onUpdateSlides(
      discussionSlides.filter((s) => s.id !== id),
      discussionModelUsed
    );
  };

  const handleMoveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= discussionSlides.length) return;
    const next = [...discussionSlides];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onUpdateSlides(next, discussionModelUsed);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Panel Kiri: Konfigurasi Generator */}
      <section className="space-y-5 rounded-xl border border-border-warm bg-surface p-6 lg:col-span-5">
        <div>
          <h2 className="text-base font-semibold text-ink">
            Susun Slide Pembahasan
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Pilih komponen materi yang dibutuhkan untuk kelas santri mahasiswa. Jumlah slide tidak dibatasi tiga.
          </p>
        </div>

        {/* Komponen Pembahasan */}
        <div>
          <span className="block text-sm font-medium text-ink">
            Komponen Materi
          </span>
          <div className="mt-2.5 space-y-2">
            {ALL_CATEGORIES.map((cat) => (
              <label
                key={cat}
                className="flex items-center gap-3 rounded-lg border border-border-warm bg-parchment/50 px-3.5 py-2.5 text-sm text-ink"
              >
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat)}
                  onChange={() => toggleCategory(cat)}
                  className="h-4 w-4 accent-[#14532d]"
                />
                <span>{DISCUSSION_CATEGORY_LABELS[cat]}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Jumlah Slide */}
        <div>
          <span className="block text-sm font-medium text-ink">
            Target Jumlah Slide
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-ink">
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="slide-count-mode"
                checked={slideCountMode === "auto"}
                onChange={() => setSlideCountMode("auto")}
                className="h-4 w-4 accent-[#14532d]"
              />
              <span>Otomatis (sesuai kedalaman)</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="slide-count-mode"
                checked={slideCountMode === "custom"}
                onChange={() => setSlideCountMode("custom")}
                className="h-4 w-4 accent-[#14532d]"
              />
              <span>Tentukan</span>
            </label>
          </div>
          {slideCountMode === "custom" && (
            <div className="mt-2 flex items-center gap-2">
              <label htmlFor="custom-slide-count" className="text-xs text-ink-muted">
                Perkiraan jumlah slide:
              </label>
              <input
                id="custom-slide-count"
                type="number"
                min={1}
                max={12}
                value={customSlideCount}
                onChange={(e) => setCustomSlideCount(Number(e.target.value) || 5)}
                className="min-h-[38px] w-20 rounded-lg border border-border-warm bg-parchment/50 px-3 text-sm text-ink"
              />
            </div>
          )}
        </div>

        {/* Catatan Topik */}
        <div>
          <label htmlFor="topic-note" className="block text-sm font-medium text-ink">
            Fokus / Catatan Topik <span className="font-normal text-ink-muted">(opsional)</span>
          </label>
          <textarea
            id="topic-note"
            rows={3}
            value={topicNote}
            onChange={(e) => setTopicNote(e.target.value)}
            placeholder="Contoh: Kaitkan dengan etika akademik mahasiswa dan adab bermedia sosial."
            className="mt-1.5 w-full rounded-lg border border-border-warm bg-parchment/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70"
          />
        </div>

        {/* Pemilihan Blok Rujukan */}
        <div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-ink">
              Blok Rujukan ({selectedBlockIds.length}/{allBlocks.length})
            </span>
            {allBlocks.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedBlockIds(allBlocks.map((b) => b.id))}
                  className="font-medium text-emerald-deep hover:underline"
                >
                  Pilih semua
                </button>
                <span className="text-border-warm">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedBlockIds([])}
                  className="text-ink-muted hover:underline"
                >
                  Kosongkan
                </button>
              </div>
            )}
          </div>

          {allBlocks.length === 0 ? (
            <p className="mt-2 rounded-lg border border-dashed border-border-warm bg-parchment/50 p-3 text-xs text-ink-muted">
              Belum ada blok teks kitab. Anda tetap bisa menyusun slide pembahasan menggunakan kolom catatan topik di atas.
            </p>
          ) : (
            <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border-warm bg-parchment/30 p-2">
              {allBlocks.map((block, idx) => (
                <label
                  key={block.id}
                  className="flex items-start gap-2.5 rounded-md p-2 text-xs hover:bg-surface"
                >
                  <input
                    type="checkbox"
                    checked={selectedBlockIds.includes(block.id)}
                    onChange={() => toggleBlock(block.id)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#14532d]"
                  />
                  <span className="min-w-0 flex-1 text-ink">
                    <span className="font-medium text-ink-muted">
                      Hlm. {block.pageNumber} · Blok #{idx + 1}
                    </span>
                    <span className="mt-0.5 block truncate">
                      {block.literal_translation || block.arabic_text || "(kosong)"}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft p-3 text-xs text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-deep px-5 text-sm font-medium text-white hover:bg-emerald-hover disabled:opacity-60"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Menyusun Slide Pembahasan...
            </>
          ) : (
            <>
              <BookOpenText className="h-4 w-4" aria-hidden="true" />
              Buat Slide Pembahasan
            </>
          )}
        </button>
      </section>

      {/* Panel Kanan: Daftar & Editor Slide Pembahasan */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-warm bg-surface px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Daftar Slide Pembahasan ({discussionSlides.length})
            </h2>
            {discussionModelUsed && (
              <p className="text-xs text-ink-muted">
                Dibuat dengan model: {discussionModelUsed}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddManualSlide}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border-warm bg-surface px-3.5 text-xs font-medium text-ink hover:bg-parchment"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Tambah Slide Manual
            </button>
            <button
              type="button"
              onClick={onGoToExport}
              className="min-h-[40px] rounded-lg bg-emerald-deep px-4 text-xs font-medium text-white hover:bg-emerald-hover"
            >
              Lanjut ke Ekspor .pptx
            </button>
          </div>
        </div>

        {discussionSlides.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-warm bg-surface p-10 text-center">
            <p className="text-sm text-ink-muted">
              Belum ada slide pembahasan. Klik <strong>Buat Slide Pembahasan</strong> di panel kiri atau tambah slide secara manual.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {discussionSlides.map((slide, index) => (
              <article
                key={slide.id}
                className="rounded-xl border border-border-warm bg-surface p-5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ink-muted">
                      Slide #{index + 1}
                    </span>
                    <label htmlFor={`cat-${slide.id}`} className="sr-only">
                      Kategori slide pembahasan {index + 1}
                    </label>
                    <select
                      id={`cat-${slide.id}`}
                      value={slide.category}
                      onChange={(e) =>
                        handleUpdateSlide(slide.id, {
                          category: e.target.value as DiscussionCategory,
                        })
                      }
                      className="min-h-[34px] rounded-md border border-border-warm bg-parchment px-2.5 text-xs font-medium text-ink"
                    >
                      {ALL_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {DISCUSSION_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(index, -1)}
                      disabled={index === 0}
                      aria-label={`Pindah slide ${index + 1} ke atas`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm text-ink-muted hover:bg-parchment hover:text-ink disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(index, 1)}
                      disabled={index === discussionSlides.length - 1}
                      aria-label={`Pindah slide ${index + 1} ke bawah`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm text-ink-muted hover:bg-parchment hover:text-ink disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlide(slide.id)}
                      aria-label={`Hapus slide ${index + 1}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-border-warm text-ink-muted hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={`title-${slide.id}`}
                      className="mb-1 block text-xs font-medium text-ink-muted"
                    >
                      Judul Slide
                    </label>
                    <input
                      id={`title-${slide.id}`}
                      type="text"
                      value={slide.title}
                      onChange={(e) =>
                        handleUpdateSlide(slide.id, { title: e.target.value })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-border-warm bg-parchment/40 px-3 text-sm font-semibold text-ink"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`bullets-${slide.id}`}
                      className="mb-1 block text-xs font-medium text-ink-muted"
                    >
                      Poin Pembahasan (satu baris per poin)
                    </label>
                    <textarea
                      id={`bullets-${slide.id}`}
                      rows={4}
                      value={slide.bullets.join("\n")}
                      onChange={(e) =>
                        handleUpdateSlide(slide.id, {
                          bullets: e.target.value.split("\n"),
                        })
                      }
                      className="w-full resize-y rounded-lg border border-border-warm bg-parchment/40 px-3 py-2 text-sm leading-relaxed text-ink"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`takeaway-${slide.id}`}
                      className="mb-1 block text-xs font-medium text-ink-muted"
                    >
                      Intisari / Pertanyaan Pemantik (opsional)
                    </label>
                    <input
                      id={`takeaway-${slide.id}`}
                      type="text"
                      value={slide.key_takeaway ?? ""}
                      onChange={(e) =>
                        handleUpdateSlide(slide.id, { key_takeaway: e.target.value })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-border-warm bg-parchment/40 px-3 text-sm text-ink"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
