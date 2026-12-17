import { useEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { kit } from './three-kit';
import { C } from './palette';
import { DPR, useLoop, useSize } from './useStage';
import type { Demo3D, P } from './types';

export default function ThreeStage({
  demo,
  p,
  running,
  clock,
}: {
  demo: Demo3D;
  p: P;
  running: boolean;
  clock: RefObject<{ t: number }>;
}) {
  const box = useRef<HTMLDivElement>(null),
    size = useSize(box),
    [error, setError] = useState('');
  const live = useRef<{
    r: THREE.WebGLRenderer;
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    up: (p: P, t: number) => void;
  } | null>(null);
  const [ready, setReady] = useState(0),
    draw = useRef(() => {});
  useEffect(() => {
    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      setError(
        'WebGL is not available, so this 3D figure cannot run. Enable hardware acceleration or try another browser.',
      );
      return;
    }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(C.bg);
    const cam = new THREE.PerspectiveCamera(40, 1, 0.05, 100);
    cam.position.set(4, 3, 5.5);
    const up = demo.setup({ THREE, scene, camera: cam, kit });
    r.setPixelRatio(DPR());
    box.current!.prepend(r.domElement);
    r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
    const ctl = new OrbitControls(cam, r.domElement);
    ctl.enableZoom = false;
    ctl.enablePan = false;
    ctl.update();
    ctl.addEventListener('change', () => draw.current());
    live.current = { r, scene, cam, up };
    setReady((n) => n + 1);
    return () => {
      ctl.dispose();
      live.current = null;
      scene.traverse((o: any) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) {
          m?.map?.dispose();
          m?.dispose?.();
        }
      });
      r.dispose();
      r.forceContextLoss();
      r.domElement.remove();
    };
  }, [demo]);
  const render = (t: number) => {
    const L = live.current;
    if (L && size.w) {
      L.up(p, t);
      L.r.render(L.scene, L.cam);
    }
  };
  draw.current = () => {
    if (!running) render(clock.current.t);
  };
  useEffect(() => {
    const L = live.current;
    if (L && size.w) {
      L.r.setSize(size.w, size.h, false);
      L.cam.aspect = size.w / size.h;
      L.cam.updateProjectionMatrix();
      render(clock.current.t);
    }
  }, [size, ready]);
  useLoop(box, render, running && !!ready, clock, [p]);
  return (
    <div ref={box} className="absolute inset-0 cursor-grab active:cursor-grabbing">
      {error && <p className="stage-error">{error}</p>}
    </div>
  );
}
