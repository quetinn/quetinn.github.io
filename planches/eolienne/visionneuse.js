import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { creerEolienne, trMin, COTES } from './eolienne.js';

import { creerDecor, creerPersonne, creerCloture, patiner, boite } from '../commun/decor.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const fr = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const etat = { mode: 'ile', vue: 'ensemble', vent: 9 };
const CHOIX = {
  mode: [['ile', 'Sur l’île'], ['planche', 'Planche cotée']],
  vue: [['ensemble', 'Ensemble'], ['face', 'Face'], ['profil', 'Profil'], ['nacelle', 'Nacelle']],
};
for (const [nom, liste] of Object.entries(CHOIX)) {
  $(nom).querySelector('.choix').innerHTML = liste.map(([v, t]) => `<label><input type="radio" name="${nom}" id="${nom}-${v}" value="${v}" ${etat[nom] === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  $(nom).addEventListener('change', e => { etat[nom] = e.target.value; appliquer(nom); });
}
$('vent').addEventListener('input', () => { etat.vent = +$('vent').value; direVent(); });
function direVent() {
  const n = trMin(etat.vent);
  $('lvent').textContent = `Vent ${etat.vent} m/s : ` + (n ? `${fr(n)} tr/min` : etat.vent < 3 ? 'trop faible' : 'arrêt, trop fort');
}

// --- Rendu
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.shadowMap.enabled = true; rendu.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), orbite = new OrbitControls(camera, canvas);
orbite.enableDamping = true; orbite.maxPolarAngle = Math.PI * .53; orbite.minDistance = 12; orbite.listenToKeyEvents(canvas);
const ciel = new THREE.HemisphereLight(0xf2f9fb, 0xbccabf, 2.1); scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xfff8ea, 2.0); soleil.position.set(110, 170, 120); soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .12;
Object.assign(soleil.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, near: 20, far: 420 });
soleil.target.position.set(0, 60, 0); scene.add(soleil, soleil.target);

// repère d'échelle de la planche : une maison de 8,8 m de haut ; dans le paysage, elle forme un hameau au loin
const maison = new THREE.Group(); maison.position.set(37, 0, 6); maison.rotation.y = -.25; scene.add(maison);
{ const murs = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 8), new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: .9 })); murs.position.y = 2.5;
  const t = new THREE.Shape(); t.moveTo(-4.5, 0); t.lineTo(4.5, 0); t.lineTo(0, 3.8); t.closePath();
  const toit = new THREE.Mesh(new THREE.ExtrudeGeometry(t, { depth: 10.6, bevelEnabled: false }).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6e4638, roughness: .9 })); toit.position.set(-5.3, 5, 0);
  maison.add(murs, toit); maison.children.forEach(o => { o.castShadow = o.receiveShadow = true; }); }

// --- Décor : bocage des Mauges (parcelles bordées de haies), plateforme de grutage, chemin d'accès, hameau
const { sin, hypot } = Math, limiteX = (k, z) => 150 * (k - .5 - .18 * sin(z / 130)), limiteZ = (k, x) => 190 * (k - .5 - .15 * sin(x / 170 + 1));
const HAMEAU = [[-330, -430, .4], [-300, -455, 1.9], [-352, -462, .2], [-318, -486, 1.2], [420, -300, .9], [450, -322, 2.3]], ACCES = [[0, 0], [30, 2], [64, 22], [150, 34], [330, 10], [700, 30]];
const loinAcces = (x, z) => { let m = 1e9; for (let i = 0; i < ACCES.length - 1; i++) { const [a, b] = ACCES[i], [c, d] = ACCES[i + 1], t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); m = Math.min(m, hypot(x - a - t * (c - a), z - b - t * (d - b))); } return m; };
const haies = [], arbres = []; { let g = 7; const r = () => (g = g * 16807 % 2147483647) / 2147483647, borde = (x, z) => { const d = hypot(x, z); if (d > 860 || d < 48 || loinAcces(x, z) < 6 || HAMEAU.some(([a, b]) => hypot(x - a, z - b) < 14)) return; if (r() < .93) haies.push([x, z, 2.2 + 1.6 * r()]); if (r() < .09) arbres.push([x, z, 9 + 7 * r()]); };
  for (let k = -5; k <= 6; k++) for (let s = -860; s < 860; s += 3.4) borde(limiteX(k, s), s); for (let k = -4; k <= 5; k++) for (let s = -860; s < 860; s += 3.4) borde(s, limiteZ(k, s)); }
const D = creerDecor({ rendu, scene, soleil, hemi: ciel, plat: 95, cote: 1050, collines: 34, vagues: 26, direction: V(.56, .56, .61), haies, arbres, rBois: [150, 1000], nBois: 260, bois: (x, z) => loinAcces(x, z) < 8 ? 0 : hypot(x - 260, z + 560) < 130 || hypot(x + 560, z - 120) < 150 || hypot(x, z) > 860 ? 1 : .03, herbe: { rayon: 60, haut: .35, n: 26000 },
  nu: (x, z) => loinAcces(x, z) < 3 || hypot(x, z) < 11 || (Math.abs(x - 25) < 14 && Math.abs(z + 6) < 18),
  sol: `vec2 cu=vec2(p.x/150.+.5+.18*sin(p.y/130.),p.y/190.+.5+.15*sin(p.x/170.+1.)),ce=floor(cu),fr=fract(cu);float ty=h31(vec3(ce,5.)),si=sin((p.x*cos(ty*9.)+p.y*sin(ty*9.))*1.6);
    vec3 pre=c,ble=vec3(.36,.30,.13)*(.75+.5*dt(p*.13)),lab=terre(p*.5)*1.1,ver=vec3(.13,.24,.05)*(.8+.4*dt(p*.09));vec3 ch=ty<.38?pre:ty<.58?ble:ty<.74?lab:ver;ch*=1.+.10*si*step(.38,ty);if(ce.x==0.&&ce.y==0.)ch=pre;
    vec2 bb=min(fr,1.-fr)*vec2(150.,190.);c=mix(pre*.75,ch,smoothstep(1.5,4.,min(bb.x,bb.y)));
    float ac=min(min(seg(p,vec2(0.,0.),vec2(30.,2.)),seg(p,vec2(30.,2.),vec2(64.,22.))),min(seg(p,vec2(64.,22.),vec2(150.,34.)),min(seg(p,vec2(150.,34.),vec2(330.,10.)),seg(p,vec2(330.,10.),vec2(700.,30.)))))-2.3;
    ac=min(ac,min(bx(p,vec4(25.,-6.,12.,16.)),length(p)-10.))+irr(p*.4)*1.2;c=mix(gravier(p*.6)*1.15,c,smoothstep(-.2,.5,ac));c*=mix(.5,1.,smoothstep(1.8,5.5,length(p)));` }), decor = D.groupe;
{ const pose = (g, m, x = 0, z = 0, a = 0) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; k.position.set(x, 0, z); k.rotation.y = a; decor.add(k); return k; }, blanc = new THREE.MeshStandardMaterial({ color: 0xf1f3f2, roughness: .3 }), noir = new THREE.MeshStandardMaterial({ color: 0x1c2226, roughness: .5 }), vert = patiner(new THREE.MeshStandardMaterial({ color: 0x5b7562, roughness: .8 }), .12, 1, .6);
  for (const [x, z, a] of HAMEAU) { const k = maison.clone(); k.position.set(x, D.h(x, z) - .4, z); k.rotation.y = a; decor.add(k); }
  // poste de livraison et fourgon de maintenance (5 m de long, 2,3 m de haut), à l'échelle
  pose(boite(-3, 3, 0, 2.7, -1.25, 1.25), vert, 33, -18, .1); pose(boite(-3.15, 3.15, 2.7, 2.9, -1.4, 1.4), noir, 33, -18, .1);
  const f = [[boite(-2.5, 1.2, .45, 2.3, -.97, .97), blanc], [boite(1.2, 2.5, .45, 1.25, -.95, .95), blanc], [boite(1.2, 1.95, 1.25, 2.15, -.9, .9), noir]]; for (const x of [-1.6, 1.6]) f.push([new THREE.CylinderGeometry(.35, .35, 2, 18).rotateX(Math.PI / 2).translate(x, .35, 0), noir]); f.forEach(([g, m]) => pose(g, m, 15, 7, .35));
  const agent = creerPersonne({ chantier: true }); agent.position.set(9.5, 0, 8); agent.rotation.y = .6; decor.add(agent); }

// --- Habillage « planche » : aplats blancs, silhouette à l'encre
const res = new THREE.Vector2(), ENCRE = 0x1b2a6b;
const papier = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const contour = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { res: { value: res }, ep: { value: 1.7 }, c: { value: new THREE.Color(ENCRE) } },
  vertexShader: `uniform vec2 res;uniform float ep;void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;
#endif
gl_Position=projectionMatrix*modelViewMatrix*p;vec4 q=projectionMatrix*vec4(normalize(normalMatrix*n),0.);vec2 d=q.xy*res;float l=length(d);if(l>1e-5)gl_Position.xy+=d/l*ep*2./res*gl_Position.w;}`,
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
});
// Sur l'île, les sections sont épaissies pour rester lisibles en petit ; la planche garde les cotes réelles.
const RENFORT = 1.6;
let E, cotes, contours = [];
const enPlanche = () => etat.mode === 'planche';
function habiller() {
  const p = enPlanche();
  [E.groupe, maison].forEach(g => g.traverse(o => {
    if (o.userData.contour) return;
    if (o.isMesh) { o.userData.m ??= o.material; o.material = p ? papier : o.userData.m; if (o.isInstancedMesh) o.visible = !p; }
  }));
  E.materiaux.joint.color.set(p ? ENCRE : 0x93a2a6);
  contours.forEach(o => { o.visible = p; }); D.activer(!p); cotes.visible = p; maison.visible = p && etat.vue !== 'profil'; soleil.castShadow = !p;
}

// --- Cotes
const rouge = new LineMaterial({ color: 0xe4002b, linewidth: 1.7 }), fin = new LineMaterial({ color: 0xe4002b, linewidth: .9, transparent: true, opacity: .6 });
const orange = new LineMaterial({ color: 0xe07a00, linewidth: 1.7, dashed: true, dashSize: 1, gapSize: .7 }), axe = new LineMaterial({ color: ENCRE, linewidth: 1, dashed: true, dashSize: 2.2, gapSize: 1.4 });
const orangeFin = new LineMaterial({ color: 0xe07a00, linewidth: 1.7, dashed: true, dashSize: .3, gapSize: .2 });
let etiquettes = [];
function segs(points, mat, parent) { const g = new LineSegmentsGeometry().setPositions(points.flatMap(p => [p.x, p.y, p.z])), l = new LineSegments2(g, mat); l.computeLineDistances(); l.renderOrder = 3; parent.add(l); return l; }
function coter(a, b, texte, { est = false, rappel = [], parent, vues, petit = false, t = .5 }) {
  segs([a, b], est ? (petit ? orangeFin : orange) : rouge, parent);
  if (rappel.length) segs(rappel, fin, parent);
  const u = b.clone().sub(a).normalize(), pointe = new THREE.ConeGeometry(.5, 2, 10);
  [[a, -1], [b, 1]].forEach(([p, s]) => { const k = new THREE.Mesh(pointe, new THREE.MeshBasicMaterial({ color: est ? 0xe07a00 : 0xe4002b })); k.userData.pointe = [p.clone(), u.clone().multiplyScalar(s)]; k.quaternion.setFromUnitVectors(V(0, 1, 0), u.clone().multiplyScalar(s)); parent.add(k); });
  const el = document.createElement('b'); el.textContent = texte; if (est) el.className = 'est'; $('cotes').append(el);
  etiquettes.push({ el, p: a.clone().lerp(b, t), vues, parent });
}
function construireCotes() {
  if (cotes) { cotes.traverse(o => o.geometry?.dispose()); scene.remove(cotes); }
  $('cotes').replaceChildren(); etiquettes = [];
  cotes = new THREE.Group(); scene.add(cotes);
  const f = E.epais, C = COTES, R = C.rotor / 2, D = C.deport * f, H = C.moyeu, est = true;
  const reel = f === 1, G = {}; for (const v of ['face', 'profil', 'nacelle', 'ensemble']) { G[v] = new THREE.Group(); G[v].userData.vue = v; cotes.add(G[v]); }
  const cercle = []; for (let i = 0; i < 90; i++) for (const k of [i, i + 1]) cercle.push(V(R * Math.cos(k * Math.PI / 45), H + R * Math.sin(k * Math.PI / 45), D));
  for (const v of ['face', 'ensemble']) {
    segs(cercle, axe, G[v]);
    const y = H + R + 7;
    coter(V(-R, y, D), V(R, y, D), `Ø ${fr(C.rotor)} m`, { parent: G[v], vues: [v], rappel: [V(-R, H, D), V(-R, y + 2, D), V(R, H, D), V(R, y + 2, D)] });
  }
  coter(V(-R - 8, 0, 0), V(-R - 8, H, 0), `${fr(H)} m`, { parent: G.ensemble, vues: ['ensemble'], rappel: [V(-3, H, D), V(-R - 10, H, D), V(-6, 0, 0), V(-R - 10, 0, 0)] });
  const rb = E.rayon(0);
  coter(V(-rb, -4, 0), V(rb, -4, 0), `${reel ? '≈ ' : ''}${fr(2 * rb)} m`, { est, petit: true, parent: G.face, vues: ['face'], t: 3.6 });
  const z1 = -24 * Math.sqrt(f), z2 = D + 25;
  coter(V(0, 0, z1), V(0, H, z1), `moyeu ${fr(H)} m`, { parent: G.profil, vues: ['profil'], rappel: [V(0, H, D), V(0, H, z1 - 2), V(0, 0, -5), V(0, 0, z1 - 2)] });
  coter(V(0, 0, z2), V(0, H + R, z2), `bout de pale ${fr(H + R)} m`, { parent: G.profil, vues: ['profil'], t: .3, rappel: [V(0, H + R, D), V(0, H + R, z2 + 2), V(0, 0, 5), V(0, 0, z2 + 2)] });
  // nacelle : cotes dans le repère incliné de la tête
  const N = new THREE.Group(); N.position.copy(E.tete.position); N.rotation.copy(E.tete.rotation); N.scale.setScalar(f); G.nacelle.add(N);
  const L = C.nacelleLongueur, h = C.nacelleHauteur / 2, x = 2.1, m = s => (reel ? '≈ ' : '') + fr(s * f) + ' m';
  coter(V(x, 4.4, -1.95), V(x, 4.4, -1.95 - L), m(L), { est, petit: true, parent: N, vues: ['nacelle'], t: .5 });
  coter(V(x, -h, -14), V(x, h, -14), m(2 * h), { est, petit: true, parent: N, vues: ['nacelle'] });
  segs([V(0, 0, 4.6), V(0, 0, -15.5)], new LineMaterial({ color: ENCRE, linewidth: 1, dashed: true, dashSize: .8, gapSize: .3 }), N);
  const rs = E.rayon(E.sommet), ys = E.sommet - 3.2 * f;
  coter(V(rs + .3, ys, rs), V(rs + .3, ys, -rs), `${reel ? '≈ ' : ''}${fr(2 * rs)} m`, { est, petit: true, parent: G.nacelle, vues: ['nacelle'], t: 1.45 });
  const el = document.createElement('b'); el.textContent = `axe incliné de ${C.inclinaison}°`; $('cotes').append(el);
  etiquettes.push({ el, p: V(0, .2, 6.4), vues: ['nacelle'], parent: N });
  voirCotes();
}
function voirCotes() { cotes.children.forEach(g => { g.visible = g.userData.vue === etat.vue; }); }

function construire() {
  if (E) { contours.forEach(o => o.removeFromParent()); scene.remove(E.groupe); E.liberer(); }
  E = creerEolienne({ epais: enPlanche() ? 1 : RENFORT }); scene.add(E.groupe);
  contours = []; const liste = []; [E.groupe, maison].forEach(g => g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.contour) liste.push(o); }));
  liste.forEach(o => { const k = new THREE.Mesh(o.geometry, contour); k.userData.contour = true; o.add(k); contours.push(k); });
  construireCotes(); habiller();
}

// --- Caméra
const VUES = {
  ensemble: { cible: [0, 72, 0], dir: [.62, .1, 1], l: 74, h: 88 },
  face: { cible: [0, 75, 0], dir: [0, 0, 1], l: 70, h: 90 },
  profil: { cible: [0, 75, -3], dir: [1, 0, 0], l: 42, h: 88 },
  nacelle: { cible: [0, 90.4, -3.4], dir: [.75, .3, .85], l: 11.5, h: 8.5 },
};
let trajet = null;
function cadrer(immediat) {
  const v = VUES[etat.vue], p = enPlanche(), f = etat.vue === 'nacelle' ? E.epais : 1;
  const fov = p ? 7 : 28, w = innerWidth, ht = innerHeight, etroit = w < 700, haut = etroit ? 78 : 30, bas = ht - $('outils').getBoundingClientRect().top + 14 + (etroit && p ? 50 : 0);
  const utile = (ht - haut - bas) / ht, tan = Math.tan(fov * Math.PI / 360), d = Math.max(v.h * f / utile, (p && etat.vue === 'nacelle' ? 15 : v.l) * f / (w / ht)) / tan;
  const dir = V(...(p && etat.vue === 'nacelle' ? [1, 0, 0] : v.dir)).normalize(), cible = V(...v.cible);
  if (p && etat.vue === 'nacelle') cible.z = -1.2;
  cible.y -= (bas - haut) / 2 / ht * 2 * d * tan;
  const but = { pos: cible.clone().addScaledVector(dir, d), cible, fov };
  if (immediat || calme.matches || camera.fov !== fov) { camera.fov = fov; camera.position.copy(but.pos); orbite.target.copy(cible); trajet = null; }
  else trajet = { but, t: 0, pos: camera.position.clone(), cible: orbite.target.clone() };
  orbite.maxDistance = d * 3; orbite.minDistance = d * .08; proj();
}
canvas.addEventListener('pointerdown', () => { trajet = null; }); canvas.addEventListener('wheel', () => { trajet = null; }, { passive: true });
function proj() { const d = camera.position.distanceTo(orbite.target); camera.near = Math.max(.5, d * .02); camera.far = enPlanche() ? d * 3 + 900 : 6500; camera.updateProjectionMatrix(); }
function taille() { const w = innerWidth, h = innerHeight; rendu.setPixelRatio(Math.min(devicePixelRatio, 2)); rendu.setSize(w, h, false); camera.aspect = w / h; res.set(w, h); cadrer(true); }
addEventListener('resize', taille);

let calage = 0;
function appliquer(quoi) {
  document.body.classList.toggle('planche', enPlanche());
  if (quoi === 'mode') construire(); else { habiller(); voirCotes(); }
  if (enPlanche()) { E.rotor.rotation.z = 0; calage = 0; }
  cadrer(false);
}

const tmp = V(0, 0, 0);
function image(dt) {
  if (trajet) { trajet.t = Math.min(1, trajet.t + dt / .9); const k = 1 - (1 - trajet.t) ** 3; camera.position.lerpVectors(trajet.pos, trajet.but.pos, k); orbite.target.lerpVectors(trajet.cible, trajet.but.cible, k); if (trajet.t === 1) trajet = null; }
  const n = trMin(etat.vent), marche = !enPlanche() && !calme.matches;
  calage = enPlanche() ? 0 : THREE.MathUtils.damp(calage, n ? 0 : 1, calme.matches ? 1e3 : 1.6, dt);
  E.avancer(marche ? dt : 0, n * (1 - calage), etat.vent, calage);
  orbite.update(); D.image(calme.matches ? 0 : dt, camera, dt); proj(); rendu.render(scene, camera);
  if (enPlanche()) {
    const u = camera.position.distanceTo(orbite.target) * Math.tan(camera.fov * Math.PI / 360) / innerHeight * 2;
    cotes.traverse(o => { if (!o.userData.pointe) return; const s = 6 * u / (o.parent.scale.x || 1); o.scale.setScalar(s); o.position.copy(o.userData.pointe[0]).addScaledVector(o.userData.pointe[1], -s); });
    for (const e of etiquettes) {
      e.el.hidden = !e.vues.includes(etat.vue); if (e.el.hidden) continue;
      tmp.copy(e.p); e.parent.localToWorld(tmp); tmp.project(camera);
      const demi = e.el.offsetWidth / 2 + 6;
      e.el.style.transform = `translate(${THREE.MathUtils.clamp((tmp.x + 1) / 2 * innerWidth, demi, innerWidth - demi).toFixed(1)}px,${((1 - tmp.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
}
construire(); taille(); direVent(); $('etat').remove();
let avant = 0; rendu.setAnimationLoop(t => { const dt = Math.min(.05, (t - avant) / 1000); avant = t; image(dt); });
window.atelier = { etat, appliquer, image, THREE, get E() { return E; }, rendu, scene, camera };
