import { NextRequest, NextResponse } from "next/server";
import { extractJsonObject, generateJsonWithFallback } from "@/lib/ai";
import { createId } from "@/lib/utils";
import type { DiscussionCategory, DiscussionSlide, SessionMetadata, TextBlock } from "@/types/project";

export const runtime = "nodejs";
export const maxDuration = 60;

interface DiscussionRequestBody {
  metadata?: SessionMetadata;
  blocks?: TextBlock[];
  topicNote?: string;
  categories?: DiscussionCategory[];
  slideCountMode?: "auto" | "custom";
  customSlideCount?: number;
}

interface RawDiscussionSlide {
  id?: string;
  category?: string;
  title?: string;
  bullets?: string[];
  key_takeaway?: string;
  source_block_ids?: string[];
}

interface RawDiscussionResponse {
  slides?: RawDiscussionSlide[];
}

const CATEGORY_DESCRIPTIONS: Record<DiscussionCategory, string> = {
  summary: "Ringkasan inti teks kitab (poin utama yang mudah ditangkap santri).",
  modern_context: "Relevansi dengan konteks modern santri mahasiswa (kampus, pesantren, media sosial, etika digital, relasi sosial).",
  theory:
    "Keterkaitan dengan teori filsafat, pendidikan, psikologi, atau sosiologi yang relevan. WAJIB menyebutkan secara eksplisit: (1) bidang ilmu dan istilah/konsep teknis resminya, (2) nama tokoh yang menggagasnya, dan (3) sumber/referensi (judul karya/teori/konsep induk). Jika tidak yakin pada tahun atau judul karya spesifik, jangan mengarang; sebutkan istilah resmi dan nama tokohnya dengan jujur.",
  case_study: "Studi kasus atau cerita menarik yang relevan dan dekat dengan realitas mahasiswa/santri masa kini.",
  reflection: "Pertanyaan pemantik diskusi kelas dan refleksi personal yang tajam dan aplikatif.",
};

function normalizeCategory(value: string | undefined): DiscussionCategory {
  if (
    value === "summary" ||
    value === "modern_context" ||
    value === "theory" ||
    value === "case_study" ||
    value === "reflection"
  ) {
    return value;
  }
  return "modern_context";
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as DiscussionRequestBody;
    const blocks = Array.isArray(body.blocks) ? body.blocks : [];
    const topicNote = body.topicNote?.trim() || "";
    const categories: DiscussionCategory[] =
      Array.isArray(body.categories) && body.categories.length > 0
        ? body.categories.map((c) => normalizeCategory(c))
        : ["summary", "modern_context", "theory", "case_study", "reflection"];

    if (blocks.length === 0 && !topicNote) {
      return NextResponse.json(
        { error: "Pilih minimal satu blok teks atau isi catatan topik pembahasan." },
        { status: 400 }
      );
    }

    const slideCountInstruction =
      body.slideCountMode === "custom" && body.customSlideCount && body.customSlideCount > 0
        ? `Buat tepat sekitar ${Math.min(12, Math.max(1, body.customSlideCount))} slide pembahasan.`
        : `Jumlah slide FLEKSIBEL (tidak dibatasi 3 slide). Sesuaikan dengan kedalaman materi dan jumlah komponen yang dipilih, idealnya 4 sampai 8 slide yang padat dan lega dibaca di proyektor.`;

    const categoryLines = categories
      .map((cat) => `- "${cat}": ${CATEGORY_DESCRIPTIONS[cat]}`)
      .join("\n");

    const systemInstruction = `Anda adalah asisten penyusun materi ajar untuk pengajar pondok pesantren yang mengajar kelas santri mahasiswa.

Tugas Anda: menyusun slide pembahasan kontekstual berdasarkan teks kitab yang diberikan.

ATURAN WAJIB:
1. Setiap slide harus berakar kuat pada isi teks kitab yang dikirim (jangan melenceng dari maksud asli teks).
2. Gunakan bahasa Indonesia akademik yang komunikatif, jernih, tidak menggurui, dan tanpa tanda em dash (gunakan koma, titik, atau titik dua).
3. Komponen pembahasan yang diminta:
${categoryLines}
   Khusus untuk slide berkategori "theory", setiap poin teori wajib memuat minimal istilah dalam ilmu terkait dan nama tokohnya, serta sumber/referensi karya jika benar-benar diketahui (misal: "Teori X oleh Nama Tokoh dalam karya Y"). Dilarang mengarang judul buku, tahun terbit, atau nomor halaman.
4. ${slideCountInstruction}
5. Susun setiap slide agar siap tampil di proyektor (maksimal 3-5 poin ringkas per slide, tiap poin tidak terlalu panjang, bukan paragraf dinding).
6. Sertakan source_block_ids yang sesuai dari id blok input jika merujuk blok tertentu.
7. Kembalikan HANYA JSON valid tanpa teks tambahan:
{
  "slides": [
    {
      "id": "uuid",
      "category": "summary",
      "title": "Judul Slide",
      "bullets": ["Poin ringkas 1", "Poin ringkas 2", "Poin ringkas 3"],
      "key_takeaway": "Intisari singkat atau pertanyaan penutup slide",
      "source_block_ids": ["id-blok"]
    }
  ]
}`;

    const blocksSummary = blocks
      .map(
        (b, i) =>
          `[Blok ${i + 1} | id=${b.id} | jenis=${b.section_type}]\nArab: ${b.arabic_text}\nTerjemahan literal: ${b.literal_translation}`
      )
      .join("\n\n");

    const metadataText = body.metadata
      ? `Kitab: ${body.metadata.bookTitle || "-"}\nBab/Halaman: ${body.metadata.chapterOrPages || "-"}\nTanggal: ${body.metadata.date || "-"}`
      : "Kitab: -";

    const userPrompt = `${metadataText}

Catatan/fokus dari pengajar: ${topicNote || "Tidak ada catatan khusus; angkat isu yang paling relevan dari teks."}

Teks Kitab Rujukan:
${blocksSummary || "(Tidak ada blok teks dipilih; gunakan catatan topik di atas.)"}

Susun slide pembahasan sesuai instruksi sistem.`;

    const { text, modelUsed, attemptedModels } = await generateJsonWithFallback({
      task: "discussion",
      systemInstruction,
      temperature: 0.45,
      contents: userPrompt,
    });

    const parsed = extractJsonObject<RawDiscussionResponse>(text);
    const slides: DiscussionSlide[] = Array.isArray(parsed.slides)
      ? parsed.slides
          .map((s) => ({
            id: typeof s.id === "string" && s.id.trim() ? s.id.trim() : createId(),
            category: normalizeCategory(s.category),
            title: String(s.title ?? "Pembahasan").trim(),
            bullets: Array.isArray(s.bullets)
              ? s.bullets.map((item) => String(item).trim()).filter(Boolean)
              : [],
            key_takeaway: typeof s.key_takeaway === "string" ? s.key_takeaway.trim() : "",
            source_block_ids: Array.isArray(s.source_block_ids)
              ? s.source_block_ids.map((id) => String(id).trim()).filter(Boolean)
              : [],
          }))
          .filter((s) => s.title.length > 0 || s.bullets.length > 0)
      : [];

    return NextResponse.json({
      model_used: modelUsed,
      attempted_models: attemptedModels,
      slides,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Terjadi kesalahan saat menyusun slide pembahasan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
