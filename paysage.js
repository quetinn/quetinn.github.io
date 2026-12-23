// Paysage : ciel, mer, sol, herbe, arbres et haies. Le relief et la couleur du sol viennent de outils/terrain.py.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, NH, MER, HAIES } from './relief.js';
import { H, sol, herbe, hasard } from './relief-outils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, PI } = Math;
export const temps = { value: 0 };
export const BRUIT = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float br3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

// --- Ciel : un dégradé, le soleil et quelques nuages ; il sert aussi d'éclairage ambiant et de reflet pour la mer
export const CIEL = { zenith: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, terre: { value: new THREE.Color() }, soleil: { value: V(0, 1, 0) }, eclat: { value: new THREE.Color() } };
const GLSL_CIEL = `uniform vec3 zenith,horizon,terre,soleil,eclat;
vec3 ciel(vec3 d){float h=max(d.y,0.);vec3 c=mix(horizon,zenith,1.-exp(-h*3.2));float s=max(dot(d,soleil),0.);c+=eclat*(.10*pow(s,8.)+.22*pow(s,90.));return d.y<0.?mix(horizon,terre,min(1.,-d.y*7.)):c;}`;
export function creerCiel() {
  const u = { ...CIEL, temps }, geo = new THREE.SphereGeometry(400, 48, 32), base = nuages => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float temps;${GLSL_CIEL}${BRUIT}
    void main(){vec3 n=normalize(d);vec3 c=ciel(n);${nuages ? 'if(n.y>.0){vec2 p=n.xz/(n.y+.12)*1.6+temps*.006;float a=br3(vec3(p,1.))*.55+br3(vec3(p*2.3,4.))*.28+br3(vec3(p*5.1,9.))*.17;float k=smoothstep(.5,.78,a)*smoothstep(.02,.2,n.y);c=mix(c,mix(horizon,vec3(1.),.35)*1.25,k*.75);}' : ''}
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const dome = new THREE.Mesh(geo, base(true)); dome.renderOrder = -10; dome.frustumCulled = false;
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(geo, base(false)));
  return { dome, envScene };
}

// --- Mer : couleur selon la profondeur, reflets du ciel, écume le long du rivage
export function creerMer(detail) {
  const h = new Uint16Array(NH * NH); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(H[i]);
  const fond = new THREE.DataTexture(h, NH, NH, THREE.RedFormat, THREE.HalfFloatType); fond.minFilter = fond.magFilter = THREE.LinearFilter; fond.needsUpdate = true;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...CIEL, temps, fond: { value: fond }, detail: { value: detail } },
    vertexShader: 'varying vec3 p;void main(){vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `varying vec3 p;uniform float temps;uniform sampler2D fond,detail;${GLSL_CIEL}
    float o(vec2 q){return texture2D(detail,q*.21+vec2(temps*.010,temps*.006)).r+.7*texture2D(detail,q*.47+vec2(-temps*.013,temps*.011)).r+.35*texture2D(detail,q*1.3+vec2(temps*.02,-temps*.017)).r;}
    void main(){vec2 q=p.xz;vec2 uv=q/${T.toFixed(1)}+.5;vec2 bo=min(uv,1.-uv);float dedans=smoothstep(0.,.13,min(bo.x,bo.y));float prof=mix(3.,${MER.toFixed(3)}-texture2D(fond,uv).r,dedans);
    float dist=distance(cameraPosition,p),k=exp(-dist*.012),e=.11;float a=o(q),gx=o(q+vec2(e,0.))-a,gz=o(q+vec2(0.,e))-a;vec3 n=normalize(vec3(-gx*.62*k,1.,-gz*.62*k));
    vec3 v=normalize(cameraPosition-p);float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);float jour=dot(horizon,vec3(.33));
    vec3 clair=vec3(.16,.50,.50),fonce=vec3(.018,.115,.185);vec3 corps=mix(clair,fonce,1.-exp(-max(prof-.05,0.)*1.15))*(.10+1.05*jour);corps*=.9+.2*a*.5;
    vec3 rf=reflect(-v,n);rf.y=abs(rf.y)+.02;vec3 c=mix(corps,ciel(normalize(rf)),f);vec3 hv=normalize(v+soleil);c+=eclat*.9*pow(max(dot(n,hv),0.),420.);
    float g=texture2D(detail,q*.9+temps*.01).r,g2=texture2D(detail,q*2.7-temps*.02).r;float vague=sin(prof*34.-temps*.9+g*7.);
    float ecume=smoothstep(.075,.0,prof+(g-.5)*.07)*.95+smoothstep(.72,1.,vague)*smoothstep(.30,.03,prof)*smoothstep(.35,.65,g2)*.8;
    ecume=clamp(ecume*smoothstep(.22,.5,g2+.12),0.,1.);c=mix(c,vec3(.93,.97,.98)*(.2+.95*jour),ecume);
    float al=clamp(1.-exp(-max(prof,0.)*3.6)+f*.4+ecume,0.,1.)*smoothstep(-.012,.004,prof);c=mix(horizon,c,exp(-max(dist-45.,0.)*.010));
    gl_FragColor=vec4(c,al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const mer = new THREE.Mesh(new THREE.CircleGeometry(380, 96).rotateX(-PI / 2), m); mer.position.y = MER; mer.renderOrder = 2; return mer;
}

