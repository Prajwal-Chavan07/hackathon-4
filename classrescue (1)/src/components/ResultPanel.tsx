import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  HelpCircle,
  MessageSquareText,
} from 'lucide-react';
import type {
  HistoryEntry,
  ParsedDisruptionClarify,
  SessionChangeReport,
  TimetableConfig,
} from '../engine/types';
import { formatRoomName, getSlotLabel } from '../engine/scheduler';
import type { TranslationDict } from '../i18n/translations';

interface ResultPanelProps {
  latestEntry: HistoryEntry | null;
  clarification: ParsedDisruptionClarify | null;
  config: TimetableConfig;
  onQuickFill: (example: string) => void;
  t: TranslationDict;
  dateHeading: string;
}

function buildLocalizedNotice(
  changes: SessionChangeReport[],
  config: TimetableConfig,
  t: TranslationDict,
  dateHeading: string,
): string {
  const actionable = changes.filter((c) => c.status !== 'unchanged');
  if (actionable.length === 0) return t.noticeNoChange;

  const byClass = new Map<string, SessionChangeReport[]>();
  for (const ch of actionable) {
    const list = byClass.get(ch.className) ?? [];
    list.push(ch);
    byClass.set(ch.className, list);
  }

  const lines: string[] = [`${t.noticeHeader} (${dateHeading})`];
  for (const cls of Array.from(byClass.keys()).sort()) {
    lines.push('');
    lines.push(`*${cls}*`);
    const items = (byClass.get(cls) ?? []).sort(
      (a, b) => a.before.slot - b.before.slot,
    );
    for (const item of items) {
      const oldTime = getSlotLabel(item.before.slot, config);
      if (item.status === 'cancelled' || !item.after) {
        lines.push(`• ${item.subject} (${oldTime}): *${t.noticeCancelled}*`);
        continue;
      }
      const newTime = getSlotLabel(item.after.slot, config);
      const roomText = formatRoomName(item.after.room, config);
      const moved = item.after.slot !== item.before.slot;
      const parts: string[] = [];
      if (moved) {
        parts.push(t.noticeMovedTo(newTime, oldTime));
      }
      parts.push(`${t.noticeFaculty}: ${item.after.teacher}`);
      parts.push(`${t.noticeRoom}: ${roomText}`);
      lines.push(
        moved
          ? `• ${item.subject}: ${parts.join(', ')}.`
          : `• ${item.subject} (${oldTime}): ${parts.join(', ')}.`,
      );
    }
  }

  lines.push('');
  lines.push(t.noticeFooter);
  return lines.join('\n');
}

