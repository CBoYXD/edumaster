import * as THREE from 'three';
import { createRng } from '../../../engine/prng';
import { createRoundedBoxGeometry } from './pbrUtils';

// Distant city lights, out of focus behind a wet window. Draw the bokeh only at load.
function cityLights() {
  const rng = createRng(2026);
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, 1024);
  sky.addColorStop(0, '#071526');
  sky.addColorStop(0.52, '#224365');
  sky.addColorStop(0.72, '#3c5165');
  sky.addColorStop(1, '#141824');
  c.fillStyle = sky;
  c.fillRect(0, 0, 2048, 1024);
  function point(x: number, y: number, r: number, color: string, alpha: number) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 2.7);
    g.addColorStop(0, color + 'd9');
    g.addColorStop(0.3, color + 'c0');
    g.addColorStop(0.36, color + '75');
    g.addColorStop(0.48, color + '19');
    g.addColorStop(1, color + '00');
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(x - 3 * r, y - 3 * r, 6 * r, 6 * r);
  }
  for (let row = 0; row < 3; row++) {
    for (let x = -80; x < 2048;) {
      const w = rng.int(46, 140);
      const top = rng.int(65, 565) + row * 100;
      const color = rng.pick(['#c7faff', '#efaf5e', '#83b1de', '#64b7ef', '#f1efff']);
      c.globalAlpha = 0.72 + row * 0.1;
      c.fillStyle = ['#18324f', '#0c1e35', '#071729'][row];
      c.fillRect(x, top, w, 1024 - top);
      c.fillStyle = '#010b19';
      c.fillRect(x, top, w * 0.26, 1024 - top);
      if (rng.next() < 0.63) point(x + w * 0.86, top - 8, rng.int(3, 9), '#ff5343', 0.95);
      c.globalCompositeOperation = 'lighter';
      for (let y = top + 14; y < 960; y += 14 + row * 3) {
        if (rng.next() > 0.78) continue;
        for (let dx = 10; dx < w - 4; dx += 14) {
          if (rng.next() > 0.52) continue;
          point(
            x + dx,
            y,
            rng.int(4, 9) + row,
            rng.next() > 0.83 ? '#ffa153' : color,
            0.13 + rng.next() ** 3 * 0.66,
          );
        }
      }
      c.globalCompositeOperation = 'source-over';
      x += w + rng.int(-10, 33);
    }
  }
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 130; i++) {
    point(
      rng.int(0, 2048),
      rng.int(280, 770),
      rng.int(8, 25),
      rng.pick(['#ffb74d', '#56b6ff', '#ff7035', '#ecffff']),
      0.12 + rng.next() * 0.74,
    );
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.filter = 'blur(4px)';
  c.drawImage(canvas, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function nightWindow(scene: THREE.Scene) {
  scene.background = new THREE.Color('#030712');
  const sky = cityLights();
  const time = { value: 0 };
  const glass = new THREE.ShaderMaterial({
    uniforms: { sky: { value: sky }, time },
    vertexShader: `
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D sky;
      uniform float time;
      vec2 hash(vec2 p){
        return fract(sin(vec2(dot(p,vec2(37.24,167.83)),dot(p,vec2(175.12,33.9))))*4389.457);
      }
      // A droplet bends the view into a very small lens. Differentiate its height radially.
      vec3 drops(vec2 uv,float scale, float drift){
        vec2 cell=uv*vec2(scale*2.,scale);
        cell.y+=time*drift*(.5+hash(vec2(floor(cell.x),.4)).x);
        vec2 p=fract(cell)-.5;
        vec2 rnd=hash(floor(cell));
        p-=(rnd-.5)*.71;
        p.y*=drift>.1?.39:.85;
        float radius=.017+pow(rnd.x,5.)*.085;
        float d=length(p)/radius;
        float m=1.-smoothstep(.55,1.15,d);
        return vec3(p*m/radius,m);
      }
      void main(){
        vec3 lenses=drops(st,63.,0.)+drops(st,105.,0.)*.68+drops(st,24.,.86);
        vec2 uv=st-lenses.xy*vec2(.011,.022);
        vec3 city=texture2D(sky,uv).rgb;
        float reflection=max(0.,lenses.y)*.19+max(0.,-lenses.x)*.08;
        vec3 color=city*(1.-.34*lenses.z)+reflection*vec3(.5,.78,.96);
        color+=vec3(.23,.113,.025)*.46*exp(-14.*distance(st,vec2(.31,.56)));
        color+=vec3(.013,.025,.037)*.49;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  glass.addEventListener('dispose', () => sky.dispose());
  const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.5), glass);
  windowPane.position.set(0, 0.52, -3.67);
  scene.add(windowPane);
  const paint = new THREE.MeshStandardMaterial({
    color: '#141720',
    metalness: 0.7,
    roughness: 0.38,
  });
  const frame = createRoundedBoxGeometry(0.125, 6, 0.25, 0.018, 2);
  for (const x of [-3.28, -1.52, 0.33, 2.1, 3.99]) {
    const post = new THREE.Mesh(frame, paint);
    post.position.set(x, 0.63, -3.5);
    scene.add(post);
  }
  for (const y of [0.018, 2.1]) {
    const rail = new THREE.Mesh(createRoundedBoxGeometry(11, 0.115, 0.26, 0.02, 2), paint);
    rail.position.set(0, y, -3.48);
    scene.add(rail);
  }
  return (t: number) => {
    time.value = t;
  };
}
