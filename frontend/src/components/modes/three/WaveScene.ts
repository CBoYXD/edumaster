import { modelOrbit } from './modelOrbit';
import * as THREE from 'three';
import type { ThreeStageContext } from './ThreeStage';

// Antialiased isolines in parameter space avoid drawing triangle diagonals.
export function mountWave(stage: ThreeStageContext) {
  const { camera, scene, setOnFrame } = stage;
  camera.position.set(0, 4.7, 10);
  camera.fov = 26;
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const group = new THREE.Group();
  scene.add(group);
  const grid = new THREE.PlaneGeometry(Math.PI * 2, Math.PI * 2, 120, 120);
  const surface = new THREE.Mesh(
    grid,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `
      varying vec3 point;
      void main(){
        point=vec3(position.x,sin(position.x)*cos(position.y),-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }
    `,
      fragmentShader: `
      varying vec3 point;
      void main(){
        vec2 cell=point.xz*5.092958;
        vec2 distanceToEdge=abs(fract(cell+.5)-.5)/max(fwidth(cell),vec2(.0001));
        float line=1.-smoothstep(.1,1.,min(distanceToEdge.x,distanceToEdge.y));
        vec3 ink=mix(vec3(.12,.26,.68),vec3(.14,.89,.98),smoothstep(-1.,.28,point.y));
        ink=mix(ink,vec3(1.,.65,.13),smoothstep(.28,.88,point.y));
        float major=1.-smoothstep(.01,.025,min(abs(point.x),abs(point.z)));
        vec3 color=ink*(.06+.075*(1.+point.y)+line*.59)+vec3(.006,.012,.021);
        gl_FragColor=vec4(mix(color,vec3(.97),major),1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  group.add(surface);
  const axis = new THREE.AxesHelper(1);
  axis.scale.set(3.8, 2.35, 3.8);
  axis.setColors('#f7c15d', '#cde6fe', '#5eb5ff');
  group.add(axis);
  const point = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#fff2be', toneMapped: false }),
  );
  const trace = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        Array.from({ length: 65 }, (_, i) => {
          const x = (i / 32 - 1) * Math.PI;
          return new THREE.Vector3(x, Math.sin(x), 0);
        }),
      ),
      128,
      0.022,
      8,
    ),
    new THREE.MeshBasicMaterial({ color: '#ffb239', toneMapped: false }),
  );
  group.add(point, trace);
  const orbit = modelOrbit(stage, -0.59, -0.32, 0.9);
  let time = 0;
  setOnFrame((dt) => {
    if (!orbit.dragging) time += dt;
    const { tilt: angle, yaw } = orbit;
    group.position.y = 0.19;
    group.rotation.set(angle, yaw + time * 0.13, 0, 'XYZ');
    group.scale.setScalar(Math.min(0.78, camera.aspect * 0.47, 0.79 - 0.34 * Math.abs(angle)));
    const x = Math.PI * Math.sin(time * 0.66);
    point.position.set(x, Math.sin(x), 0);
  });
}
