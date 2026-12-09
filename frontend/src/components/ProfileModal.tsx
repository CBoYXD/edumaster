import React, { useState } from 'react';
import { CheckCircle2, CloudUpload, LogIn, LogOut, Trash2, User, X } from 'lucide-react';
import type { OfflineSyncItem, PlayerProfile, SrsMap, WorldMode } from '../types/curriculum';
import { ALL_FORMULAS } from '../data/formulas';
import { updateAccount } from '../services/api';

interface ProfileModalProps {
  profile: PlayerProfile;
  selectedWorld: WorldMode;
  srs: SrsMap;
  syncQueue: OfflineSyncItem[];
  onClose: () => void;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onSignIn: () => void;
  onSignOut: () => Promise<void>;
  onResetProgress: () => void;
  onSyncNow: () => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  selectedWorld,
  srs,
  syncQueue,
  onClose,
  onUpdateProfile,
  onSignIn,
  onSignOut,
  onResetProgress,
  onSyncNow,
}) => {
  const [callsign, setCallsign] = useState(profile.callsign);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const studiedCount = Object.keys(srs).length;
  const masteredCount = ALL_FORMULAS.filter((f) => (srs[f.id]?.mastery ?? 0) >= 80).length;
  const pendingSync = syncQueue.filter((item) => !item.synced);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const trimmed = callsign.trim();
    if (trimmed.length < 2 || trimmed.length > 24) {
      setErrorMsg('Позивний має містити від 2 до 24 символів.');
      return;
    }

    const cleanName = trimmed.replace(/\s+/g, ' ');
    setBusy(true);
    try {
      if (profile.isAuthenticated && profile.uid) {
        const account = await updateAccount({
          callsign: cleanName,
          preferredWorld: selectedWorld,
          studiedCount,
          masteredCount,
        });
        onUpdateProfile({ ...profile, callsign: account.callsign });
        setStatusMsg('Позивний збережено.');
      } else {
        onUpdateProfile({ ...profile, callsign: cleanName });
        setStatusMsg('Позивний збережено локально. Увійдіть, щоб потрапити в рейтинги.');
      }
    } catch {
      setErrorMsg('Не вдалося зберегти профіль. Перевірте з’єднання.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Профіль гравця"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-stone-700" />
            <h2 className="font-serif text-xl font-bold text-stone-900">Профіль гравця</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити профіль"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          {/* Unified 2-rating summary */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-stone-50 p-3">
              <div className="font-mono text-lg font-bold text-stone-950 tabular-nums">
                {profile.offlineTotalScore.toLocaleString('uk-UA')}
              </div>
              <div className="text-[11px] font-semibold text-stone-500">Офлайн очки</div>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <div className="font-mono text-lg font-bold text-stone-950 tabular-nums">
                {profile.onlineRatingPoints}
              </div>
              <div className="text-[11px] font-semibold text-stone-500">Онлайн-рейтинг</div>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <div className="font-mono text-lg font-bold text-stone-950 tabular-nums">
                {masteredCount}/{ALL_FORMULAS.length}
              </div>
              <div className="text-[11px] text-stone-500">Вивчено (80%+)</div>
            </div>
          </div>

          {/* Account card */}
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            {profile.isAuthenticated ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-emerald-700">Ви увійшли в акаунт</div>
                  <div className="mt-0.5 text-xs text-stone-600">
                    Усі офлайн- та командні результати зберігаються на сервері.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Вийти
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs font-bold text-stone-900">Вхід в акаунт</div>
                  <div className="mt-0.5 text-xs text-stone-600">
                    Увійдіть, щоб зберігати прогрес та потрапити в єдиний Офлайн- і Онлайн-рейтинг.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-stone-800"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Увійти
                </button>
              </div>
            )}
          </div>

          {/* Pending offline sync */}
          {pendingSync.length > 0 && profile.isAuthenticated && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <span>Офлайн-сесій у черзі синхронізації: {pendingSync.length}</span>
              <button
                type="button"
                onClick={() => void onSyncNow()}
                className="flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 font-bold text-stone-950 hover:bg-amber-400"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                Синхронізувати
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
            >
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {statusMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label
                htmlFor="profile-callsign"
                className="mb-1 block text-xs font-bold text-stone-700"
              >
                Позивний (відображається в таблицях рейтингів та командній грі)
              </label>
              <input
                id="profile-callsign"
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value)}
                maxLength={24}
                required
                className="w-full rounded-lg border border-stone-300 px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-sm font-bold text-white hover:bg-stone-800 disabled:opacity-50"
            >
              {busy ? 'Збереження...' : 'Зберегти позивний'}
            </button>
          </form>

          {/* Danger Zone: Reset SRS */}
          <div className="border-t border-stone-200 pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Скинути локальний прогрес SRS
              </button>
            ) : (
              <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs">
                <span className="font-semibold text-red-900">
                  Скинути статистику вивчення формул?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="font-bold text-stone-600"
                  >
                    Ні
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                      setStatusMsg('Локальний прогрес формул скинуто.');
                    }}
                    className="rounded bg-red-600 px-2.5 py-1 font-bold text-white"
                  >
                    Так, скинути
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
