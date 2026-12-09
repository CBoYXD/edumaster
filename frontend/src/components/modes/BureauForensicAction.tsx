import React, { useMemo, useState } from 'react';
import { Pin } from 'lucide-react';
import { generateBureauBoardChallenge } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import type { ModeActionResult } from './types';

// Bureau: interactive forensic evidence board
export const BureauForensicAction: React.FC<{
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ roundIndex, seed, onComplete }) => {
  const board = useMemo(() => generateBureauBoardChallenge(roundIndex, seed), [roundIndex, seed]);
  const [pickedId, setPickedId] = useState<string | null>(null);

  const handlePin = (nodeId: string) => {
    if (pickedId) return;
    setPickedId(nodeId);
    const ok = nodeId === board.correctNodeId;
    if (ok) soundEngine.playCorrect('bureau', 3);
    else soundEngine.playWrong('bureau');

    const msg = ok
      ? `${board.evidenceCode} прикріплено червоною ниткою! (+155 очок)`
      : 'Доказ прикріплено не до того вузла справи.';
    setTimeout(() => {
      onComplete({
        success: ok,
        bonusPoints: ok ? 155 : 0,
        summaryText: msg,
        progressDelta: ok ? 1 : 0,
      });
    }, 800);
  };

  return (
    <div
      data-testid="mode-action-bureau"
      className="mt-5 rounded-2xl border-2 border-amber-700 bg-[#EFE4D1] p-5 text-stone-900 shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-amber-900/20 pb-3">
        <span className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-amber-900">
          <Pin className="h-4 w-4 text-red-700" />
          ДОШКА ДОКАЗІВ · {board.evidenceCode}
        </span>
        <span className="font-mono text-xs font-bold text-red-800">ПРОВЕДІТЬ ЧЕРВОНУ НИТКУ</span>
      </div>
      <p className="mt-3 text-sm font-semibold text-stone-800">{board.clueSummary}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {board.nodes.map((node) => {
          const isPicked = pickedId === node.id;
          const isRight = node.id === board.correctNodeId;
          return (
            <button
              key={node.id}
              type="button"
              disabled={Boolean(pickedId)}
              onClick={() => handlePin(node.id)}
              className={`rounded-xl border-2 p-4 text-left transition-all ${
                isPicked
                  ? isRight
                    ? 'border-emerald-700 bg-emerald-100'
                    : 'border-red-700 bg-red-100'
                  : 'border-amber-900/25 bg-[#FAF4E8] hover:border-red-700 hover:bg-white'
              }`}
            >
              <span className="inline-block rounded bg-stone-900 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                {node.tag}
              </span>
              <div className="mt-2 text-sm font-bold text-stone-900">{node.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
