"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen, RotateCcw, Save } from "lucide-react";
import {
  createEmptyProject,
  type DiscussionSlide,
  type ExportTheme,
  type KitabSlideProject,
  type SessionMetadata,
  type TextBlock,
  type WorkspaceTab,
} from "@/types/project";
import {
  clearProjectFromIndexedDB,
  loadProjectFromIndexedDB,
  parseProjectJson,
  saveProjectToIndexedDB,
} from "@/lib/storage";
import { compressDataUrlForExport, renderPdfToPages } from "@/lib/pdf";
import { buildProjectFilename, splitDataUrl } from "@/lib/utils";
import { UploadTab } from "@/components/UploadTab";
import { EditorTab } from "@/components/EditorTab";
import { DiscussionTab } from "@/components/DiscussionTab";
import { ExportTab } from "@/components/ExportTab";
import { SaveProjectModal } from "@/components/SaveProjectModal";

const TABS: { id: WorkspaceTab; label: string }[] = [
  { id: "upload", label: "1. Upload & Scan" },
  { id: "editor", label: "2. Editor Side-by-Side" },
  { id: "discussion", label: "3. Pembahasan" },
  { id: "export", label: "4. Ekspor .pptx" },
];

export function KitabSlideApp() {
  const [project, setProject] = useState<KitabSlideProject>(() => createEmptyProject());
  const [isHydrated, setIsHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("upload");
  const [activePageNumber, setActivePageNumber] = useState(1);

  const [isRenderingPdf, setIsRenderingPdf] = useState(false);
  const [renderProgress, setRenderProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const [isRunningOcr, setIsRunningOcr] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<{ current: number; total: number } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [includeImagesInJson, setIncludeImagesInJson] = useState(false);
  const [isSavingJson, setIsSavingJson] = useState(false);

  const abortOcrRef = useRef(false);
  const loadJsonInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);

  // Pulihkan sesi terakhir dari IndexedDB saat mount
  useEffect(() => {
    let cancelled = false;
    loadProjectFromIndexedDB()
      .then((saved) => {
        if (cancelled) return;
        if (saved) {
          setProject(saved);
          if (saved.pages.length > 0) {
            setActivePageNumber(saved.pages[0].pageNumber);
          }
        }
      })
      .catch(() => {
        // Biarkan memakai state kosong jika IndexedDB tidak tersedia
      })
      .finally(() => {
        if (!cancelled) setIsHydrated(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save ke IndexedDB dengan debounce singkat
  useEffect(() => {
    if (!isHydrated) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveProjectToIndexedDB(project).catch(() => {
        // Hindari ganggu alur pengguna jika kuota penyimpanan browser penuh
      });
    }, 350);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [project, isHydrated]);

  const showNotice = useCallback((message: string) => {
    setStatusNotice(message);
    window.setTimeout(() => {
      setStatusNotice((current) => (current === message ? null : current));
    }, 4000);
  }, []);

  const handleMetadataChange = (metadata: SessionMetadata) => {
    setProject((prev) => ({ ...prev, metadata }));
  };

  const handleCompleteHarakatChange = (completeHarakat: boolean) => {
    setProject((prev) => ({
      ...prev,
      options: { ...prev.options, completeHarakat },
    }));
  };

  const handleThemeChange = (exportTheme: ExportTheme) => {
    setProject((prev) => ({
      ...prev,
      options: { ...prev.options, exportTheme },
    }));
  };

  const handlePdfSelected = async (file: File) => {
    setUploadError(null);
    setIsRenderingPdf(true);
    setRenderProgress({ current: 0, total: 1 });
    try {
      const renderedPages = await renderPdfToPages(file, {
        scale: 2.0,
        jpegQuality: 0.85,
        onProgress: (current, total) => setRenderProgress({ current, total }),
      });

      setProject((prev) => ({
        ...prev,
        pages: renderedPages,
      }));
      if (renderedPages.length > 0) {
        setActivePageNumber(renderedPages[0].pageNumber);
      }
      showNotice(`${renderedPages.length} halaman PDF berhasil dirender.`);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Gagal membaca atau merender file PDF."
      );
    } finally {
      setIsRenderingPdf(false);
      setRenderProgress(null);
    }
  };

  const processSinglePageOcr = async (
    pageNumber: number,
    imageDataUrl: string,
    completeHarakat: boolean
  ) => {
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.pageNumber === pageNumber
          ? { ...p, ocrStatus: "processing", ocrError: undefined }
          : p
      ),
    }));

    try {
      const { mimeType, base64 } = splitDataUrl(imageDataUrl);
      const response = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          pageNumber,
          completeHarakat,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Gagal OCR halaman ${pageNumber}.`);
      }

      setProject((prev) => ({
        ...prev,
        pages: prev.pages.map((p) =>
          p.pageNumber === pageNumber
            ? {
                ...p,
                ocrStatus: "done",
                ocrError: undefined,
                harakatCompleted: Boolean(data.harakat_completed),
                modelUsed: typeof data.model_used === "string" ? data.model_used : undefined,
                blocks: Array.isArray(data.blocks) ? data.blocks : [],
              }
            : p
        ),
      }));
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : `Gagal memproses halaman ${pageNumber}.`;
      setProject((prev) => ({
        ...prev,
        pages: prev.pages.map((p) =>
          p.pageNumber === pageNumber
            ? { ...p, ocrStatus: "error", ocrError: message }
            : p
        ),
      }));
      return false;
    }
  };

  const handleStartOcrAll = async () => {
    setUploadError(null);
    const hasPending = project.pages.some((p) => p.ocrStatus !== "done");
    const targets = project.pages.filter((p) =>
      hasPending ? p.ocrStatus !== "done" : true
    );
    const targetsWithImage = targets.filter((p) => Boolean(p.imageDataUrl));

    if (targetsWithImage.length === 0) {
      setUploadError("Tidak ada gambar scan halaman yang dapat diproses OCR.");
      return;
    }

    abortOcrRef.current = false;
    setIsRunningOcr(true);
    setOcrProgress({ current: 0, total: targetsWithImage.length });

    let completed = 0;
    for (const page of targetsWithImage) {
      if (abortOcrRef.current) break;
      await processSinglePageOcr(
        page.pageNumber,
        page.imageDataUrl!,
        project.options.completeHarakat
      );
      completed += 1;
      setOcrProgress({ current: completed, total: targetsWithImage.length });
    }

    setIsRunningOcr(false);
    setOcrProgress(null);
    if (!abortOcrRef.current) {
      showNotice(`Proses OCR selesai untuk ${completed} halaman.`);
    } else {
      showNotice("Antrean OCR dihentikan.");
    }
  };

  const handleStopOcr = () => {
    abortOcrRef.current = true;
  };

  const handleRetryPageOcr = async (pageNumber: number) => {
    const target = project.pages.find((p) => p.pageNumber === pageNumber);
    if (!target || !target.imageDataUrl) {
      setUploadError("Gambar scan halaman tidak tersedia untuk diproses ulang.");
      return;
    }
    setUploadError(null);
    setIsRunningOcr(true);
    await processSinglePageOcr(
      pageNumber,
      target.imageDataUrl,
      project.options.completeHarakat
    );
    setIsRunningOcr(false);
  };

  const handleRemovePage = (pageNumber: number) => {
    setProject((prev) => {
      const filtered = prev.pages.filter((p) => p.pageNumber !== pageNumber);
      if (activePageNumber === pageNumber && filtered.length > 0) {
        setActivePageNumber(filtered[0].pageNumber);
      }
      return { ...prev, pages: filtered };
    });
  };

  const handleUpdatePageBlocks = (pageNumber: number, blocks: TextBlock[]) => {
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.pageNumber === pageNumber ? { ...p, blocks } : p
      ),
    }));
  };

  const handleUpdateDiscussionSlides = (
    discussionSlides: DiscussionSlide[],
    modelUsed?: string
  ) => {
    setProject((prev) => ({
      ...prev,
      discussionSlides,
      discussionModelUsed: modelUsed ?? prev.discussionModelUsed,
    }));
  };

  const handleConfirmSaveJson = async () => {
    setIsSavingJson(true);
    try {
      const exportPages = await Promise.all(
        project.pages.map(async (p) => {
          if (includeImagesInJson && p.imageDataUrl) {
            const compressed = await compressDataUrlForExport(p.imageDataUrl);
            return { ...p, imageDataUrl: compressed };
          }
          const { imageDataUrl: _omit, ...rest } = p;
          return rest;
        })
      );

      const payload: KitabSlideProject = {
        ...project,
        pages: exportPages,
        updatedAt: new Date().toISOString(),
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildProjectFilename(
        project.metadata.bookTitle,
        project.metadata.chapterOrPages,
        project.metadata.date,
        "json"
      );
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setIsSaveModalOpen(false);
      showNotice("Proyek berhasil disimpan ke file .json.");
    } catch {
      setUploadError("Gagal menyimpan file proyek .json.");
    } finally {
      setIsSavingJson(false);
    }
  };

  const handleLoadJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      const loaded = parseProjectJson(text);
      setProject(loaded);
      if (loaded.pages.length > 0) {
        setActivePageNumber(loaded.pages[0].pageNumber);
      }
      setUploadError(null);
      showNotice("Proyek .json berhasil dimuat.");
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Gagal memuat file proyek .json."
      );
    }
  };

  const handleResetSession = async () => {
    const confirmed = window.confirm(
      "Mulai sesi baru? Seluruh halaman dan teks yang belum disimpan ke file .json akan dihapus."
    );
    if (!confirmed) return;
    await clearProjectFromIndexedDB().catch(() => {});
    setProject(createEmptyProject());
    setActivePageNumber(1);
    setActiveTab("upload");
    setUploadError(null);
    showNotice("Sesi baru siap dimulai.");
  };

  const hasImages = project.pages.some((p) => Boolean(p.imageDataUrl));

  return (
    <div className="min-h-screen bg-parchment text-ink">
      {/* Header Utama */}
      <header className="sticky top-0 z-30 border-b border-border-warm bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-emerald-deep">
              KitabSlide
            </h1>
            <span className="hidden text-xs font-medium text-ink-muted sm:inline">
              PDF Kitab Arab ke Slide Mengajar
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={loadJsonInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleLoadJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => loadJsonInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border-warm bg-surface px-3 text-xs font-medium text-ink hover:bg-parchment"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Muat .json
            </button>
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border-warm bg-surface px-3 text-xs font-medium text-ink hover:bg-parchment"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              Simpan .json
            </button>
            <button
              type="button"
              onClick={handleResetSession}
              aria-label="Mulai sesi baru"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border-warm bg-surface px-3 text-xs font-medium text-ink-muted hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sesi Baru</span>
            </button>
          </div>
        </div>

        {/* Navigasi Tab Langkah Kerja */}
        <nav
          aria-label="Tahapan kerja KitabSlide"
          className="mx-auto max-w-7xl overflow-x-auto px-4 sm:px-6"
        >
          <div className="flex gap-1 border-t border-border-warm/60 py-1.5">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`min-h-[40px] shrink-0 rounded-lg px-4 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-emerald-deep text-white"
                      : "text-ink-muted hover:bg-parchment hover:text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Notifikasi Status */}
      {statusNotice && (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <div
            role="status"
            className="rounded-lg border border-emerald-deep/25 bg-emerald-soft px-4 py-2.5 text-sm font-medium text-emerald-deep"
          >
            {statusNotice}
          </div>
        </div>
      )}

      {/* Konten Utama */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {!isHydrated ? (
          <div className="rounded-xl border border-border-warm bg-surface p-8 text-center text-sm text-ink-muted">
            Memulihkan sesi terakhir dari browser...
          </div>
        ) : (
          <>
            {activeTab === "upload" && (
              <UploadTab
                metadata={project.metadata}
                pages={project.pages}
                completeHarakat={project.options.completeHarakat}
                isRenderingPdf={isRenderingPdf}
                renderProgress={renderProgress}
                isRunningOcr={isRunningOcr}
                ocrProgress={ocrProgress}
                uploadError={uploadError}
                onMetadataChange={handleMetadataChange}
                onCompleteHarakatChange={handleCompleteHarakatChange}
                onPdfSelected={handlePdfSelected}
                onRemovePage={handleRemovePage}
                onStartOcrAll={handleStartOcrAll}
                onStopOcr={handleStopOcr}
                onRetryPageOcr={handleRetryPageOcr}
                onGoToEditor={(pageNumber) => {
                  if (pageNumber) setActivePageNumber(pageNumber);
                  setActiveTab("editor");
                }}
              />
            )}

            {activeTab === "editor" && (
              <EditorTab
                pages={project.pages}
                activePageNumber={activePageNumber}
                isRunningOcr={isRunningOcr}
                onSelectPage={setActivePageNumber}
                onUpdatePageBlocks={handleUpdatePageBlocks}
                onRetryPageOcr={handleRetryPageOcr}
                onGoToUpload={() => setActiveTab("upload")}
                onGoToDiscussion={() => setActiveTab("discussion")}
              />
            )}

            {activeTab === "discussion" && (
              <DiscussionTab
                metadata={project.metadata}
                pages={project.pages}
                discussionSlides={project.discussionSlides}
                discussionModelUsed={project.discussionModelUsed}
                onUpdateSlides={handleUpdateDiscussionSlides}
                onGoToExport={() => setActiveTab("export")}
              />
            )}

            {activeTab === "export" && (
              <ExportTab project={project} onThemeChange={handleThemeChange} />
            )}
          </>
        )}
      </main>

      <footer className="mx-auto max-w-7xl border-t border-border-warm px-4 py-5 text-xs text-ink-muted sm:px-6">
        Sesi disimpan otomatis di browser (IndexedDB). Tidak ada database eksternal yang digunakan.
      </footer>

      <SaveProjectModal
        isOpen={isSaveModalOpen}
        hasImages={hasImages}
        includeImages={includeImagesInJson}
        isSaving={isSavingJson}
        onToggleIncludeImages={setIncludeImagesInJson}
        onConfirm={handleConfirmSaveJson}
        onClose={() => setIsSaveModalOpen(false)}
      />
    </div>
  );
}
