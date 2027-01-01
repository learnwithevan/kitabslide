import { GoogleGenAI, type ContentListUnion } from "@google/genai";

export type AITask = "ocr" | "discussion";

const DEFAULT_OCR_MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];
const DEFAULT_DISCUSSION_MODELS = ["gemini-3.5-pro", "gemini-3.5-flash"];

export function getModelChain(task: AITask): string[] {
  const raw =
    task === "ocr"
      ? process.env.GEMINI_OCR_MODELS
      : process.env.GEMINI_DISCUSSION_MODELS;

  if (!raw || !raw.trim()) {
    return task === "ocr" ? DEFAULT_OCR_MODELS : DEFAULT_DISCUSSION_MODELS;
  }

  const parsed = raw
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);

  if (parsed.length === 0) {
    return task === "ocr" ? DEFAULT_OCR_MODELS : DEFAULT_DISCUSSION_MODELS;
  }

  return parsed;
}

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY belum dikonfigurasi di file .env.local. Buat API key gratis di Google AI Studio lalu restart server."
    );
  }
  return key;
}

function isRetryableFallbackError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status)
      : undefined;

  if (status === 429 || status === 503 || status === 500 || status === 404) {
    return true;
  }

  return (
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("resource_exhausted") ||
    msg.includes("overloaded") ||
    msg.includes("unavailable") ||
    msg.includes("not found")
  );
}

export interface GeminiJsonResult {
  text: string;
  modelUsed: string;
  attemptedModels: string[];
}

export async function generateJsonWithFallback(params: {
  task: AITask;
  systemInstruction: string;
  contents: ContentListUnion;
  temperature?: number;
}): Promise<GeminiJsonResult> {
  const apiKey = getApiKey();
  const ai = new GoogleGenAI({ apiKey });
  const models = getModelChain(params.task);
  const attemptedModels: string[] = [];
  let lastError: unknown;

  for (const model of models) {
    attemptedModels.push(model);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          temperature: params.temperature ?? 0.2,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        throw new Error(`Model ${model} mengembalikan respons kosong.`);
      }

      return {
        text,
        modelUsed: model,
        attemptedModels,
      };
    } catch (err) {
      lastError = err;
      if (!isRetryableFallbackError(err)) {
        throw err;
      }
      // Lanjut ke model cadangan berikutnya bila error disebabkan limit/overload/model tidak tersedia.
    }
  }

  const lastMessage =
    lastError instanceof Error ? lastError.message : "Semua model Gemini gagal merespons.";
  throw new Error(
    `Semua model (${attemptedModels.join(" -> ")}) gagal atau sedang terkena limit. Detail terakhir: ${lastMessage}`
  );
}

export function extractJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const withoutFences = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  return JSON.parse(withoutFences) as T;
}
