import { useState } from 'react';
import { LogIn, X } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';

export interface AuthUser {
  id: string;
  name: string;
  role: 'faculty' | 'coordinator';
}

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  teachers: string[];
  onLogin: (user: AuthUser) => void;
  t: TranslationDict;
}

const DEMO_PASSCODE = '1234';

export function LoginModal({
  open,
  onClose,
  teachers,
  onLogin,
  t,
}: LoginModalProps) {
  const [selectedAccount, setSelectedAccount] = useState(
    teachers[0] ?? 'Coordinator',
  );
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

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
    setPin('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.loginModal.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 text-white flex items-center justify-between"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <div>
            <h2 className="text-base font-bold">{t.loginModal.title}</h2>
            <p
              className="text-xs mt-0.5"
              style={{ color: 'var(--accent-muted-text)' }}
            >
              {t.loginModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.loginModal.cancelBtn}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="faculty-account-select"
              className="block text-xs font-semibold text-slate-700"
            >
              {t.loginModal.accountLabel}
            </label>
            <select
              id="faculty-account-select"
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-[#18202C] focus:outline-none focus:ring-2"
              style={{ outlineColor: 'var(--accent)' }}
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
              htmlFor="faculty-pin-input"
              className="block text-xs font-semibold text-slate-700"
            >
              {t.loginModal.pinLabel}
            </label>
            <input
              id="faculty-pin-input"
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
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-[#18202C] font-mono tracking-widest focus:outline-none focus:ring-2"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            {t.loginModal.demoNote}
          </p>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              {t.loginModal.cancelBtn}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <LogIn className="w-3.5 h-3.5" />
              {t.loginModal.signInBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
