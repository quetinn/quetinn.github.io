// Paysage réaliste commun aux pages des machines, à l'échelle réelle (1 unité = 1 m).
// Ciel, mer, sol, herbe, arbres, lumière du soleil, patine des matières, silhouette humaine.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DETAIL } from './detail.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, PI, hypot, min, max, floor } = Math, doux = THREE.MathUtils.smoothstep;
export function hasard(graine) { let s = graine; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export const temps = { value: 0 };
const BRUIT = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float br3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

// --- Patine : légère irrégularité de teinte, salissure en pied, pour que les surfaces ne soient plus unies
export function patiner(m, force = .1, grain = 1, pied = 0) {
  if (!m.isMeshStandardMaterial || m.userData.patine) return m; m.userData.patine = true;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPat;\n' + BRUIT).replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 q=vPat*${grain.toFixed(3)};float n=br3(q*.8)*.5+br3(q*3.1)*.3+br3(vec3(q.x*9.,q.y*1.6,q.z*9.))*.2;diffuseColor.rgb*=1.+${force.toFixed(3)}*(n-.5)*2.;${pied ? `diffuseColor.rgb*=mix(vec3(.72,.68,.6),vec3(1.),smoothstep(0.,${pied.toFixed(2)},vPat.y+(n-.5)*${(pied * .8).toFixed(2)}));` : ''}}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(1.+.35*(br3(vPat*${(grain * 2).toFixed(3)})-.5)),.04,1.);`);
  };
  m.customProgramCacheKey = () => `patine${force}|${grain}|${pied}`; return m;
}

// --- Ciel
const CIEL = { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, terre: { value: new THREE.Color() }, soleil: { value: V(0, 1, 0) }, eclat: { value: new THREE.Color() } };
const GLSL_CIEL = `uniform vec3 zenith,horizon,terre,soleil,eclat;
vec3 ciel(vec3 d){float h=max(d.y,0.);vec3 c=mix(horizon,zenith,1.-exp(-h*4.6));float s=max(dot(d,soleil),0.);c+=eclat*(.10*pow(s,8.)+.22*pow(s,90.));return d.y<0.?mix(horizon,terre,min(1.,-d.y*7.)):c;}`;
function creerCiel() {
  const geo = new THREE.SphereGeometry(100, 48, 32), mat = complet => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: !complet, fog: false, uniforms: { ...CIEL, temps },
    vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*${complet ? 'vec4(mat3(viewMatrix)*position,1.)' : 'modelViewMatrix*vec4(position,1.)'};${complet ? 'gl_Position.z=gl_Position.w*.9999;' : ''}}`,
    fragmentShader: `varying vec3 d;uniform float temps;${GLSL_CIEL}${BRUIT}
    void main(){vec3 n=normalize(d);vec3 c=ciel(n);${complet ? 'if(n.y>.0){vec2 p=n.xz/(n.y+.12)*1.6+temps*.006;float a=br3(vec3(p,1.))*.52+br3(vec3(p*2.3,4.))*.27+br3(vec3(p*5.1,9.))*.14+br3(vec3(p*11.,13.))*.07;float k=smoothstep(.48,.76,a)*smoothstep(.015,.16,n.y);c=mix(c,mix(horizon,vec3(dot(horizon,vec3(.4))),.6)*1.6,k*.8);}' : 'c=mix(c,vec3(dot(c,vec3(.36)))*vec3(1.04,1.,.94),.5);'}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const dome = new THREE.Mesh(geo, mat(true)); dome.renderOrder = -10; dome.frustumCulled = false;
  const env = new THREE.Scene(); env.add(new THREE.Mesh(geo, mat(false))); return { dome, env };
}

// --- Bruit côté JavaScript, pour le relief
const h2 = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s); };
const bruit = (x, z) => { const i = floor(x), j = floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };

