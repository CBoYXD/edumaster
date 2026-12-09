import React from 'react';
import { X } from 'lucide-react';
import type { TaskKind } from '../../types/curriculum';
import { MathFormula } from '../MathFormula';
import type { WorldTheme } from './worldThemes';

interface TokenAssemblerProps {
  theme: WorldTheme;
  kind: TaskKind;
  tokens: string[];
  /** Indices into `tokens` in the order the player picked them. */
  selectedTokens: number[];
  locked: boolean;
  onAdd: (tokenIndex: number) => void;
  onRemove: (position: number) => void;
  onClear: () => void;
  onSubmit: () => void;
}

/** Assemble-a-formula mechanic (also the alchemist crucible). */
export const TokenAssembler: React.FC<TokenAssemblerProps> = ({
  theme,
  kind,
  tokens,
  selectedTokens,
  locked,
  onAdd,
  onRemove,
  onClear,
  onSubmit,
}) => (
  <div className="mt-6 space-y-4">
    <div className="min-h-[78px] rounded-xl border-2 border-dashed border-current/25 bg-black/15 p-4">
      <div className={`mb-2 font-mono text-[11px] uppercase ${theme.textMuted}`}>
        {kind === 'alchemist_crucible'
          ? 'Вміст тигля (натисніть, щоб прибрати):'
          : 'Зібрана формула:'}
      </div>
      {selectedTokens.length === 0 ? (
        <div className={`py-2 text-sm ${theme.textMuted}`}>Оберіть компоненти нижче...</div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {selectedTokens.map((tokIdx, pos) => (
            <button
              key={`${tokIdx}-${pos}`}
              type="button"
              disabled={locked}
              onClick={() => onRemove(pos)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-400/20 px-3 py-2 text-base font-bold"
            >
              <MathFormula latex={tokens[tokIdx]} />
              <X className="h-3.5 w-3.5 opacity-70" />
            </button>
          ))}
        </div>
      )}
    </div>

    <div className="flex flex-wrap gap-2.5">
      {tokens.map((tok, i) => {
        const used = selectedTokens.includes(i);
        return (
          <button
            key={i}
            type="button"
            disabled={used || locked}
            onClick={() => onAdd(i)}
            className={`rounded-xl border px-4 py-2.5 text-base font-bold transition-all ${
              used ? 'border-current/10 opacity-30' : theme.optionIdle
            }`}
          >
            <MathFormula latex={tok} />
          </button>
        );
      })}
    </div>

    <div className="flex gap-2.5 pt-2">
      <button
        type="button"
        disabled={selectedTokens.length === 0 || locked}
        onClick={onSubmit}
        className={`rounded-xl px-6 py-3 text-sm font-bold disabled:opacity-40 ${theme.accentBg}`}
      >
        Перевірити формулу
      </button>
      <button
        type="button"
        disabled={selectedTokens.length === 0 || locked}
        onClick={onClear}
        className="rounded-xl border border-current/20 px-4 py-3 text-sm font-semibold hover:bg-black/10 disabled:opacity-40"
      >
        Очистити
      </button>
    </div>
  </div>
);
