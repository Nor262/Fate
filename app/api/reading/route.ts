import { NextRequest } from 'next/server';
import { z } from 'zod';
import { evaluateInputGuardrails, getAiTransparencyBanner } from '../../../src/ai/guardrails.ts';
import {
  buildReadingCacheKey,
  buildSystemInstruction,
  getCachedReading,
  saveCachedReading,
  streamGeminiReading,
} from '../../../src/ai/gemini.ts';
import { retrieveHybridKnowledge } from '../../../src/rag/retriever.ts';
import { requireAuthenticatedUser } from '../../../src/lib/auth-server.ts';
import { db } from '../../../src/db/index.ts';
import { chatMessages } from '../../../src/db/schema.ts';

const ReadingRequestSchema = z.object({
  system: z.enum(['tu_vi', 'bat_tu', 'western', 'zodiac', 'tarot', 'cross_system']),
  school: z.string().max(60).default('general'),
  lang: z.enum(['vi', 'en']).default('vi'),
  readingMode: z.enum(['psychology', 'academic']).default('psychology'),
  deterministicSignature: z.string().min(3).max(400),
  chartSummary: z.string().min(10).max(16000),
  entities: z.array(z.string().max(80)).max(25).default([]),
  question: z.string().max(1500).default(''),
  tier: z.enum(['fast', 'main']).default('main'),
  bypassCache: z.boolean().default(false),
  sessionId: z.string().max(120).optional(),
});

