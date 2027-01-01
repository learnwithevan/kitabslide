import {
  DISCUSSION_CATEGORY_LABELS,
  type ExportTheme,
  type KitabSlideProject,
  type TextBlock,
} from "@/types/project";
import { buildProjectFilename } from "@/lib/utils";

interface ThemePalette {
  bg: string;
  surface: string;
  titleText: string;
  bodyText: string;
  mutedText: string;
  accent: string;
  accentSoft: string;
  divider: string;
  badgeBg: string;
  badgeText: string;
}

const PALETTES: Record<ExportTheme, ThemePalette> = {
  light: {
    bg: "FBF9F4",
    surface: "FFFFFF",
    titleText: "1C1917",
    bodyText: "292524",
    mutedText: "57534E",
    accent: "14532D",
    accentSoft: "ECFDF5",
    divider: "D6CFC2",
    badgeBg: "E6F2EB",
    badgeText: "14532D",
  },
  dark: {
    bg: "141715",
    surface: "1E2320",
    titleText: "F5F2EB",
    bodyText: "E7E2D8",
    mutedText: "A8A29E",
    accent: "6EE7B7",
    accentSoft: "1B2E24",
    divider: "313834",
    badgeBg: "22382C",
    badgeText: "86EFAC",
  },
};

function estimateBlockUnits(block: TextBlock): number {
  const arLen = block.arabic_text.length;
  const idLen = block.literal_translation.length;
  // Arab memakai font lebih besar dan line spacing tinggi
  const arWeight = arLen / 38;
  const idWeight = idLen / 52;
  return Math.max(arWeight, idWeight, 2.2) + 1.0;
}

function splitLongTextBySentences(text: string, maxChars: number): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return [trimmed];

  const parts = trimmed.split(/(?<=[.!?؟۔؛:])\s+/).filter(Boolean);
  if (parts.length <= 1) {
    const words = trimmed.split(/\s+/);
    const chunks: string[] = [];
    let current = "";
    for (const w of words) {
      if ((current + " " + w).trim().length > maxChars && current) {
        chunks.push(current.trim());
        current = w;
      } else {
        current = (current + " " + w).trim();
      }
    }
    if (current) chunks.push(current.trim());
    return chunks;
  }

  const chunks: string[] = [];
  let current = "";
  for (const part of parts) {
    if ((current + " " + part).trim().length > maxChars && current) {
      chunks.push(current.trim());
      current = part;
    } else {
      current = (current + " " + part).trim();
    }
  }
  if (current) chunks.push(current.trim());
  return chunks;
}

function chunkBlocksForSlides(blocks: TextBlock[]): TextBlock[][] {
  const MAX_UNITS_PER_SLIDE = 14.5;
  const expanded: TextBlock[] = [];

  for (const block of blocks) {
    if (!block.arabic_text.trim() && !block.literal_translation.trim()) continue;
    if (estimateBlockUnits(block) > MAX_UNITS_PER_SLIDE) {
      const arParts = splitLongTextBySentences(block.arabic_text, 280);
      const idParts = splitLongTextBySentences(block.literal_translation, 400);
      const count = Math.max(arParts.length, idParts.length);
      for (let i = 0; i < count; i++) {
        expanded.push({
          ...block,
          id: `${block.id}-part-${i + 1}`,
          arabic_text: arParts[i] ?? "",
          literal_translation: idParts[i] ?? "",
        });
      }
    } else {
      expanded.push(block);
    }
  }

  const slides: TextBlock[][] = [];
  let currentSlide: TextBlock[] = [];
  let currentUnits = 0;

  for (const block of expanded) {
    const units = estimateBlockUnits(block);
    if (currentSlide.length > 0 && currentUnits + units > MAX_UNITS_PER_SLIDE) {
      slides.push(currentSlide);
      currentSlide = [block];
      currentUnits = units;
    } else {
      currentSlide.push(block);
      currentUnits += units;
    }
  }

  if (currentSlide.length > 0) {
    slides.push(currentSlide);
  }

  return slides;
}

