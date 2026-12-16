import React, { useState } from 'react';
import { CheckCircle2, LogIn, LogOut, Trash2, User, X } from 'lucide-react';
import type { PlayerProfile, SrsMap, WorldMode } from '../types/curriculum';
import { CORE_FORMULAS } from '../data/curatedCatalog';
import { updateAccount } from '../services/api';
import { ratingTier } from './battle/battlePresenter';
import { Modal } from './Modal';

interface ProfileModalProps {
  profile: PlayerProfile;
  selectedWorld: WorldMode;
  srs: SrsMap;
  onClose: () => void;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onSignIn: () => void;
  onSignOut: () => Promise<void>;
  onResetProgress: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  selectedWorld,
  srs,
  onClose,
  onUpdateProfile,
  onSignIn,
  onSignOut,
  onResetProgress,
}) => {
  const [callsign, setCallsign] = useState(profile.callsign);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const studiedCount = Object.keys(srs).length;
  const masteredCount = CORE_FORMULAS.filter((f) => (srs[f.id]?.mastery ?? 0) >= 80).length;
  const tier = ratingTier(profile.onlineRatingPoints);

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
        setStatusMsg('Позивний збережено локально. Увійдіть, щоб грати в дуелях на рейтинг.');
      }
    } catch {
      setErrorMsg('Не вдалося зберегти профіль. Перевірте з’єднання.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal label="Профіль гравця" onClose={onClose} className="max-w-lg">
      <div className="flex items-center justify-between gap-3 border-b border-hair px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <User className="h-4 w-4 text-ink-2" aria-hidden="true" />
          <h2 className="ui-heading text-lg">Профіль гравця</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити профіль"
          className="ui-icon-btn"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 space-y-4 overflow-y-auto p-4 sm:p-6">
        {/* Online rating + mastery summary */}
        <dl className="ui-board">
          <div className="!basis-24">
            <dt>Онлайн-рейтинг</dt>
            <dd>{profile.isAuthenticated ? profile.onlineRatingPoints : '—'}</dd>
          </div>
          <div className="!basis-24">
            <dt>Ліга</dt>
            <dd>{profile.isAuthenticated ? tier.name : 'Гість'}</dd>
          </div>
          <div className="!basis-24">
            <dt>Вивчено (80%+)</dt>
            <dd>
              {masteredCount}/{CORE_FORMULAS.length}
            </dd>
          </div>
        </dl>

        {/* Account card */}
        <div className="ui-card p-3.5">
          {profile.isAuthenticated ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 basis-48">
                <div className="text-[13px] font-extrabold text-good">Ви увійшли в акаунт</div>
                <div className="mt-0.5 text-xs text-ink-2">
                  Результати всіх дуелей автоматично зберігаються у загальному рейтингу.
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="ui-btn ui-btn-secondary shrink-0"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Вийти
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-[13px] font-extrabold">Вхід в акаунт</div>
                <div className="mt-0.5 text-xs text-ink-2">
                  Вивчення формул працює локально. Увійдіть, щоб змагатися в дуелях та підніматися в
                  рейтингу.
                </div>
              </div>
              <button type="button" onClick={onSignIn} className="ui-btn ui-btn-primary shrink-0">
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Увійти
              </button>
            </div>
          )}
        </div>

        {errorMsg && (
          <div role="alert" className="ui-alert px-3 py-2 text-[13px] font-bold">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div
            role="status"
            className="ui-notice flex items-center gap-2 px-3 py-2 text-[13px] font-bold"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-good" aria-hidden="true" />
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="profile-callsign" className="mb-1 block text-[13px] font-bold">
              Позивний (відображається в таблиці рейтингу та дуелях)
            </label>
            <input
              id="profile-callsign"
              type="text"
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              maxLength={24}
              required
              className="ui-input"
            />
          </div>

          <button type="submit" disabled={busy} className="ui-btn ui-btn-primary w-full">
            {busy ? 'Збереження...' : 'Зберегти позивний'}
          </button>
        </form>

        {/* Danger Zone: Reset SRS */}
        <div className="border-t border-hair pt-2">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="ui-link !text-[13px]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Скинути локальний прогрес SRS
            </button>
          ) : (
            <div className="ui-alert flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[13px]">
              <span className="font-bold">Скинути статистику вивчення формул?</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="ui-btn ui-btn-secondary"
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
                  className="ui-btn ui-btn-secondary !border-bad"
                >
                  Так, скинути
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
