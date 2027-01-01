import { NextRequest, NextResponse } from "next/server";
import { extractJsonObject, generateJsonWithFallback } from "@/lib/ai";
import { createId } from "@/lib/utils";
import type { SectionType, TextBlock } from "@/types/project";

export const runtime = "nodejs";
export const maxDuration = 60;

interface OcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  pageNumber?: number;
  completeHarakat?: boolean;
}

interface RawOcrBlock {
  id?: string;
  arabic_text?: string;
  literal_translation?: string;
  section_type?: string;
}

interface RawOcrResponse {
  page_number?: number;
  harakat_completed?: boolean;
  blocks?: RawOcrBlock[];
}

function buildSystemInstruction(completeHarakat: boolean): string {
  const harakatRule = completeHarakat
    ? `2. PERLAKUAN HARAKAT (MODE TASYKIL AKTIF): Pertahankan huruf, ejaan, dan susunan kata Arab persis sesuai gambar asli, lalu lengkapi harakat (tasykil) secara akurat menurut kaidah nahwu dan sharf agar mudah dibaca santri. Jangan mengubah redaksi atau menambah kata.`
    : `2. PERLAKUAN HARAKAT (MODE PERSIS ASLI): Salin harakat HANYA yang benar-benar tampak pada gambar scan. Jika kata di gambar gundul (tanpa harakat), biarkan tetap gundul. Dilarang menambahkan harakat secara otomatis.`;

  return `Anda adalah asisten OCR dan penerjemah kitab berbahasa Arab (satu kolom, tanpa hamisy/catatan pinggir).

ATURAN WAJIB:
1. Salin seluruh teks Arab utama pada gambar secara persis sesuai aslinya. Jangan meringkas, memperbaiki redaksi, atau menambahkan tafsir.
${harakatRule}
3. Abaikan nomor halaman, header/footer berulang, ornamen bingkai, dan tanda cetak non-substantif.
4. Pecah teks menjadi blok paragraf atau kalimat logis untuk kebutuhan slide presentasi. Beri label section_type pada setiap blok:
   - "heading": judul bab, fasal, atau subjudul
   - "matan": paragraf teks utama kitab
   - "quote": kutipan ayat Al-Quran, hadits, sya'ir, atau perkataan ulama yang menonjol
   - "note": keterangan tambahan singkat yang berada di dalam aliran teks utama
5. Terjemahkan setiap blok ke bahasa Indonesia secara LITERAL / HARFIAH sesuai struktur dan makna asli kalimat, tetapi tetap jelas dan enak dibaca saat mengajar. Dilarang memasukkan interpretasi bebas, komentar pribadi, atau konteks modern di kolom literal_translation.
6. Kembalikan HANYA JSON valid sesuai skema berikut tanpa teks pengantar atau markdown:
{
  "page_number": 1,
  "harakat_completed": ${completeHarakat ? "true" : "false"},
  "blocks": [
    {
      "id": "uuid",
      "arabic_text": "تَنْبِيهٌ...",
      "literal_translation": "Peringatan...",
      "section_type": "matan"
    }
  ]
}`;
}

function normalizeSectionType(value: string | undefined): SectionType {
  if (value === "heading" || value === "quote" || value === "note" || value === "matan") {
    return value;
  }
  return "matan";
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as OcrRequestBody;
    const imageBase64 = body.imageBase64?.trim();
    const mimeType = body.mimeType?.trim() || "image/jpeg";
    const pageNumber = Number(body.pageNumber ?? 1);
    const completeHarakat = Boolean(body.completeHarakat);

    if (!imageBase64) {
      return NextResponse.json(
        { error: "Gambar halaman (imageBase64) wajib dikirim." },
        { status: 400 }
      );
    }

    const systemInstruction = buildSystemInstruction(completeHarakat);

    const { text, modelUsed, attemptedModels } = await generateJsonWithFallback({
      task: "ocr",
      systemInstruction,
      temperature: 0.1,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                data: imageBase64,
                mimeType,
              },
            },
            {
              text: `Lakukan OCR dan terjemahan literal bahasa Indonesia untuk halaman ${pageNumber}. Mode lengkapi harakat: ${completeHarakat ? "YA" : "TIDAK"}. Kembalikan JSON sesuai skema.`,
            },
          ],
        },
      ],
    });

    const parsed = extractJsonObject<RawOcrResponse>(text);
    const blocks: TextBlock[] = Array.isArray(parsed.blocks)
      ? parsed.blocks
          .map((block) => ({
            id: typeof block.id === "string" && block.id.trim() ? block.id.trim() : createId(),
            arabic_text: String(block.arabic_text ?? "").trim(),
            literal_translation: String(block.literal_translation ?? "").trim(),
            section_type: normalizeSectionType(block.section_type),
          }))
          .filter((b) => b.arabic_text.length > 0 || b.literal_translation.length > 0)
      : [];

    return NextResponse.json({
      page_number: pageNumber,
      harakat_completed: completeHarakat,
      model_used: modelUsed,
      attempted_models: attemptedModels,
      blocks,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Terjadi kesalahan saat memproses OCR halaman.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
