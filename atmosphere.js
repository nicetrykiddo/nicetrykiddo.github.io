import * as THREE from './vendor/three.module.min.js';

const noise = `
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float cloud(vec2 p) {
    vec2 f = fract(p), i = floor(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
`;

export function addSky(scene, clock, storm) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(230, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { time: clock, storm },
      vertexShader: `varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      }`,
      fragmentShader: `varying vec3 direction; uniform float time, storm;
      ${noise}
      void main() {
        vec3 d = normalize(direction);
        vec2 uv = vec2(atan(d.x,-d.z), d.y);
        float h = max(d.y,0.);
        float r = length(d-normalize(vec3(.101,.323,-1.0)));
        vec3 col = mix(vec3(.075,.152,.214),vec3(.003,.007,.02),smoothstep(0.,.57,h));
        float haze = cloud(uv*vec2(6,24)+vec2(.007*time,1.))
                   + cloud(uv*vec2(15,58)+vec2(.013*time,5.))*.4;
        col += (vec3(.016,.03,.051)+storm*vec3(.1,.124,.15))*haze;
        vec2 p = uv*166.;
        col += step(.986,hash(floor(p))) * (1.-smoothstep(.0,.16,length(fract(p)-.5))) * .52;
        col += vec3(.14,.31,.38)*exp(-r*6.8);
        col += vec3(.22,.27,.31)*exp(-abs(r-.103)*40.);
        col += vec3(.76,.68,.43)*(1.-smoothstep(.099,.103,r))*(1.-.44*cloud(uv*54.));
        col *= 1.-.42*smoothstep(.68,1.23,haze);
        for(int i=0;i<3;i++){
          float a = float(i);
          float x = uv.x * (6.+a*4.)+a*51.;
          float ridge = .042-.055*a + .14*cloud(vec2(x,5.)) + .056*cloud(vec2(x*4.,2.)) + .017*hash(vec2(floor(x*53.),.0));
          col = mix(col,vec3(.054,.129,.157)*(1.-a*.37),1.-smoothstep(ridge,ridge+.002,h));
        }
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);
}

export function printMaterial(atlas, clock, storm) {
  return new THREE.ShaderMaterial({
    uniforms: {
      frame: { value: null },
      glyphs: { value: atlas.texture },
      count: { value: atlas.count },
      size: { value: new THREE.Vector2() },
      cell: { value: new THREE.Vector2() },
      lens: { value: new THREE.Vector3() },
      time: clock,
      storm,
      weather: { value: 0 },
      overview: { value: 0 },
      lamp: { value: new THREE.Vector3() },
      light: { value: new THREE.Vector3() },
      pulse: { value: new THREE.Vector3(0, 0, 1) },
    },
    vertexShader: `varying vec2 sampleUV;
      void main() { sampleUV=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D frame,glyphs;
      uniform float count,time,weather,storm,overview;
      uniform vec2 size,cell;
      uniform vec3 lens,lamp,light,pulse;
      varying vec2 sampleUV;
      ${noise}
      float streaks(vec2 p, float speed) {
        p.x -= p.y*.21;
        p *= vec2(99.,13.);
        float id = hash(vec2(floor(p.x),.7));
        p.y += time*speed*(.65+id)+id*90.;
        vec2 f=fract(p);
        return step(.91,hash(floor(p))) * (1.-smoothstep(.0,.095,abs(f.x-.5))) * smoothstep(.68,1.,f.y);
      }
      void main() {
        vec2 uv = sampleUV;
        vec2 ratio=vec2(size.x/size.y,1.);
        vec2 grid = uv * size / cell;
        vec2 center = (floor(grid)+.5) * cell / size;
        // Average within each cell to keep thin edges steady as the camera moves.
        vec2 tap = cell / size * .24;
        vec3 scene = .25 * (texture2D(frame,center+tap).rgb + texture2D(frame,center-tap).rgb
          + texture2D(frame,center+vec2(tap.x,-tap.y)).rgb + texture2D(frame,center-vec2(tap.x,-tap.y)).rgb);
        float grain = hash(floor(grid));
        vec2 p = center * ratio;
        float fog = cloud(p*vec2(3.,12.)+vec2(time*.019,0.))*.64
                  + cloud(p*vec2(8.,20.)+vec2(time*.028,.0))*.36;
        float veil = smoothstep(.31,.85,fog)*exp(-abs(center.y-.37)*5.);
        scene += vec3(.017,.051,.067)*veil*(1.-.78*overview);
        scene += (streaks(p,5.)+streaks(p*1.54,7.))*.064*weather;
        scene += storm*weather*vec3(.038,.05,.072)*smoothstep(.35,.96,center.y);
        float aura = length((center-lamp.xy)*ratio);
        scene += vec3(.63,.33,.104)*exp(-aura*26.)*lamp.z;

        float rim = length((center-lens.xy)*ratio);
        float focus = (1.-smoothstep(lens.z-.048,lens.z+.008,rim))*smoothstep(.0,.05,lens.z);
        float ring = (1.-smoothstep(.0,.009,abs(rim-lens.z)))*smoothstep(.003,.04,lens.z);
        float d = length((center-light.xy)*ratio);
        float glow = (1.-smoothstep(.012,.135,d))*light.z;
        float distanceToTap = length((center-pulse.xy)*ratio);
        float wave = (1.-smoothstep(.0,.019,abs(distanceToTap-.24*pulse.z))) * (1.-pulse.z);
        scene *= 1. + focus*.56 + glow*.5;
        scene += vec3(.004,.009,.017)*focus + vec3(1.,.5,.17)*(.14*glow+.82*wave+.95*ring);

        float value = dot(scene,vec3(.23,.61,.16));
        float index = floor(clamp(sqrt(value)*18.1+(grain-.5)*1.55+.4,0.,count-1.));
        vec2 letter = fract(grid);
        // Explicit LOD keeps adjacent characters from bleeding across glyph boundaries.
        float ink = textureLod(glyphs,vec2((index+letter.x)/count,letter.y),1.65).r;
        vec3 paper = vec3(.0026,.0047,.0083);
        float vignette = 1.-.71*dot(center-.5,center-.5);
        vec3 pigment = (scene*1.64 + vec3(.006,.038,.049)*smoothstep(.002,.13,value))
                       * (.86+grain*.26) * (1.+overview*.42) * vignette;
        pigment = mix(pigment,vec3(dot(pigment,vec3(.23,.61,.16))),.115);
        pigment /= max(1., max(pigment.r,max(pigment.g,pigment.b)));
        // Ease off the brightest highlights while preserving the unprinted gaps.
        ink *= 1. - .34 * smoothstep(.45,1.,min(pigment.r,pigment.g));
        vec3 color = mix(paper, pigment, ink);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
}
