import React from 'react';
import { X } from 'lucide-react';
import type { TaskKind } from '../../types/curriculum';
import { FitFormula } from '../FitFormula';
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
  <div className="mt-4 space-y-4">
    <div className="ui-notice min-h-[78px] p-3.5">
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
              className="ui-mark flex min-h-11 min-w-0 max-w-full cursor-pointer items-center gap-1.5 border-2 border-ink !px-3 text-base font-bold"
            >
              <span className="min-w-0">
                <FitFormula latex={tokens[tokIdx]} />
              </span>
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
            className={`${theme.optionIdle} min-w-11 !px-4 !text-base ${
              used ? 'border-dotted opacity-40' : ''
            }`}
          >
            <FitFormula latex={tok} />
          </button>
        );
      })}
    </div>

    <div className="flex flex-wrap gap-3 pt-1">
      <button
        type="button"
        disabled={selectedTokens.length === 0 || locked}
        onClick={onSubmit}
        className={theme.accentBg}
      >
        Перевірити формулу
      </button>
      <button
        type="button"
        disabled={selectedTokens.length === 0 || locked}
        onClick={onClear}
        className="ui-btn ui-btn-secondary"
      >
        Очистити
      </button>
    </div>
  </div>
);
