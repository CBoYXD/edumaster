import * as THREE from 'three';

// A wind-distorted hot core with a soft additive falloff. Two crossing planes per brazier.
export function firelight(scene: THREE.Scene) {
  const shader = new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 coord;
      varying float offset;
      void main(){
        coord=uv;
        offset=modelMatrix[3].x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform float clock;
      varying vec2 coord;
      varying float offset;
      float random(vec2 uv){return fract(sin(dot(uv,vec2(89.3,187.2)))*31781.51);}
      float noise(vec2 uv){
        vec2 p=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        return mix(mix(random(p),random(p+vec2(1,0)),f.x),
          mix(random(p+vec2(0,1)),random(p+vec2(1,1)),f.x),f.y);
      }
      void main(){
        float y=coord.y;
        float x=(coord.x-.5)*2.;
        vec2 p=vec2(x*3.+offset,y*4.-clock*2.8);
        float turbulence=noise(p)*.58+noise(p*2.2)*.28+noise(p*4.3)*.14;
        float width=1.-abs(x+.22*sin(y*6.-clock*3.)*y);
        float heat=width*.78-y*1.36+(turbulence-.5)*1.23;
        float alpha=smoothstep(-.28,.18,heat)*smoothstep(0.,.09,y)*(1.-smoothstep(.61,.94,abs(x)));
        vec3 rgb=mix(vec3(1.,.13,.01),vec3(1.,.87,.23),smoothstep(.05,.45,heat));
        gl_FragColor=vec4(rgb*1.65,alpha);
      }
    `,
  });
  const plane = new THREE.PlaneGeometry(1.32, 1.34);
  for (const side of [-1, 1]) {
    for (const angle of [-0.49, 0.49]) {
      const plume = new THREE.Mesh(plane, shader);
      plume.position.set(side * 2.58, 1.2, -0.7);
      plume.rotation.y = angle;
      scene.add(plume);
    }
  }
  return (time: number) => {
    shader.uniforms.clock.value = time;
  };
}

// Sparks lift in the same air current as the shader flame and cool on their way up.
export function embers(scene: THREE.Scene) {
  const n = 128;
  const geometry = new THREE.BufferGeometry();
  const seeds = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    seeds[i * 3] = i % 2 === 0 ? -2.58 : 2.58;
    seeds[i * 3 + 1] = (i * 0.6180339887) % 1;
    seeds[i * 3 + 2] = (i * 0.4142135623) % 1;
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const sparks = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 } },
      vertexShader: `
      uniform float time;
      varying float heat;
      void main(){
        float phase=fract(position.y+time*(.45+.42*position.z));
        float spin=position.z*25.+phase*3.;
        vec3 p=vec3(position.x+.36*sin(spin)+phase*.19*cos(spin*1.6),.61+phase*(.88+position.z*1.4),-.67+.27*cos(spin));
        heat=(1.-phase)*smoothstep(.02,.14,phase);
        gl_PointSize=1.+heat*4.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
      fragmentShader: `
      varying float heat;
      void main(){
        float intensity=1.-smoothstep(.01,.5,distance(gl_PointCoord,vec2(.5)));
        gl_FragColor=vec4(1.,.48+heat*.24,.09,intensity*heat);
      }
    `,
    }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  return (time: number) => {
    sparks.material.uniforms.time.value = time;
  };
}

// Light shafts cross behind the play field. The stone and the columns occlude them.
export function skylight(scene: THREE.Scene) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 tex;
      void main(){
        tex=uv;
        vec3 p=position;
        p.x += position.y*.53;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 tex;
      void main(){
        float r=tex.x-.52;
        float band=exp(-abs(r)*8.)+exp(-abs(r+.157)*30.)*.67+exp(-abs(r-.235)*37.)*.41;
        float blaze=sin(91.*r+sin(37.*r)+time*.06)*.08+cos(173.*r+time*.05)*.05;
        float amount=(.8+blaze)*band*smoothstep(.0,.78,tex.y)*(1.-smoothstep(.36,.49,abs(r)));
        gl_FragColor=vec4(.30,.69,1.,amount*.41);
      }
    `,
  });
  const shafts = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 7.2), material);
  shafts.position.set(-0.6, 2.49, -3.03);
  scene.add(shafts);
  return (time: number) => {
    material.uniforms.time.value = time;
  };
}