function formatSse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = ReadingRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: 'Invalid reading payload', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const banner = getAiTransparencyBanner(input.lang);

  const guardrail = evaluateInputGuardrails(input.question);
  if (guardrail.blocked) {
    const safeMsg = input.lang === 'vi' ? guardrail.messageVi : guardrail.messageEn;
    const stream = new ReadableStream({
      start(controller) {
        const enc = new TextEncoder();
        controller.enqueue(enc.encode(formatSse('meta', { banner, cached: false, citations: [], guardrail: guardrail.category })));
        controller.enqueue(enc.encode(formatSse('delta', { text: safeMsg ?? '' })));
        controller.enqueue(enc.encode(formatSse('done', { cached: false, modelUsed: 'guardrail-policy' })));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  }

  const cacheKey = buildReadingCacheKey({
    system: input.system,
    school: input.school,
    lang: input.lang,
    readingMode: input.readingMode,
    deterministicSignature: input.deterministicSignature,
    question: input.question,
  });

  if (!input.bypassCache) {
    const cached = await getCachedReading(cacheKey);
    if (cached) {
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          controller.enqueue(
            enc.encode(
              formatSse('meta', {
                banner,
                cached: true,
                modelUsed: cached.modelUsed,
                citations: cached.citationsJson ?? [],
              }),
            ),
          );
          const chunks = cached.content.match(/[\s\S]{1,120}(\s|$)/g) ?? [cached.content];
          for (const chunk of chunks) {
            controller.enqueue(enc.encode(formatSse('delta', { text: chunk })));
          }
          controller.enqueue(enc.encode(formatSse('done', { cached: true, modelUsed: cached.modelUsed })));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }
  }

  const citations = await retrieveHybridKnowledge({
    system: input.system,
    school: input.school,
    queryText: `${input.question} ${input.chartSummary.slice(0, 600)}`,
    entities: input.entities,
    limit: 6,
  });

  const ragContext = citations
    .map((c, idx) => {
      const title = input.lang === 'vi' ? c.titleVi : c.titleEn;
      const bodyText = input.lang === 'vi' ? c.contentVi : c.contentEn;
      return `[${input.lang === 'vi' ? 'Nguồn' : 'Source'} ${idx + 1}] ${title} (${c.sourceBook} — ${c.chapter})\n${bodyText}`;
    })
    .join('\n\n');

  const prompt = [
    input.lang === 'vi'
      ? `### DỮ LIỆU LÁ SỐ XÁC ĐỊNH (DETERMINISTIC JSON)\n${input.chartSummary}`
      : `### DETERMINISTIC CHART DATA (DO NOT RECALCULATE)\n${input.chartSummary}`,
    input.lang === 'vi'
      ? `### TRI THỨC CỔ THƯ ĐÃ LỌC THEO TRƯỜNG PHÁI (${input.system} / ${input.school})\n${ragContext}`
      : `### SCHOOL-FILTERED CLASSICAL RAG SOURCES (${input.system} / ${input.school})\n${ragContext}`,
    input.question.trim()
      ? `${input.lang === 'vi' ? '### CÂU HỎI CỦA NGƯỜI DÙNG' : '### USER QUESTION'}\n${input.question.trim()}`
      : input.lang === 'vi'
        ? '### YÊU CẦU\nHãy tổng hợp luận giải toàn diện, mạch lạc và cân bằng cho lá số / trải bài trên.'
        : '### TASK\nProvide a clear, balanced, grounded synthesis for the chart or spread above.',
  ].join('\n\n');

  const systemInstruction = buildSystemInstruction({
    system: input.system,
    school: input.school,
    lang: input.lang,
    readingMode: input.readingMode,
  });

  const authUser = await requireAuthenticatedUser(req);
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let fullText = '';
      let modelUsed = '';

      controller.enqueue(
        enc.encode(
          formatSse('meta', {
            banner,
            cached: false,
            citations: citations.map((c) => ({
              id: c.id,
              slug: c.slug,
              system: c.system,
              school: c.school,
              sourceBook: c.sourceBook,
              chapter: c.chapter,
              titleVi: c.titleVi,
              titleEn: c.titleEn,
            })),
          }),
        ),
      );

      try {
        for await (const step of streamGeminiReading({
          prompt,
          systemInstruction,
          tier: input.tier,
        })) {
          modelUsed = step.modelUsed;
          if (step.retrying) {
            controller.enqueue(
              enc.encode(
                formatSse('status', {
                  message:
                    input.lang === 'vi'
                      ? `Google AI Studio Free API đang chạm giới hạn tốc độ (429) — tự động thử lại lần ${step.retrying}...`
                      : `Google AI Studio Free API rate limit (429) — automatically retrying attempt ${step.retrying}...`,
                }),
              ),
            );
          }
          if (step.delta) {
            fullText += step.delta;
            controller.enqueue(enc.encode(formatSse('delta', { text: step.delta })));
          }
        }

        if (fullText.trim().length > 20) {
          await saveCachedReading({
            cacheKey,
            system: input.system,
            school: input.school,
            lang: input.lang,
            readingMode: input.readingMode,
            modelUsed: modelUsed || 'gemini',
            citations,
            content: fullText,
          });

          if (authUser && input.sessionId) {
            await db
              .insert(chatMessages)
              .values([
                {
                  userId: authUser.id,
                  sessionId: input.sessionId,
                  system: input.system,
                  role: 'user',
                  content: input.question.trim() || '[Full Chart Synthesis]',
                  citationsJson: [],
                },
                {
                  userId: authUser.id,
                  sessionId: input.sessionId,
                  system: input.system,
                  role: 'assistant',
                  content: fullText,
                  citationsJson: citations,
                },
              ])
              .catch((err) => console.error('Chat log insert failed (non-fatal):', err));
          }
        }

        controller.enqueue(enc.encode(formatSse('done', { cached: false, modelUsed })));
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : String(err);
        const is429 = rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED');
        const friendly = is429
          ? input.lang === 'vi'
            ? 'Google AI Studio Free API tạm thời đạt giới hạn yêu cầu trong phút (429 Too Many Requests). Vui lòng đợi khoảng 30 giây rồi thử lại.'
            : 'Google AI Studio Free API reached its rate limit (429 Too Many Requests). Please wait ~30 seconds and try again.'
          : input.lang === 'vi'
            ? 'Không thể kết nối tới máy chủ AI lúc này. Vui lòng kiểm tra GEMINI_API_KEY và thử lại sau giây lát.'
            : 'Unable to reach the AI synthesis engine right now. Please verify GEMINI_API_KEY and try again shortly.';

        controller.enqueue(enc.encode(formatSse('error', { message: friendly })));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
