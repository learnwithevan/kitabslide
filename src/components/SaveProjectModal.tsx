"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface SaveProjectModalProps {
  isOpen: boolean;
  hasImages: boolean;
  includeImages: boolean;
  isSaving: boolean;
  onToggleIncludeImages: (value: boolean) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export function SaveProjectModal({
  isOpen,
  hasImages,
  includeImages,
  isSaving,
  onToggleIncludeImages,
  onConfirm,
  onClose,
}: SaveProjectModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md rounded-xl border border-border-warm bg-surface p-6 shadow-lg"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="save-modal-title" className="text-lg font-semibold text-ink">
              Simpan Proyek (.json)
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Arsipkan seluruh teks, metadata, dan slide pembahasan ke perangkat Anda agar bisa dibuka kembali kapan saja.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-warm text-ink-muted hover:bg-parchment hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 rounded-lg border border-border-warm bg-parchment p-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={includeImages && hasImages}
              disabled={!hasImages}
              onChange={(e) => onToggleIncludeImages(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#14532d]"
            />
            <span className="text-sm leading-relaxed text-ink">
              <span className="font-medium">
                Sertakan gambar scan halaman (ukuran file lebih besar)
              </span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                {hasImages
                  ? "Gambar akan dikompresi agar saat file .json dimuat ulang, panel kiri editor tetap menampilkan scan kitab asli."
                  : "Belum ada gambar scan halaman pada sesi ini."}
              </span>
            </span>
          </label>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-lg border border-border-warm bg-surface px-4 text-sm font-medium text-ink hover:bg-parchment"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSaving}
            className="min-h-[44px] rounded-lg bg-emerald-deep px-5 text-sm font-medium text-white hover:bg-emerald-hover disabled:opacity-60"
          >
            {isSaving ? "Menyiapkan file..." : "Unduh File .json"}
          </button>
        </div>
      </div>
    </div>
  );
}
