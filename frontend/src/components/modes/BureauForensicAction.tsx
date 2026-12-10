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
    <div data-testid="mode-action-bureau" className="ui-card mt-5 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-3">
        <span className="ui-label flex items-center gap-2">
          <Pin className="h-4 w-4 shrink-0 text-bad" />
          ДОШКА ДОКАЗІВ · {board.evidenceCode}
        </span>
        <span className="font-mono text-xs font-bold text-bad">ПРОВЕДІТЬ ЧЕРВОНУ НИТКУ</span>
      </div>
      <p className="mt-3 text-sm font-semibold">{board.clueSummary}</p>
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
              className={`ui-choice !flex-col !items-start !justify-start !p-3 !text-left ${
                isPicked
                  ? isRight
                    ? '!border-[3px] !border-good'
                    : '!border-[3px] !border-dashed !border-bad'
                  : 'enabled:hover:!border-bad'
              }`}
            >
              <span className="ui-tag ui-tag-solid font-mono">{node.tag}</span>
              <span className="mt-1 text-sm">{node.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
