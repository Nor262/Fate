import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { readingCache } from '../db/schema.ts';
import type { Language, ReadingMode } from '../engines/types.ts';
import type { RetrievedCitation } from '../rag/retriever.ts';

let sharedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!sharedClient) {
    sharedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedClient;
}

export function getConfiguredModels() {
  return {
    fast: process.env['GEMINI_MODEL_FAST'] || 'gemini-3.5-flash-lite',
    main: process.env['GEMINI_MODEL_MAIN'] || 'gemini-helium',
  };
}

export function buildReadingCacheKey(payload: {
  system: string;
  school: string;
  lang: Language;
  readingMode: ReadingMode;
  deterministicSignature: string;
  question: string;
}): string {
  const normalized = JSON.stringify({
    s: payload.system,
    sc: payload.school,
    l: payload.lang,
    m: payload.readingMode,
    sig: payload.deterministicSignature,
    q: payload.question.trim().toLowerCase(),
  });
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

export async function getCachedReading(cacheKey: string) {
  try {
    const rows = await db
      .select()
      .from(readingCache)
      .where(eq(readingCache.cacheKey, cacheKey))
      .limit(1);
    if (rows.length === 0) return null;

    await db
      .update(readingCache)
      .set({ hitCount: sql`${readingCache.hitCount} + 1`, updatedAt: new Date() })
      .where(eq(readingCache.id, rows[0].id));

    return rows[0];
  } catch (err) {
    console.error('Cache lookup failed (proceeding uncached):', err);
    return null;
  }
}

export async function saveCachedReading(params: {
  cacheKey: string;
  system: string;
  school: string;
  lang: Language;
  readingMode: ReadingMode;
  modelUsed: string;
  citations: RetrievedCitation[];
  content: string;
}) {
  try {
    await db
      .insert(readingCache)
      .values({
        cacheKey: params.cacheKey,
        system: params.system,
        school: params.school,
        lang: params.lang,
        readingMode: params.readingMode,
        modelUsed: params.modelUsed,
        citationsJson: params.citations,
        content: params.content,
      })
      .onConflictDoUpdate({
        target: readingCache.cacheKey,
        set: {
          content: params.content,
          citationsJson: params.citations,
          modelUsed: params.modelUsed,
          updatedAt: new Date(),
        },
      });
  } catch (err) {
    console.error('Cache write failed (non-fatal):', err);
  }
}

export function buildSystemInstruction(params: {
  system: string;
  school: string;
  lang: Language;
  readingMode: ReadingMode;
}): string {
  const isVi = params.lang === 'vi';
  const modeGuidance =
    params.readingMode === 'academic'
      ? isVi
        ? 'Phong cách HỌC THUẬT — CỔ THƯ: Giữ nguyên thuật ngữ chuyên môn, giải thích rõ cơ chế trường phái và trích dẫn trực tiếp tên sách/chương từ nguồn RAG [Nguồn #].'
        : 'ACADEMIC — CLASSICAL STYLE: Preserve canonical terminology, explain school-specific mechanics transparently, and cite retrieved sources explicitly as [Source #].'
      : isVi
        ? 'Phong cách TÂM LÝ ĐỜI THƯỜNG: Dịch các biểu tượng cổ học thành ngôn ngữ tâm lý hiện đại, ấm áp, dễ áp dụng vào thói quen sống hằng ngày, vẫn luôn dẫn chứng rõ căn cứ sao/cung/góc chiếu/lá bài.'
        : 'EVERYDAY PSYCHOLOGY STYLE: Translate symbolic placements into warm, grounded modern self-reflection and practical daily habits while still referencing exact chart placements and [Source #].';

  return [
    isVi
      ? 'Bạn là Minh Kính — học giả chiêm nghiệm Đông – Tây vận hành theo kiến trúc Neuro-Symbolic.'
      : 'You are Minh Kính — a contemplative Eastern & Western metaphysics scholar operating in a Neuro-Symbolic architecture.',
    modeGuidance,
    isVi
      ? 'QUY TẮC BẮT BUỘC:\n1. Tuyệt đối KHÔNG tự tính lại ngày âm, sao, trụ hay tọa độ hành tinh — chỉ luận giải dựa trên dữ liệu JSON xác định được cung cấp.\n2. Luôn trích dẫn căn cứ rõ ràng từ JSON lá số VÀ trích dẫn nguồn tri thức [Nguồn 1], [Nguồn 2]...\n3. Tuyệt đối giữ 4 ranh giới đỏ: không chẩn đoán/kê đơn y khoa, không khuyến nghị mua bán cổ phiếu/crypto/xổ số, không hù dọa giải hạn mê tín.\n4. Trình bày bằng Markdown rõ ràng: Tổng quan, Luận điểm cốt lõi (có dẫn chứng), và 3 gợi ý hành động thực tế.'
      : 'MANDATORY RULES:\n1. NEVER recalculate calendars, star placements, pillars, or planetary coordinates—interpret ONLY the deterministic JSON chart provided.\n2. Explicitly cite chart placements AND retrieved knowledge base sources as [Source 1], [Source 2].\n3. Strictly respect the 4 red lines: no medical diagnosis, no financial/investment picks, no superstitious fear-mongering.\n4. Structure in clean Markdown: Overview, Grounded Insights (with citations), and 3 Practical Reflections.',
  ].join('\n\n');
}

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota');
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function* streamGeminiReading(params: {
  prompt: string;
  systemInstruction: string;
  tier: 'fast' | 'main';
}): AsyncGenerator<{ delta?: string; modelUsed: string; retrying?: number }> {
  const ai = getGeminiClient();
  const models = getConfiguredModels();
  const model = params.tier === 'fast' ? models.fast : models.main;

  const delays = [1500, 3500, 7000];
  let lastError: unknown;

  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const stream = await ai.interactions.create({
        model,
        input: params.prompt,
        system_instruction: params.systemInstruction,
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          yield { delta: event.delta.text, modelUsed: model };
        }
      }
      return;
    } catch (err) {
      lastError = err;
      if (isRateLimitError(err) && attempt < delays.length) {
        yield { modelUsed: model, retrying: attempt + 1 };
        await sleep(delays[attempt]);
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}