// --- Végétation
const vent = (s, force) => { s.uniforms.temps = temps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float temps;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{vec3 o=instanceMatrix[3].xyz;float a=sin(temps*1.5+o.x*.21+o.z*.17)+.5*sin(temps*2.9+o.z*.9);transformed.xz+=a*${force}*position.y*position.y;}\n#endif`); };
const normaleLibre = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
function imageFeuilles(aiguilles) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = hasard(aiguilles ? 91 : 17);
  for (let i = 0; i < (aiguilles ? 230 : 170); i++) { const a = r() * 2 * PI, d = Math.sqrt(r()) * 100, l = 1; x.save(); x.translate(128 + d * cos(a), 128 + d * sin(a)); x.rotate(r() * 2 * PI); const v = Math.round(165 + 85 * r()); x.fillStyle = `rgb(${v},${v},${v - 14})`; x.beginPath(); x.ellipse(0, 0, aiguilles ? 24 : 13 * l, aiguilles ? 2.6 : 6.5, 0, 0, 2 * PI); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** boules : [x, y, z, rayon, écrasement] ; hauteur totale voisine de 1. */
function feuillage(boules, n, taille, graine) {
  const r = hasard(graine), l = [], tot = boules.reduce((s, b) => s + b[3] ** 2, 0), centre = V(0, boules.reduce((s, b) => s + b[1], 0) / boules.length, 0), q = new THREE.Quaternion();
  for (const [bx, by, bz, br, ec] of boules) for (let i = 0, k = Math.round(n * br * br / tot); i < k; i++) {
    const a = r() * 2 * PI, u = r() * 2 - 1, d = V(Math.sqrt(1 - u * u) * cos(a), u, Math.sqrt(1 - u * u) * sin(a)), ray = br * (.55 + .48 * Math.sqrt(r())), p = V(bx + d.x * ray, by + d.y * ray * ec, bz + d.z * ray), g = new THREE.PlaneGeometry(taille * (.75 + .5 * r()), taille * (.75 + .5 * r()));
    q.setFromUnitVectors(V(0, 0, 1), V(d.x + r() - .5, d.y + .4 + r() - .5, d.z + r() - .5).normalize()); g.rotateZ(r() * PI).applyQuaternion(q).translate(p.x, p.y, p.z);
    const N = p.clone().sub(centre).normalize().multiplyScalar(.6).add(d.multiplyScalar(.5)).add(V(0, .25, 0)).normalize(), c = [], no = [], o = .4 + .6 * doux(ray / br * .5 + (p.y - centre.y) / br * .32 + .22, .25, .95); for (let j = 0; j < 4; j++) { no.push(N.x, N.y, N.z); c.push(o, o, o); }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); l.push(g);
  }
  return mergeGeometries(l);
}
function tronc(h, r0, branches, graine) { const r = hasard(graine), l = [new THREE.CylinderGeometry(r0 * .45, r0, h, 9, 3).translate(0, h / 2, 0), new THREE.CylinderGeometry(r0, r0 * 1.7, h * .1, 9).translate(0, h * .05, 0)]; for (let i = 0; i < branches; i++) { const L = h * (.32 + .22 * r()), g = new THREE.CylinderGeometry(r0 * .15, r0 * .42, L, 6).translate(0, L / 2, 0).rotateZ(.55 + .4 * r()).rotateY(i * 2.4 + r()); l.push(g.translate(0, h * (.55 + .35 * r()), 0)); } return mergeGeometries(l); }
const ESPECES = {
  chene: { b: [[0, .62, 0, .3, .9], [.21, .47, .08, .21, .9], [-.2, .5, .07, .21, .9], [.04, .46, -.22, .2, .9], [-.03, .43, .21, .2, .9], [.05, .83, .02, .17, .9], [.17, .68, -.13, .15, .9], [-.15, .7, .12, .16, .9]], n: 900, t: .1, tr: [.5, .021, 4, 3], c: [0x567a34, 0x67873a, 0x4b6d30, 0x748238, 0x5d7c35] },
  peuplier: { b: [[0, .3, 0, .1, 1.6], [0, .52, 0, .12, 1.7], [0, .74, 0, .1, 1.7], [0, .9, 0, .055, 1.8]], n: 480, t: .075, tr: [.75, .011, 0, 4], c: [0x7c9440, 0x8d9a40, 0x6d8a3c] },
  pin: { b: [[0, .86, 0, .2, .5], [.17, .77, .05, .15, .5], [-.16, .8, -.04, .15, .5], [.02, .76, -.17, .14, .5], [-.02, .73, .16, .13, .5]], n: 560, t: .09, tr: [.8, .015, 3, 6], ai: true, c: [0x3f6236, 0x4a6d3c, 0x37583a] },
  buisson: { b: [[0, .4, 0, .42, .85], [.3, .34, .1, .33, .85], [-.28, .36, -.08, .34, .85]], n: 300, t: .2, tr: null, v: .02, c: [0x4d6b30, 0x5d7a36, 0x435f2c, 0x66763a] },
};

/**
 * o.plat : rayon plat autour de la machine ; o.cote : distance du rivage ; o.collines : hauteur du relief ;
 * o.sol : GLSL qui modifie « c » (couleur) selon « p » (x, z en m) ; o.nu(x, z) : vrai là où l'herbe ne pousse pas ;
 * o.arbres : [[x, z, hauteur, espèce]] ; o.bois(x, z) : probabilité d'un arbre au loin ; o.herbe : { rayon, haut, n }.
 */
export function creerDecor({ rendu, scene, soleil, hemi, plat = 30, cote = 320, collines = 9, sol: solGLSL = '', nu = () => false, arbres = [], bois = () => .3, rBois = [45, 260], nBois = 260, haies = [], herbe = { rayon: 26, haut: .12, n: 46000 }, vagues = 9, direction = V(.5, .55, .6), aplanir = () => 1, exposition = 1 }) {
  const fin = innerWidth > 700 && (navigator.hardwareConcurrency ?? 8) > 3, MER = -5, groupe = new THREE.Group(); groupe.name = 'paysage'; scene.add(groupe);
  const rivage = a => cote * (1 + .12 * sin(2 * a + 1) + .07 * sin(3 * a + .5) + .03 * sin(7 * a));
  const h = (x, z) => { const d = hypot(x, z), t = doux(d, plat, plat * 3 + 30), c = rivage(Math.atan2(z, x)), f = doux(d, c * .82, c * 1.12), L = cote * .22; return (t * aplanir(x, z) * collines * (bruit(x / L + 7, z / L + 3) * .75 + bruit(x / L * 2.7, z / L * 2.7) * .25)) * (1 - f) - f * 16; };

  // Ombres douces au pied des arbres et des haies : peintes une fois pour toutes dans une petite image
  const pose = { chene: [], peuplier: [], pin: [], buisson: [] }, r = hasard(4242);
  arbres.forEach(([x, z, t, e = 'chene']) => pose[e].push([x, z, t]));
  haies.forEach(([x, z, t = 1.8]) => pose.buisson.push([x + (r() - .5) * .4, z + (r() - .5) * .4, t * (.85 + .3 * r())]));
  for (let i = 0, n = 0; i < nBois * 30 && n < nBois * (fin ? 1 : .5); i++) { const a = r() * 2 * PI, d = Math.sqrt(rBois[0] ** 2 + (rBois[1] ** 2 - rBois[0] ** 2) * r()), x = d * cos(a), z = d * sin(a), y = h(x, z); if (y < MER + 2.5 || nu(x, z) || r() > bois(x, z)) continue; const k = r(); pose[y < -1 ? 'pin' : k < .62 ? 'chene' : k < .7 ? 'peuplier' : 'buisson'].push([x, z, y < -1 ? 8 + 5 * r() : k < .62 ? 8 + 7 * r() : k < .7 ? 14 + 7 * r() : 1.6 + 1.6 * r()]); n++; }
  const TO = cote * 2.3, co = document.createElement('canvas'); co.width = co.height = 1024; const xo = co.getContext('2d'); xo.fillStyle = '#fff'; xo.fillRect(0, 0, 1024, 1024);
  Object.entries(pose).forEach(([e, l]) => l.forEach(([x, z, t]) => { const R = max(1.6, t * (e === 'peuplier' ? .22 : e === 'buisson' ? .75 : .5) / TO * 1024), u = (x / TO + .5) * 1024, v = (z / TO + .5) * 1024, g = xo.createRadialGradient(u, v, 0, u, v, R); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.55, 'rgba(0,0,0,.36)'); g.addColorStop(1, 'rgba(0,0,0,0)'); xo.fillStyle = g; xo.fillRect(u - R, v - R, 2 * R, 2 * R); }));
  const ombre = new THREE.CanvasTexture(co); ombre.flipY = false;
  const detail = new THREE.TextureLoader().load(DETAIL); detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.anisotropy = 8; detail.flipY = false;

  const GLSL_SOL = `uniform sampler2D det,ombreSol;${BRUIT}
    float dt(vec2 p){return texture2D(det,p).r;}
    float bx(vec2 p,vec4 b){vec2 q=abs(p-b.xy)-b.zw;return length(max(q,0.))+min(max(q.x,q.y),0.);}
    float seg(vec2 p,vec2 a,vec2 b){vec2 k=b-a;return length(p-a-k*clamp(dot(p-a,k)/dot(k,k),0.,1.));}
    float irr(vec2 p){return (dt(p*.31)-.5)*.9+(dt(p*1.3)-.5)*.5;}
    vec3 gravier(vec2 p){return vec3(.40,.375,.33)*(.55+.55*dt(p*.9)+.5*dt(p*3.1)-.15*dt(p*.11));}
    vec3 terre(vec2 p){return vec3(.23,.165,.105)*(.6+.5*dt(p*.7)+.5*dt(p*2.3));}
    vec3 beton(vec2 p){return vec3(.46,.455,.43)*(.8+.22*dt(p*.23)+.16*dt(p*1.9));}
    vec3 couleurSol(vec2 p){float a=br3(vec3(p*.045,2.)),b=br3(vec3(p*.21,7.)),k=dt(p*.043);
      vec3 c=mix(vec3(.105,.165,.034),vec3(.225,.265,.072),clamp(a*.8+(k-.5)*.7,0.,1.));c=mix(c,vec3(.30,.275,.115),smoothstep(.58,.92,b)*.5);c*=.55+.5*dt(p*.29)+.42*dt(p*1.27);
      ${solGLSL}
      return c;}`;
  const lier = s => { s.uniforms.det = { value: detail }; s.uniforms.ombreSol = { value: ombre }; };

  // Sol : anneaux de plus en plus larges, donc du détail près de la machine et peu de triangles au loin
  { const nr = fin ? 120 : 80, ns = fin ? 180 : 110, R = cote * 1.3, p = [0, h(0, 0), 0], ix = []; for (let i = 1; i <= nr; i++) { const d = R * (i / nr) ** 2.2; for (let j = 0; j < ns; j++) { const a = j / ns * 2 * PI, x = d * cos(a), z = d * sin(a); p.push(x, h(x, z), z); } }
    for (let j = 0; j < ns; j++) ix.push(0, 1 + (j + 1) % ns, 1 + j); for (let i = 0; i < nr - 1; i++) for (let j = 0; j < ns; j++) { const a = 1 + i * ns + j, b = 1 + i * ns + (j + 1) % ns; ix.push(a, b, a + ns, b, b + ns, a + ns); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const uv = []; for (let i = 0; i < p.length; i += 3) uv.push(p[i] * .45, p[i + 2] * .45); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.MeshStandardMaterial({ roughness: .97, bumpMap: detail, bumpScale: 1.1 }); m.envMapIntensity = .8;
    m.onBeforeCompile = s => { lier(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSol;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSol;' + GLSL_SOL).replace('#include <map_fragment>', `vec3 cs=couleurSol(vSol.xz);float sab=smoothstep(${(MER + 2.6).toFixed(1)},${(MER + 1.2).toFixed(1)},vSol.y+irr(vSol.xz*.2)*2.);cs=mix(cs,vec3(.55,.46,.32)*(.7+.35*dt(vSol.xz*.2)+.25*dt(vSol.xz)),sab);cs*=mix(1.,.55,smoothstep(${(MER + .5).toFixed(1)},${MER.toFixed(1)},vSol.y));cs*=mix(.4,1.,texture2D(ombreSol,vSol.xz/${TO.toFixed(1)}+.5).r);diffuseColor.rgb=cs;`); };
    const k = new THREE.Mesh(g, m); k.name = 'sol'; k.receiveShadow = true; groupe.add(k); }

  // Mer
  { const N = 192, t = new Uint16Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) t[j * N + i] = THREE.DataUtils.toHalfFloat(h((i / (N - 1) - .5) * TO, (j / (N - 1) - .5) * TO)); const fond = new THREE.DataTexture(t, N, N, THREE.RedFormat, THREE.HalfFloatType); fond.minFilter = fond.magFilter = THREE.LinearFilter; fond.needsUpdate = true; const E = vagues.toFixed(1);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...CIEL, temps, fond: { value: fond }, detail: { value: detail } }, vertexShader: 'varying vec3 p;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
      fragmentShader: `varying vec3 p;uniform float temps;uniform sampler2D fond,detail;${GLSL_CIEL}
      float o(vec2 q){return texture2D(detail,q*.21+vec2(temps*.010,temps*.006)).r+.7*texture2D(detail,q*.47+vec2(-temps*.013,temps*.011)).r+.35*texture2D(detail,q*1.3+vec2(temps*.02,-temps*.017)).r;}
      void main(){vec2 q=p.xz/${E};vec2 uv=p.xz/${TO.toFixed(1)}+.5;vec2 bo=min(uv,1.-uv);float dedans=smoothstep(0.,.05,min(bo.x,bo.y));float prof=mix(12.,${MER.toFixed(1)}-texture2D(fond,uv).r,dedans)/4.;
      float dist=distance(cameraPosition,p)/${E},k=exp(-dist*.012),e=.11;float a=o(q),gx=o(q+vec2(e,0.))-a,gz=o(q+vec2(0.,e))-a;vec3 n=normalize(vec3(-gx*.62*k,1.,-gz*.62*k));
      vec3 v=normalize(cameraPosition-p);float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);float jour=dot(horizon,vec3(.33));
      vec3 corps=mix(vec3(.16,.50,.50),vec3(.018,.115,.185),1.-exp(-max(prof-.05,0.)*1.15))*(.10+1.05*jour);corps*=.9+.1*a;
      vec3 rf=reflect(-v,n);rf.y=abs(rf.y)+.02;vec3 c=mix(corps,ciel(normalize(rf)),f);c+=eclat*.9*pow(max(dot(n,normalize(v+soleil)),0.),420.);
      float g=texture2D(detail,q*.9+temps*.01).r;float ecume=smoothstep(.16,.0,prof+(g-.5)*.2)*.9;c=mix(c,vec3(.93,.97,.98)*(.2+.95*jour),ecume);
      float al=clamp(1.-exp(-max(prof,0.)*3.6)+f*.4+ecume,0.,1.)*smoothstep(-.03,.01,prof);c=mix(horizon,c,exp(-dist*.004));gl_FragColor=vec4(c,al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    const k = new THREE.Mesh(new THREE.CircleGeometry(4200, 96).rotateX(-PI / 2), m); k.position.y = MER; k.renderOrder = 2; k.name = 'mer'; groupe.add(k); }

  // Arbres et haies : deux finesses, selon la distance
  { const f1 = imageFeuilles(false), f2 = imageFeuilles(true), ecorce = patiner(new THREE.MeshStandardMaterial({ color: 0x6b5644, roughness: 1 }), .35, 6), o = new THREE.Object3D(), k = new THREE.Color(), RP = rBois[0] * 1.35;
    for (const [nom, e] of Object.entries(ESPECES)) for (const pres of [true, false]) {
      const l = pose[nom].filter(([x, z]) => (hypot(x, z) < RP) === pres); if (!l.length) continue; const q = (pres ? 1 : .3) * (fin ? 1 : .5);
      const m = new THREE.MeshStandardMaterial({ map: e.ai ? f2 : f1, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .9 }); m.envMapIntensity = .75; m.onBeforeCompile = s => { vent(s, e.v ?? .02); normaleLibre(s); }; m.customProgramCacheKey = () => 'feuille' + (e.v ?? .02);
      const F = new THREE.InstancedMesh(feuillage(e.b, e.n * q, e.t / q ** .45, 5), m, l.length), Tr = e.tr && new THREE.InstancedMesh(tronc(...e.tr), ecorce, l.length);
      l.forEach(([x, z, s], i) => { o.position.set(x, h(x, z) - .05, z); o.rotation.y = r() * 6.3; const la = .85 + .3 * r(); o.scale.set(s * la, s, s * la); o.updateMatrix(); F.setMatrixAt(i, o.matrix); F.setColorAt(i, k.set(e.c[floor(r() * e.c.length)]).multiplyScalar(1.4 + .5 * r())); Tr?.setMatrixAt(i, o.matrix); });
      for (const w of [F, Tr]) if (w) { w.castShadow = pres; w.receiveShadow = pres; w.name = 'arbre'; w.frustumCulled = false; groupe.add(w); } } }

  // Herbe : touffes serrées près de la machine, clairsemées ensuite
  let brins = null;
  if (herbe) { const rr = hasard(777), l = [], nb = 12; for (let i = 0; i < nb; i++) { const a = rr() * 6.3, b = .024, t = .55 + .45 * rr(), pl = 1.1 * (rr() - .35), ox = (rr() - .5) * 1.5, oz = (rr() - .5) * 1.5, q = [[-b, 0, 0], [b, 0, 0], [b * .7, t * .55, pl * .3], [-b * .7, t * .55, pl * .3], [0, t, pl]].map(([x, y, z]) => V(x, y, z).applyAxisAngle(V(0, 1, 0), a).add(V(ox, 0, oz))), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 3, 2, 4].flatMap(i => q[i].toArray()), 3)); l.push(g); }
    const g = mergeGeometries(l), n = Math.round(herbe.n * (fin ? 1 : .3)), m = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }); m.envMapIntensity = .8; g.setAttribute('normal', new THREE.Float32BufferAttribute([...Array(g.attributes.position.count)].flatMap(() => [0, 1, 0]), 3));
    m.onBeforeCompile = s => { vent(s, .1); normaleLibre(s); lier(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;' + GLSL_SOL).replace('#include <begin_vertex>', `#include <begin_vertex>\nvec2 us=instanceMatrix[3].xz;vCol=couleurSol(us)*mix(.45,1.,texture2D(ombreSol,us/${TO.toFixed(1)}+.5).r)*(.6+.95*position.y)*(.85+.4*h31(vec3(us,3.)));`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vCol;'); };
    const k = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); let i = 0; for (let e = 0; i < n && e < n * 6; e++) { const a = rr() * 2 * PI, d = herbe.rayon * rr() ** .62, x = d * cos(a) + (herbe.x ?? 0), z = d * sin(a) * (herbe.zoom ?? 1) + (herbe.z ?? 0); if (nu(x, z)) continue; const s = herbe.haut * (.55 + .8 * rr() * rr()) * (.75 + .5 * bruit(x * .5, z * .5)) * (1 - .5 * doux(d, herbe.rayon * .6, herbe.rayon)); o.position.set(x, h(x, z) - .01, z); o.rotation.y = rr() * 6.3; o.scale.set(s * 1.4, s, s * 1.4); o.updateMatrix(); k.setMatrixAt(i++, o.matrix); }
    k.count = i; k.receiveShadow = true; k.name = 'herbe'; k.frustumCulled = false; groupe.add(k); brins = k; }

  // --- Lumière
  const { dome, env } = creerCiel(); groupe.add(dome); const pmrem = new THREE.PMREMGenerator(rendu), brume = new THREE.Fog(0xffffff, cote * .45, cote * 7); let cible = null, actif = false;
  const C = c => new THREE.Color(c), dirSoleil = direction.clone().normalize();
  /** Couleurs du ciel et de la lumière pour une direction du soleil ; suit la hauteur réelle du soleil. */
  function eclairer(d = dirSoleil) {
    dirSoleil.copy(d).normalize(); const a = THREE.MathUtils.radToDeg(Math.asin(dirSoleil.y)), j = doux(a, -8, 6), k = doux(a, 1, 28), bas = 1 - k;
    CIEL.zenith.value.copy(C(0x2b4a78)).lerp(C(0x3f6a9c).lerp(C(0x2a72c4), k), j); CIEL.horizon.value.copy(C(0x5f7f9f)).lerp(C(0xe2b48c).lerp(C(0xb9d8ea), k), j); CIEL.terre.value.copy(C(0x34443a)).lerp(C(0x5c6a48), j * (.35 + .65 * k));
    const teinte = C(0xffb067).lerp(C(0xfff1dc), k), i = a <= 0 ? 0 : (.7 + 2.9 * k) * doux(a, 0, 4); CIEL.soleil.value.copy(dirSoleil); CIEL.eclat.value.copy(teinte).multiplyScalar(a <= -2 ? 0 : 1.2 + 1.8 * k);
    if (actif) { soleil.color.copy(teinte); soleil.intensity = i; brume.color.copy(CIEL.horizon.value); const c2 = pmrem.fromScene(env, 0, .1, 1000); scene.environment = c2.texture; cible?.dispose(); cible = c2; scene.environmentIntensity = 1.2 + .35 * bas * j + 1.1 * (1 - j); }
  }
  /** Passe du rendu réaliste (vrai) au dessin technique (faux). */
  function activer(oui, clair = false) { actif = oui; groupe.visible = oui; rendu.toneMapping = oui ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; rendu.toneMappingExposure = exposition; scene.fog = oui ? brume : null; if (oui) { hemi.intensity = clair ? 1.3 : 0; eclairer(); } else { scene.environment = null; hemi.intensity = 1.9; soleil.intensity = 2; soleil.color.set(0xfff8ea); } }

  // Allègement automatique si l'affichage est lent
  let somme = 0, nb = 0, cran = 0;
  function image(dt, camera, reel = dt) { temps.value += dt; if (!actif) return; const y = h(camera.position.x, camera.position.z) + .5; if (camera.position.y < y) camera.position.y = y;
    somme += reel; if (++nb === 50) { if (somme / nb > .034 && cran < 3) { cran++; if (cran === 1) rendu.setPixelRatio(min(devicePixelRatio, 1.25)); else if (cran === 2) { if (brins) brins.count = floor(brins.count * .4); rendu.setPixelRatio(1); } else { soleil.shadow.mapSize.set(1024, 1024); soleil.shadow.map?.dispose(); soleil.shadow.map = null; } const { clientWidth: w, clientHeight: H } = rendu.domElement; rendu.setSize(w, H, false); } somme = nb = 0; } }
  return { groupe, h, eclairer, activer, image, fin, direction: dirSoleil };
}

