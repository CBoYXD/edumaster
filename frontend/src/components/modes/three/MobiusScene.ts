import * as THREE from 'three';
import { softLight } from './atmosphere';
import { modelOrbit } from './modelOrbit';
import type { ThreeStageContext } from './ThreeStage';

const turn = 2 * Math.PI;
const lane = 0.54;

/** A half twist identifies (u + 2π, v) with (u, −v). Only the centre closes in one lap. */
export function onMobius(out: THREE.Vector3, u: number, v: number) {
  const radius = 2.05 + v * Math.cos(u * 0.5);
  return out.set(radius * Math.cos(u), v * Math.sin(u * 0.5), radius * Math.sin(u));
}

export function mountMobius(stage: ThreeStageContext) {
  const { camera, scene } = stage;
  camera.fov = 23;
  camera.position.set(0, 4.45, 10.8);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const root = new THREE.Group();
  scene.add(root);
  const orbit = modelOrbit(stage, -0.32, -1.65, 1.1);
  const mesh = new THREE.PlaneGeometry(1, 1, 240, 20);
  const { position, uv } = mesh.attributes;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    onMobius(point, turn * uv.getX(i), 2 * uv.getY(i) - 1);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  // Evaluate the trail on both halves of the double cover. At the seam the
  // two values swap, so the trail flows continuously onto the opposite lane.
  const phase = { value: 0 };
  const ribbon = new THREE.Mesh(
    mesh,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { phase, lane: { value: lane } },
      vertexShader: `
      varying vec2 param;
      varying vec3 eye;
      void main(){
        param=vec2(uv.x,uv.y*2.-1.);
        eye=(modelViewMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*vec4(eye,1.);
      }
    `,
      fragmentShader: `
      varying vec2 param;
      varying vec3 eye;
      uniform float phase, lane;
      float stroke(float d,float size) {
        float aa=max(fwidth(d)*.6,.0001);
        return 1.-smoothstep(size-aa,size+aa,abs(d));
      }
      float trail(float path,float offset){
        float behind=mod(phase-path,2.);
        float tail=1.-smoothstep(.0,.34,behind);
        return (stroke(offset,.02)+.5*exp(-13.*abs(offset)))*tail;
      }
      void main(){
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
        vec3 v=normalize(-eye);
        float u=param.x;
        float w=param.y;
        float edge=1.-abs(w);
        vec3 blue=mix(vec3(.025,.035,.36),vec3(.01,.48,.92),smoothstep(-.8,.7,n.x+.5*n.y));
        vec3 ink=mix(blue,vec3(.008,.71,1.),smoothstep(-.5,.8,cos(6.283185*u+1.)));
        float gloss=pow(max(0.,dot(n,normalize(vec3(-.3,.35,1.)))),15.);
        float rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
        vec3 color=ink*(.22+.25*n.y+.24*n.z+.6*gloss)+vec3(.004,.009,.026);
        float stripe=stroke(fract(w*10.+.5)-.5,.04);
        float tick=stroke(fract(u*88.+.5)-.5,.025);
        color+=ink*(stripe*.32+tick*.2)+vec3(.31,.58,.8)*rim;
        color+=vec3(.22,.32,.42)*gloss;
        color+=vec3(.44,.86,1.)*(stroke(edge,.014)+.23*exp(-18.*edge));
        float line=stroke(abs(w)-lane,.011);
        float wake=trail(u,w-lane)+trail(u+1.,w+lane);
        color+=vec3(1.,.52,.1)*(line*.34+wake*2.1);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 24, 18),
    new THREE.MeshBasicMaterial({ color: '#fffee3', toneMapped: false }),
  );
  dot.add(softLight('#ff9b24', 1.1, 1.6));
  root.add(ribbon, dot);
  let elapsed = 0;
  stage.setOnFrame((dt) => {
    elapsed += dt;
    phase.value = (0.09 + elapsed / 5) % 2;
    onMobius(dot.position, phase.value * turn, lane);
    root.rotation.set(orbit.tilt, orbit.yaw, 0.09, 'XYZ');
    root.scale.setScalar(
      Math.min(
        1.23,
        camera.aspect * 0.71,
        2.28 / (1.2 + 2 * Math.abs(Math.sin(0.39 + orbit.tilt))),
      ),
    );
  });
}
