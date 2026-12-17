/** Helpers for 3D figures: gizmo arrows, text labels, axes. Loaded only when a 3D demo is opened. */
import * as THREE from 'three';
import { C, FONT } from './palette';

const UP = new THREE.Vector3(0, 1, 0);
export const kit = {
  arrow(scene: THREE.Object3D, color: string, label = '', radius = 0.025) {
    const g = new THREE.Group(),
      m = new THREE.MeshBasicMaterial({ color });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 10), m),
      tip = new THREE.Mesh(new THREE.ConeGeometry(radius * 3.4, 0.16, 16), m);
    g.add(shaft, tip);
    scene.add(g);
    const tag = label ? kit.label(scene, label, color) : null;
    return (from: THREE.Vector3, vec: THREE.Vector3) => {
      const L = vec.length();
      g.visible = L > 1e-4;
      if (tag) tag.visible = g.visible;
      if (!g.visible) return;
      g.position.copy(from);
      g.quaternion.setFromUnitVectors(UP, vec.clone().divideScalar(L));
      const s = Math.max(0.001, L - 0.16);
      shaft.scale.y = s;
      shaft.position.y = s / 2;
      tip.position.y = L - 0.08;
      tag?.position.copy(from).addScaledVector(vec, (L + 0.2) / L);
    };
  },
  label(scene: THREE.Object3D, text: string, color: string = C.ink, size = 0.24) {
    const cv = document.createElement('canvas'),
      c = cv.getContext('2d')!;
    const px = 64;
    c.font = `600 ${px}px ${FONT}`;
    cv.width = Math.ceil(c.measureText(text).width) + 24;
    cv.height = px + 24;
    c.font = `600 ${px}px ${FONT}`;
    c.textBaseline = 'middle';
    c.lineWidth = 12;
    c.lineJoin = 'round';
    c.strokeStyle = C.bg;
    c.strokeText(text, 12, cv.height / 2);
    c.fillStyle = color;
    c.fillText(text, 12, cv.height / 2);
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true }),
    );
    s.scale.set((size * cv.width) / cv.height, size, 1);
    s.renderOrder = 10;
    scene.add(s);
    return s;
  },
  grid(scene: THREE.Object3D, size = 6, y = 0) {
    const g = new THREE.GridHelper(size, size, C.axis, C.grid);
    g.position.y = y;
    scene.add(g);
  },
  axes(scene: THREE.Object3D, L = 2) {
    const o = new THREE.Vector3();
    kit.arrow(scene, C.x, 'x', 0.012)(o, new THREE.Vector3(L, 0, 0));
    kit.arrow(scene, C.y, 'y', 0.012)(o, new THREE.Vector3(0, L, 0));
    kit.arrow(scene, C.z, 'z', 0.012)(o, new THREE.Vector3(0, 0, L));
  },
  lights(scene: THREE.Scene) {
    scene.add(new THREE.HemisphereLight('#cfd4ff', '#221d33', 0.45));
    const d = new THREE.DirectionalLight('#ffffff', 2.4);
    d.position.set(5, 2.2, 1.5);
    scene.add(d);
  },
};
export type Kit = typeof kit;
