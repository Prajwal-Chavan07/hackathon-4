import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  Clock,
  Globe,
  History,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Palette,
  Plus,
  RotateCcw,
  Send,
  Settings,
  Trash2,
  UserCheck,
} from 'lucide-react';
import configJson from './data/timetableConfig.json';
import { applyThemeVariables, THEMES, type ThemeId } from './data/themes';
import { TRANSLATIONS, type LanguageCode } from './i18n/translations';
import type {
  BaseSession,
  Disruption,
  HistoryEntry,
  LLMSettings,
  ParsedDisruptionClarify,
  SessionState,
  TimetableConfig,
} from './engine/types';
import {
  applyDisruptions,
  createInitialSessions,
  formatRoomName,
  getSlotRangeLabel,
  validateTimetable,
} from './engine/scheduler';
import { createDisruptionsFromParse } from './engine/parser';
import { parseWithOptionalLLM } from './engine/llmParser';
import { TimetableBoard } from './components/TimetableBoard';
import { ResultPanel } from './components/ResultPanel';
import { SettingsModal } from './components/SettingsModal';
import { LoginModal, type AuthUser } from './components/LoginModal';
import { AddTimetableModal } from './components/AddTimetableModal';
import { FacultyLoginPage } from './components/FacultyLoginPage';

const baseConfig = configJson as TimetableConfig;

const DEFAULT_DATE_KEY = '2026-12-22';
const BASE_WEEK_DATES = [
  '2026-12-21',
  '2026-12-22',
  '2026-12-23',
  '2026-12-24',
  '2026-12-25',
];

const STORAGE_KEYS = {
  llm: 'classrescue_llm_settings_v1',
  theme: 'classrescue_theme_v1',
  lang: 'classrescue_lang_v1',
  auth: 'classrescue_auth_user_v1',
  customDates: 'classrescue_upcoming_timetables_v1',
};

const EXAMPLE_CHIPS = [
  'Patil sir is on leave after 11',
  'Lab 2 PCs are down today',
  'Deshmukh sir is absent today',
  'Room 302 needed for exam at 11',
  'Joshi not available till 12',
  'Patil is absent',
];

const DEFAULT_LLM_SETTINGS: LLMSettings = {
  enabled: false,
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiKey: '',
};

interface DayScheduleState {
  baseSessions: BaseSession[];
  sessions: SessionState[];
  disruptions: Disruption[];
  history: HistoryEntry[];
}

function buildConfigForDate(sessions: BaseSession[]): TimetableConfig {
  return {
    ...baseConfig,
    sessions,
  };
}

function formatDateChip(isoDate: string): { day: string; dateNum: string; full: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  const day = dt
    .toLocaleDateString('en-US', { weekday: 'short' })
    .toUpperCase();
  const dateNum = String(d ?? dt.getDate());
  const full = dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return { day, dateNum, full };
}

function loadLLMSettings(): LLMSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.llm);
    if (!raw) return DEFAULT_LLM_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<LLMSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
          ? parsed.baseUrl
          : DEFAULT_LLM_SETTINGS.baseUrl,
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model
          : DEFAULT_LLM_SETTINGS.model,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    };
  } catch {
    return DEFAULT_LLM_SETTINGS;
  }
}

function loadTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (THEMES.some((t) => t.id === saved)) return saved as ThemeId;
  } catch {
    // Ignore storage error
  }
  return 'crimson';
}

function loadLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.lang);
    if (saved === 'en' || saved === 'hi' || saved === 'mr') return saved;
  } catch {
    // Ignore storage error
  }
  return 'en';
}

function loadAuthUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.auth);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      typeof parsed.id === 'string' &&
      typeof parsed.name === 'string' &&
      (parsed.role === 'faculty' || parsed.role === 'coordinator')
    ) {
      return parsed as AuthUser;
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

function loadCustomSchedules(): Record<string, DayScheduleState> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.customDates);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, BaseSession[]>;
    const result: Record<string, DayScheduleState> = {};
    for (const [dateKey, list] of Object.entries(parsed)) {
      if (!Array.isArray(list) || list.length === 0) continue;
      const cfg = buildConfigForDate(list);
      result[dateKey] = {
        baseSessions: list,
        sessions: createInitialSessions(cfg),
        disruptions: [],
        history: [],
      };
    }
    return result;
  } catch {
    return {};
  }
}

