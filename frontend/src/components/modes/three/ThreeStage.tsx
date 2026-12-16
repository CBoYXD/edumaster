import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { installStudioEnvironment } from './pbrUtils';

export interface ThreePointerInfo {
  ndc: THREE.Vector2;
  raycaster: THREE.Raycaster;
}

export interface ThreeStageContext {
  container: HTMLDivElement;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  setOnFrame: (cb: ((dt: number, elapsed: number) => void) | null) => void;
  setOnPointerMove: (cb: ((info: ThreePointerInfo) => void) | null) => void;
  setOnPointerClick: (cb: ((info: ThreePointerInfo) => void) | null) => void;
  setCursor: (cursor: string) => void;
  triggerResize: () => void;
}

interface ThreeStageProps {
  paused?: boolean;
  heightClass?: string;
  ariaLabel: string;
  fallbackText?: string;
  onReady: (ctx: ThreeStageContext) => void | (() => void);
}

function disposeObjectResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ('geometry' in obj && obj.geometry instanceof THREE.BufferGeometry) {
      obj.geometry.dispose();
    }
    if ('material' in obj && obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!(mat instanceof THREE.Material)) continue;
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export const ThreeStage: React.FC<ThreeStageProps> = ({
  paused = false,
  heightClass = 'h-72 sm:h-80',
  ariaLabel,
  fallbackText = '3D-сцена недоступна у цьому браузері — скористайтесь панеллю керування нижче.',
  onReady,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  const onReadyRef = useRef(onReady);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const canvas = renderer.domElement;
    canvas.className = 'block h-full w-full outline-none';
    canvas.setAttribute('aria-label', ariaLabel);
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const envHandle = installStudioEnvironment(renderer, scene);
    const initialW = Math.max(container.clientWidth, 320);
    const initialH = Math.max(container.clientHeight, 240);
    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 120);
    renderer.setSize(initialW, initialH, false);

    let onFrame: ((dt: number, elapsed: number) => void) | null = null;
    let onPointerMove: ((info: ThreePointerInfo) => void) | null = null;
    let onPointerClick: ((info: ThreePointerInfo) => void) | null = null;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      onPointerMove?.({ ndc, raycaster });
    };

    const handleClick = (e: MouseEvent) => {
      updateNdc(e.clientX, e.clientY);
      onPointerClick?.({ ndc, raycaster });
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('click', handleClick);

    const triggerResize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => triggerResize()) : null;
    ro?.observe(container);

    const cleanupUser = onReadyRef.current({
      container,
      canvas,
      renderer,
      scene,
      camera,
      setOnFrame: (cb) => {
        onFrame = cb;
      },
      setOnPointerMove: (cb) => {
        onPointerMove = cb;
      },
      setOnPointerClick: (cb) => {
        onPointerClick = cb;
      },
      setCursor: (cursor) => {
        canvas.style.cursor = cursor;
      },
      triggerResize,
    });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!pausedRef.current) {
        elapsed += dt;
        onFrame?.(dt, elapsed);
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleClick);
      if (typeof cleanupUser === 'function') cleanupUser();
      disposeObjectResources(scene);
      envHandle.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [ariaLabel]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-[var(--ui-radius)] border border-line bg-[#0b0e14] select-none ${heightClass}`}
    >
      {webglFailed && (
        <div className="flex h-full items-center justify-center p-4 text-center text-xs text-ink-2">
          {fallbackText}
        </div>
      )}
    </div>
  );
};
