import React, { useState } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { loginAccount, registerAccount } from '../services/api';
import type { PlayerAccount } from '../types/curriculum';

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (account: PlayerAccount) => void;
}

type AuthMode = 'login' | 'register';

const INPUT_CLASS =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900';

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onAuthenticated }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [callsign, setCallsign] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const account = isRegister
        ? await registerAccount({ username, password, callsign: callsign || username })
        : await loginAccount({ username, password });
      onAuthenticated(account);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося увійти. Спробуйте ще раз.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isRegister ? 'Реєстрація' : 'Вхід'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-stone-900">
            {isRegister ? 'Створити акаунт' : 'Вхід в акаунт'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <label className="block text-xs font-bold text-stone-700">
            Логін
            <input
              className={`${INPUT_CLASS} mt-1`}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              minLength={3}
              maxLength={32}
              required
            />
          </label>

          {isRegister && (
            <label className="block text-xs font-bold text-stone-700">
              Позивний (ім’я в рейтингу)
              <input
                className={`${INPUT_CLASS} mt-1`}
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                minLength={2}
                maxLength={24}
                placeholder={username}
              />
            </label>
          )}

          <label className="block text-xs font-bold text-stone-700">
            Пароль
            <input
              className={`${INPUT_CLASS} mt-1`}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={8}
              maxLength={128}
              required
            />
          </label>

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-60"
          >
            {isRegister ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {isRegister ? 'Зареєструватися' : 'Увійти'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(isRegister ? 'login' : 'register');
              setError(null);
            }}
            className="w-full text-center text-xs font-semibold text-stone-600 hover:text-stone-900"
          >
            {isRegister ? 'Уже є акаунт? Увійти' : 'Немає акаунта? Зареєструватися'}
          </button>
        </div>
      </form>
    </div>
  );
};
