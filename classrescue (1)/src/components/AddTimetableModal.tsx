import { useEffect, useState } from 'react';
import { Copy, Plus, Trash2, X } from 'lucide-react';
import type { BaseSession, TimetableConfig } from '../engine/types';
import { formatRoomName, validateTimetable } from '../engine/scheduler';
import type { TranslationDict } from '../i18n/translations';

interface DraftRow {
  tempId: string;
  slot: number;
  className: string;
  subject: string;
  teacher: string;
  room: string;
  isLab: boolean;
}

interface AddTimetableModalProps {
  open: boolean;
  initialDate: string;
  onClose: () => void;
  config: TimetableConfig;
  onSaveDate: (dateKey: string, sessions: BaseSession[]) => void;
  t: TranslationDict;
}

export function AddTimetableModal({
  open,
  initialDate,
  onClose,
  config,
  onSaveDate,
  t,
}: AddTimetableModalProps) {
  const roomIds = Object.keys(config.rooms);
  const [dateKey, setDateKey] = useState(initialDate);
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setDateKey(initialDate);
    setErrors([]);
    setRows([
      {
        tempId: 'row-1',
        slot: config.slots[0]?.id ?? 10,
        className: 'SY-A',
        subject: 'OS',
        teacher: config.teachers[0] ?? 'Patil',
        room: roomIds[0] ?? '301',
        isLab: false,
      },
    ]);
  }, [open, initialDate, config.slots, config.teachers]);

  if (!open) return null;

  const handleCopyDefault = () => {
    setRows(
      config.sessions.map((s, idx) => ({
        tempId: `copy-${Date.now()}-${idx}`,
        slot: s.slot,
        className: s.className,
        subject: s.subject,
        teacher: s.teacher,
        room: s.room,
        isLab: s.isLab,
      })),
    );
    setErrors([]);
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        tempId: `row-${Date.now()}-${prev.length}`,
        slot: config.slots[0]?.id ?? 10,
        className: 'SY-A',
        subject: '',
        teacher: config.teachers[0] ?? 'Patil',
        room: roomIds[0] ?? '301',
        isLab: false,
      },
    ]);
  };

  const updateRow = (tempId: string, patch: Partial<DraftRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r)),
    );
    if (errors.length > 0) setErrors([]);
  };

  const removeRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
    if (errors.length > 0) setErrors([]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (!dateKey) {
      setErrors([t.addModal.dateLabel]);
      return;
    }
    if (rows.length === 0) {
      setErrors([t.addModal.emptyRowsError]);
      return;
    }
    if (rows.some((r) => !r.className.trim() || !r.subject.trim())) {
      setErrors([t.addModal.missingFieldsError]);
      return;
    }

    const built: BaseSession[] = rows.map((r, idx) => ({
      id: `${dateKey}-s${idx + 1}`,
      slot: r.slot,
      className: r.className.trim(),
      subject: r.subject.trim(),
      teacher: r.teacher,
      room: r.room,
      isLab: r.isLab,
    }));

    // Build a temporary config whose base availability includes the new date's scheduled slots
    const tempConfig: TimetableConfig = {
      ...config,
      sessions: built,
    };

    // Validate clashes and lab/lecture room types deterministically
    const check = validateTimetable(built, [], tempConfig);
    if (!check.valid) {
      setErrors(check.issues.map((i) => i.message));
      return;
    }

    onSaveDate(dateKey, built);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.addModal.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 text-white flex items-center justify-between shrink-0"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <div>
            <h2 className="text-base font-bold">{t.addModal.title}</h2>
            <p
              className="text-xs mt-0.5"
              style={{ color: 'var(--accent-muted-text)' }}
            >
              {t.addModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.addModal.cancelBtn}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 space-y-4 overflow-y-auto flex-1">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <label
                  htmlFor="upcoming-date-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t.addModal.dateLabel}
                </label>
                <input
                  id="upcoming-date-input"
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-300 font-mono tabular-nums focus:outline-none focus:ring-2"
                />
              </div>

              <button
                type="button"
                onClick={handleCopyDefault}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 text-[#18202C] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {t.addModal.copyDefaultBtn}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t.addModal.sessionsHeading}
                </h3>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addModal.addRowBtn}
                </button>
              </div>

              <div className="space-y-2">
                {rows.map((row) => (
                  <div
                    key={row.tempId}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200 rounded-xl p-2.5"
                  >
                    <select
                      value={row.slot}
                      aria-label="Time slot"
                      onChange={(e) =>
                        updateRow(row.tempId, { slot: Number(e.target.value) })
                      }
                      className="col-span-6 sm:col-span-2 px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white font-mono"
                    >
                      {config.slots.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={row.className}
                      onChange={(e) =>
                        updateRow(row.tempId, { className: e.target.value })
                      }
                      placeholder={t.addModal.classPlaceholder}
                      className="col-span-6 sm:col-span-2 px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                    />

                    <input
                      type="text"
                      value={row.subject}
                      onChange={(e) =>
                        updateRow(row.tempId, { subject: e.target.value })
                      }
                      placeholder={t.addModal.subjectPlaceholder}
                      className="col-span-12 sm:col-span-3 px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                    />

                    <select
                      value={row.teacher}
                      aria-label="Faculty"
                      onChange={(e) =>
                        updateRow(row.tempId, { teacher: e.target.value })
                      }
                      className="col-span-5 sm:col-span-2 px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                    >
                      {config.teachers.map((teacher) => (
                        <option key={teacher} value={teacher}>
                          {teacher}
                        </option>
                      ))}
                    </select>

                    <select
                      value={row.room}
                      aria-label="Room"
                      onChange={(e) => {
                        const roomVal = e.target.value;
                        const roomMeta = config.rooms[roomVal];
                        updateRow(row.tempId, {
                          room: roomVal,
                          isLab: roomMeta ? roomMeta.isLab : row.isLab,
                        });
                      }}
                      className="col-span-5 sm:col-span-2 px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                    >
                      {roomIds.map((rid) => (
                        <option key={rid} value={rid}>
                          {formatRoomName(rid, config)}
                        </option>
                      ))}
                    </select>

                    <div className="col-span-2 sm:col-span-1 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => removeRow(row.tempId)}
                        aria-label="Remove row"
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <label className="col-span-12 flex items-center gap-1.5 text-[11px] text-slate-600 px-0.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={row.isLab}
                        onChange={(e) =>
                          updateRow(row.tempId, { isLab: e.target.checked })
                        }
                        className="w-3.5 h-3.5"
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      {t.addModal.isLabLabel}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {errors.length > 0 && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-900 space-y-1">
                <p className="font-semibold">{t.addModal.validationError}</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
            >
              {t.addModal.cancelBtn}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white rounded-lg transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {t.addModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