// --- Silhouette humaine de 1,75 m, debout, pour donner l'échelle
export function creerPersonne({ chantier = false, haut = 0x39566b, bas = 0x2f3640 } = {}) {
  const g = new THREE.Group(), std = (color, roughness = .85) => new THREE.MeshStandardMaterial({ color, roughness }), peau = std(0xc99a7c, .6), v = patiner(std(chantier ? 0xe8641b : haut), .2, 4), p = patiner(std(bas), .25, 4), chau = std(0x2a211b), chev = std(0x3a2a1e, .95);
  const o = (l, m) => { const k = new THREE.Mesh(mergeGeometries(l.map(q => { const w = q.index ? q.toNonIndexed() : q; w.deleteAttribute('uv'); return w; })), m); k.castShadow = k.receiveShadow = true; k.userData.lisse = true; g.add(k); return k; };
  const membre = (a, b, r0, r1) => { const A = V(...a), B = V(...b), L = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()), l = [new THREE.CylinderGeometry(r1, r0, L, 14).translate(0, L / 2, 0), new THREE.SphereGeometry(r0, 14, 10), new THREE.SphereGeometry(r1, 14, 10).translate(0, L, 0)]; return l.map(x => x.applyQuaternion(q).translate(A.x, A.y, A.z)); };
  const tour = (pts, e) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24).scale(1, 1, e);
  o([new THREE.SphereGeometry(.098, 22, 18).scale(.84, 1.16, 1).translate(0, 1.625, .012), new THREE.CylinderGeometry(.052, .06, .12, 14).translate(0, 1.485, -.005), new THREE.SphereGeometry(.018, 8, 8).translate(0, 1.61, .115)], peau);
  o([tour([[.001, .86], [.15, .87], [.165, .95], [.148, 1.08], [.172, 1.24], [.19, 1.35], [.165, 1.425], [.09, 1.465], [.055, 1.48]], .62), ...membre([-.185, 1.375, 0], [-.235, 1.11, -.02], .056, .043), ...membre([.185, 1.375, 0], [.235, 1.11, -.02], .056, .043), ...membre([-.235, 1.11, -.02], [-.23, .87, .06], .043, .033), ...membre([.235, 1.11, -.02], [.23, .87, .06], .043, .033)], v);
  o([new THREE.SphereGeometry(.042, 12, 10).scale(.7, 1.35, 1).translate(-.23, .815, .075), new THREE.SphereGeometry(.042, 12, 10).scale(.7, 1.35, 1).translate(.23, .815, .075)], peau);
  o([tour([[.001, .8], [.13, .81], [.165, .9], [.155, .97], [.001, .98]], .66), ...membre([-.085, .86, 0], [-.105, .48, .015], .087, .06), ...membre([.085, .86, 0], [.115, .48, .03], .087, .06), ...membre([-.105, .48, .015], [-.11, .08, -.02], .06, .043), ...membre([.115, .48, .03], [.13, .08, 0], .06, .043)], p);
  o([[-.11, -.02], [.13, 0]].map(([x, z]) => new THREE.SphereGeometry(.05, 14, 10).scale(.95, .9, 2.5).translate(x, .045, z + .05)), chau);
  if (chantier) { o([new THREE.SphereGeometry(.125, 22, 12, 0, 2 * PI, 0, PI / 2).scale(.92, .95, 1.08).translate(0, 1.655, .01), new THREE.CylinderGeometry(.14, .14, .012, 24).scale(.95, 1, 1.15).translate(0, 1.658, .025)], std(0xf4f4f0, .4)); o([1.0, 1.2].map(y => new THREE.TorusGeometry(.168, .014, 6, 24).rotateX(PI / 2).scale(y > 1.1 ? 1.0 : .96, 1.8, .63).translate(0, y, 0)), std(0xdfe6e2, .3)); }
  else o([new THREE.SphereGeometry(.106, 20, 14, 0, 2 * PI, 0, PI * .5).scale(.88, 1.16, 1.02).rotateX(-.5).translate(0, 1.64, .0)], chev);
  return g;
}