export async function exportProjectToPptx(project: KitabSlideProject): Promise<string> {
  const PptxGenJS = (await import("pptxgenjs")).default;
  const pptx = new PptxGenJS();

  pptx.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 in
  pptx.author = project.metadata.teacherName || "KitabSlide";
  pptx.title = project.metadata.bookTitle || "Materi Kitab";
  pptx.subject = project.metadata.chapterOrPages || "";

  const theme = PALETTES[project.options.exportTheme] ?? PALETTES.light;
  const bookTitle = project.metadata.bookTitle.trim() || "Kajian Kitab";
  const chapter = project.metadata.chapterOrPages.trim() || "";
  const dateText = project.metadata.date || "";

  // 1. Slide Judul
  const cover = pptx.addSlide();
  cover.background = { color: theme.bg };
  cover.addShape(pptx.ShapeType.rect, {
    x: 0.8,
    y: 1.5,
    w: 1.2,
    h: 0.08,
    fill: { color: theme.accent },
    line: { color: theme.accent, width: 0 },
  });
  cover.addText("KAJIAN KITAB", {
    x: 0.8,
    y: 1.8,
    w: 11.7,
    h: 0.45,
    fontFace: "Arial",
    fontSize: 13,
    bold: true,
    color: theme.accent,
    charSpacing: 3,
  });
  cover.addText(bookTitle, {
    x: 0.8,
    y: 2.35,
    w: 11.7,
    h: 1.5,
    fontFace: "Arial",
    fontSize: 40,
    bold: true,
    color: theme.titleText,
    valign: "top",
  });

  if (chapter) {
    cover.addText(chapter, {
      x: 0.8,
      y: 4.0,
      w: 11.7,
      h: 0.8,
      fontFace: "Arial",
      fontSize: 22,
      color: theme.mutedText,
    });
  }

  const footerMeta = [project.metadata.teacherName?.trim(), dateText].filter(Boolean).join("  |  ");
  if (footerMeta) {
    cover.addText(footerMeta, {
      x: 0.8,
      y: 6.2,
      w: 11.7,
      h: 0.5,
      fontFace: "Arial",
      fontSize: 14,
      color: theme.mutedText,
    });
  }

  // 2. Slide Teks Kitab (Layout Kanan-Kiri: Arab RTL di kanan, Terjemahan LTR di kiri)
  for (const page of project.pages) {
    const chunks = chunkBlocksForSlides(page.blocks);
    if (chunks.length === 0) continue;

    chunks.forEach((chunk, chunkIdx) => {
      const slide = pptx.addSlide();
      slide.background = { color: theme.bg };

      const partSuffix = chunks.length > 1 ? ` (${chunkIdx + 1}/${chunks.length})` : "";
      const headerLabel = `${bookTitle}${chapter ? " - " + chapter : ""}`;
      const pageLabel = `Halaman ${page.pageNumber}${partSuffix}`;

      // Header tipis
      slide.addText(headerLabel, {
        x: 0.6,
        y: 0.3,
        w: 9.0,
        h: 0.35,
        fontFace: "Arial",
        fontSize: 11,
        bold: true,
        color: theme.mutedText,
      });
      slide.addText(pageLabel, {
        x: 9.7,
        y: 0.3,
        w: 3.03,
        h: 0.35,
        fontFace: "Arial",
        fontSize: 11,
        color: theme.accent,
        align: "right",
      });
      slide.addShape(pptx.ShapeType.line, {
        x: 0.6,
        y: 0.72,
        w: 12.13,
        h: 0,
        line: { color: theme.divider, width: 0.75 },
      });

      // Garis pemisah vertikal tengah antara kolom Kiri (Terjemahan) & Kanan (Arab)
      slide.addShape(pptx.ShapeType.line, {
        x: 6.45,
        y: 0.95,
        w: 0,
        h: 6.05,
        line: { color: theme.divider, width: 0.75 },
      });

      // Label kolom kecil
      slide.addText("TERJEMAHAN TEKSTUAL", {
        x: 0.6,
        y: 0.9,
        w: 5.5,
        h: 0.3,
        fontFace: "Arial",
        fontSize: 9,
        bold: true,
        color: theme.mutedText,
        charSpacing: 1.5,
      });
      slide.addText("النص العربي", {
        x: 6.75,
        y: 0.85,
        w: 5.98,
        h: 0.35,
        fontFace: "Amiri",
        fontSize: 13,
        bold: true,
        color: theme.accent,
        align: "right",
        rtlMode: true,
      });

      // Kolom Kiri: Terjemahan Tekstual (LTR)
      const translationRuns = chunk.flatMap((block, idx) => {
        const isHeading = block.section_type === "heading";
        const isQuote = block.section_type === "quote";
        const runs = [];
        runs.push({
          text: block.literal_translation || " ",
          options: {
            fontFace: "Arial",
            fontSize: isHeading ? 16 : 14,
            bold: isHeading,
            italic: isQuote,
            color: isHeading ? theme.accent : theme.bodyText,
            breakLine: true,
            paraSpaceAfter: idx < chunk.length - 1 ? 10 : 0,
            lineSpacingMultiple: 1.32,
          },
        });
        return runs;
      });

      slide.addText(translationRuns, {
        x: 0.6,
        y: 1.3,
        w: 5.55,
        h: 5.65,
        valign: "top",
        align: "left",
        margin: 4,
      });

      // Kolom Kanan: Teks Arab (RTL, Amiri)
      const arabicRuns = chunk.flatMap((block, idx) => {
        const isHeading = block.section_type === "heading";
        return [
          {
            text: block.arabic_text || " ",
            options: {
              fontFace: "Amiri",
              fontSize: isHeading ? 24 : 21,
              bold: isHeading,
              color: isHeading ? theme.accent : theme.titleText,
              rtlMode: true,
              breakLine: true,
              paraSpaceAfter: idx < chunk.length - 1 ? 12 : 0,
              lineSpacingMultiple: 1.65,
            },
          },
        ];
      });

      slide.addText(arabicRuns, {
        x: 6.75,
        y: 1.25,
        w: 5.98,
        h: 5.7,
        valign: "top",
        align: "right",
        rtlMode: true,
        margin: 4,
      });
    });
  }

  // 3. Slide Pembatas & Slide Pembahasan Konteks Terkini
  if (project.discussionSlides.length > 0) {
    const dividerSlide = pptx.addSlide();
    dividerSlide.background = { color: theme.accentSoft };
    dividerSlide.addText("BAGIAN PEMBAHASAN", {
      x: 0.9,
      y: 2.55,
      w: 11.5,
      h: 0.45,
      fontFace: "Arial",
      fontSize: 13,
      bold: true,
      color: theme.accent,
      charSpacing: 3,
    });
    dividerSlide.addText("Konteks Terkini & Refleksi", {
      x: 0.9,
      y: 3.1,
      w: 11.5,
      h: 1.2,
      fontFace: "Arial",
      fontSize: 38,
      bold: true,
      color: theme.titleText,
    });
    dividerSlide.addText(
      `Disusun berdasarkan teks ${bookTitle}${chapter ? " (" + chapter + ")" : ""}`,
      {
        x: 0.9,
        y: 4.35,
        w: 11.5,
        h: 0.6,
        fontFace: "Arial",
        fontSize: 16,
        color: theme.mutedText,
      }
    );

    project.discussionSlides.forEach((ds, idx) => {
      const slide = pptx.addSlide();
      slide.background = { color: theme.bg };

      const catLabel = DISCUSSION_CATEGORY_LABELS[ds.category] || "Pembahasan";

      // Badge kategori
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.75,
        y: 0.55,
        w: 2.8,
        h: 0.42,
        rectRadius: 0.08,
        fill: { color: theme.badgeBg },
        line: { color: theme.badgeBg, width: 0 },
      });
      slide.addText(catLabel.toUpperCase(), {
        x: 0.75,
        y: 0.55,
        w: 2.8,
        h: 0.42,
        fontFace: "Arial",
        fontSize: 10,
        bold: true,
        color: theme.badgeText,
        align: "center",
        valign: "middle",
        charSpacing: 1,
      });

      slide.addText(`${idx + 1} / ${project.discussionSlides.length}`, {
        x: 11.0,
        y: 0.55,
        w: 1.58,
        h: 0.42,
        fontFace: "Arial",
        fontSize: 11,
        color: theme.mutedText,
        align: "right",
        valign: "middle",
      });

      slide.addText(ds.title, {
        x: 0.75,
        y: 1.15,
        w: 11.83,
        h: 0.9,
        fontFace: "Arial",
        fontSize: 28,
        bold: true,
        color: theme.titleText,
        valign: "top",
      });

      const bulletRuns = ds.bullets.map((b) => ({
        text: b,
        options: {
          fontFace: "Arial",
          fontSize: 17,
          color: theme.bodyText,
          bullet: { code: "2022" },
          paraSpaceAfter: 12,
          lineSpacingMultiple: 1.32,
        },
      }));

      slide.addText(bulletRuns, {
        x: 0.75,
        y: 2.2,
        w: 11.83,
        h: ds.key_takeaway?.trim() ? 3.5 : 4.7,
        valign: "top",
      });

      if (ds.key_takeaway?.trim()) {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: 5.85,
          w: 11.83,
          h: 1.05,
          rectRadius: 0.08,
          fill: { color: theme.accentSoft },
          line: { color: theme.accent, width: 0.75 },
        });
        slide.addText(ds.key_takeaway.trim(), {
          x: 1.05,
          y: 5.95,
          w: 11.23,
          h: 0.85,
          fontFace: "Arial",
          fontSize: 14,
          italic: true,
          color: theme.titleText,
          valign: "middle",
        });
      }
    });
  }

  const filename = buildProjectFilename(bookTitle, chapter, dateText, "pptx");
  await pptx.writeFile({ fileName: filename });
  return filename;
}
