import { AlertTriangle, CheckCircle2, LayoutList, Table2 } from 'lucide-react';
import type {
  SessionState,
  TimetableConfig,
  ValidationResult,
} from '../engine/types';
import { formatRoomName, getSlotLabel } from '../engine/scheduler';
import type { TranslationDict } from '../i18n/translations';

interface TimetableBoardProps {
  sessions: SessionState[];
  config: TimetableConfig;
  validation: ValidationResult;
  viewMode: 'timeline' | 'table';
  onViewModeChange: (mode: 'timeline' | 'table') => void;
  hasDisruptions: boolean;
  t: TranslationDict;
  dateHeading: string;
  loggedInTeacher?: string | null;
  onlyMyClasses?: boolean;
  onToggleMyClasses?: (onlyMine: boolean) => void;
}

export function TimetableBoard({
  sessions,
  config,
  validation,
  viewMode,
  onViewModeChange,
  hasDisruptions,
  t,
  dateHeading,
  loggedInTeacher,
  onlyMyClasses = false,
  onToggleMyClasses,
}: TimetableBoardProps) {
  const visibleSessions =
    loggedInTeacher && onlyMyClasses
      ? sessions.filter((s) => s.teacher === loggedInTeacher)
      : sessions;

  const sessionsBySlot = new Map<number, SessionState[]>();
  for (const slot of config.slots) {
    sessionsBySlot.set(slot.id, []);
  }
  for (const s of visibleSessions) {
    const list = sessionsBySlot.get(s.slot) ?? [];
    list.push(s);
    sessionsBySlot.set(s.slot, list);
  }

  const changedCount = sessions.filter(
    (s) =>
      !s.cancelled &&
      (s.changedFields.slot || s.changedFields.teacher || s.changedFields.room),
  ).length;
  const cancelledCount = sessions.filter((s) => s.cancelled).length;

  return (
    <section
      aria-label={t.scheduleTitle}
      className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
    >
      {/* College Letterhead Banner */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 overflow-hidden">
        <img
          src="/assets/aistudio/Screenshot_2026-12-22_151859_2706bd71.png"
          alt="JSPM's Rajarshi Shahu College of Engineering — An Empowered Autonomous Institute Affiliated to Savitribai Phule Pune University, Approved by AICTE, Accredited by NBA (UG Programs), Accredited by NAAC With A Grade, MHRD-NIRF Rank: 151-200"
          referrerPolicy="no-referrer"
          className="w-full h-auto max-h-28 object-contain object-center mx-auto block select-none"
        />
      </div>

      {/* Card Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#18202C]">
            {dateHeading} — {t.scheduleTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {t.sessionsSummary(sessions.length, changedCount, cancelledCount)}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Faculty "My classes" filter when logged in as a faculty member */}
          {loggedInTeacher && onToggleMyClasses && (
            <div
              role="group"
              aria-label="Class filter"
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                onClick={() => onToggleMyClasses(false)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !onlyMyClasses
                    ? 'bg-white text-[#18202C] shadow-xs'
                    : 'text-slate-600 hover:text-[#18202C]'
                }`}
              >
                {t.allClasses}
              </button>
              <button
                type="button"
                onClick={() => onToggleMyClasses(true)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  onlyMyClasses
                    ? 'bg-white text-[#18202C] shadow-xs'
                    : 'text-slate-600 hover:text-[#18202C]'
                }`}
              >
                {t.myClassesOnly}
              </button>
            </div>
          )}

          {/* Deterministic Validator Badge */}
          {validation.valid ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {t.verifiedNoClashes}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-xs font-semibold text-red-800 whitespace-nowrap shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 text-[#DC1E1E] shrink-0" />
              {t.issuesFound(validation.issues.length)}
            </span>
          )}

          {/* Segmented View Toggle */}
          <div
            role="group"
            aria-label="Timetable view mode"
            className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('timeline')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'timeline'
                  ? 'bg-white text-[#18202C] shadow-xs'
                  : 'text-slate-600 hover:text-[#18202C]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              {t.viewSchedule}
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-[#18202C] shadow-xs'
                  : 'text-slate-600 hover:text-[#18202C]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              {t.viewTable}
            </button>
          </div>
        </div>
      </div>

      {/* Validation issues list (only shown if invalid) */}
      {!validation.valid && (
        <div className="px-5 py-3 bg-red-50 border-b border-red-200 text-xs text-red-900 space-y-1">
          <p className="font-semibold">{t.validatorConflicts}</p>
          <ul className="list-disc pl-4 space-y-0.5">
            {validation.issues.map((issue, idx) => (
              <li key={`${issue.code}-${idx}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Timeline Card View */}
      {viewMode === 'timeline' ? (
        <div className="divide-y divide-slate-100">
          {config.slots.map((slot) => {
            const slotSessions = sessionsBySlot.get(slot.id) ?? [];
            return (
              <div
                key={slot.id}
                className="flex items-start gap-4 sm:gap-6 px-5 py-4"
              >
                {/* Left Time Gutter */}
                <div className="w-14 sm:w-16 shrink-0 text-right pt-2.5 tabular-nums">
                  <div className="text-sm font-bold text-[#18202C] leading-tight">
                    {slot.startDisplay}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 leading-tight mt-0.5">
                    {slot.meridiem}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 mt-1">
                    {slot.label}
                  </div>
                </div>

                {/* Right Schedule Blocks */}
                <div className="flex-1 min-w-0 space-y-2.5">
                  {slotSessions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-400">
                      {t.noClassesInSlot(slot.label)}
                    </div>
                  ) : (
                    slotSessions.map((session) => {
                      const anyChanged =
                        !session.cancelled &&
                        (session.changedFields.slot ||
                          session.changedFields.teacher ||
                          session.changedFields.room);
                      const isMine =
                        Boolean(loggedInTeacher) &&
                        session.teacher === loggedInTeacher &&
                        !session.cancelled;

                      const styleObj =
                        !session.cancelled && !anyChanged && session.isLab
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent-border)',
                            }
                          : isMine && !anyChanged
                            ? { borderColor: 'var(--accent)' }
                            : undefined;

                      const cardClasses = session.cancelled
                        ? 'bg-[#DC1E1E] text-white border border-[#B91C1C]'
                        : anyChanged
                          ? 'bg-white text-[#18202C] border-2 border-[#EAB308]'
                          : session.isLab
                            ? 'text-[#18202C] border'
                            : isMine
                              ? 'bg-[#F3F5F7] text-[#18202C] border-2'
                              : 'bg-[#F3F5F7] text-[#18202C] border border-[#E6E9EE]';

                      return (
                        <article
                          key={session.id}
                          style={styleObj}
                          className={`rounded-xl px-4 py-3 transition-colors duration-150 ${cardClasses}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div
                                className={`text-xs font-medium tabular-nums flex flex-wrap items-center gap-1.5 ${
                                  session.cancelled
                                    ? 'text-red-100'
                                    : 'text-slate-600'
                                }`}
                              >
                                <span
                                  className={
                                    session.changedFields.slot && !session.cancelled
                                      ? 'bg-yellow-200 text-yellow-950 font-semibold px-1.5 py-0.5 rounded'
                                      : ''
                                  }
                                >
                                  {getSlotLabel(session.slot, config)}
                                  {session.changedFields.slot && !session.cancelled && (
                                    <span className="font-normal text-yellow-800 ml-1">
                                      ({t.wasLabel}{' '}
                                      {getSlotLabel(session.original.slot, config)})
                                    </span>
                                  )}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold">
                                  {session.className}
                                </span>
                                {session.isLab && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{t.labBadge}</span>
                                  </>
                                )}
                              </div>

                              <h3
                                className={`text-base font-bold tracking-tight mt-0.5 ${
                                  session.cancelled
                                    ? 'text-white line-through decoration-red-200'
                                    : 'text-[#18202C]'
                                }`}
                              >
                                {session.subject}
                              </h3>
                            </div>

                            {session.cancelled ? (
                              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white text-[#B91C1C] shrink-0">
                                {t.cancelledBadge}
                              </span>
                            ) : anyChanged ? (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-yellow-200 text-yellow-950 shrink-0">
                                {t.updatedBadge}
                              </span>
                            ) : isMine ? (
                              <span
                                className="text-[11px] font-semibold px-2 py-0.5 rounded text-white shrink-0"
                                style={{ backgroundColor: 'var(--accent)' }}
                              >
                                {loggedInTeacher}
                              </span>
                            ) : null}
                          </div>

                          <div
                            className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs ${
                              session.cancelled ? 'text-red-100' : 'text-slate-700'
                            }`}
                          >
                            <span
                              className={
                                session.changedFields.teacher && !session.cancelled
                                  ? 'bg-yellow-200 text-yellow-950 font-semibold px-1.5 py-0.5 rounded'
                                  : 'font-medium'
                              }
                            >
                              {session.teacher}
                              {session.changedFields.teacher && !session.cancelled && (
                                <span className="font-normal text-yellow-800 ml-1">
                                  ({t.wasLabel} {session.original.teacher})
                                </span>
                              )}
                            </span>

                            <span
                              aria-hidden="true"
                              className={
                                session.cancelled ? 'text-red-200' : 'text-slate-300'
                              }
                            >
                              /
                            </span>

                            <span
                              className={
                                session.changedFields.room && !session.cancelled
                                  ? 'bg-yellow-200 text-yellow-950 font-semibold px-1.5 py-0.5 rounded'
                                  : 'font-medium'
                              }
                            >
                              {formatRoomName(session.room, config)}
                              {session.changedFields.room && !session.cancelled && (
                                <span className="font-normal text-yellow-800 ml-1">
                                  ({t.wasLabel}{' '}
                                  {formatRoomName(session.original.room, config)})
                                </span>
                              )}
                            </span>
                          </div>

                          {session.cancelled && session.cancelReason && (
                            <p className="mt-2 text-xs text-red-50 leading-relaxed border-t border-red-400/50 pt-1.5">
                              {session.cancelReason}
                            </p>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Classic Tabular Timetable View */
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">{t.tableHeaders.time}</th>
                <th className="py-2.5 px-4">{t.tableHeaders.class}</th>
                <th className="py-2.5 px-4">{t.tableHeaders.subject}</th>
                <th className="py-2.5 px-4">{t.tableHeaders.faculty}</th>
                <th className="py-2.5 px-4">{t.tableHeaders.room}</th>
                <th className="py-2.5 px-4">{t.tableHeaders.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visibleSessions.map((session) => {
                const anyChanged =
                  !session.cancelled &&
                  (session.changedFields.slot ||
                    session.changedFields.teacher ||
                    session.changedFields.room);

                return (
                  <tr
                    key={session.id}
                    className={
                      session.cancelled
                        ? 'bg-red-100/90 text-red-950'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    <td
                      className={`py-3 px-4 tabular-nums font-mono text-xs whitespace-nowrap ${
                        session.changedFields.slot && !session.cancelled
                          ? 'bg-yellow-200 text-yellow-950 font-semibold'
                          : ''
                      }`}
                    >
                      <div>{getSlotLabel(session.slot, config)}</div>
                      {session.changedFields.slot && !session.cancelled && (
                        <div className="text-[11px] font-sans font-normal text-yellow-800">
                          {t.wasLabel} {getSlotLabel(session.original.slot, config)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold whitespace-nowrap">
                      {session.className}
                    </td>
                    <td
                      className={`py-3 px-4 font-medium ${
                        session.cancelled ? 'line-through' : ''
                      }`}
                    >
                      <span>{session.subject}</span>
                      {session.isLab && (
                        <span className="ml-1.5 text-[11px] text-slate-500 font-normal">
                          ({t.labBadge})
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap ${
                        session.changedFields.teacher && !session.cancelled
                          ? 'bg-yellow-200 text-yellow-950 font-semibold'
                          : ''
                      }`}
                    >
                      <div>{session.teacher}</div>
                      {session.changedFields.teacher && !session.cancelled && (
                        <div className="text-[11px] font-normal text-yellow-800">
                          {t.wasLabel} {session.original.teacher}
                        </div>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 whitespace-nowrap ${
                        session.changedFields.room && !session.cancelled
                          ? 'bg-yellow-200 text-yellow-950 font-semibold'
                          : ''
                      }`}
                    >
                      <div>{formatRoomName(session.room, config)}</div>
                      {session.changedFields.room && !session.cancelled && (
                        <div className="text-[11px] font-normal text-yellow-800">
                          {t.wasLabel}{' '}
                          {formatRoomName(session.original.room, config)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {session.cancelled ? (
                        <span className="font-bold text-[#B91C1C]">
                          {t.cancelledBadge}
                        </span>
                      ) : anyChanged ? (
                        <span className="font-semibold text-yellow-900">
                          {t.updatedBadge}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          {t.scheduledBadge}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quiet Color Legend */}
      <div className="px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#F3F5F7] border border-slate-300" />
          {t.legend.lecture}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-xs border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
            }}
          />
          {t.legend.lab}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-yellow-200 border border-yellow-500" />
          {t.legend.changed}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-[#DC1E1E]" />
          {t.legend.cancelled}
        </span>
        {!hasDisruptions && (
          <span className="ml-auto text-slate-400">{t.legend.hint}</span>
        )}
      </div>
    </section>
  );
}
