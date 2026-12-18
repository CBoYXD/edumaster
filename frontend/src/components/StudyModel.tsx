import { memo, useCallback, useId, useState } from 'react';
import { Atom, Axis3D, Infinity as Loop, Pause, Play } from 'lucide-react';
import { mountMobius } from './modes/three/MobiusScene';
import { mountWave } from './modes/three/WaveScene';
import { MathFormula } from './MathFormula';
import { ThreeStage } from './modes/three/ThreeStage';
import { mountCradle } from './modes/three/CradleScene';

// Orthographic projection of a damped wave. Also visible on browsers without WebGL.
const Wave = memo(function Wave() {
  const id = useId();
  const trace = (offset: number, transposed: boolean) => {
    const points = [];
    for (let i = 0; i <= 80; i++) {
      const x = transposed ? offset : i / 40 - 1;
      const z = transposed ? i / 40 - 1 : offset;
      const y = Math.cos(5 * Math.hypot(x, z)) * Math.exp(-1.45 * (x * x + z * z));
      points.push(
        `${(190 + 128 * x - 79 * z).toFixed(1)},${(87 + 23 * x + 43 * z - 69 * y).toFixed(1)}`,
      );
    }
    return points.join(' ');
  };
  return (
    <svg viewBox="0 0 380 168" className="plot" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="currentColor" stopOpacity="0" />
          <stop offset=".5" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeWidth=".8">
        {Array.from({ length: 33 }, (_, i) => (
          <g key={i}>
            <polyline points={trace(i / 16 - 1, false)} />
            <polyline points={trace(i / 16 - 1, true)} />
          </g>
        ))}
      </g>
    </svg>
  );
});

const models = [
  {
    id: 'cradle',
    title: 'Маятник Ньютона',
    hint: 'Відтягніть крайню кульку',
    icon: Atom,
    mount: mountCradle,
    formula: String.raw`\vec p = m\vec v`,
  },
  {
    id: 'mobius',
    title: 'Стрічка Мебіуса',
    hint: 'Поверніть стрічку. Точка повертається на місце за два оберти.',
    icon: Loop,
    mount: mountMobius,
    formula: String.raw`\vec r(t+4\pi)=\vec r(t)`,
  },
  {
    id: 'wave',
    title: 'Графік функції',
    hint: 'Поверніть графік',
    icon: Axis3D,
    mount: mountWave,
    formula: String.raw`z=\sin x\cos y`,
  },
];

export function StudyModel() {
  const [noWebGL, setNoWebGL] = useState(false);
  const [selected, setSelected] = useState(() => {
    const id =
      typeof window === 'undefined'
        ? null
        : new URLSearchParams(window.location.search).get('model');
    return Math.max(
      0,
      models.findIndex((m) => m.id === id),
    );
  });
  const [paused, setPaused] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const fallback = useCallback(() => setNoWebGL(true), []);
  const model = models[selected];
  return noWebGL ? (
    <Wave />
  ) : (
    <div className="study-model" data-model={model.id}>
      <ThreeStage
        key={model.title}
        inline
        environment={selected === 0}
        paused={paused}
        heightClass="h-full"
        onUnavailable={fallback}
        ariaLabel={model.title + '. ' + model.hint}
        onReady={model.mount}
      />
      <span className="model-caption">
        <span className="text-xs font-semibold">{model.title}</span>
        <MathFormula latex={model.formula} />
      </span>
      <div className="model-tools" role="group" aria-label="Моделі з математики та фізики">
        {models.map(({ title, icon: Icon }, i) => (
          <button
            key={title}
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            <Icon size={17} />
          </button>
        ))}
        <button
          type="button"
          aria-label={paused ? 'Продовжити анімацію' : 'Зупинити анімацію'}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
    </div>
  );
}
