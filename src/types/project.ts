export type SectionType = "heading" | "matan" | "quote" | "note";

export type DiscussionCategory =
  | "summary"
  | "modern_context"
  | "theory"
  | "case_study"
  | "reflection";

export type ExportTheme = "light" | "dark";

export type WorkspaceTab = "upload" | "editor" | "discussion" | "export";

export interface SessionMetadata {
  bookTitle: string;
  chapterOrPages: string;
  date: string; // YYYY-MM-DD
  teacherName?: string;
}

export interface TextBlock {
  id: string;
  arabic_text: string;
  literal_translation: string;
  section_type: SectionType;
}

export interface KitabPage {
  pageNumber: number;
  imageDataUrl?: string;
  width?: number;
  height?: number;
  ocrStatus: "idle" | "processing" | "done" | "error";
  ocrError?: string;
  harakatCompleted: boolean;
  modelUsed?: string;
  blocks: TextBlock[];
}

export interface DiscussionSlide {
  id: string;
  category: DiscussionCategory;
  title: string;
  bullets: string[];
  key_takeaway?: string;
  source_block_ids: string[];
}

export interface ProjectOptions {
  completeHarakat: boolean;
  exportTheme: ExportTheme;
}

export interface KitabSlideProject {
  schemaVersion: 1;
  metadata: SessionMetadata;
  options: ProjectOptions;
  pages: KitabPage[];
  discussionSlides: DiscussionSlide[];
  discussionModelUsed?: string;
  updatedAt: string;
}

export const SECTION_LABELS: Record<SectionType, string> = {
  heading: "Judul / Bab",
  matan: "Teks Utama",
  quote: "Kutipan / Dalil",
  note: "Catatan",
};

export const DISCUSSION_CATEGORY_LABELS: Record<DiscussionCategory, string> = {
  summary: "Ringkasan Inti",
  modern_context: "Relevansi Modern",
  theory: "Teori Terkait",
  case_study: "Studi Kasus",
  reflection: "Refleksi & Diskusi",
};

export function createEmptyProject(): KitabSlideProject {
  const today = new Date().toISOString().slice(0, 10);
  return {
    schemaVersion: 1,
    metadata: {
      bookTitle: "",
      chapterOrPages: "",
      date: today,
      teacherName: "",
    },
    options: {
      completeHarakat: false,
      exportTheme: "light",
    },
    pages: [],
    discussionSlides: [],
    updatedAt: new Date().toISOString(),
  };
}
