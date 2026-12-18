import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { APP_NAME } from '../brand';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaInstallBanner: React.FC = () => {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!promptEvent || dismissed) return null;

  const handleInstall = async () => {
    await promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-3 sm:px-6">
      <div className="ui-panel flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5">
        <div className="flex min-w-0 flex-1 basis-60 items-center gap-3 text-xs sm:text-sm">
          <img src="/icon.svg" width="32" height="32" className="shrink-0" alt="" />
          <span className="text-ink-2">
            Встановіть <strong className="font-semibold text-ink">{APP_NAME}</strong>, щоб
            тренуватися без інтернету.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleInstall}
            className="ui-btn ui-btn-primary !min-h-8 !px-3 !text-xs"
          >
            Встановити
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Закрити банер встановлення"
            className="ui-icon-btn !h-8 !w-8"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
