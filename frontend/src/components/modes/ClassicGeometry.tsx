import { volumeProblem } from '../../engine/volumeProblem';
import type { ModeActionResult } from './types';
import { modelOrbit } from './three/modelOrbit';
import * as THREE from 'three';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { MathFormula } from '../MathFormula';
import { useGameHotkeys } from '../useGameHotkeys';
import { ThreeStage, type ThreeStageContext } from './three/ThreeStage';
import { HintPanel } from './PlayArena';
import { soundEngine } from '../../services/sound';
import { lab, podium, opticalGlass, solids } from './three/geometryLab';

function mountSolid(stage: ThreeStageContext, task: ReturnType<typeof volumeProblem>) {
  const index = task.shape;
  const { scene, camera, reducedMotion } = stage;
  const dust = lab(stage);
  const group = new THREE.Group();
  const base = podium('#52d4ff');
  scene.add(group, base.root);
  const shape = solids[index].geometry();
  const glass = new THREE.Mesh(shape, opticalGlass('#56beff'));
  group.add(glass);
  const border = new THREE.LineBasicMaterial({ color: '#83e5ff', toneMapped: false });
  const line = new THREE.MeshBasicMaterial({ color: '#ffb14d', toneMapped: false });
  const point = new THREE.MeshBasicMaterial({ color: '#d3f7ff', toneMapped: false });
  const dot = new THREE.SphereGeometry(0.036, 12, 10);
  const ring = new THREE.TorusGeometry(index === 2 ? 1.3 : index === 1 ? 1.2 : 1.15, 0.011, 6, 72);
  stage.onDispose(() => {
    ring.dispose();
    dot.dispose();
    point.dispose();
    border.dispose();
  });
  function measure(from: THREE.Vector3, to: THREE.Vector3, units: number) {
    const label = document.createElement('canvas');
    label.width = 256;
    label.height = 96;
    const ctx = label.getContext('2d')!;
    ctx.fillStyle = '#172235';
    ctx.beginPath();
    ctx.roundRect(10, 5, 236, 86, 20);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillStyle = '#ffd387';
    ctx.fillText(units + ' см', 128, 65);
    const map = new THREE.CanvasTexture(label);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map, toneMapped: false, transparent: true, depthTest: false }),
    );
    sprite.scale.set(0.72, 0.27, 1);
    sprite.position.lerpVectors(from, to, 0.5);
    sprite.renderOrder = 5;
    group.add(sprite);
    const segment = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, from.distanceTo(to), 8),
      line,
    );
    segment.position.lerpVectors(from, to, 0.5);
    segment.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      to.clone().sub(from).normalize(),
    );
    group.add(segment);
  }
  const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  if (index === 0) {
    const frame = new THREE.BoxGeometry(2, 2, 2);
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(frame), border));
    frame.dispose();
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [-1, 1]) {
          const corner = new THREE.Mesh(dot, point);
          corner.position.set(x, y, z);
          group.add(corner);
        }
    measure(vec(-1, -1, 1), vec(1, -1, 1), task.size);
  } else {
    const r = index === 2 ? 1.3 : index === 1 ? 1.2 : 1.15;
    const bottom = index === 2 ? 0 : -r;
    measure(vec(0, bottom, 0), vec(r, bottom, 0), task.size);
    if (index !== 2) measure(vec(0, bottom, 0), vec(0, r, 0), task.height);
    for (const y of index === 3 ? [-r, r] : [bottom]) {
      const rim = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#83e5ff' }));
      rim.position.y = y;
      rim.rotation.x = Math.PI / 2;
      group.add(rim);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const points =
        index === 2
          ? Array.from({ length: 41 }, (_, j) => {
              const t = (Math.PI * j) / 40;
              return vec(
                r * Math.sin(t) * Math.cos(a),
                r * Math.cos(t),
                r * Math.sin(t) * Math.sin(a),
              );
            })
          : [
              vec(r * Math.cos(a), -r, r * Math.sin(a)),
              index === 1 ? vec(0, r, 0) : vec(r * Math.cos(a), r, r * Math.sin(a)),
            ];
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), border));
    }
  }
  const orbit = modelOrbit(stage, -0.5);
  stage.setOnFrame((dt, elapsed) => {
    const time = reducedMotion ? 0 : elapsed;
    dust(time);
    if (!orbit.dragging && !reducedMotion) orbit.yaw += dt * 0.24;
    group.rotation.set(orbit.tilt, orbit.yaw, 0);
    const scale = Math.min(0.753, camera.aspect);
    const landscape = stage.container.clientHeight <= 540 && camera.aspect > 1;
    group.scale.setScalar(scale);
    group.position.set(
      landscape ? -camera.aspect * 0.91 : 0,
      (landscape ? -0.15 : 0.17) + 0.029 * Math.sin(time * 1.71),
      0,
    );
    base.root.position.set(
      group.position.x,
      group.position.y - scale * 1.88 - 0.029 * Math.sin(time * 1.71),
      0,
    );
    base.root.scale.setScalar(scale);
  });
}

