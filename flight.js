import * as THREE from './vendor/three.module.min.js';

const { sin, cos } = Math;
const { smoothstep, lerp } = THREE.MathUtils;

// Each fan starts at a separate hinge on the thorax. The leading edge is
// stiffer than the scalloped trailing edge, which lags during the downstroke.
function wing(points, rear) {
  const geometry = new THREE.BufferGeometry();
  const vertices = [];
  for (let i = 0; i < points.length - 1; i++) {
    vertices.push(0, 0, 0, ...points[i], ...points[i + 1]);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { stroke: { value: 0 }, rear: { value: rear ? 1 : 0 } },
    vertexShader: `varying vec2 coord; uniform float stroke;
      void main(){
        vec3 p=position;
        p.z+=stroke*p.x*(.32-p.y)*.36;
        coord=p.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec2 coord; uniform float rear;
      void main(){
        float r=length(coord);
        float a=atan(coord.y,coord.x);
        float vein=smoothstep(.82,.99,cos(a*22.+r*2.));
        float band=smoothstep(.62,.94,sin(r*19.-a*3.));
        float spot=length(coord-vec2(.56,.2));
        vec3 c=mix(vec3(1.,.84,.42),vec3(1.,.32,.042),rear*.67+band*.33);
        c*=1.-vein*.55;
        c*=1.-step(spot,.084)*step(.036,spot);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  return new THREE.Mesh(geometry, material);
}

function hawkmoth() {
  const moth = new THREE.Group();
  const sides = [];
  const body = new THREE.MeshBasicMaterial({ color: 0xffefbc });
  const gold = new THREE.MeshBasicMaterial({ color: 0xc98b50 });
  const round = new THREE.SphereGeometry(1, 10, 8);
  function segment(y, w, h, material) {
    const part = new THREE.Mesh(round, material);
    part.position.set(0, y, 0.027);
    part.scale.set(w, h, w);
    moth.add(part);
  }
  segment(-0.19, 0.064, 0.26, gold);
  segment(0.014, 0.091, 0.175, body);
  segment(0.161, 0.058, 0.061, gold);
  for (const side of [-1, 1]) {
    const joint = new THREE.Group();
    joint.scale.x = side;
    const front = wing([
      [0.21, 0.24, 0.014],
      [0.76, 0.43, -0.02],
      [1, 0.46, -0.08],
      [0.91, 0.22, -0.09],
      [0.72, 0.05, -0.035],
      [0.55, -0.012, 0],
      [0.25, -0.072, 0.014],
    ]);
    const back = wing(
      [
        [0.51, 0.04, 0],
        [0.64, -0.09, -0.06],
        [0.59, -0.19, -0.046],
        [0.47, -0.25, -0.06],
        [0.36, -0.37, -0.04],
        [0.17, -0.28, 0.009],
      ],
      true,
    );
    front.position.set(0.038, 0.061, 0);
    back.position.set(0.043, -0.045, -0.022);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.012, 0.279, 4), body);
    antenna.position.set(0.094, 0.283, 0);
    antenna.rotation.z = -0.52;
    joint.add(front, back, antenna);
    moth.add(joint);
    sides.push({ front, back });
  }
  const path = new THREE.CatmullRomCurve3(
    [
      [1.94, 3.04, 36.15],
      [1.34, 2.61, 29.6],
      [3.1, 3.94, 16.2],
      [3.5, 5.17, 8.1],
      [0.3, 5.8, -3],
      [1.7, 5.1, -14],
      [3.66, 5.32, -21.7],
      [6, 7.4, -39],
      [5.5, 10.1, -44],
    ].map((point) => new THREE.Vector3(...point)),
  );
  const target = new THREE.Vector3();
  function fly(progress, t, camera, pointer) {
    const slow = t * 0.81;
    const attraction = (pointer.pull || 0) * (1 - smoothstep(progress, 3.25, 3.85));
    const rest =
      smoothstep(cos(slow * 0.6 + 1.9), 0.62, 0.98) * (1 - smoothstep(progress, 0, 0.15)) * (1 - attraction);
    const beat = t * 26.2 + sin(t * 2.5) * 1.7;
    const span = 1 - rest * 0.91;
    for (const { front, back } of sides) {
      front.rotation.y = -0.32 + span * 0.83 * sin(beat);
      back.rotation.y = -0.21 + span * 0.68 * sin(beat - 0.41);
      front.material.uniforms.stroke.value = cos(beat) * span;
      back.material.uniforms.stroke.value = cos(beat - 0.41) * span;
    }
    path.getPoint(progress / 4, moth.position);
    moth.position.x = lerp(moth.position.x + 1.05 * sin(slow) + 0.11 * cos(beat * 0.41), 3.65, rest);
    moth.position.y = lerp(moth.position.y + 0.42 * sin(2 * slow + 0.81) - 0.044 * sin(beat), 2.52, rest);
    moth.position.z = lerp(moth.position.z + 0.31 * cos(slow), 33.72, rest);
    if (attraction > 0.001) {
      // Follow the light in the moth's current depth plane, keeping a little room for its orbit.
      target.copy(moth.position).project(camera);
      target.x = pointer.x + (0.063 * cos(2.4 * t)) / camera.aspect;
      target.y = pointer.y + 0.083 * sin(2.4 * t);
      target.unproject(camera);
      moth.position.lerp(target, attraction * 0.9);
    }
    moth.quaternion.copy(camera.quaternion);
    moth.rotateZ(-0.44 * cos(slow) + 0.16 * sin(slow * 3.1));
    moth.rotateX(0.44 + 0.21 * sin(t * 1.82));
    moth.rotateY(0.38 * sin(slow * 0.75));
    moth.scale.setScalar(0.56 - 0.13 * smoothstep(progress, 0, 0.42));
  }
  return { moth, fly };
}

export function inhabitants(scene) {
  const { moth, fly } = hawkmoth();
  scene.add(moth);
  const flock = new THREE.BufferGeometry();
  const coords = new THREE.BufferAttribute(new Float32Array(9 * 18), 3);
  flock.setAttribute('position', coords);
  const birds = new THREE.Mesh(flock, new THREE.MeshBasicMaterial({ color: 0x151424, side: THREE.DoubleSide }));
  birds.frustumCulled = false;
  scene.add(birds);
  function update(progress, t, camera, pointer) {
    fly(progress, t, camera, pointer);
    for (let i = 0; i < 9; i++) {
      const f = i * 2.17;
      const x = ((t * 0.95 + 4.7 * i + progress * 9) % 44) - 18;
      const y = 8.73 + cos(f) * 1.31 + sin(t * 0.63 + f) * 0.36 + progress * 1.8;
      const z = 15.8 + 5.2 * sin(f) - progress * 21;
      const flap = sin(t * 5.33 + f) * 0.159;
      for (let j = 0; j < 2; j++) {
        const a = (i * 2 + j) * 3;
        coords.setXYZ(a, x - 0.091, y, z);
        coords.setXYZ(a + 1, x + 0.117, y, z + 0.024);
        coords.setXYZ(a + 2, x + (j ? 1 : -1) * 0.32, y + 0.09 + flap, z + 0.1);
      }
    }
    coords.needsUpdate = true;
  }
  return { update, moth };
}
