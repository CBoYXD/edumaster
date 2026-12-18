import * as THREE from 'three';
import { contactShadow, surfaceMaps, createRoundedBoxGeometry } from './pbrUtils';
import { createRng } from '../../../engine/prng';

export function deskSurface(scene: THREE.Scene) {
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 5),
    new THREE.MeshStandardMaterial({
      ...surfaceMaps('fine_grained_wood', 2, 1),
      normalScale: new THREE.Vector2(0.53, 0.53),
      roughness: 0.82,
    }),
  );
  desk.rotation.x = -Math.PI / 2;
  desk.position.set(0, -0.004, -0.4);
  desk.receiveShadow = true;
  scene.add(desk);
  contactShadow(scene, 0, 0, -0.1, 2.6, 1.77);
  contactShadow(scene, -1.95, 0, -1.05, 0.58, 0.58, true);
  contactShadow(scene, 1.54, 0, -0.56, 0.46, 0.46, true);
  studyNotes(scene);
}

function studyNotes(scene: THREE.Scene) {
  const notebook = new THREE.Group();
  notebook.position.set(1.97, 0.012, -1.45);
  notebook.rotation.y = -0.37;
  scene.add(notebook);
  contactShadow(notebook, 0, -0.011, 0, 0.91, 1.12);
  const cover = new THREE.Mesh(
    createRoundedBoxGeometry(0.9, 0.064, 1.1, 0.013, 2),
    new THREE.MeshStandardMaterial({ color: '#202625', roughness: 0.77 }),
  );
  cover.position.y = 0.024;
  cover.castShadow = true;
  const sheets = new THREE.Mesh(
    createRoundedBoxGeometry(0.87, 0.052, 1.075, 0.008, 2),
    new THREE.MeshStandardMaterial({ color: '#b5af9c', roughness: 0.92 }),
  );
  sheets.position.set(-0.005, 0.036, 0);
  const paper = document.createElement('canvas');
  paper.width = 720;
  paper.height = 880;
  const ctx = paper.getContext('2d')!;
  ctx.fillStyle = '#efecd3';
  ctx.fillRect(0, 0, 720, 880);
  ctx.strokeStyle = '#909384';
  ctx.beginPath();
  for (let i = 0; i < 45; i++) {
    ctx.moveTo(i * 20, 0);
    ctx.lineTo(i * 20, 880);
    ctx.moveTo(0, i * 20);
    ctx.lineTo(720, i * 20);
  }
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle = '#11203e';
  ctx.lineWidth = 3;
  ctx.font = 'italic 47px serif';
  ctx.fillText('x(t) = A sin(ωt + φ)', 65, 110);
  ctx.beginPath();
  ctx.moveTo(78, 180);
  ctx.lineTo(78, 495);
  ctx.moveTo(52, 336);
  ctx.lineTo(660, 336);
  for (let i = 0; i < 570; i++) ctx.lineTo(648 - i, 336 - 127 * Math.sin((570 - i) * 0.025));
  ctx.stroke();
  ctx.fillText('T = 2π / ω', 65, 587);
  ctx.fillText('a(t) = −ω² x(t)', 65, 710);
  const map = new THREE.CanvasTexture(paper);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  const page = new THREE.Mesh(
    new THREE.PlaneGeometry(0.858, 1.066),
    new THREE.MeshStandardMaterial({ map, roughness: 0.91 }),
  );
  page.rotation.x = -Math.PI / 2;
  page.position.set(-0.005, 0.063, 0);
  page.receiveShadow = true;
  const pencil = new THREE.Group();
  pencil.rotation.set(Math.PI / 2, 0, -0.36);
  pencil.position.set(0.17, 0.084, 0.025);
  for (const [y, top, bottom, len, color] of [
    [0, 0.018, 0.018, 0.78, 0xffa130],
    [0.425, 0.018, 0.018, 0.07, 0x9fb1b9],
    [0.476, 0.016, 0.016, 0.032, 0xec8d74],
    [-0.43, 0.018, 0.004, 0.08, 0xd7a679],
    [-0.475, 0.004, 0, 0.015, 0x1a1313],
  ]) {
    const piece = new THREE.Mesh(
      new THREE.CylinderGeometry(top, bottom, len, 6),
      new THREE.MeshStandardMaterial({ color, metalness: y === 0.425 ? 0.9 : 0 }),
    );
    piece.position.y = y;
    piece.castShadow = true;
    pencil.add(piece);
  }
  notebook.add(cover, sheets, page, pencil);
}