// --- Sol
export function creerSol({ couleur, ombre, detail, fin }) {
  const L = 21.4, n = fin ? 300 : 190, g = new THREE.PlaneGeometry(L, L, n, n).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv, no = g.attributes.normal, e = .05;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, sol(x, z)); uv.setXY(i, x / T + .5, z / T + .5); const v = V(sol(x - e, z) - sol(x + e, z), 2 * e, sol(x, z - e) - sol(x, z + e)).normalize(); no.setXYZ(i, v.x, v.y, v.z); }
  const m = new THREE.MeshStandardMaterial({ map: couleur, roughness: .96, bumpMap: detail, bumpScale: 1.6 }); m.envMapIntensity = .8;
  m.onBeforeCompile = s => { s.uniforms.ombre = { value: ombre }; s.uniforms.det = { value: detail };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol=position.xz;vH=position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;varying float vH;uniform sampler2D ombre,det;').replace('#include <map_fragment>', `#include <map_fragment>
      float d1=texture2D(det,vSol*.9).r,d2=texture2D(det,vSol*3.7+.3).r;diffuseColor.rgb*=.62+.42*d1+.36*d2;
      diffuseColor.rgb*=mix(1.,.62,smoothstep(${(MER + .07).toFixed(3)},${(MER + .0).toFixed(3)},vH));
      diffuseColor.rgb*=mix(.35,1.,texture2D(ombre,vSol/${T.toFixed(1)}+.5).r);`); };
  const k = new THREE.Mesh(g, m); k.name = 'sol'; k.receiveShadow = true; return k;
}

// --- Végétation
const vent = (s, force) => { s.uniforms.temps = temps; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float temps;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{vec3 o=instanceMatrix[3].xyz;float a=sin(temps*1.6+o.x*1.9+o.z*1.3)+.5*sin(temps*3.1+o.z*4.);transformed.xz+=a*${force}*position.y*position.y;}\n#endif`); };
const normaleLibre = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
function imageFeuilles(aiguilles) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = hasard(aiguilles ? 91 : 17);
  for (let i = 0; i < (aiguilles ? 230 : 150); i++) { const a = r() * 2 * PI, d = Math.sqrt(r()) * 96, l = 62 + 38 * r(); x.save(); x.translate(128 + d * cos(a), 128 + d * sin(a)); x.rotate(r() * 2 * PI); const v = Math.round(178 + 70 * r()); x.fillStyle = `rgb(${v},${v},${v - 14})`; x.beginPath(); x.ellipse(0, 0, aiguilles ? 24 : 15, aiguilles ? 2.6 : 8, 0, 0, 2 * PI); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** boules : [x, y, z, rayon, écrasement]. Hauteur totale voisine de 1. */
function feuillage(boules, n, taille, graine) {
  const r = hasard(graine), l = [], tot = boules.reduce((s, b) => s + b[3] ** 2, 0), centre = V(0, boules.reduce((s, b) => s + b[1], 0) / boules.length, 0), q = new THREE.Quaternion();
  for (const [bx, by, bz, br, ec] of boules) for (let i = 0, k = Math.round(n * br * br / tot); i < k; i++) {
    const a = r() * 2 * PI, u = r() * 2 - 1, d = V(Math.sqrt(1 - u * u) * cos(a), u, Math.sqrt(1 - u * u) * sin(a)), ray = br * (.62 + .38 * Math.sqrt(r())), p = V(bx + d.x * ray, by + d.y * ray * ec, bz + d.z * ray), g = new THREE.PlaneGeometry(taille * (.75 + .5 * r()), taille * (.75 + .5 * r()));
    q.setFromUnitVectors(V(0, 0, 1), V(d.x + r() - .5, d.y + .4 + r() - .5, d.z + r() - .5).normalize()); g.rotateZ(r() * PI).applyQuaternion(q).translate(p.x, p.y, p.z);
    const N = p.clone().sub(centre).normalize().multiplyScalar(.6).add(d.multiplyScalar(.5)).add(V(0, .25, 0)).normalize(), c = [], no = [], o = .42 + .58 * THREE.MathUtils.smoothstep(ray / br * .5 + (p.y - centre.y) / br * .32 + .22, .25, .95); for (let j = 0; j < 4; j++) { no.push(N.x, N.y, N.z); c.push(o, o, o); }
    g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); l.push(g);
  }
  return mergeGeometries(l);
}
function tronc(h, r0, branches, graine) { const r = hasard(graine), l = [new THREE.CylinderGeometry(r0 * .45, r0, h, 9, 3).translate(0, h / 2, 0), new THREE.CylinderGeometry(r0, r0 * 1.7, h * .1, 9).translate(0, h * .05, 0)]; for (let i = 0; i < branches; i++) { const L = h * (.45 + .3 * r()), g = new THREE.CylinderGeometry(r0 * .15, r0 * .42, L, 6).translate(0, L / 2, 0).rotateZ(.55 + .4 * r()).rotateY(i * 2.4 + r()); l.push(g.translate(0, h * (.55 + .35 * r()), 0)); } return mergeGeometries(l); }
export function creerVegetation(interdits, voie, fin) {
  const g = new THREE.Group(), r = hasard(4242), f1 = imageFeuilles(false), f2 = imageFeuilles(true);
  const matF = (map, k = .055) => { const m = new THREE.MeshStandardMaterial({ map, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .9 }); m.envMapIntensity = .75; m.onBeforeCompile = s => { vent(s, k); normaleLibre(s); }; return m; }, ecorce = new THREE.MeshStandardMaterial({ color: 0x6b5644, roughness: 1 });
  const E = fin ? 1 : .55, esp = {
    chene: { f: feuillage([[0, .62, 0, .3, .9], [.21, .47, .08, .21, .9], [-.2, .5, .07, .21, .9], [.04, .46, -.22, .2, .9], [-.03, .43, .21, .2, .9], [.05, .83, .02, .17, .9]], 420 * E, .15 / E ** .4, 5), t: tronc(.5, .035, 5, 3), m: matF(f1), c: [0x567a34, 0x67873a, 0x4b6d30, 0x7f8a3c, 0x8a7f38] },
    peuplier: { f: feuillage([[0, .3, 0, .1, 1.6], [0, .52, 0, .12, 1.7], [0, .74, 0, .1, 1.7], [0, .9, 0, .055, 1.8]], 210 * E, .11 / E ** .4, 8), t: tronc(.8, .02, 2, 4), m: matF(f1), c: [0x7c9440, 0xa59a3e, 0x6d8a3c] },
    pin: { f: feuillage([[0, .86, 0, .2, .5], [.17, .77, .05, .15, .5], [-.16, .8, -.04, .15, .5], [.02, .76, -.17, .14, .5], [-.02, .73, .16, .13, .5]], 260 * E, .13 / E ** .4, 12), t: tronc(.82, .026, 4, 6), m: matF(f2), c: [0x3f6236, 0x4a6d3c, 0x37583a] },
    buisson: { f: feuillage([[0, .4, 0, .42, .85], [.3, .34, .1, .33, .85], [-.28, .36, -.08, .34, .85]], 95 * E, .36 / E ** .4, 15), t: null, m: matF(f1, .02), c: [0x4d6b30, 0x5d7a36, 0x435f2c, 0x6f7d38] } };
  const pose = { chene: [], peuplier: [], pin: [], buisson: [] }, libre = (x, z, m = 0) => interdits.every(([a, b, d]) => Math.hypot(x - a, z - b) > d + m) && voie(x, z) > .3 + m * .5;
  HAIES.forEach(([x, z], i) => { if (!libre(x, z)) return; const s = .15 + .1 * r(); pose.buisson.push([x, z, s]); pose.buisson.push([x + .09 * (r() - .5), z + .09 * (r() - .5) + .06, s * .8]); if (i % 7 === 0 && libre(x, z, .12)) pose.chene.push([x, z, .45 + .25 * r()]); });
  [[-3.1, 3.1], [-2.7, 5.15], [-3.3, 4.7], [2.6, -5.0], [2.0, -4.2], [-6.35, .2], [5.95, 1.8], [-1.6, -5.6], [-3.95, 5.0], [-6.5, 2.9], [5.75, -.6], [1.1, 5.55], [-.75, -3.2]].forEach(([x, z]) => pose.chene.push([x, z, .58 + .3 * r()]));
  [[-6.55, 1.2], [-6.5, 1.45], [-6.42, 1.7], [2.35, -5.35], [2.75, -5.25], [3.15, -5.1]].forEach(([x, z]) => pose.peuplier.push([x, z, .85 + .25 * r()]));
  for (let i = 0, n = 0; i < 4000 && n < 34; i++) { const a = r() * 2 * PI, d = 6 + 3.6 * r(), x = d * cos(a), z = d * sin(a), h = sol(x, z); if (h > -.16 && h < .2 && voie(x, z) > .55 && herbe(x, z) > .35) { pose.pin.push([x, z, .55 + .35 * r()]); n++; } }
  for (let i = 0, n = 0; i < 3000 && n < 30; i++) { const x = -3.3 + 5.6 * (r() - .5), z = -3 + 5.6 * (r() - .5), h = sol(x, z); if (h > .12 && h < .75 && herbe(x, z) > .7 && libre(x, z)) { r() < .5 ? pose.chene.push([x, z, .32 + .2 * r()]) : pose.buisson.push([x, z, .14 + .1 * r()]); n++; } }
  const o = new THREE.Object3D(), k = new THREE.Color();
  for (const [nom, e] of Object.entries(esp)) { const l = pose[nom], F = new THREE.InstancedMesh(e.f, e.m, l.length), Tr = e.t && new THREE.InstancedMesh(e.t, ecorce, l.length); l.forEach(([x, z, s], i) => { o.position.set(x, sol(x, z) - .01, z); o.rotation.y = r() * 6.3; o.scale.set(s * (.9 + .2 * r()), s, s * (.9 + .2 * r())); o.updateMatrix(); F.setMatrixAt(i, o.matrix); F.setColorAt(i, k.set(e.c[Math.floor(r() * e.c.length)]).multiplyScalar(1.5 + .5 * r())); Tr?.setMatrixAt(i, o.matrix); }); for (const q of [F, Tr]) if (q) { q.castShadow = q.receiveShadow = true; q.name = 'arbre'; g.add(q); } }
  return g;
}
export function creerHerbe(couleur, ombre, fin) {
  const r = hasard(777), l = []; for (let i = 0; i < 3; i++) { const a = r() * 6.3, b = .006, h = .6 + .4 * r(), p = .35 * (r() - .3), q = [[-b, 0, 0], [b, 0, 0], [b * .7, h * .55, p * .3], [-b * .7, h * .55, p * .3], [0, h, p]].map(([x, y, z]) => V(x * 22, y, z).applyAxisAngle(V(0, 1, 0), a).add(V((r() - .5) * .9, 0, (r() - .5) * .9))), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 3, 2, 4].flatMap(i => q[i].toArray()), 3)); l.push(g); }
  const g = mergeGeometries(l), n = fin ? 52000 : 15000, m = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide }); m.envMapIntensity = .8; g.setAttribute('normal', new THREE.Float32BufferAttribute([...Array(g.attributes.position.count)].flatMap(() => [0, 1, 0]), 3));
  m.onBeforeCompile = s => { vent(s, .12); normaleLibre(s); s.uniforms.sol = { value: couleur }; s.uniforms.ombre = { value: ombre }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D sol,ombre;varying vec3 vCol;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec2 us=instanceMatrix[3].xz/${T.toFixed(1)}+.5;vCol=textureLod(sol,us,0.).rgb*mix(.4,1.,textureLod(ombre,us,0.).r)*(.62+.85*position.y);`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vCol;'); };
  const k = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); let i = 0, essais = 0; while (i < n && essais++ < n * 12) { const x = 19 * (r() - .5), z = 19 * (r() - .5); if (herbe(x, z) < .55 + .3 * r()) continue; const s = .028 + .034 * r() * r(); o.position.set(x, sol(x, z) - .003, z); o.rotation.y = r() * 6.3; o.scale.set(s * 1.3, s, s * 1.3); o.updateMatrix(); k.setMatrixAt(i++, o.matrix); } k.count = i; k.receiveShadow = true; k.name = 'herbe'; return k;
}
