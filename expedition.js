import * as THREE from './vendor/three.module.min.js';

import { addSky, printMaterial } from './atmosphere.js?v=odyssey-10';
import { inhabitants } from './flight.js?v=odyssey-10';

const { lerp, smoothstep } = THREE.MathUtils;
const chapters = [
  [1.3, 0.4, 29],
  [4.6, 1.1, 12],
  [-1.5, 1.9, -6],
  [2.3, 2.8, -25],
  [5.5, 3.5, -44],
];
const colors = {
  claret: 0x872e34,
  ochre: 0xd79053,
  spine: 0x45304a,
  calf: 0x764035,
  slate: 0x343947,
  roof: 0x202433,
  ash: 0x262635,
  brass: 0xebaf6c,
  lit: 0xffcd72,
  linen: 0xf3e1bc,
  earth: 0x484151,
  shale: 0x57495f,
  moss: 0x374455,
  blackstone: 0x393246,
  stone: 0x938ba1,
  mortar: 0x575069,
  tile: 0x6a617e,
  bone: 0xa698bb,
  pine: 0x3d6067,
  dusk: 0x557883,
  bark: 0x70576d,
  iron: 0x615570,
  bronze: 0xb8754d,
  waterline: 0x617d97,
  silver: 0xa2aadd,
  glass: 0xa5ddff,
  flame: 0xffb954,
  rune: 0xf2a67d,
  ember: 0xd7806a,
};
const luminous = new Set(['glass', 'flame', 'rune', 'ember', 'silver', 'lit']);

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function glyphAtlas() {
  const alphabet = '  .:;-+xi%#8@';
  const cell = 32;
  const canvas = document.createElement('canvas');
  canvas.width = cell * alphabet.length;
  canvas.height = cell;
  const context = canvas.getContext('2d');
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, cell);
  context.fillStyle = '#fff';
  context.font = 'bold 32px "JetBrains Mono", monospace';
  context.scale(1.3, 1);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  [...alphabet].forEach((glyph, index) => context.fillText(glyph, ((index + 0.5) * cell) / 1.3, cell * 0.51));
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.LinearFilter;
  return { texture, count: alphabet.length };
}

