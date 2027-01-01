import { KitabSlideProject, createEmptyProject } from "@/types/project";

const DB_NAME = "kitabslide_db";
const DB_VERSION = 1;
const STORE_NAME = "projects";
const CURRENT_KEY = "current_session";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB tidak tersedia di browser ini."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Gagal membuka IndexedDB."));
  });
}

export async function saveProjectToIndexedDB(project: KitabSlideProject): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put(
      {
        ...project,
        updatedAt: new Date().toISOString(),
      },
      CURRENT_KEY
    );
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal menyimpan sesi ke IndexedDB."));
    };
  });
}

export async function loadProjectFromIndexedDB(): Promise<KitabSlideProject | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(CURRENT_KEY);

    request.onsuccess = () => {
      db.close();
      const result = request.result;
      if (isValidProject(result)) {
        resolve(result);
      } else {
        resolve(null);
      }
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error("Gagal memuat sesi dari IndexedDB."));
    };
  });
}

export async function clearProjectFromIndexedDB(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.delete(CURRENT_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal menghapus sesi dari IndexedDB."));
    };
  });
}

export function isValidProject(value: unknown): value is KitabSlideProject {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<KitabSlideProject>;
  return (
    candidate.schemaVersion === 1 &&
    typeof candidate.metadata === "object" &&
    candidate.metadata !== null &&
    Array.isArray(candidate.pages) &&
    Array.isArray(candidate.discussionSlides)
  );
}

export function parseProjectJson(rawText: string): KitabSlideProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("File JSON tidak valid atau rusak.");
  }

  if (!isValidProject(parsed)) {
    throw new Error("Struktur file proyek KitabSlide tidak sesuai (schemaVersion harus 1).");
  }

  const base = createEmptyProject();
  return {
    schemaVersion: 1,
    metadata: {
      bookTitle: String(parsed.metadata.bookTitle ?? ""),
      chapterOrPages: String(parsed.metadata.chapterOrPages ?? ""),
      date: String(parsed.metadata.date ?? base.metadata.date),
      teacherName: parsed.metadata.teacherName ? String(parsed.metadata.teacherName) : "",
    },
    options: {
      completeHarakat: Boolean(parsed.options?.completeHarakat),
      exportTheme: parsed.options?.exportTheme === "dark" ? "dark" : "light",
    },
    pages: parsed.pages.map((p, idx) => ({
      pageNumber: typeof p.pageNumber === "number" ? p.pageNumber : idx + 1,
      imageDataUrl: typeof p.imageDataUrl === "string" ? p.imageDataUrl : undefined,
      width: typeof p.width === "number" ? p.width : undefined,
      height: typeof p.height === "number" ? p.height : undefined,
      ocrStatus:
        p.ocrStatus === "done" || p.ocrStatus === "error" || p.ocrStatus === "processing"
          ? p.ocrStatus
          : "idle",
      ocrError: typeof p.ocrError === "string" ? p.ocrError : undefined,
      harakatCompleted: Boolean(p.harakatCompleted),
      modelUsed: typeof p.modelUsed === "string" ? p.modelUsed : undefined,
      blocks: Array.isArray(p.blocks)
        ? p.blocks.map((b) => ({
            id: typeof b.id === "string" && b.id ? b.id : crypto.randomUUID(),
            arabic_text: String(b.arabic_text ?? ""),
            literal_translation: String(b.literal_translation ?? ""),
            section_type:
              b.section_type === "heading" ||
              b.section_type === "quote" ||
              b.section_type === "note"
                ? b.section_type
                : "matan",
          }))
        : [],
    })),
    discussionSlides: parsed.discussionSlides.map((s) => ({
      id: typeof s.id === "string" && s.id ? s.id : crypto.randomUUID(),
      category:
        s.category === "summary" ||
        s.category === "modern_context" ||
        s.category === "theory" ||
        s.category === "case_study" ||
        s.category === "reflection"
          ? s.category
          : "modern_context",
      title: String(s.title ?? ""),
      bullets: Array.isArray(s.bullets) ? s.bullets.map((item) => String(item)) : [],
      key_takeaway: typeof s.key_takeaway === "string" ? s.key_takeaway : "",
      source_block_ids: Array.isArray(s.source_block_ids)
        ? s.source_block_ids.map((id) => String(id))
        : [],
    })),
    discussionModelUsed:
      typeof parsed.discussionModelUsed === "string" ? parsed.discussionModelUsed : undefined,
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
  };
}
