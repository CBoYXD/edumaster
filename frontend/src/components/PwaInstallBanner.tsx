import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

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
    <div className="mx-auto w-full max-w-7xl px-3 py-2 sm:px-6">
      <div className="ui-panel flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2">
        <div className="flex min-w-0 flex-1 basis-60 items-center gap-3 text-sm">
          <Download className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            Встановіть <strong>Формуларіум</strong> на пристрій для миттєвого запуску та повної
            офлайн-роботи.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleInstall} className="ui-btn ui-btn-primary">
            Встановити
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Закрити банер встановлення"
            className="ui-icon-btn"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
