'use client';

import React, { useState } from 'react';
import Markdown from 'react-markdown';
import { BookMarked, Loader2, RefreshCw, Send, ShieldAlert, Sparkles } from 'lucide-react';
import { useAppContext } from './AppContext.tsx';
import { authFetch } from '../lib/auth-client.ts';
import type { SystemKey } from '../engines/types.ts';

interface CitationItem {
  id: number;
  slug: string;
  system: string;
  school: string;
  sourceBook: string;
  chapter: string;
  titleVi: string;
  titleEn: string;
}

interface AiReadingPanelProps {
  system: SystemKey;
  school: string;
  deterministicSignature: string;
  chartSummary: string;
  entities: string[];
  suggestedQuestionsVi: string[];
  suggestedQuestionsEn: string[];
  onCompletedReading?: (content: string) => void;
}

export function AiReadingPanel({
  system,
  school,
  deterministicSignature,
  chartSummary,
  entities,
  suggestedQuestionsVi,
  suggestedQuestionsEn,
  onCompletedReading,
}: AiReadingPanelProps) {
  const { lang, readingMode, setReadingMode } = useAppContext();

  const [question, setQuestion] = useState('');
  const [content, setContent] = useState('');
  const [banner, setBanner] = useState<string>(
    lang === 'vi'
      ? 'Nội dung được tổng hợp bởi AI mang tính chiêm nghiệm tham khảo · Không thay thế tư vấn y khoa, pháp lý hay tài chính.'
      : 'AI-synthesized contemplative reflection for reference only · Not a substitute for medical, legal, or financial advice.',
  );
  const [citations, setCitations] = useState<CitationItem[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [metaInfo, setMetaInfo] = useState<{ cached?: boolean; modelUsed?: string }>({});

  const runReading = async (overrideQuestion?: string, bypassCache = false) => {
    const q = overrideQuestion !== undefined ? overrideQuestion : question;
    setIsStreaming(true);
    setErrorMsg(null);
    setStatusNotice(null);
    setContent('');
    setCitations([]);
    setMetaInfo({});

    try {
      const response = await authFetch('/api/reading', {
        method: 'POST',
        body: JSON.stringify({
          system,
          school,
          lang,
          readingMode,
          deterministicSignature,
          chartSummary,
          entities,
          question: q,
          tier: q.trim().length > 0 && q.trim().length < 80 ? 'fast' : 'main',
          bypassCache,
          sessionId: `${system}-${deterministicSignature.slice(0, 16)}`,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => ({ error: 'Request failed.' }));
        throw new Error(errData.error || 'Unable to start AI reading.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;

          try {
            const payload = JSON.parse(dataLine);
            if (eventName === 'meta') {
              if (payload.banner) setBanner(payload.banner);
              if (Array.isArray(payload.citations)) setCitations(payload.citations);
              setMetaInfo({ cached: payload.cached, modelUsed: payload.modelUsed });
            } else if (eventName === 'status') {
              setStatusNotice(payload.message ?? null);
            } else if (eventName === 'delta' && typeof payload.text === 'string') {
              setStatusNotice(null);
              accumulated += payload.text;
              setContent(accumulated);
            } else if (eventName === 'error') {
              setErrorMsg(payload.message || 'AI error.');
            } else if (eventName === 'done') {
              setMetaInfo((prev) => ({
                cached: payload.cached ?? prev.cached,
                modelUsed: payload.modelUsed ?? prev.modelUsed,
              }));
            }
          } catch {
            // Skip malformed SSE frame
          }
        }
      }

      if (accumulated && onCompletedReading) {
        onCompletedReading(accumulated);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to stream reading.');
    } finally {
      setIsStreaming(false);
    }
  };

  const suggestions = lang === 'vi' ? suggestedQuestionsVi : suggestedQuestionsEn;

  return (
    <section
      aria-label={lang === 'vi' ? 'Luận giải AI kèm trích dẫn cổ thư' : 'AI Synthesis with RAG Citations'}
      className="rounded-lg border border-hairline bg-surface p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-start gap-2.5 pb-4 border-b border-hairline text-xs text-muted">
        <ShieldAlert className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="text-ink font-medium">{banner}</strong>
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-semibold text-ink">
            {lang === 'vi' ? 'Luận giải Tổng hợp Minh Kính' : 'Minh Kính Grounded Synthesis'}
          </h2>
          <p className="text-xs text-muted mt-1">
            {lang === 'vi'
              ? 'Chỉ luận giải từ JSON lá số xác định + tri thức RAG lọc theo đúng trường phái.'
              : 'Strictly grounded in deterministic chart JSON and school-filtered RAG sources.'}
          </p>
        </div>

        <div
          role="group"
          aria-label={lang === 'vi' ? 'Chế độ ngôn ngữ luận giải' : 'Reading style mode'}
          className="inline-flex rounded-md border border-hairline bg-bg p-0.5 text-xs shrink-0"
        >
          <button
            type="button"
            onClick={() => setReadingMode('psychology')}
            className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
              readingMode === 'psychology' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {lang === 'vi' ? 'Tâm lý đời thường' : 'Everyday Psychology'}
          </button>
          <button
            type="button"
            onClick={() => setReadingMode('academic')}
            className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer whitespace-nowrap ${
              readingMode === 'academic' ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
            }`}
          >
            {lang === 'vi' ? 'Học thuật cổ thư' : 'Classical Academic'}
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runReading();
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            lang === 'vi'
              ? 'Đặt câu hỏi cụ thể về sự nghiệp, quan hệ, vận hạn... (hoặc để trống để luận toàn diện)'
              : 'Ask about career, relationships, cycles... (or leave blank for a full synthesis)'
          }
          className="flex-1 px-3.5 py-2.5 text-sm rounded-md bg-bg border border-hairline text-ink placeholder:text-muted focus:outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={isStreaming}
          className="px-5 py-2.5 text-sm font-medium rounded-md bg-accent text-accent-ink hover:opacity-90 disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isStreaming ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : question.trim() ? (
            <Send className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {isStreaming
              ? lang === 'vi'
                ? 'Đang tổng hợp...'
                : 'Synthesizing...'
              : lang === 'vi'
                ? 'Luận giải AI'
                : 'Generate Reading'}
          </span>
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            disabled={isStreaming}
            onClick={() => {
              setQuestion(s);
              runReading(s);
            }}
            className="text-left text-xs px-3 py-1.5 rounded-md border border-hairline bg-bg text-muted hover:text-ink hover:border-accent transition-colors cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {statusNotice && (
        <div className="p-3 rounded-md bg-bg border border-hairline text-xs text-accent-secondary">
          {statusNotice}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-md bg-bg border border-accent text-sm text-accent">
          {errorMsg}
        </div>
      )}

      {content && (
        <div className="space-y-4 pt-3 border-t border-hairline">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <div className="flex items-center gap-2">
              <span>
                {metaInfo.cached
                  ? lang === 'vi'
                    ? 'Phục vụ tức thì từ bộ nhớ đệm SHA-256'
                    : 'Served from SHA-256 cache'
                  : lang === 'vi'
                    ? 'Tổng hợp trực tiếp qua SSE'
                    : 'Live SSE synthesis'}
              </span>
              {metaInfo.modelUsed && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-data">{metaInfo.modelUsed}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => runReading(question, true)}
              disabled={isStreaming}
              className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Làm mới' : 'Regenerate'}</span>
            </button>
          </div>

          <div className="reading-prose max-w-prose">
            <Markdown>{content}</Markdown>
          </div>
        </div>
      )}

      {citations.length > 0 && (
        <div className="pt-4 border-t border-hairline space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-ink">
            <BookMarked className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>
              {lang === 'vi'
                ? `Nguồn tri thức Hybrid RAG đã trích dẫn (${citations.length})`
                : `Cited Hybrid RAG Sources (${citations.length})`}
            </span>
          </div>
          <ol className="space-y-1.5 text-xs text-muted">
            {citations.map((c, idx) => (
              <li key={c.slug} className="leading-relaxed">
                <span className="font-medium text-ink">[{idx + 1}]</span>{' '}
                <span className="text-ink">{lang === 'vi' ? c.titleVi : c.titleEn}</span>
                <span aria-hidden="true"> · </span>
                <span>{c.sourceBook}</span>
                <span aria-hidden="true"> / </span>
                <span>{c.chapter}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
