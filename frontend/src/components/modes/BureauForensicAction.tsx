import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pin } from 'lucide-react';
import { generateBureauBoardChallenge } from '../../engine/modeActions';
import { soundEngine } from '../../services/sound';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import { mountBureauDeskScene, type BureauDeskHandle } from './three/BureauDeskScene';
import type { ModeActionResult } from './types';

/** Bureau: 3D detective corkboard with forensic contradiction deduction & red yarn pinning. */
export const BureauForensicAction: React.FC<{
  roundIndex: number;
  seed: number;
  onComplete: (result: ModeActionResult) => void;
}> = ({ roundIndex, seed, onComplete }) => {
  const board = useMemo(() => generateBureauBoardChallenge(roundIndex, seed), [roundIndex, seed]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const pickedRef = useRef(false);
  const sceneRef = useRef<BureauDeskHandle | null>(null);

  const handlePin = useCallback(
    (nodeId: string) => {
      if (pickedRef.current) return;
      pickedRef.current = true;
      setPickedId(nodeId);
      const ok = nodeId === board.correctNodeId;
      sceneRef.current?.pinNode(nodeId, ok);

      if (ok) soundEngine.playCorrect('bureau', 3);
      else soundEngine.playWrong('bureau');

      const msg = ok
        ? `${board.evidenceCode} викрив суперечність — справу зафіксовано!`
        : 'Ця картка не суперечить умові — нитка вказала не туди.';
      setTimeout(() => {
        onComplete({
          success: ok,
          bonusPoints: ok ? 175 : 0,
          summaryText: msg,
          progressDelta: ok ? 1 : 0,
        });
      }, 950);
    },
    [board, onComplete],
  );

  const handleStageReady = useCallback(
    (ctx: ThreeStageContext) => {
      const handle = mountBureauDeskScene(ctx, board, handlePin);
      sceneRef.current = handle;
      return () => {
        sceneRef.current = null;
      };
    },
    [board, handlePin],
  );

  return (
    <div data-testid="mode-action-bureau" className="ui-card mt-5 space-y-3 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-3">
        <span className="ui-label flex items-center gap-2">
          <Pin className="h-4 w-4 shrink-0 text-bad" />
          3D-ДОШКА ДОКАЗІВ · {board.evidenceCode}
        </span>
        <span className="font-mono text-xs font-bold text-mark">ЗНАЙДІТЬ СУПЕРЕЧНІСТЬ</span>
      </div>

      <ThreeStage
        heightClass="h-60 sm:h-72"
        ariaLabel="3D-стіл детектива з дошкою доказів та червоною ниткою"
        onReady={handleStageReady}
      />

      <p className="ui-notice p-3 text-sm font-semibold">{board.clueSummary}</p>

      <div className="grid gap-3 sm:grid-cols-3">
        {board.nodes.map((node) => {
          const isPicked = pickedId === node.id;
          const isRight = node.id === board.correctNodeId;
          return (
            <button
              key={node.id}
              type="button"
              disabled={Boolean(pickedId)}
              onMouseEnter={() => sceneRef.current?.setHoveredNode(node.id)}
              onMouseLeave={() => sceneRef.current?.setHoveredNode(null)}
              onClick={() => handlePin(node.id)}
              className={`ui-choice !flex-col !items-start !justify-start !p-3 !text-left ${
                isPicked
                  ? isRight
                    ? '!border-[3px] !border-good !bg-good/15'
                    : '!border-[3px] !border-dashed !border-bad !bg-bad/15'
                  : 'enabled:hover:!border-mark'
              }`}
            >
              <span className="ui-tag ui-tag-solid font-mono">{node.tag}</span>
              <span className="mt-1.5 text-sm leading-snug">{node.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
