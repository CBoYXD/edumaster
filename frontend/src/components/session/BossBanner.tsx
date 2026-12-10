import React from 'react';
import { AlertTriangle } from 'lucide-react';

export const BossBanner: React.FC = () => (
  <div className="ui-alert mb-3 flex flex-wrap items-center justify-between gap-x-3 px-3 py-2 text-xs font-extrabold">
    <span className="flex items-center gap-2">
      <AlertTriangle className="h-4 w-4 shrink-0 text-bad" aria-hidden="true" />
      ФАЗА БОСА · Прискорений таймер (+25% до очок)
    </span>
    <span className="font-mono uppercase text-bad">Фінальні 3 завдання</span>
  </div>
);