function buildWorld() {
  const scene = new THREE.Scene();
  const clock = { value: 0 },
    storm = { value: 0 },
    retreat = { value: 0 };
  addSky(scene, clock, storm);
  const random = seededRandom(9571);
  const materials = {};
  function lightFaces(shader) {
    Object.assign(shader.uniforms, { clock, storm, retreat });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <project_vertex>',
        `
      vec3 n = normal;
      vec4 pos = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        n = mat3(instanceMatrix) * n;
        pos = instanceMatrix * pos;
      #endif
      vWorld = (modelMatrix*pos).xyz;
      vFace = normalize(mat3(modelMatrix) * n);
      #include <project_vertex>
    `,
      )
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld,vFace;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `
      #include <common>
      uniform float clock,storm,retreat;
      varying vec3 vWorld,vFace;
      float lightAt(vec3 lamp,vec3 face) {
        vec3 offset=lamp-vWorld;
        float d=dot(offset,offset);
        return (.23+.77*max(dot(face,normalize(offset)),0.))/(.46+d);
      }`,
      )
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 f=normalize(vFace), p=vWorld;
      float d=length(p-cameraPosition);
      vec3 moon=normalize(vec3(.55,.86,-.27));
      float side=max(0.,dot(f,moon));
      float glow=lightAt(vec3(-1.,2.28,33.72),f)+lightAt(vec3(3.65,2.28,33.72),f)
        +lightAt(vec3(4.6,4.,12.),f)+lightAt(vec3(-1.5,3.8,-6.),f)
        +lightAt(vec3(2.3,5.4,-23.),f);
      vec3 lampDelta=vec3(abs(p.x-1.3)-2.03,p.y-1.44,p.z-40.85);
      lampDelta.z-=clamp(round(lampDelta.z/3.75),-1.,1.)*3.75;
      glow+=.28/(.35+dot(lampDelta,lampDelta));
      float flutter=1.+.051*sin(clock*3.1)+.022*sin(clock*6.7);
      float wet=.73+.22*sin(p.x*17.+p.y*19.+p.z*23.)*sin(p.y*31.-p.x*9.);
      vec3 indirect=vec3(.115,.22,.31)*(.59+f.y*.32);
      vec3 illumination=indirect+vec3(.46,.89,1.06)*side*(.76+storm*.54)
        +vec3(3.5,1.30,.35)*glow*flutter;
      diffuseColor.rgb*=illumination*(wet+.14)*(1.+retreat*.84);
      float fog=smoothstep(6.,51.,d)*(1.-retreat*.88);
      float vapor=.53+.32*sin(.48*p.x+.4*p.y+clock*.37)+.14*sin(.93*p.z-clock*.27);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.123,.163)*(.7+vapor*.48),fog*.98);
    `,
      );
  }
  for (const [name, color] of Object.entries(colors)) {
    const material = new THREE.MeshBasicMaterial({ color });
    if (!luminous.has(name)) material.onBeforeCompile = lightFaces;
    materials[name] = material;
  }
  const box = new THREE.BoxGeometry();
  const pillar = new THREE.CylinderGeometry(0.5, 0.54, 1, 8);
  const boulder = new THREE.CylinderGeometry(0.34, 0.64, 1, 5);
  const needles = new THREE.CylinderGeometry(0, 0.56, 1, 7);
  const batches = new Map();
  const matrix = new THREE.Object3D();
  const flames = [];
  const beacons = [];
  const gears = [];
  const braziers = [];

  function add(geometry, name, x, y, z, sx, sy, sz, yaw = 0, roll = 0) {
    matrix.position.set(x, y, z);
    matrix.rotation.set(0, yaw, roll);
    matrix.scale.set(sx, sy, sz);
    matrix.updateMatrix();
    if (!batches.has(geometry)) batches.set(geometry, new Map());
    const group = batches.get(geometry);
    if (!group.has(name)) group.set(name, []);
    group.get(name).push(matrix.matrix.clone());
  }

  function block(name, x, y, z, width, height, depth, yaw = 0, roll = 0) {
    add(box, name, x, y, z, width, height, depth, yaw, roll);
  }

  function model(parent, geometry, name, x, y, z) {
    const mesh = new THREE.Mesh(geometry, materials[name]);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function terrain(x, z) {
    const coast = Math.sin(z * 0.19) * 0.95 + Math.cos(x * 0.26 + z * 0.66) * 0.56;
    let level = -Infinity;
    for (const [cx, y, cz] of chapters) {
      const d = Math.hypot((x - cx + coast) / 12.0, (z - cz) / 9.85);
      if (d <= 1) level = Math.max(level, y - Math.max(0, d - 0.66) * 5.75);
    }
    if (level === -Infinity) return -1.9;
    return Math.floor(level * 2.9) / 2.9;
  }

  const bed = -1.78;
  for (let z = -60; z <= 45; z += 1.2) {
    for (let x = -25; x <= 28; x += 1.2) {
      const y = terrain(x, z);
      if (y <= bed) continue;
      const coin = random();
      const material = coin < 0.24 ? 'moss' : coin < 0.39 ? 'shale' : 'earth';
      block(material, x, (y + bed) / 2, z, 1.204, y - bed, 1.204);
      if (coin < 0.052 && Math.abs(x - 1) > 7) {
        const height = 0.34 + random() * 0.63;
        add(
          boulder,
          coin < 0.019 ? 'stone' : 'mortar',
          x,
          y + height / 2,
          z,
          0.6 + random() * 1.2,
          height,
          0.9,
          random() * 6,
        );
      }
    }
  }

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(300, 325),
    new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 sea;
      void main() { sea = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float time; varying vec2 sea;
      void main() {
        float wave = sin(sea.y*4.8 + sea.x*.64 + time*1.4) + sin(sea.x*1.22-sea.y*.22-time*.92)*.75;
        float streak = pow(max(0.0, wave / 1.75), 8.);
        float channel = .5+.5*sin(sea.x*.7+sin(sea.y*.13)*1.9);
        vec2 tile=floor(sea*1.4);
        float seed=fract(sin(dot(tile,vec2(51.73,24.31)))*452.7);
        float life=fract(time*1.8+seed);
        float ring=abs(length(fract(sea*1.4)-.5)-life*.46);
        float splash=(1.-smoothstep(.0,.036,ring))*(1.-life)*step(.67,seed);
        gl_FragColor = vec4(vec3(.017,.029,.064)+vec3(.089,.144,.189)*(streak*(.53+channel)+splash),1.);
      }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(1, -1.81, -10);
  scene.add(water);

  function pine(x, z, size) {
    const y = terrain(x, z);
    if (y < -0.7) return;
    const turn = random() * 5;
    add(pillar, 'bark', x, y + size * 0.39, z, 0.23 * size, 0.78 * size, 0.23 * size, turn);
    for (let tier = 0; tier < 3; tier++) {
      const diameter = size * (1.42 - tier * 0.35);
      add(
        needles,
        tier === 2 ? 'dusk' : 'pine',
        x,
        y + size * (0.94 + tier * 0.42),
        z,
        diameter,
        0.96 * size,
        diameter,
        turn + tier * 0.11,
      );
    }
  }

  function paving(x, y, z, columns, rows) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const coin = random();
        const color = coin < 0.18 ? 'mortar' : coin < 0.32 ? 'stone' : 'tile';
        block(
          color,
          x + (column - (columns - 1) / 2) * 1.13,
          y,
          z + (row - (rows - 1) / 2) * 0.95,
          1.095,
          0.25,
          0.927,
        );
      }
    }
  }

  function wall(x, y, z, count, axis, opening = new Set()) {
    for (let i = 0; i < count; i++) {
      const shift = 1.18 * i;
      const px = x + (axis === 'x' ? shift : 0);
      const pz = z + (axis === 'z' ? shift : 0);
      const angle = axis === 'x' ? 0 : Math.PI / 2;
      if (opening.has(i)) continue;
      const height = random() < 0.21 ? 1.55 : 2.5;
      block('mortar', px, y + height / 2, pz, 1.17, height, 0.83, angle);
      block('stone', px, y + height + 0.03, pz, 1.13, 0.21, 0.92, angle);
      block('blackstone', px, y + 0.71, pz, 1.12, 0.045, 0.846, angle);
      if (i % 3 === 0) block('bone', px, y + height + 0.34, pz, 0.66, 0.44, 0.71, angle);
    }
  }

  function torch(x, y, z, size = 1) {
    add(pillar, 'iron', x, y + size * 0.48, z, 0.25 * size, 0.96 * size, 0.28 * size);
    add(pillar, 'bronze', x, y + size, z, 0.65 * size, 0.23 * size, 0.65 * size);
    const flame = model(scene, needles, 'flame', x, y + size * 1.31, z);
    flame.scale.setScalar(size * 0.69);
    flames.push({ flame, size, y: flame.position.y, phase: random() * 6 });
    block('bronze', x, y + 0.022, z, 1.25 * size, 0.03, 1.25 * size, 0.78);
    block('mortar', x, y + 0.011, z, 2.05 * size, 0.016, 2.05 * size, 0.78);
    return flames.at(-1);
  }

  function tower(x, y, z, height, radius = 1.68) {
    add(pillar, 'mortar', x, y + height / 2, z, radius * 2, height, radius * 2, 0.39);
    for (const at of [0.16, 0.48, 0.84, 0.98]) {
      add(pillar, at > 0.8 ? 'bone' : 'stone', x, y + height * at, z, radius * 2.14, 0.25, radius * 2.14, 0.39);
    }
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * i) / 4;
      block(
        'stone',
        x + Math.cos(angle) * radius * 0.83,
        y + height + 0.24,
        z + Math.sin(angle) * radius * 0.83,
        0.65,
        0.54,
        0.65,
        angle,
      );
    }
    for (let tier = 0; tier < 3; tier++) {
      for (const sign of [-1, 1]) {
        block(
          tier === 1 ? 'lit' : 'roof',
          x + sign * radius * 0.32,
          y + height * (0.26 + tier * 0.25),
          z + radius * 0.958,
          0.2,
          0.7,
          0.14,
        );
        block(
          'iron',
          x + sign * radius * 0.32,
          y + height * (0.26 + tier * 0.25),
          z + radius * 0.996,
          0.38,
          0.062,
          0.24,
        );
      }
    }
    block('glass', x + radius * 0.946, y + height * 0.73, z, 0.11, 0.86, 0.22);
  }

  // Raised paths connect the five locations across the water and cliffs.
  for (let chapter = 0; chapter < chapters.length - 1; chapter++) {
    const [fromX, fromY, fromZ] = chapters[chapter];
    const [toX, toY, toZ] = chapters[chapter + 1];
    const distance = Math.hypot(toX - fromX, toZ - fromZ);
    const steps = Math.floor(distance / 0.84);
    const yaw = Math.atan2(toX - fromX, toZ - fromZ);
    for (let i = 2; i < steps - 2; i++) {
      const t = i / steps;
      const x = THREE.MathUtils.lerp(fromX, toX, t);
      const z = THREE.MathUtils.lerp(fromZ, toZ, t);
      const y = Math.floor(THREE.MathUtils.lerp(fromY + 0.2, toY + 0.2, t) * 6) / 6;
      block(i % 3 === 0 ? 'stone' : 'tile', x, y, z, 2.9, 0.36, 0.87, yaw);
      if (i % 4 === 0) {
        for (const side of [-1, 1]) {
          const px = x + side * 1.53 * Math.cos(yaw);
          const pz = z - side * 1.53 * Math.sin(yaw);
          block('mortar', px, (y + bed) / 2, pz, 0.4, y - bed, 0.4);
          block('bone', px, y + 0.3, pz, 0.48, 0.83, 0.48);
          block('lit', px, y + 0.78, pz, 0.21, 0.078, 0.21);
        }
      }
    }
  }

  // The entrance sits directly on the camera path. Leave the middle clear.
  {
    const [x, y, z] = chapters[0];
    paving(x, y + 0.19, z, 11, 13);
    paving(x, y + 0.11, z + 12.25, 5, 17);
    for (const side of [-1, 1]) {
      const tx = x + side * 4.57;
      const h = side < 0 ? 7.61 : 6.49;
      tower(tx, y, z + 3, h, 1.52);
      wall(x + side * 5.55, y, z - 4.3, 7, 'z', new Set([3]));
      for (let i = 0; i < 14; i++) {
        const dx = side * (3.3 + random() * 0.08);
        block(i % 3 ? 'stone' : 'mortar', x + dx, y + i * 0.365 + 0.18, z + 3, 1.3, 0.346, 1.42);
      }
      for (let i = 0; i < 3; i++) {
        block('bone', x + side * 2.92, y + 1.07 * i + 0.35, z + 3, 0.87, 0.18, 1.72);
        add(pillar, 'stone', x + side * 2.92, y + 1.07 * i + 0.79, z + 3.66, 0.5, 1.15, 0.52);
      }
      for (let i = 0; i < 10; i++) {
        block('stone', x + side * 2.03, y + 0.29, z + 5.31 + i * 1.24, 0.44, 0.65, 0.99);
        block('bone', x + side * 2.03, y + 0.68, z + 5.31 + i * 1.24, 0.58, 0.15, 1.23);
      }
      // Pools of warm light lead from the bridge to the arch.
      for (const distance of [8.1, 11.85, 15.6]) {
        const postX = x + side * 2.03;
        block('bronze', postX, y + 0.81, z + distance, 0.38, 0.14, 0.38);
        block('lit', postX, y + 1.04, z + distance, 0.19, 0.32, 0.19);
        add(needles, 'bronze', postX, y + 1.33, z + distance, 0.44, 0.29, 0.44, 0.78);
      }
      add(needles, 'roof', tx, y + h + 1.37, z + 3, 3.28, 3.44, 3.28, 0.39);
      add(pillar, 'brass', tx, y + h + 3.25, z + 3, 0.09, 2.16, 0.09);
      block('claret', tx - 0.49, y + h + 3.89, z + 3, 1.03, 0.48, 0.09, 0, 0.18);
      const lampX = x + side * 2.33;
      torch(lampX, y + 0.32, z + 4.7, 1.1);
      for (const dx of [-0.25, 0.25]) {
        block('iron', lampX + dx, y + 1.74, z + 4.7, 0.038, 0.94, 0.46);
      }
      add(needles, 'bronze', lampX, y + 2.25, z + 4.7, 0.98, 0.44, 0.98, 0.78);
      for (let i = 0; i < 11; i++)
        pine(tx + side * (1.8 + random() * 4), z - 5 + random() * 15, 1.08 + random() * 2.49);
    }
    for (let i = 0; i < 23; i++) {
      const a = ((i + 0.5) * Math.PI) / 23;
      const px = x + Math.cos(a) * 2.89,
        py = y + 2.99 + Math.sin(a) * 2.92;
      block(i % 4 ? 'stone' : 'bone', px, py, z + 3, 0.78, 0.375, 1.49, 0, a);
      block('mortar', x + Math.cos(a) * 3.41, y + 2.99 + Math.sin(a) * 3.41, z + 3, 0.38, 0.47, 1.1, 0, a);
      block('brass', px, py, z + 3.77, 0.088, 0.19, 0.044, 0, a);
      if (i % 4 === 0) {
        for (let v = 0; v < 3 + (i % 5); v++)
          block('moss', px + 0.08 * Math.sin(v), py - v * 0.155, z + 3.8, 0.085, 0.18, 0.067);
      }
    }
    block('brass', x, y + 5.87, z + 3.81, 0.53, 0.53, 0.22, 0, Math.PI / 4);
    block('lit', x, y + 5.87, z + 3.95, 0.19, 0.19, 0.06, 0, Math.PI / 4);
  }

  // Bronze armillary instrument in a horseshoe of abandoned stacks.
  const astrolabe = new THREE.Group();
  const pointer = new THREE.Group();
  const spindle = new THREE.Group();
  {
    const [x, y, z] = chapters[1];
    paving(x, y + 0.23, z, 11, 11);
    for (let i = 0; i < 14; i++) {
      if (i === 6 || i === 7) continue;
      const a = (i - 6.5) * 0.285,
        dx = Math.sin(a),
        dz = -Math.cos(a);
      const xx = x + 5.24 * dx,
        zz = z + 5.24 * dz;
      const rows = 5 + Math.round(random() * 3);
      block('ash', xx, y + 3.28, zz, 1.58, 6.56, 0.34, -a);
      for (let j = 0; j < rows; j++) {
        const yy = y + 0.4 + j * 0.77;
        block('bronze', xx, yy, zz, 1.62, 0.095, 0.93, -a);
        for (let k = -4; k <= 4; k++) {
          const h = 0.32 + random() * 0.33;
          const bx = xx + k * 0.139 * Math.cos(a) - dx * 0.27;
          const bz = zz + k * 0.139 * Math.sin(a) - dz * 0.27;
          block(
            ['spine', 'calf', 'slate', 'ochre'][Math.floor(random() * 4)],
            bx,
            yy + 0.05 + h * 0.5,
            bz,
            0.128,
            h,
            0.23,
            -a,
          );
          if (random() < 0.4) block('brass', bx - dx * 0.122, yy + 0.16, bz - dz * 0.122, 0.11, 0.039, 0.04, -a);
        }
      }
      if (i % 2 === 0) {
        add(pillar, 'stone', xx - dx * 0.64, y + 3.8, zz - dz * 0.64, 0.39, 7.6, 0.39);
        for (const yy of [1, 6.6, 7.2])
          add(pillar, 'brass', xx - dx * 0.64, y + yy, zz - dz * 0.64, 0.62, 0.15, 0.62);
      }
    }
    for (const side of [-1, 1]) torch(x + side * 3.55, y + 0.29, z + 1.8, 1.03);
    for (let i = 0; i < 4; i++)
      add(pillar, i % 2 ? 'iron' : 'stone', x, y + 0.54 + i * 0.2, z, 4.04 - i * 0.66, 0.23, 4.04 - i * 0.66);
    astrolabe.position.set(x, y + 3.19, z);
    const hoop = (parent, r, thickness, m) =>
      model(parent, new THREE.TorusGeometry(r, thickness, 8, 72), m, 0, 0, 0);
    hoop(astrolabe, 2.36, 0.1, 'brass');
    hoop(astrolabe, 2.12, 0.024, 'glass');
    hoop(spindle, 1.72, 0.066, 'bronze').rotation.y = 0.84;
    hoop(spindle, 1.62, 0.046, 'silver').rotation.x = 1.16;
    hoop(spindle, 0.97, 0.052, 'brass').rotation.z = 0.56;
    for (let i = 0; i < 60; i++) {
      const a = (i * Math.PI) / 30;
      const tick = model(astrolabe, box, i % 5 ? 'bronze' : 'lit', Math.sin(a) * 2.23, Math.cos(a) * 2.23, 0);
      tick.scale.set(i % 5 ? 0.02 : 0.055, i % 5 ? 0.11 : 0.25, 0.056);
      tick.rotation.z = -a;
    }
    const hand = model(pointer, needles, 'brass', 0, 0.99, 0.34);
    hand.scale.set(0.168, 2.11, 0.15);
    model(pointer, new THREE.SphereGeometry(0.108, 12, 9), 'lit', 0, 1.94, 0.34);
    model(astrolabe, new THREE.SphereGeometry(0.32, 21, 15), 'glass', 0, 0, 0.26);
    astrolabe.add(pointer, spindle);
    scene.add(astrolabe);
  }

  {
    const [x, y, z] = chapters[2];
    paving(x, y + 0.19, z, 14, 12);
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const px = x + side * (4.35 + row * 0.95);
        block('stone', px, y + 0.39 + row * 0.18, z, 1.0, 0.67 + row * 0.36, 9.5);
        for (let i = -3; i <= 3; i++) block('mortar', px, y + 0.72 + row * 0.36, z + i * 1.27, 0.9, 0.075, 1.22);
      }
      tower(x + side * 6.9, y, z - 4.8, 3.9, 1.32);
      torch(x + side * 4, y + 0.24, z + 4.8, 1.18);
      torch(x + side * 4, y + 0.24, z - 3.8, 0.95);
    }
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24,
        dx = Math.sin(a),
        dz = Math.cos(a);
      for (let j = 0; j < 3; j++)
        block(
          j === 1 ? 'mortar' : 'stone',
          x + (3.2 + j * 0.64) * dx,
          y + 0.24 + j * 0.27,
          z + (3.2 + j * 0.64) * dz,
          0.42 + j * 0.084,
          0.36 + j * 0.49,
          0.69,
          a,
        );
      if (i % 4 === 0) {
        add(pillar, 'bronze', x + 5.61 * dx, y + 2.8, z + 5.61 * dz, 0.082, 5.32, 0.082);
        block('claret', x + 5.61 * dx + 0.29, y + 4.42, z + 5.61 * dz, 0.63, 1.72, 0.067, 0.15, -0.08);
        block('brass', x + 5.61 * dx + 0.31, y + 4.49, z + 5.61 * dz + 0.05, 0.31, 0.31, 0.05, 0.15, 0.78);
      }
    }
    braziers.push(
      torch(x - 2.44, y + 0.44, z + 2.08, 0.79),
      torch(x, y + 0.84, z, 1.36),
      torch(x + 2.44, y + 0.44, z - 2.08, 0.79),
    );
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10;
      block(i % 2 ? 'bronze' : 'rune', x + Math.cos(a) * 2.4, y + 0.33, z + Math.sin(a) * 2.4, 0.31, 0.08, 0.28);
    }
    add(pillar, 'iron', x, y + 0.49, z, 2.22, 0.65, 2.22);
    add(pillar, 'bone', x, y + 0.88, z, 1.52, 0.18, 1.52);
  }

  {
    const [x, y, z] = chapters[3];
    paving(x, y + 0.2, z, 9, 13);
    wall(x - 4.7, y, z - 5.5, 9, 'x', new Set([4]));
    wall(x - 4.7, y, z - 4.25, 9, 'z', new Set([4, 7]));
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const dz = (row - 1.5) * 2.05;
        add(pillar, 'stone', x + side * 3.55, y + 1.46, z + dz, 0.95, 2.96, 0.95);
        add(pillar, 'bone', x + side * 3.55, y + 2.99, z + dz, 1.15, 0.27, 1.15);
      }
    }
    for (let i = 0; i < 6; i++)
      block('bone', x, y + 0.19 + i * 0.16, z + 2 - i * 0.55, 3.2, 0.33 + i * 0.11, 0.59);
    block('blackstone', x, y + 1.1, z - 2.1, 4.65, 1.7, 2.9);
    block('stone', x, y + 1.93, z - 2.1, 5.1, 0.35, 3.1);
    for (const dx of [-1.55, 0, 1.55]) torch(x + dx, y + 2.05, z - 2.1, 0.94);
    tower(x + 4.7, y, z - 4.7, 4.85, 1.24);
    function wheel(dx, dy, r, teeth, turn) {
      const group = new THREE.Group();
      group.position.set(x + dx, y + dy, z - 0.56);
      group.rotation.y = -0.39;
      const rim = new THREE.TorusGeometry(r, 0.099, 6, 60);
      model(group, rim, 'brass', 0, 0, 0);
      model(group, new THREE.TorusGeometry(r - 0.07, 0.028, 6, 60), 'lit', 0, 0, 0.102);
      model(group, new THREE.TorusGeometry(r * 0.78, 0.055, 6, 48), 'bronze', 0, 0, 0);
      model(group, new THREE.SphereGeometry(0.175, 10, 6), 'lit', 0, 0, 0.08);
      const teethMesh = new THREE.InstancedMesh(box, materials.ochre, teeth);
      for (let t = 0; t < teeth; t++) {
        const a = (2 * Math.PI * t) / teeth;
        matrix.position.set(Math.sin(a) * (r + 0.091), Math.cos(a) * (r + 0.091), 0);
        matrix.rotation.set(0, 0, -a);
        matrix.scale.set(0.13, 0.27, 0.24);
        matrix.updateMatrix();
        teethMesh.setMatrixAt(t, matrix.matrix);
      }
      group.add(teethMesh);
      for (let i = 0; i < 4; i++) {
        const bar = model(group, box, 'brass', 0, 0, 0);
        bar.scale.set(0.1, r * 1.86, 0.11);
        bar.rotation.z = (i * Math.PI) / 4;
      }
      gears.push({ group, turn, radius: r });
      scene.add(group);
    }
    wheel(-1.15, 4.3, 1.72, 36, 1);
    wheel(1.62, 3.68, 0.97, 22, -36 / 22);
    wheel(1.04, 5.86, 0.81, 18, -2);
    for (let i = 0; i < 9; i++) {
      const h = 3.35 + Math.cos(i * 1.7) * 1.4;
      add(pillar, 'bronze', x - 2.8 + i * 0.65, y + h / 2 + 1.9, z - 3.11, 0.38, h, 0.38);
      add(pillar, 'brass', x - 2.8 + i * 0.65, y + h + 1.9, z - 3.11, 0.47, 0.21, 0.47);
    }
  }

  const receiver = new THREE.Group();
  {
    const [x, y, z] = chapters[4];
    paving(x, y + 0.22, z, 11, 11);
    tower(x, y, z, 4.85, 3.1);
    wall(x - 5.4, y, z - 5.0, 10, 'x', new Set([2, 6]));
    wall(x + 5.35, y, z - 4.5, 10, 'z', new Set([4, 7, 8]));
    for (let i = 0; i < 9; i++)
      block('stone', x + 0.19, y + 0.25 + i * 0.38, z + 6.4 - i * 0.51, 2.15, 0.52, 0.55);
    receiver.position.set(x, y + 6.16, z);
    const ring = model(receiver, new THREE.TorusGeometry(2.36, 0.11, 8, 48), 'glass', 0, 0, 0);
    ring.rotation.x = -Math.PI / 2;
    const profile = [
      [0, 0],
      [0.7, 0.12],
      [1.4, 0.36],
      [2.06, 0.74],
      [2.35, 1.0],
    ];
    const dish = model(
      receiver,
      new THREE.LatheGeometry(
        profile.map((point) => new THREE.Vector2(...point)),
        30,
      ),
      'stone',
      0,
      -1,
      0,
    );
    dish.material = dish.material.clone();
    dish.material.onBeforeCompile = lightFaces;
    dish.material.side = THREE.DoubleSide;
    model(receiver, new THREE.SphereGeometry(0.3, 10, 8), 'flame', 0, 0.75, 0);
    scene.add(receiver);
    torch(x - 4.05, y + 0.3, z + 3.85);
    torch(x + 4.05, y + 0.3, z + 3.85);
  }

  for (const [x, y, z] of chapters) {
    const beacon = model(scene, new THREE.SphereGeometry(0.46, 8, 6), 'lit', x, y + 6.92, z);
    beacons.push(beacon);
  }
  for (let i = 0; i < 226; i++) {
    const x = (random() < 0.5 ? -1 : 1) * (6.55 + random() * 13);
    const z = 44 - random() * 100;
    pine(x, z, 0.83 + random() * 1.65);
  }

  for (const [geometry, group] of batches) {
    for (const [name, locations] of group) {
      const mesh = new THREE.InstancedMesh(geometry, materials[name], locations.length);
      locations.forEach((location, index) => mesh.setMatrixAt(index, location));
      scene.add(mesh);
    }
  }

  const emberCoordinates = [];
  for (let i = 0; i < 560; i++)
    emberCoordinates.push(-18 + random() * 40, 0.8 + random() * 7.3, 42 - random() * 99);
  // Fireflies along the edges of the approach, behind the nearest lanterns.
  for (let i = 0; i < 115; i++) {
    const side = i % 2 ? 1 : -1;
    emberCoordinates.push(1.3 + side * (1.4 + random() * 6), 0.9 + random() ** 2 * 5.5, 34 + random() * 7);
  }
  const motes = new THREE.BufferGeometry();
  motes.setAttribute('position', new THREE.Float32BufferAttribute(emberCoordinates, 3));
  const atmosphere = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, density: { value: 1 } },
    vertexShader: `uniform float time,density; varying float strength;
      void main() {
        vec3 p=position;
        float beat=time*.31+p.x*2.1+p.z*.61;
        p.x+=.84*sin(beat);
        p.z+=.58*cos(beat*.89);
        p.y+=.48*sin(beat*1.44);
        strength = .15 + .85 * max(0., sin(beat*.8));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(5.+5.*strength)*density;
      }`,
    fragmentShader: `varying float strength;
      void main(){ float glow=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.64,.18,glow*strength*.88); }`,
    transparent: true,
    depthWrite: false,
  });
  const dust = new THREE.Points(motes, atmosphere);
  dust.frustumCulled = false;
  scene.add(dust);

  const life = inhabitants(scene);
  // Keep hit targets in world space so the marks stay on the model as the camera moves.
  const anchors = [
    [{ position: astrolabe.position, radius: 2.35 }],
    [1, 0, -1].map((n) => {
      const a = (n * Math.PI) / 5;
      return {
        position: astrolabe.position.clone().add(new THREE.Vector3(-1.94 * Math.sin(a), 1.94 * Math.cos(a), 0.34)),
        radius: 0.39,
      };
    }),
    braziers.map(({ flame }) => ({ position: flame.position.clone(), radius: 1.22 })),
    gears.map(({ group, radius }) => ({ position: group.position, radius: radius * 0.95 })),
    beacons.slice(0, 4).map(({ position }) => ({ position, radius: 0 })),
  ];
  function animate(time, progress, state, camera, far, cursor) {
    const { angle, visits, gear } = state;
    clock.value = time;
    retreat.value = far;
    const cycle = (time + 17) % 39;
    storm.value = 0.34 * Math.exp(-Math.pow((cycle - 22) / 2.3, 2));
    water.material.uniforms.time.value = time;
    atmosphere.uniforms.time.value = time;
    spindle.rotation.set(0.44 + 0.19 * Math.sin(time * 0.66), time * 0.25, 0.37);
    pointer.rotation.z = angle;
    for (const { group, turn } of gears) group.rotation.z = turn * (time * 0.13 + gear);
    life.update(progress, time, camera, cursor);
    for (let i = 0; i < beacons.length; i++) {
      const beacon = beacons[i];
      beacon.visible = far > 0.06 && visits.has(i);
      beacon.scale.setScalar(far * (1.1 + 0.12 * Math.sin(time * 1.68 + i)));
    }
    receiver.rotation.set(0.5, time * 0.16, -0.3);
    receiver.children[2].scale.setScalar(0.93 + 0.16 * Math.sin(time * 2.2));
    for (const { flame, size, y, phase } of flames) {
      const pulse = Math.sin(time * 3.1 + phase);
      flame.position.y = y + pulse * 0.09;
      flame.scale.y = size * (0.68 + pulse * 0.25);
    }
    braziers.forEach(({ flame }, i) => {
      flame.scale.y *= 1 + (state.fires?.[i] || 0) * 1.25;
    });
  }
  return {
    scene,
    animate,
    anchors,
    clock,
    storm,
    astrolabe,
    moth: life.moth,
    particleScale: atmosphere.uniforms.density,
  };
}

export function createExpedition(canvas, context) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    antialias: false,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  const world = buildWorld();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.12, 300);
  const path = (points) => new THREE.CatmullRomCurve3(points.map((xyz) => new THREE.Vector3(...xyz)));
  // Two keyframes per section. The final pair looks back from the summit.
  const travel = path([
    [-0.38, 3.04, 49.2],
    [1.21, 2.51, 31.5],
    [4.6, 4.12, 20.66],
    [7.7, 11.1, 11.5],
    [6.6, 15.87, 3.38],
    [1.2, 12.3, -6.5],
    [-2.6, 6.1, -14.07],
    [11.57, 10.27, -34.6],
    [38, 40, -58],
  ]);
  const sight = path([
    [1.3, 4.96, 31.9],
    [2.91, 3.27, 21.2],
    [4.6, 4.29, 12],
    [2.77, 4.1, 3.2],
    [-1.5, 3.16, -6],
    [-0.3, 3.6, -16.2],
    [2.3, 6.34, -25],
    [5.5, 8.1, -44],
    [1, 6, -20],
  ]);
  function clearance(progress, start, end) {
    return Math.sin(Math.PI * smoothstep(progress, start, end)) ** 2;
  }
  const aim = new THREE.Vector3(),
    projected = new THREE.Vector3();
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false });
  const post = new THREE.Scene();
  const postCamera = new THREE.Camera();
  const material = printMaterial(glyphAtlas(), world.clock, world.storm);
  const u = material.uniforms;
  u.frame.value = target.texture;
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  let width = 1,
    height = 1,
    previousQuality = 0,
    span = 1;
  function resize(w, h, quality) {
    if (width === w && height === h && previousQuality === quality) return;
    width = w;
    height = h;
    previousQuality = quality;
    const scale = Math.min(devicePixelRatio, 1.25, Math.sqrt(1560000 / (w * h)));
    renderer.setPixelRatio(scale);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(u.size.value);
    target.setSize(Math.max(1, Math.round(w * quality)), Math.max(1, Math.round(h * quality)));
    const glyph = scale * (w < 781 ? 0.84 : 1);
    u.cell.value.set(glyph * 6, glyph * 8.4);
  }

  function project(object, uniform, radius) {
    projected.copy(object.position).project(camera);
    uniform.value.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5, projected.z < 1 ? radius : 0);
  }
  function locate(chapter, index) {
    const anchor = world.anchors[chapter][index];
    if (!anchor) return null;
    projected.copy(anchor.position).applyMatrix4(camera.matrixWorldInverse);
    const radius = (-anchor.radius * camera.projectionMatrix.elements[5] * height) / (2 * projected.z);
    projected.applyMatrix4(camera.projectionMatrix);
    if (projected.z >= 1) return null;
    return { x: (projected.x + 1) * width * 0.5, y: (1 - projected.y) * height * 0.5, radius };
  }
  function draw(progress, time, pointer, state, magnification) {
    const part = progress / 4;
    const far = smoothstep(progress, 3.52, 3.96);
    const aspect = width / height;
    const portrait = width <= 780 && (height > 500 || height >= width);
    const wide = smoothstep(aspect, 0.68, 2.13);
    travel.getPoint(part, camera.position);
    camera.position.x -= far * (1 - wide) * 28.8;
    camera.position.z -= far * (1 - wide) * 15;
    camera.position.y += far * (1 - wide) * 11;
    sight.getPoint(part, aim);
    // Clear the archive and the taller cogs before crossing their footprints.
    camera.position.y += 2.6 * clearance(progress, 1, 1.53) + 5.65 * clearance(progress, 3, 3.53);
    const narrow = 1 - smoothstep(aspect, 0.44, 1.32);
    const vertical = portrait ? -0.372 : far * (wide * 0.107 - 0.062);
    const offset = portrait ? 0 : lerp(lerp(0.32, 0.4, smoothstep(aspect, 1, 1.9)), 0.36, far);
    camera.aspect = aspect;
    camera.fov = lerp(47 + 26 * narrow, lerp(49, 39, wide) + 16 * narrow, far);
    camera.zoom = magnification;
    aim.x += pointer.x * 0.22;
    aim.y += pointer.y * 0.2;
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -offset;
    camera.projectionMatrix.elements[9] = vertical;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    span = (2 * camera.position.distanceTo(aim)) / camera.projectionMatrix.elements[5];
    world.animate(time, progress, state, camera, far, pointer);
    if (state.light) {
      u.light.value.set(state.light.x, state.light.y, state.light.power);
      u.pulse.value.set(state.pulse.x, state.pulse.y, state.pulse.age);
    }
    world.particleScale.value = Math.max(0.64, previousQuality) * (1 - 0.86 * far);
    u.overview.value = far;
    u.weather.value = (0.14 + 0.6 * Math.pow(Math.cos(progress * Math.PI * 0.5), 2)) * (1 - far);
    const radius = (2.08 * state.lens * (1 - smoothstep(Math.abs(progress - 1), 0.07, 0.31))) / span;
    project(world.astrolabe, u.lens, radius);
    project(world.moth, u.lamp, 0.81 * (1 - far));
    renderer.setRenderTarget(target);
    renderer.render(world.scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(post, postCamera);
  }
  return {
    resize,
    draw,
    locate,
    camera,
    get span() {
      return span;
    },
  };
}
