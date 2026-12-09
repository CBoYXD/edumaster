import React from 'react';
import { AlertTriangle } from 'lucide-react';

export const BossBanner: React.FC = () => (
  <div className="mb-4 flex items-center justify-between rounded-xl border border-red-500/50 bg-red-950/75 px-4 py-2 text-xs font-bold text-red-100">
    <span className="flex items-center gap-2">
      <AlertTriangle className="h-4 w-4 text-red-400" />
      ФАЗА БОСА · Прискорений таймер (+25% до очок)
    </span>
    <span className="font-mono uppercase text-red-300">Фінальні 3 завдання</span>
  </div>
);
