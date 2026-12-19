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
        float r = length(d-normalize(vec3(.44,.34,-1.0)));
        vec3 col = mix(vec3(.157,.185,.298),vec3(.006,.009,.033),smoothstep(0.,.57,h));
        float haze = cloud(uv*vec2(6,24)+vec2(.018*time,1.))
                   + cloud(uv*vec2(15,58)+vec2(.03*time,5.))*.4;
        col += (vec3(.051,.025,.07)+storm*vec3(.1,.124,.15))*haze;
        vec2 p = uv*166.;
        col += step(.986,hash(floor(p))) * (1.-smoothstep(.0,.16,length(fract(p)-.5))) * .52;
        col += vec3(.19,.21,.26)*exp(-r*6.);
        col += vec3(.21,.22,.23)*exp(-abs(r-.097)*37.);
        col += vec3(.61,.62,.54)*(1.-smoothstep(.096,.098,r))*(1.-.17*cloud(uv*48.));
        col *= 1.-.61*smoothstep(.68,1.23,haze);
        for(int i=0;i<3;i++){
          float a = float(i);
          float x = uv.x * (6.+a*4.)+a*51.;
          float ridge = .042-.055*a + .14*cloud(vec2(x,5.)) + .056*cloud(vec2(x*4.,2.)) + .017*hash(vec2(floor(x*53.),.0));
          col = mix(col,vec3(.092,.098,.167)*(1.-a*.37),1.-smoothstep(ridge,ridge+.002,h));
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
      touchPulse: { value: 0 },
    },
    vertexShader: `varying vec2 sampleUV;
      void main() { sampleUV=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `uniform sampler2D frame,glyphs;
      uniform float count,time,weather,storm,overview,touchPulse;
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
        // One sample per character. Even the weather, lens and pointer are printed as type.
        vec3 scene = texture2D(frame, center).rgb;
        float grain = hash(floor(grid));
        vec2 p = center * ratio;
        float fog = cloud(p*vec2(3.,12.)+vec2(time*.038,0.))*.64
                  + cloud(p*vec2(8.,20.)+vec2(time*.056,.0))*.36;
        float veil = smoothstep(.31,.85,fog)*exp(-abs(center.y-.37)*5.);
        scene += vec3(.036,.044,.074)*veil*(1.-.78*overview);
        scene += (streaks(p,11.)+streaks(p*1.54,14.))*.15*weather;
        scene += storm*weather*vec3(.038,.05,.072)*smoothstep(.35,.96,center.y);
        float aura = length((center-lamp.xy)*ratio);
        scene += vec3(.53,.205,.053)*exp(-aura*34.)*lamp.z;

        float rim = length((center-lens.xy)*ratio);
        float focus = (1.-smoothstep(lens.z-.048,lens.z+.008,rim))*smoothstep(.0,.05,lens.z);
        float ring = (1.-smoothstep(.0,.009,abs(rim-lens.z)))*smoothstep(.003,.04,lens.z);
        float d = length((center-light.xy)*ratio);
        float glow = (1.-smoothstep(.012,.135,d))*light.z;
        float distanceToTap = length((center-pulse.xy)*ratio);
        float wave = (1.-smoothstep(.0,.019,abs(distanceToTap-.24*pulse.z))) * (1.-pulse.z);
        float echo = 0.;
        if (touchPulse > .5 && pulse.z < 1.) {
          float age = pulse.z;
          float reach = min(.22,.43*ratio.x);
          float radius = reach*(1.-pow(1.-age,2.));
          float band = mix(.008,.026,age);
          wave = (1.-smoothstep(0.,band,abs(distanceToTap-radius)))
                * smoothstep(0.,.11,age)*pow(1.-age,1.8)*.62;
          float follow = clamp((age-.14)/.86,0.,1.);
          float innerRadius = .74*reach*(1.-pow(1.-follow,2.));
          echo = (1.-smoothstep(0.,.025,abs(distanceToTap-innerRadius)))
               * smoothstep(.14,.31,age)*pow(1.-follow,2.)*.18;
        }
        scene *= 1. + focus*.56 + glow*.5;
        scene += vec3(.004,.009,.017)*focus + vec3(1.,.5,.17)*(.14*glow+.82*wave+.95*ring);
        scene += vec3(.46,.55,.68)*echo;

        float value = dot(scene,vec3(.23,.61,.16));
        float index = floor(clamp(sqrt(value)*18.6+(grain-.5)*1.25+.36,0.,count-1.));
        vec2 letter = fract(grid);
        float ink = texture2D(glyphs,vec2((index+letter.x)/count,letter.y)).r;
        vec3 paper = vec3(.0027,.003,.0056);
        float vignette = 1.-.71*dot(center-.5,center-.5);
        vec3 pigment = (scene*1.94 + vec3(.02,.028,.052)*smoothstep(.002,.13,value))
                       * (.78+grain*.4) * (1.+overview*.42) * vignette;
        pigment /= max(1., max(pigment.r,max(pigment.g,pigment.b)));
        vec3 color = mix(paper, pigment, ink);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
}
