import { Check, X } from 'lucide-react';
import type { LLMSettings, TimetableConfig } from '../engine/types';
import { formatRoomName } from '../engine/scheduler';
import { THEMES, type ThemeId } from '../data/themes';
import {
  TRANSLATIONS,
  type LanguageCode,
  type TranslationDict,
} from '../i18n/translations';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: LLMSettings;
  onSave: (next: LLMSettings) => void;
  config: TimetableConfig;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  themeId: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  t: TranslationDict;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  onSave,
  config,
  language,
  onLanguageChange,
  themeId,
  onThemeChange,
  t,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.settings}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 text-white flex items-center justify-between"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <div>
            <h2 className="text-base font-bold">{t.settings}</h2>
            <p
              className="text-xs mt-0.5"
              style={{ color: 'var(--accent-muted-text)' }}
            >
              {t.themeSectionTitle} · {t.languageSectionTitle} · Optional LLM
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Language Selection */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              {t.languageSectionTitle}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => {
                const active = language === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onLanguageChange(code)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'text-white border-transparent'
                        : 'bg-slate-50 text-[#18202C] border-slate-200 hover:bg-slate-100'
                    }`}
                    style={
                      active ? { backgroundColor: 'var(--accent)' } : undefined
                    }
                  >
                    {TRANSLATIONS[code].langName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme Selection */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              {t.themeSectionTitle}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {THEMES.map((theme) => {
                const active = themeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onThemeChange(theme.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-800 bg-slate-50 text-[#18202C]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: theme.accent }}
                    >
                      {active && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span className="truncate">{t.themes[theme.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Optional LLM toggle */}
          <div className="space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) =>
                  onSave({ ...settings, enabled: e.target.checked })
                }
                className="mt-1 w-4 h-4"
                style={{ accentColor: 'var(--accent)' }}
              />
              <div>
                <span className="text-sm font-semibold text-[#18202C] block">
                  Use optional LLM for message extraction
                </span>
                <span className="text-xs text-slate-600">
                  Returns structured JSON {'{entities, from, to}'}. Validated
                  against timetable data and falls back to rules automatically.
                </span>
              </div>
            </label>

            <div className="space-y-2.5 pt-1">
              <div>
                <label
                  htmlFor="llm-base-url"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Base URL
                </label>
                <input
                  id="llm-base-url"
                  type="url"
                  value={settings.baseUrl}
                  onChange={(e) =>
                    onSave({ ...settings, baseUrl: e.target.value })
                  }
                  placeholder="https://api.openai.com/v1"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor="llm-model"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Model
                </label>
                <input
                  id="llm-model"
                  type="text"
                  value={settings.model}
                  onChange={(e) =>
                    onSave({ ...settings, model: e.target.value })
                  }
                  placeholder="gpt-4o-mini"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor="llm-api-key"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  API Key (stored in browser localStorage only)
                </label>
                <input
                  id="llm-api-key"
                  type="password"
                  value={settings.apiKey}
                  onChange={(e) =>
                    onSave({ ...settings, apiKey: e.target.value })
                  }
                  placeholder="sk-..."
                  autoComplete="off"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 font-mono"
                />
              </div>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Configured free periods quick reference */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Configured Free Periods (plus scheduled slots)
            </h3>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-xs text-left">
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(config.freePeriods).map(([name, meta]) => (
                    <tr key={name} className="bg-slate-50/60">
                      <td className="py-2 px-3 font-semibold text-[#18202C]">
                        {config.rooms[name]
                          ? formatRoomName(name, config)
                          : name}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                        {meta.label}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
          {settings.apiKey && (
            <button
              type="button"
              onClick={() =>
                onSave({ ...settings, enabled: false, apiKey: '' })
              }
              className="px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            >
              Clear key
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-[#18202C] text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
