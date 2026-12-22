import { useState, useRef, useEffect } from 'react';
import { Check, Globe, LogIn, Palette, ShieldCheck } from 'lucide-react';
import { THEMES, type ThemeId } from '../data/themes';
import type { LanguageCode, TranslationDict } from '../i18n/translations';
import type { AuthUser } from './LoginModal';

interface FacultyLoginPageProps {
  teachers: string[];
  onLogin: (user: AuthUser) => void;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  themeId: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  t: TranslationDict;
  eventLabel: string;
}

const DEMO_PASSCODE = '1234';

export function FacultyLoginPage({
  teachers,
  onLogin,
  language,
  onLanguageChange,
  themeId,
  onThemeChange,
  t,
  eventLabel,
}: FacultyLoginPageProps) {
  const [selectedAccount, setSelectedAccount] = useState(
    teachers[0] ?? '__coordinator__',
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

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

  const activeTheme = THEMES.find((th) => th.id === themeId) ?? THEMES[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() !== DEMO_PASSCODE) {
      setError(t.loginModal.invalidPin);
      return;
    }

    setError('');
    if (selectedAccount === '__coordinator__') {
      onLogin({
        id: 'coordinator',
        name: 'Coordinator',
        role: 'coordinator',
      });
    } else {
      onLogin({
        id: selectedAccount.toLowerCase(),
        name: selectedAccount,
        role: 'faculty',
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#18202C] flex flex-col">
      {/* Top Theme Bar */}
      <header
        className="text-white transition-colors duration-200"
        style={{ backgroundColor: 'var(--accent)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <span
            className="font-bold text-lg tracking-tight whitespace-nowrap shrink-0"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            ClassRescue
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors cursor-pointer">
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <select
                aria-label={t.languageSectionTitle}
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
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

            <div ref={themeMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((prev) => !prev)}
                aria-label={t.themeSectionTitle}
                aria-expanded={themeMenuOpen}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors text-xs font-semibold cursor-pointer"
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
                          onThemeChange(th.id);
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
          </div>
        </div>
      </header>

      {/* Centered Login Gate Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          {/* Official College Letterhead Banner */}
          <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-3 overflow-hidden">
            <img
              src="/assets/aistudio/Screenshot_2026-12-22_151859_2706bd71.png"
              alt="JSPM's Rajarshi Shahu College of Engineering"
              referrerPolicy="no-referrer"
              className="w-full h-auto max-h-24 object-contain object-center mx-auto block select-none"
            />
          </div>

          <div className="p-6 sm:p-8 max-w-md mx-auto">
            <div className="text-center mb-6">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-3"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-[#18202C]">
                {t.loginModal.title}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {t.loginModal.subtitle}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="gate-account-select"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.loginModal.accountLabel}
                </label>
                <select
                  id="gate-account-select"
                  value={selectedAccount}
                  onChange={(e) => setSelectedAccount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-[#18202C] focus:outline-none focus:ring-2"
                >
                  {teachers.map((teacher) => (
                    <option key={teacher} value={teacher}>
                      {teacher}
                    </option>
                  ))}
                  <option value="__coordinator__">
                    {t.loginModal.coordinatorOption}
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="gate-pin-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.loginModal.pinLabel}
                </label>
                <input
                  id="gate-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={t.loginModal.pinPlaceholder}
                  autoComplete="off"
                  autoFocus
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-[#18202C] font-mono tracking-widest focus:outline-none focus:ring-2"
                />
              </div>

              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <LogIn className="w-4 h-4" />
                {t.loginModal.signInBtn}
              </button>

              <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-center">
                {t.loginModal.demoNote}
              </p>
            </form>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-slate-400">
        {eventLabel}
      </footer>
    </div>
  );
}