export function ResultPanel({
  latestEntry,
  clarification,
  config,
  onQuickFill,
  t,
  dateHeading,
}: ResultPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  if (clarification) {
    return (
      <section
        aria-live="polite"
        className="bg-white rounded-2xl border border-amber-300 overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-amber-50 border-b border-amber-200 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-amber-700 shrink-0" />
          <h2 className="text-sm font-bold text-amber-950">{t.clarifyTitle}</h2>
        </div>
        <div className="p-5 space-y-3">
          {clarification.llmFallbackReason && (
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              {clarification.llmFallbackReason}
            </p>
          )}
          {clarification.understoodSoFar && (
            <p className="text-xs text-slate-600">
              {t.understoodSoFar}{' '}
              <span className="font-semibold text-[#18202C]">
                {clarification.understoodSoFar}
              </span>
            </p>
          )}
          <p className="text-sm font-medium text-[#18202C] leading-relaxed">
            {clarification.question}
          </p>
          <p className="text-xs text-slate-500">{t.clarifyNote}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {[
              'Patil sir is on leave after 11',
              'Lab 2 PCs are down today',
              'Room 302 needed for exam at 11',
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => onQuickFill(sample)}
                className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[#18202C] hover:border-slate-400 transition-colors cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!latestEntry) {
    return (
      <section className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex items-start gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <MessageSquareText className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#18202C]">{t.readyTitle}</h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {t.readyBody}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const { parsed, resolution } = latestEntry;
  const localizedNotice = buildLocalizedNotice(
    resolution.changes,
    config,
    t,
    dateHeading,
  );

  return (
    <section
      aria-live="polite"
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100"
    >
      {/* 1. Understood */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t.section1}
          </h2>
          <span className="text-[11px] text-slate-500 font-medium">
            {parsed.parserUsed === 'llm' ? t.parserLlm : t.parserRules}
          </span>
        </div>
        <p className="text-sm font-semibold text-[#18202C]">
          {parsed.interpretation}
        </p>
        <p className="text-xs text-slate-600 mt-1">{parsed.timeNote}</p>
        {parsed.llmFallbackReason && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 mt-2">
            {parsed.llmFallbackReason}
          </p>
        )}
      </div>

      {/* 2. Affected classes */}
      <div className="p-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          {t.section2}
        </h2>

        {resolution.invalidatedEarlierFixes.length > 0 && (
          <div className="mb-3 rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs text-amber-950 space-y-1">
            {resolution.invalidatedEarlierFixes.map((msg, i) => (
              <div key={i} className="flex items-start gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-amber-700 mt-0.5 shrink-0" />
                <span className="font-medium leading-relaxed">{msg}</span>
              </div>
            ))}
          </div>
        )}

        {resolution.affectedSessions.length === 0 ? (
          <p className="text-sm text-slate-600">
            {resolution.unchangedMessage ?? t.noAffected}
          </p>
        ) : (
          <ul className="space-y-2">
            {resolution.affectedSessions.map((a) => (
              <li
                key={a.sessionId}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex flex-col gap-0.5"
              >
                <div className="font-semibold text-[#18202C]">
                  {a.className} · {a.subject}{' '}
                  <span className="font-mono font-normal text-slate-500">
                    ({getSlotLabel(a.slot, config)})
                  </span>
                  {a.wasEarlierFix && (
                    <span className="ml-2 text-[11px] font-semibold text-amber-800">
                      {t.earlierFixBroken}
                    </span>
                  )}
                </div>
                <div className="text-slate-600">{a.reasons.join('; ')}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 3. Suggested fix with reasons */}
      <div className="p-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          {t.section3}
        </h2>

        {resolution.changes.length === 0 ? (
          <p className="text-sm text-slate-600">{t.noChangesNeeded}</p>
        ) : (
          <ul className="space-y-2.5">
            {resolution.changes.map((ch) => {
              if (ch.status === 'cancelled' || !ch.after) {
                return (
                  <li
                    key={ch.sessionId}
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs"
                  >
                    <div className="font-bold text-[#B91C1C]">
                      {ch.className} · {ch.subject} (
                      {getSlotLabel(ch.before.slot, config)}) —{' '}
                      {t.cancelledBadge.toUpperCase()}
                    </div>
                    <p className="text-red-900 mt-1 leading-relaxed">
                      {ch.reason}
                    </p>
                  </li>
                );
              }

              const slotChanged = ch.after.slot !== ch.before.slot;
              const teacherChanged = ch.after.teacher !== ch.before.teacher;
              const roomChanged = ch.after.room !== ch.before.room;

              return (
                <li
                  key={ch.sessionId}
                  className="rounded-xl bg-yellow-50/80 border border-yellow-200 px-3.5 py-2.5 text-xs"
                >
                  <div className="font-bold text-[#18202C] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>
                      {ch.className} · {ch.subject}
                    </span>
                    <span className="font-normal text-slate-500">→</span>
                    <span className="font-mono text-[#18202C]">
                      {getSlotLabel(ch.after.slot, config)}
                    </span>
                    {slotChanged && (
                      <span className="text-[11px] font-normal text-yellow-800">
                        ({t.wasLabel} {getSlotLabel(ch.before.slot, config)})
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>{ch.after.teacher}</span>
                    {teacherChanged && (
                      <span className="text-[11px] font-normal text-yellow-800">
                        ({t.wasLabel} {ch.before.teacher})
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>{formatRoomName(ch.after.room, config)}</span>
                    {roomChanged && (
                      <span className="text-[11px] font-normal text-yellow-800">
                        ({t.wasLabel} {formatRoomName(ch.before.room, config)})
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 mt-1 leading-relaxed">
                    {ch.reason}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 4. Student Notice */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t.section4}
          </h2>
          <button
            type="button"
            onClick={() => handleCopy(localizedNotice)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 bg-white text-[#18202C] hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                {t.copied}
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                {t.copy}
              </>
            )}
          </button>
        </div>
        <pre className="whitespace-pre-wrap font-mono text-xs bg-[#F6F7F9] border border-slate-200 rounded-xl p-3.5 text-[#18202C] leading-relaxed">
          {localizedNotice}
        </pre>
      </div>
    </section>
  );
}