export default function App() {
  const [schedulesByDate, setSchedulesByDate] = useState<
    Record<string, DayScheduleState>
  >(() => {
    const custom = loadCustomSchedules();
    return {
      [DEFAULT_DATE_KEY]: {
        baseSessions: baseConfig.sessions,
        sessions: createInitialSessions(baseConfig),
        disruptions: [],
        history: [],
      },
      ...custom,
    };
  });

  const [selectedDateKey, setSelectedDateKey] = useState(DEFAULT_DATE_KEY);
  const [clarification, setClarification] =
    useState<ParsedDisruptionClarify | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('timeline');
  const [activeSection, setActiveSection] = useState<
    'timetable' | 'report' | 'history'
  >('timetable');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [addDateOpen, setAddDateOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [onlyMyClasses, setOnlyMyClasses] = useState(false);

  const [llmSettings, setLLMSettings] = useState<LLMSettings>(loadLLMSettings);
  const [themeId, setThemeId] = useState<ThemeId>(loadTheme);
  const [language, setLanguage] = useState<LanguageCode>(loadLanguage);
  const [authUser, setAuthUser] = useState<AuthUser | null>(loadAuthUser);

  const inputRef = useRef<HTMLInputElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const t = TRANSLATIONS[language];

  useEffect(() => {
    applyThemeVariables(themeId);
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, themeId);
    } catch {
      // Ignore storage error
    }
  }, [themeId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.lang, language);
    } catch {
      // Ignore storage error
    }
  }, [language]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.llm, JSON.stringify(llmSettings));
    } catch {
      // Ignore storage error
    }
  }, [llmSettings]);

  useEffect(() => {
    try {
      if (authUser) {
        window.localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(authUser));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.auth);
      }
    } catch {
      // Ignore storage error
    }
  }, [authUser]);

  // Close theme dropdown on outside click
  useEffect(() => {
    if (!themeMenuOpen) return;
    const onOutside = (ev: MouseEvent) => {
      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(ev.target as Node)
      ) {
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [themeMenuOpen]);

  // Persist custom upcoming dates whenever they change
  useEffect(() => {
    try {
      const toSave: Record<string, BaseSession[]> = {};
      for (const [dateKey, data] of Object.entries(schedulesByDate)) {
        if (dateKey === DEFAULT_DATE_KEY) continue;
        toSave[dateKey] = data.baseSessions;
      }
      window.localStorage.setItem(
        STORAGE_KEYS.customDates,
        JSON.stringify(toSave),
      );
    } catch {
      // Ignore storage error
    }
  }, [schedulesByDate]);

  const allDateKeys = useMemo(() => {
    const keys = new Set<string>([
      ...BASE_WEEK_DATES,
      ...Object.keys(schedulesByDate),
    ]);
    return Array.from(keys).sort();
  }, [schedulesByDate]);

  const activeDay = schedulesByDate[selectedDateKey];
  const activeConfig = useMemo(
    () =>
      buildConfigForDate(
        activeDay ? activeDay.baseSessions : baseConfig.sessions,
      ),
    [activeDay],
  );
  const selectedDateMeta = formatDateChip(selectedDateKey);

  const currentValidation = activeDay
    ? validateTimetable(
        activeDay.sessions,
        activeDay.disruptions,
        activeConfig,
      )
    : { valid: true, issues: [] };

  const latestEntry =
    activeDay && activeDay.history.length > 0
      ? activeDay.history[activeDay.history.length - 1]
      : null;

  const loggedInTeacher =
    authUser && authUser.role === 'faculty' ? authUser.name : null;

  const handleSubmit = async (rawOverride?: string) => {
    const message = (rawOverride ?? inputValue).trim();
    if (!message || isSubmitting || !activeDay) return;

    setIsSubmitting(true);
    try {
      const parsed = await parseWithOptionalLLM(
        message,
        activeConfig,
        llmSettings,
      );

      if (!parsed.ok) {
        setClarification(parsed);
        return;
      }

      setClarification(null);
      const idPrefix = `${selectedDateKey}-d${activeDay.history.length + 1}`;
      const newDisruptions = createDisruptionsFromParse(
        parsed,
        message,
        idPrefix,
      );
      const resolution = applyDisruptions(
        activeDay.sessions,
        activeDay.disruptions,
        newDisruptions,
        activeConfig,
      );

      const entry: HistoryEntry = {
        id: idPrefix,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        rawMessage: message,
        parsed,
        resolution,
      };

      setSchedulesByDate((prev) => ({
        ...prev,
        [selectedDateKey]: {
          ...prev[selectedDateKey],
          sessions: resolution.sessions,
          disruptions: resolution.disruptions,
          history: [...prev[selectedDateKey].history, entry],
        },
      }));
      setInputValue('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetDay = () => {
    if (!activeDay) return;
    setSchedulesByDate((prev) => ({
      ...prev,
      [selectedDateKey]: {
        baseSessions: activeDay.baseSessions,
        sessions: createInitialSessions(activeConfig),
        disruptions: [],
        history: [],
      },
    }));
    setClarification(null);
    setInputValue('');
    inputRef.current?.focus();
  };

  const handleSaveUpcomingDate = (dateKey: string, list: BaseSession[]) => {
    const cfg = buildConfigForDate(list);
    setSchedulesByDate((prev) => ({
      ...prev,
      [dateKey]: {
        baseSessions: list,
        sessions: createInitialSessions(cfg),
        disruptions: [],
        history: [],
      },
    }));
    setSelectedDateKey(dateKey);
    setClarification(null);
  };

  const handleDeleteUpcomingDate = (dateKey: string) => {
    if (dateKey === DEFAULT_DATE_KEY) return;
    setSchedulesByDate((prev) => {
      const next = { ...prev };
      delete next[dateKey];
      return next;
    });
    setSelectedDateKey(DEFAULT_DATE_KEY);
    setClarification(null);
  };

  const handleQuickFill = (sample: string) => {
    setInputValue(sample);
    inputRef.current?.focus();
  };

  const handleLogin = (user: AuthUser) => {
    setAuthUser(user);
    setOnlyMyClasses(false);
  };

  const handleLogout = () => {
    setAuthUser(null);
    setOnlyMyClasses(false);
  };

  const activeTheme = THEMES.find((th) => th.id === themeId) ?? THEMES[0];

  if (!authUser) {
    return (
      <FacultyLoginPage
        teachers={baseConfig.teachers}
        onLogin={handleLogin}
        language={language}
        onLanguageChange={setLanguage}
        themeId={themeId}
        onThemeChange={setThemeId}
        t={t}
        eventLabel={`${baseConfig.department} · ${baseConfig.college}`}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#18202C] flex flex-col">
      {/* Dynamic Theme Header Band */}
      <header
        className="text-white transition-colors duration-200"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3 sm:gap-5">
          <a
            href="#top"
            className="font-bold text-lg tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ClassRescue
          </a>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Language Switcher (English / Hindi / Marathi) */}
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors cursor-pointer shrink-0">
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <select
                aria-label={t.languageSectionTitle}
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
              >
                <option value="en" className="text-[#18202C] bg-white">
                  EN
                </option>
                <option value="hi" className="text-[#18202C] bg-white">
                  हिन्दी
                </option>
                <option value="mr" className="text-[#18202C] bg-white">
                  मराठी
                </option>
              </select>
            </label>

            {/* Color Theme Picker Dropdown */}
            <div ref={themeMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((prev) => !prev)}
                aria-label={t.themeSectionTitle}
                aria-expanded={themeMenuOpen}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/80"
                  style={{ backgroundColor: activeTheme.accent }}
                />
              </button>

              {themeMenuOpen && (
                <div className="absolute right-0 mt-2 w-44 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-40">
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t.themeSectionTitle}
                  </p>
                  {THEMES.map((th) => {
                    const isCurrent = th.id === themeId;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => {
                          setThemeId(th.id);
                          setThemeMenuOpen(false);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs font-medium text-[#18202C] hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/10"
                            style={{ backgroundColor: th.accent }}
                          />
                          {t.themes[th.id]}
                        </span>
                        {isCurrent && (
                          <Check className="w-3.5 h-3.5 text-slate-700" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Faculty Login / Logout */}
            {authUser ? (
              <div className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{authUser.name}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={t.logout}
                  title={t.logout}
                  className="ml-1 p-0.5 rounded hover:bg-white/20 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setLoginOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white/95 hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.login}</span>
              </button>
            )}

            {/* Settings */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t.settings}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white/95 hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.settings}</span>
            </button>

            {/* Reset Day */}
            <button
              type="button"
              onClick={handleResetDay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.resetDay}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Weekday & Upcoming Dates Strip */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div
            className="flex items-center gap-2.5 sm:gap-4 overflow-x-auto"
            role="tablist"
            aria-label="Schedule dates"
          >
            {allDateKeys.map((iso) => {
              const info = formatDateChip(iso);
              const isSelected = selectedDateKey === iso;
              const hasSchedule = Boolean(schedulesByDate[iso]);

              return (
                <button
                  key={iso}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedDateKey(iso);
                    setClarification(null);
                  }}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group shrink-0"
                >
                  <span
                    className={`text-[10px] font-semibold tracking-wider ${
                      isSelected ? '' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                    style={isSelected ? { color: 'var(--accent)' } : undefined}
                  >
                    {info.day}
                  </span>
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold tabular-nums transition-colors ${
                      isSelected
                        ? 'text-white'
                        : 'text-[#18202C] group-hover:bg-slate-100'
                    }`}
                    style={
                      isSelected
                        ? { backgroundColor: 'var(--accent)' }
                        : undefined
                    }
                  >
                    {info.dateNum}
                  </span>
                  <span
                    className={`w-1 h-1 rounded-full ${
                      hasSchedule ? '' : 'bg-transparent'
                    }`}
                    style={
                      hasSchedule
                        ? {
                            backgroundColor: isSelected
                              ? 'var(--accent)'
                              : '#94A3B8',
                          }
                        : undefined
                    }
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline text-xs text-slate-500 tabular-nums">
              {baseConfig.event} ·{' '}
              {activeDay ? activeDay.disruptions.length : 0}{' '}
              {activeDay && activeDay.disruptions.length === 1
                ? t.disruptionLogged
                : t.disruptionsLogged}
            </span>

            {selectedDateKey !== DEFAULT_DATE_KEY && activeDay && (
              <button
                type="button"
                onClick={() => handleDeleteUpcomingDate(selectedDateKey)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t.deleteDateBtn}
              </button>
            )}

            <button
              type="button"
              onClick={() => setAddDateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              {t.addTimetable}
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Section Navigation Tabs */}
      {activeDay && (
        <nav
          aria-label="Workspace sections"
          className="bg-white border-b border-slate-200"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 sm:gap-6 overflow-x-auto">
            {(
              [
                {
                  id: 'timetable' as const,
                  label: t.navTimetable,
                  icon: CalendarDays,
                  count: null,
                },
                {
                  id: 'report' as const,
                  label: t.reportTitle,
                  icon: MessageSquarePlus,
                  count: null,
                },
                {
                  id: 'history' as const,
                  label: t.historyTitle,
                  icon: History,
                  count: activeDay.history.length,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={`inline-flex items-center gap-2 py-3 px-1 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#18202C]'
                      : 'border-transparent text-slate-500 hover:text-[#18202C]'
                  }`}
                  style={
                    active ? { borderBottomColor: 'var(--accent)', color: 'var(--accent-dark)' } : undefined
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== null && (
                    <span
                      className="text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent-dark)',
                            }
                          : {
                              backgroundColor: '#F1F5F9',
                              color: '#475569',
                            }
                      }
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Main Content Workspace */}
      <main id="top" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6">
        {!activeDay ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center max-w-xl mx-auto mt-6">
            <h1 className="text-lg font-bold text-[#18202C]">
              {t.noTimetableTitle}
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              {t.noTimetableBody(selectedDateMeta.full)}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setAddDateOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                {t.addForDateBtn(selectedDateMeta.full)}
              </button>
              <button
                type="button"
                onClick={() => setSelectedDateKey(DEFAULT_DATE_KEY)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 text-[#18202C] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {t.returnToDefaultBtn}
              </button>
            </div>
          </div>
        ) : activeSection === 'timetable' ? (
          <div className="space-y-4">
            <TimetableBoard
              sessions={activeDay.sessions}
              config={activeConfig}
              validation={currentValidation}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              hasDisruptions={activeDay.disruptions.length > 0}
              t={t}
              dateHeading={selectedDateMeta.full}
              loggedInTeacher={loggedInTeacher}
              onlyMyClasses={onlyMyClasses}
              onToggleMyClasses={setOnlyMyClasses}
            />

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setActiveSection('history')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-[#18202C] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                {t.historyTitle} ({activeDay.history.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('report')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                {t.reportTitle}
              </button>
            </div>
          </div>
        ) : activeSection === 'report' ? (
          <div className="space-y-5">
            {/* Message Composer */}
            <section
              aria-label={t.reportTitle}
              className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-[#18202C]">
                    {t.reportTitle}
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t.reportSubtitle}
                  </p>
                </div>

                {loggedInTeacher && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleSubmit(
                        `${loggedInTeacher} sir is on leave after 11`,
                      )
                    }
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent-dark)',
                    }}
                  >
                    {t.quickLeaveBtn}
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSubmit();
                }}
                className="flex items-center gap-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={t.inputPlaceholder}
                  aria-label={t.reportTitle}
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-[#18202C] placeholder:text-slate-400 focus:outline-none focus:ring-2"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || !inputValue.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-45 disabled:cursor-not-allowed transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Send className="w-4 h-4" />
                  {t.send}
                </button>
              </form>

              {/* Example-message chips */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500">
                  {t.tryExample}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void handleSubmit(chip)}
                      className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F6F7F9] text-[#18202C] hover:border-slate-400 transition-colors cursor-pointer text-left"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* 4-Section Result Panel */}
            <ResultPanel
              latestEntry={latestEntry}
              clarification={clarification}
              config={activeConfig}
              onQuickFill={handleQuickFill}
              t={t}
              dateHeading={selectedDateMeta.full}
            />

            {latestEntry && (
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveSection('history')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-[#18202C] hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  {t.historyTitle} ({activeDay.history.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('timetable')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  {t.viewUpdatedTimetable}
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Dedicated Disruptions So Far Section */
          <section
            aria-label={t.historyTitle}
            className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-[#18202C]">
                  {t.historyTitle}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {selectedDateMeta.full} · {t.historyCount(activeDay.history.length)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('report')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                {t.reportTitle}
              </button>
            </div>

            {activeDay.history.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-3">
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  {t.historyEmpty}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSection('report')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  {t.reportTitle}
                </button>
              </div>
            ) : (
              <ol className="divide-y divide-slate-100">
                {activeDay.history.map((entry, idx) => (
                  <li key={entry.id} className="p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="text-sm font-bold text-[#18202C]">
                          &ldquo;{entry.rawMessage}&rdquo;
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400 tabular-nums shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        {entry.timestamp}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-[#18202C]">
                        {entry.parsed.entities
                          .map((e) =>
                            e.type === 'room'
                              ? formatRoomName(e.name, activeConfig)
                              : e.name,
                          )
                          .join(' & ')}{' '}
                        {t.unavailableLabel}{' '}
                        <span className="font-mono tabular-nums">
                          {getSlotRangeLabel(
                            entry.parsed.fromSlot,
                            entry.parsed.toSlot,
                            activeConfig,
                          )}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.resolution.changes.length === 0
                          ? t.noChanges
                          : t.sessionsTouched(entry.resolution.changes.length)}
                      </span>
                      {entry.resolution.unresolvedCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#B91C1C] font-semibold">
                            {entry.resolution.unresolvedCount} {t.cancelledWord}
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-xs text-slate-500">
                      {entry.parsed.timeNote}
                    </p>

                    {entry.resolution.invalidatedEarlierFixes.length > 0 && (
                      <div className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950 font-medium">
                        {entry.resolution.invalidatedEarlierFixes.join(' ')}
                      </div>
                    )}

                    {entry.resolution.changes.length > 0 && (
                      <ul className="space-y-1.5 pt-1">
                        {entry.resolution.changes.map((ch) => (
                          <li
                            key={ch.sessionId}
                            className={`text-xs rounded-lg px-3 py-2 border ${
                              ch.status === 'cancelled'
                                ? 'bg-red-50 border-red-200 text-red-950'
                                : 'bg-yellow-50/70 border-yellow-200 text-[#18202C]'
                            }`}
                          >
                            <span className="font-semibold">
                              {ch.className} · {ch.subject}
                            </span>
                            {ch.status === 'cancelled' || !ch.after ? (
                              <span className="ml-1.5 font-bold text-[#B91C1C]">
                                — {t.cancelledBadge}
                              </span>
                            ) : (
                              <span className="ml-1.5 text-slate-700">
                                → {getSlotRangeLabel(ch.after.slot, ch.after.slot, activeConfig)} ·{' '}
                                {ch.after.teacher} ·{' '}
                                {formatRoomName(ch.after.room, activeConfig)}
                              </span>
                            )}
                            <p className="text-slate-600 mt-0.5">{ch.reason}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={llmSettings}
        onSave={setLLMSettings}
        config={activeConfig}
        language={language}
        onLanguageChange={setLanguage}
        themeId={themeId}
        onThemeChange={setThemeId}
        t={t}
      />

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        teachers={baseConfig.teachers}
        onLogin={handleLogin}
        t={t}
      />

      <AddTimetableModal
        open={addDateOpen}
        initialDate={
          !schedulesByDate[selectedDateKey] ? selectedDateKey : '2026-12-23'
        }
        onClose={() => setAddDateOpen(false)}
        config={baseConfig}
        onSaveDate={handleSaveUpcomingDate}
        t={t}
      />
    </div>
  );
}