interface Props {
  roundIndex?: number;
  seed?: number;
  paused?: boolean;
  onComplete?: (result: ModeActionResult) => void;
}

export function ClassicGeometry({ roundIndex = 0, seed = 0, paused = false, onComplete }: Props) {
  const [round, setRound] = useState(roundIndex);
  const [choice, setChoice] = useState<number | null>(null);
  const problem = volumeProblem(round, seed);
  const task = { ...solids[problem.shape], ...problem };
  function pick(i: number) {
    if (paused || choice !== null) return;
    setChoice(i);
    if (i === task.answer) soundEngine.playCorrect('classic', 1);
    else soundEngine.playWrong('classic');
    onComplete?.({
      success: i === task.answer,
      bonusPoints: i === task.answer ? 100 : 0,
      progressDelta: i === task.answer ? 1 : 0,
      summaryText: task.name + ' · ' + task.options[task.answer] + ' см³',
    });
  }
  function next() {
    setChoice(null);
    setRound(round + 1);
  }
  useGameHotkeys((event) => {
    if (paused || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^[1-4]$/.test(event.key)) pick(Number(event.key) - 1);
    if (
      !onComplete &&
      event.key === 'Enter' &&
      choice !== null &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      event.preventDefault();
      next();
    }
  });
  return (
    <div data-testid="mode-action-classic" className="ui-panel">
      <div className="game-deck">
        <ThreeStage
          key={round}
          paused={paused}
          ariaLabel={task.name}
          heightClass="game-viewport solid"
          onReady={(ctx) => mountSolid(ctx, problem)}
          fallbackText={task.name + ' · ' + task.measure}
        />
        <HintPanel>
          Формула об’єму <MathFormula latex={task.formula} displayMode />
        </HintPanel>
        <div className="game-console geometry-options">
          <h2 className="ui-title text-xl">{task.name} · Знайдіть об’єм</h2>
          <p className="text-sm text-slate-300">{task.measure}</p>
          <div className="option-row">
            {task.options.map((v, i) => (
              <button
                type="button"
                disabled={choice !== null}
                key={i}
                className="arena-btn"
                onClick={() => pick(i)}
                data-state={
                  choice === null
                    ? 'idle'
                    : i === task.answer
                      ? 'correct'
                      : choice === i
                        ? 'wrong'
                        : 'other'
                }
              >
                <span className="ui-answer-key">{i + 1}</span>
                <span className="p-1">{v} см³</span>
              </button>
            ))}
          </div>
          {choice !== null && (
            <>
              <p role="status" className={choice === task.answer ? 'text-good' : 'text-bad'}>
                {choice === task.answer ? 'Правильно!' : 'Правильна відповідь'}{' '}
                <MathFormula latex={task.formula} /> = {task.options[task.answer]} см³
              </p>
              {!onComplete && (
                <button type="button" className="ui-btn ui-btn-primary" onClick={next}>
                  Наступна фігура
                  <ArrowRight size={16} />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
