import React, { useState } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { loginAccount, registerAccount } from '../services/api';
import type { PlayerAccount } from '../types/curriculum';
import { Modal } from './Modal';

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (account: PlayerAccount) => void;
}

type AuthMode = 'login' | 'register';

const INPUT_CLASS = 'ui-input font-normal';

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
    <Modal label={isRegister ? 'Реєстрація' : 'Вхід'} onClose={onClose} className="max-w-sm">
      <form onSubmit={(event) => void handleSubmit(event)} className="flex min-h-0 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-hair px-4 py-3.5 sm:px-6">
          <h2 className="ui-heading text-lg">{isRegister ? 'Створити акаунт' : 'Вхід в акаунт'}</h2>
          <button type="button" onClick={onClose} aria-label="Закрити" className="ui-icon-btn">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto p-4 sm:p-6">
          <label className="block text-xs font-semibold text-ink-2">
            Логін
            <input
              className={`${INPUT_CLASS} mt-1.5`}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              minLength={3}
              maxLength={32}
              required
            />
          </label>

          {isRegister && (
            <label className="block text-xs font-semibold text-ink-2">
              Позивний (ім’я в рейтингу)
              <input
                className={`${INPUT_CLASS} mt-1.5`}
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                minLength={2}
                maxLength={24}
                placeholder={username}
              />
            </label>
          )}

          <label className="block text-xs font-semibold text-ink-2">
            Пароль
            <input
              className={`${INPUT_CLASS} mt-1.5`}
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
            <div role="alert" className="ui-alert px-3 py-2 text-[13px] font-bold">
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="ui-btn ui-btn-primary w-full">
            {isRegister ? (
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            ) : (
              <LogIn className="h-4 w-4" aria-hidden="true" />
            )}
            {isRegister ? 'Зареєструватися' : 'Увійти'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(isRegister ? 'login' : 'register');
              setError(null);
            }}
            className="ui-link w-full justify-center !text-[13px]"
          >
            {isRegister ? 'Уже є акаунт? Увійти' : 'Немає акаунта? Зареєструватися'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