export function keyboardTrim(base: THREE.Group) {
  const black = new THREE.MeshStandardMaterial({
    color: '#0d1016',
    metalness: 0.3,
    roughness: 0.54,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: '#717883',
    metalness: 0.89,
    roughness: 0.34,
  });
  const inset = new THREE.Mesh(createRoundedBoxGeometry(2.49, 0.012, 0.064, 0.006, 1), black);
  inset.position.set(0, 0.082, -0.807);
  base.add(inset);
  const hingeGeometry = new THREE.CylinderGeometry(0.039, 0.039, 0.27, 24);
  for (const sign of [-1, 1]) {
    const hinge = new THREE.Mesh(hingeGeometry, steel);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0.985 * sign, 0.101, -0.824);
    base.add(hinge);
  }
  const ports = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.0058, 7),
    new THREE.MeshBasicMaterial({ color: 0x010307 }),
    480,
  );
  let i = 0;
  for (const sign of [-1, 1])
    for (let x = 0; x < 6; x++)
      for (let z = 0; z < 40; z++) {
        ports.setMatrixAt(
          i++,
          new THREE.Matrix4()
            .makeRotationX(-Math.PI / 2)
            .setPosition(sign * (1.15 + x * 0.018), 0.083, -0.62 + z * 0.02),
        );
      }
  base.add(ports);
  const strip = new THREE.Mesh(createRoundedBoxGeometry(2.26, 0.012, 0.08, 0.005, 1), black);
  strip.position.set(0, 0.09, -0.709);
  base.add(strip);
  const panel = document.createElement('canvas');
  panel.width = 2048;
  panel.height = 72;
  const ctx = panel.getContext('2d')!;
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 2048, 72);
  ctx.font = '26px monospace';
  ctx.fillStyle = '#9eb9d6';
  for (let k = 0; k < 14; k++)
    ctx.fillText(k === 0 ? 'esc' : k === 13 ? '⏻' : 'F' + k, 36 + 146 * k, 44);
  const tex = new THREE.CanvasTexture(panel);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const touch = new THREE.Mesh(
    new THREE.PlaneGeometry(2.24, 0.066),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  touch.rotation.x = -Math.PI / 2;
  touch.position.set(0, 0.097, -0.709);
  base.add(touch);
  const plate = new THREE.Mesh(createRoundedBoxGeometry(2.28, 0.012, 0.91, 0.006, 1), steel);
  plate.position.set(0, 0.079, -0.22);
  base.add(plate);
}

export function coffee(scene: THREE.Scene) {
  const mug = new THREE.Group();
  mug.position.set(1.54, 0.0, -0.56);
  mug.rotation.y = -0.68;
  scene.add(mug);
  const ceramic = new THREE.MeshPhysicalMaterial({
    color: '#67798b',
    roughness: 0.25,
    clearcoat: 0.7,
    clearcoatRoughness: 0.13,
  });
  const profile = [
    [0, 0],
    [0.117, 0],
    [0.131, 0.012],
    [0.14, 0.036],
    [0.16, 0.29],
    [0.161, 0.34],
    [0.158, 0.346],
    [0.151, 0.349],
    [0.146, 0.345],
    [0.145, 0.33],
    [0.126, 0.036],
    [0, 0.036],
  ];
  const cup = new THREE.Mesh(
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      64,
    ),
    ceramic,
  );
  cup.castShadow = cup.receiveShadow = true;
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.02, 12, 32, Math.PI), ceramic);
  grip.rotation.z = -Math.PI / 2;
  grip.position.set(0.14, 0.177, 0);
  grip.castShadow = true;
  const coaster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.207, 0.21, 0.012, 52),
    new THREE.MeshStandardMaterial({ color: '#302520', roughness: 0.67 }),
  );
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.154, 0.003, 8, 80),
    new THREE.MeshStandardMaterial({ color: '#ede0cc', metalness: 0.28 }),
  );
  rim.position.y = 0.347;
  rim.rotation.x = Math.PI / 2;
  mug.add(cup, grip, coaster, rim);
  const drink = document.createElement('canvas');
  drink.width = drink.height = 512;
  const ctx = drink.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, '#1b0b04');
  grad.addColorStop(0.91, '#43230f');
  grad.addColorStop(1, '#b58653');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const rng = createRng(714);
  for (let i = 0; i < 550; i++) {
    const a = rng.next() * Math.PI * 2;
    const r = 247 - rng.next() ** 2 * 18;
    ctx.strokeStyle = '#d9ab73';
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, rng.next() * 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(drink);
  map.colorSpace = THREE.SRGBColorSpace;
  const liquid = new THREE.Mesh(
    new THREE.CircleGeometry(0.144, 56),
    new THREE.MeshStandardMaterial({ map, roughness: 0.19 }),
  );
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.y = 0.303;
  mug.add(liquid);
  const clock = { value: 0 };
  const steam = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.5),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock },
      blending: THREE.AdditiveBlending,
      vertexShader: `
    varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
    varying vec2 st; uniform float clock;
    void main(){
      float y=st.y;
      float x=st.x-.5+.17*y*sin(8.*y-2.6*clock)+.04*cos(15.*y+1.6*clock);
      float v=sin(y*12.-clock*2.);
      float plume=exp(-abs(x)*8.)*.13+exp(-abs(x+.09*v)*37.)*.28;
      gl_FragColor=vec4(.92,.93,1.,plume*smoothstep(.0,.24,y)*pow(1.-y,1.4));
    }
    `,
    }),
  );
  steam.position.copy(mug.position);
  steam.position.y = 0.56;
  scene.add(steam);
  return (time: number) => {
    clock.value = time;
  };
}
