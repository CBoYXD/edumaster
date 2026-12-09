import React, { type FormEvent, type RefObject } from 'react';
import { Delete } from 'lucide-react';
import { MathFormula } from '../MathFormula';
import { KEYPAD_KEYS } from './constants';
import type { WorldTheme } from './worldThemes';

interface NumericAnswerProps {
  theme: WorldTheme;
  promptLatex?: string;
  showKeypad: boolean;
  value: string;
  locked: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onKeyPress: (key: string) => void;
  onErase: () => void;
  onSubmit: (e: FormEvent) => void;
}

/** Numeric mental-math mechanic; the sapper variant adds an on-screen keypad. */
export const NumericAnswer: React.FC<NumericAnswerProps> = ({
  theme,
  promptLatex,
  showKeypad,
  value,
  locked,
  inputRef,
  onChange,
  onKeyPress,
  onErase,
  onSubmit,
}) => {
  const submitDisabled = locked || !value.trim();

  return (
    <div className="mt-6 space-y-5">
      {promptLatex && (
        <div className="rounded-xl border border-current/15 bg-black/20 px-4 py-5 text-center text-2xl sm:text-3xl">
          <MathFormula latex={promptLatex} displayMode />
        </div>
      )}

      <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            inputMode="decimal"
            value={value}
            disabled={locked}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Введіть числову відповідь..."
            aria-label="Числова відповідь"
            className="flex-1 rounded-xl border border-current/25 bg-black/30 px-4 py-3 font-mono text-xl font-bold text-white placeholder:font-sans placeholder:text-sm placeholder:text-stone-400 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitDisabled}
            className={`rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-40 ${theme.accentBg}`}
          >
            Ввести
          </button>
        </div>

        {showKeypad && (
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-zinc-700 bg-zinc-900/90 p-3">
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                disabled={locked}
                onClick={() => onKeyPress(key)}
                className="rounded-lg border border-zinc-700 bg-zinc-800 py-2.5 font-mono text-lg font-bold text-zinc-100 hover:bg-zinc-700 active:scale-95"
              >
                {key}
              </button>
            ))}
            <button
              type="button"
              disabled={locked}
              onClick={onErase}
              aria-label="Стерти символ"
              className="flex items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 py-2.5 text-zinc-300 hover:bg-zinc-700"
            >
              <Delete className="h-5 w-5" />
            </button>
            <button
              type="submit"
              disabled={submitDisabled}
              className="col-span-2 rounded-lg bg-red-600 py-2.5 font-mono text-sm font-bold uppercase tracking-wider text-white hover:bg-red-500 disabled:opacity-40"
            >
              Підтвердити код
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