/** Clôture à mailles : poteaux, lisses et grillage transparent. points : [[x, z], ...] */
export function creerCloture(points, h, haut = 2, pasP = 2.5) {
  const g = new THREE.Group(), acier = new THREE.MeshStandardMaterial({ color: 0x5f6d66, roughness: .5, metalness: .5 }), c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const maille = new THREE.MeshStandardMaterial({ color: 0x6d7b73, alphaMap: t, transparent: true, side: THREE.DoubleSide, roughness: .5, metalness: .4, depthWrite: false }), po = [], ma = [];
  for (let i = 0; i < points.length - 1; i++) { const [a, b] = points[i], [d, e] = points[i + 1], L = hypot(d - a, e - b), n = max(1, Math.round(L / pasP)); for (let k = 0; k < n; k++) { const f = u => { const X = a + (d - a) * u, Z = b + (e - b) * u; return V(X, h(X, Z), Z); }, P = f(k / n), Q = f((k + 1) / n), l = P.distanceTo(Q); po.push(new THREE.CylinderGeometry(.03, .03, haut + .1, 8).translate(P.x, P.y + haut / 2, P.z)); if (k === n - 1) po.push(new THREE.CylinderGeometry(.03, .03, haut + .1, 8).translate(Q.x, Q.y + haut / 2, Q.z));
      const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([P, Q, Q, P].flatMap((v, i) => [v.x, v.y + (i > 1 ? haut : .05), v.z]), 3)); w.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, l / .1, 0, l / .1, haut / .1, 0, haut / .1], 2)); w.setIndex([0, 1, 2, 0, 2, 3]); w.computeVertexNormals(); ma.push(w); } }
  const P = new THREE.Mesh(mergeGeometries(po), acier); P.castShadow = true; const M = new THREE.Mesh(mergeGeometries(ma), maille); M.renderOrder = 3; g.add(P, M); return g;
}
export const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
