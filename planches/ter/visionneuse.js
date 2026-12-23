import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { creerTrain, creerVoie, creerGare, creerCatenaire, energie, COTES } from './train.js';

import { creerDecor, creerPersonne, creerCloture, patiner, boite } from '../commun/decor.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const fr = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const etat = { mode: 'ile', vue: 'ensemble', train: 'quai', vitesse: 0 };
const CHOIX = {
  mode: [['ile', 'Sur l’île'], ['planche', 'Planche cotée']],
  vue: [['ensemble', 'Ensemble'], ['face', 'Face'], ['profil', 'Côté'], ['gare', 'Gare']],
  train: [['quai', 'À quai'], ['arrive', 'Faire arriver']],
};
for (const [nom, liste] of Object.entries(CHOIX)) {
  $(nom).querySelector('.choix').innerHTML = liste.map(([v, t]) => `<label><input type="radio" name="${nom}" id="${nom}-${v}" value="${v}" ${etat[nom] === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  $(nom).addEventListener('change', e => { etat[nom] = e.target.value; appliquer(nom); });
}
// freinage régulier jusqu'au quai : 60 m à 0,9 m/s² (valeurs choisies pour l'animation)
const DISTANCE = 60, FREIN = .9; let reste = 0;
$('vitesse').addEventListener('input', () => { reste = 0; etat.train = 'quai'; $('train-quai').checked = true; etat.vitesse = +$('vitesse').value; direVitesse(); });
function direVitesse() {
  const v = Math.round(etat.vitesse); $('vitesse').value = v;
  $('lvitesse').textContent = v ? `À ${v} km/h : ${fr(energie(v))} kWh à récupérer, avant pertes` : 'Vitesse 0 km/h';
}
const lancer = () => { if (etat.train === 'arrive') { reste = calme.matches ? 0 : DISTANCE; if (!reste) { etat.train = 'quai'; $('train-quai').checked = true; } } else reste = 0; etat.vitesse = 0; direVitesse(); };

// --- Rendu
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.shadowMap.enabled = true; rendu.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), orbite = new OrbitControls(camera, canvas);
orbite.enableDamping = true; orbite.maxPolarAngle = Math.PI * .56; orbite.minDistance = 1; orbite.listenToKeyEvents(canvas);
const ciel = new THREE.HemisphereLight(0xf2f9fb, 0xd2dccf, 1.9); scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xfff8ea, 2.0); soleil.position.set(-38, 62, 73); soleil.castShadow = true;
soleil.shadow.mapSize.set(4096, 4096); soleil.shadow.bias = -.0003; soleil.shadow.normalBias = .02;
Object.assign(soleil.shadow.camera, { left: -52, right: 52, top: 36, bottom: -36, near: 5, far: 300 });
scene.add(soleil, soleil.target);

// --- Décor : campagne, abords de la gare, chemin, village et mer au loin
const { hypot } = Math, VILLAGE = [[-34, -44, .2], [-52, -38, 1.7], [31, -41, -.1], [48, -50, 1.4], [64, -40, .1], [-72, -52, .3], [12, -58, .05], [-18, -62, 1.6]];
const D = creerDecor({ rendu, scene, soleil, hemi: ciel, plat: 95, cote: 460, collines: 20, direction: V(-.34, .56, .66), aplanir: (x, z) => THREE.MathUtils.smoothstep(Math.abs(z), 9, 60),
  nu: (x, z) => Math.abs(z) < 2.3 || (z < 0 && z > -21.5 && Math.abs(x) < 40) || Math.abs(z - 15) < 1.6 || Math.abs(z + 30) < 3.4 || (Math.abs(x) < 3 && z < 0 && z > -30) || VILLAGE.some(([a, b]) => hypot(x - a, z - b) < 7),
  arbres: [[-24, -17.5, 7], [-14, -17.5, 7.5], [16, -17.5, 7], [26, -17.5, 7.5], [36, -17.5, 7], [-34, -17.5, 7], [-44, -20, 11], [47, -22, 12], [-60, -26, 10], [62, -24, 9], [-41, -53, 11], [22, -50, 10], [55, -62, 12], [-62, -64, 13], [0, -72, 14], [-85, -30, 12], [86, -35, 12]],
  haies: [...Array(60)].map((_, i) => [-118 + i * 4, 19.5 + Math.sin(i * 1.7) * .5, 1.1]).filter(([x]) => Math.abs(x) > 78),
  bois: (x, z) => Math.abs(z) < 12 && Math.abs(x) < 318 ? 0 : Math.abs(z + 30) < 6 || VILLAGE.some(([a, b]) => hypot(x - a, z - b) < 9) || (z > 0 && z < 150 && Math.abs(x) < 130) ? 0 : .75, rBois: [80, 410], nBois: 340, herbe: { rayon: 46, haut: .24, n: 46000, z: 9 },
  sol: `float ba=abs(p.y)-2.5+irr(p)*.5;c=mix(gravier(p)*vec3(1.02,.95,.88),c,smoothstep(-.1,.5,ba)*.9+.1);
    float co=bx(p,vec4(0.,-17.,39.,4.6));co=min(co,max(abs(p.x)-3.,max(-p.y-30.,p.y+17.)));vec3 bi=vec3(.15,.15,.153)*(.75+.3*dt(p*.5)+.25*dt(p*2.7));float ru=min(abs(p.y+30.)-3.,co)+irr(p)*.12;c=mix(bi,c,smoothstep(0.,.12,ru));
    float pk=step(abs(p.y+19.2),2.2)*step(8.,abs(p.x))*step(abs(p.x),36.)*step(abs(mod(p.x,2.5)-1.25),.05);c=mix(c,vec3(.6),pk*.8);
    float ch=abs(abs(p.y-15.)-.75)-.34+irr(p)*.3;c=mix(gravier(p)*1.05,c,smoothstep(-.05,.25,ch));` }), decor = D.groupe; decor.position.y = -.6;
{ const murs = patiner(new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: .95 }), .12, .8, .8), toits = patiner(new THREE.MeshStandardMaterial({ color: 0x74493a, roughness: .9 }), .3, 2), vitre = new THREE.MeshStandardMaterial({ color: 0x26343b, roughness: .1 }), volet = new THREE.MeshStandardMaterial({ color: 0x5d7f86, roughness: .8 }), t = new THREE.Shape(); t.moveTo(-4.5, 0); t.lineTo(4.5, 0); t.lineTo(0, 3); t.closePath();
  for (const [x, z, a] of VILLAGE) { const g = new THREE.Group(), o = (q, m) => { const k = new THREE.Mesh(q, m); k.castShadow = k.receiveShadow = true; g.add(k); }; o(boite(-5.5, 5.5, 0, 4.6, -4, 4), murs); o(new THREE.ExtrudeGeometry(t, { depth: 11.6, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-5.8, 4.55, 0), toits); o(boite(3.4, 4.2, 6, 8.4, -.4, .4), murs);
    for (const s of [-1, 1]) for (const wx of [-3.6, 0, 3.6]) { o(boite(wx - .55, wx + .55, 1, 2.4, s * 4.01 - .02, s * 4.01 + .02), vitre); for (const c of [-1, 1]) o(boite(wx + c * .85 - .27, wx + c * .85 + .27, .95, 2.45, s * 4.03 - .02, s * 4.03 + .02), volet); }
    g.position.set(x, D.h(x, z) - .2, z); g.rotation.y = a; decor.add(g); } }

// repère d'échelle : un agent de 1,75 m près de la voie, et des voyageurs sur le quai
const personne = new THREE.Group(); scene.add(personne);
[[-27, -.6, 5.2, 2.6, { chantier: true }], [-11, .58, -3.6, .3, { haut: 0x7a3b3b }], [-10.2, .58, -4.1, 1.4, { haut: 0x4f6b52, bas: 0x4a4038 }], [18, .58, -3.4, -.2, { haut: 0xc9b27a }], [26, .58, -4.2, .6, {}]].forEach(([x, y, z, a, o]) => { const p = creerPersonne(o); p.position.set(x, y, z); p.rotation.y = a; personne.add(p); });

// --- Habillage « planche » : aplats blancs, silhouette à l'encre
const res = new THREE.Vector2(), ENCRE = 0x1b2a6b;
const papier = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const encre = new LineMaterial({ color: ENCRE, linewidth: 1.2 });
const contour = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { res: { value: res }, c: { value: new THREE.Color(ENCRE) } },
  vertexShader: 'uniform vec2 res;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*vec4(normalize(normalMatrix*normal),0.);vec2 d=q.xy*res;float l=length(d);if(l>1e-5)gl_Position.xy+=d/l*2.8/res*gl_Position.w;}',
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
});
const T = creerTrain(); scene.add(T.groupe);
for (const [n, f, g, pied] of [['blanc', .05, .6, 1.1], ['bleu', .06, .8], ['argent', .1, 1.5], ['gris', .18, 2], ['noir', .15, 2], ['fer', .2, 3]]) if (T.materiaux?.[n]) { patiner(T.materiaux[n], f, g, pied); if (n === 'blanc' || n === 'bleu') T.materiaux[n].roughness = .32; }
if (T.materiaux?.verre) { T.materiaux.verre.roughness = .06; T.materiaux.verre.color.set(0x18252c); }
const voie = creerVoie(640, COTES, true), cat = creerCatenaire(84), gare = creerGare(); scene.add(voie, cat, gare);
const USURE = { ballast: [.6, 5], quai: [.22, 1.2], enduit: [.12, .7], tuile: [.35, 2], blanc: [.1, 1], peinture: [.12, 2], traverses: [.3, 3] };
[voie, gare].forEach(g => g.traverse(o => { if (!o.isMesh) return; const u = USURE[o.material.name] ?? USURE[o.name]; if (u) patiner(o.material, ...u); if (o.name === 'ballast') o.material.color.set(0x9a8c7b); if (o.name === 'quai') o.material.color.set(0xb7b1a4); }));
let leve = 1; let cotes; const traits = [], enPlanche = () => etat.mode === 'planche';
{ const liste = []; T.groupe.traverse(o => o.isMesh && liste.push(o));
  liste.forEach(o => { if (o.userData.sansTrait) return; const k = o.userData.lisse ? new THREE.Mesh(o.geometry, contour) : new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(o.geometry, 30)), encre); k.userData.trait = true; o.add(k); traits.push(k); }); }
const aplats = Object.fromEntries(Object.entries({ vitres: 0xc3d3e6, 'vitres-portes': 0xc3d3e6, 'vitre-cabine': 0xc3d3e6, 'reperes-portes': 0x2fae9b, toit: 0xdfe5f6, nez: 0xdfe5f6, jupes: 0xeceff3, 'pare-brise': 0xc3d3e6, portes: 0xf4c2be, bogie: 0xd5d9e2, coffres: 0xd5d9e2, attelage: 0xd5d9e2, plancher: 0xd5d9e2, grilles: 0x8d95b5, soufflet: 0xd5d9e2 }).map(([k, c]) => [k, Object.assign(papier.clone(), { color: new THREE.Color(c) })]));
function habiller() {
  const p = enPlanche();
  T.groupe.traverse(o => { if (o.userData.trait || !o.isMesh) return; o.userData.m ??= o.material; o.material = p ? aplats[o.name] ?? papier : o.userData.m; });
  traits.forEach(o => { o.visible = p; }); D.activer(!p); voie.visible = gare.visible = personne.visible = !p; cat.visible = !p; cotes.visible = p; soleil.castShadow = !p;
}

// --- Cotes
const rouge = new LineMaterial({ color: 0xe4002b, linewidth: 1.7 }), fin = new LineMaterial({ color: 0xe4002b, linewidth: .9, transparent: true, opacity: .6 });
const orange = new LineMaterial({ color: 0xe07a00, linewidth: 1.7, dashed: true, dashSize: .16, gapSize: .1 }), axe = new LineMaterial({ color: ENCRE, linewidth: 1, dashed: true, dashSize: .2, gapSize: .12 });
let etiquettes = [];
function segs(points, mat, parent) { const g = new LineSegmentsGeometry().setPositions(points.flatMap(p => [p.x, p.y, p.z])), l = new LineSegments2(g, mat); l.computeLineDistances(); l.renderOrder = 3; parent.add(l); return l; }
function coter(a, b, texte, { est = false, rappel = [], parent, vues, t = .5 }) {
  segs([a, b], est ? orange : rouge, parent);
  if (rappel.length) segs(rappel, fin, parent);
  const u = b.clone().sub(a).normalize(), pointe = new THREE.ConeGeometry(.5, 2, 10);
  [[a, -1], [b, 1]].forEach(([p, s]) => { const k = new THREE.Mesh(pointe, new THREE.MeshBasicMaterial({ color: est ? 0xe07a00 : 0xe4002b })); k.userData.pointe = [p.clone(), u.clone().multiplyScalar(s)]; k.quaternion.setFromUnitVectors(V(0, 1, 0), u.clone().multiplyScalar(s)); parent.add(k); });
  const el = document.createElement('b'); el.textContent = texte; if (est) el.className = 'est'; $('cotes').append(el);
  etiquettes.push({ el, p: a.clone().lerp(b, t), vues, parent });
}
function construireCotes() {
  cotes = new THREE.Group(); scene.add(cotes);
  const C = COTES, G = {}, L = C.longueur / 2, P = C.largeur / 2, H = C.hauteur, r = C.roue / 2, E = C.extremite, I = C.intermediaire, xb = E - C.pivots - L, sol = new LineMaterial({ color: ENCRE, linewidth: 2 }), est = true;
  for (const v of ['ensemble', 'face', 'profil']) { G[v] = new THREE.Group(); G[v].userData.vue = v; cotes.add(G[v]); }
  { const z = P + 1, o = { parent: G.profil, vues: ['profil'] }, y1 = H + 2.6, y2 = H + 7.4, j = [-L, -L + E, -L + E + I, L - E, L];
    coter(V(-L, y2, z), V(L, y2, z), `${fr(C.longueur)} m`, { ...o, rappel: [V(-L, 1, z), V(-L, y2 + .5, z), V(L, 1, z), V(L, y2 + .5, z)] });
    for (let i = 0; i < 4; i++) coter(V(j[i], y1, z), V(j[i + 1], y1, z), `${fr(j[i + 1] - j[i])} m`, { ...o, rappel: i ? [V(j[i], 3.5, z), V(j[i], y1 + .5, z)] : [] });
    coter(V(L + 6, 0, z), V(L + 6, H, z), `${fr(H, 2)} m`, { ...o, rappel: [V(L, 0, z), V(L + 6.6, 0, z), V(L - 4, H, z), V(L + 6.6, H, z)] });
    coter(V(xb, -3, z), V(-L + E, -3, z), `${fr(C.pivots)} m`, { ...o, rappel: [V(xb, r, z), V(xb, -3.5, z), V(-L + E, r, z), V(-L + E, -3.5, z)] });
    const e = C.empattement / 2; coter(V(-xb - e, -3, z), V(-xb + e, -3, z), `≈ ${fr(C.empattement)} m`, { ...o, est, rappel: [V(-xb - e, r, z), V(-xb - e, -3.5, z), V(-xb + e, r, z), V(-xb + e, -3.5, z)] });
    segs([V(-L - 2, 0, z), V(L + 7, 0, z)], sol, G.profil); }
  { const x = -L - .5, o = { parent: G.face, vues: ['face'] }, v = C.voie / 2;
    coter(V(x, H + .5, -P), V(x, H + .5, P), `${fr(C.largeur, 2)} m`, { ...o, rappel: [V(x, 1.9, -P), V(x, H + .62, -P), V(x, 1.9, P), V(x, H + .62, P)] });
    coter(V(x, 0, P + .6), V(x, H, P + .6), `${fr(H, 2)} m`, { ...o, rappel: [V(x, 0, P * .5), V(x, 0, P + .72), V(x, H, 0), V(x, H, P + .72)] });
    coter(V(x, -.45, -v), V(x, -.45, v), `voie de ${fr(C.voie, 3)} m`, { ...o, rappel: [V(x, 0, -v), V(x, -.57, -v), V(x, 0, v), V(x, -.57, v)] });
    segs([V(x, 0, -P - .5), V(x, 0, P + .8)], sol, G.face); }
  { const o = { parent: G.ensemble, vues: ['ensemble'] };
    coter(V(-L, 0, P + 3), V(L, 0, P + 3), `${fr(C.longueur)} m`, { ...o, rappel: [V(-L, 0, P), V(-L, 0, P + 3.4), V(L, 0, P), V(L, 0, P + 3.4)] });
    coter(V(-L - 2, 0, -P), V(-L - 2, 0, P), `${fr(C.largeur, 2)} m`, { ...o, rappel: [V(-L, 0, -P), V(-L - 2.4, 0, -P), V(-L, 0, P), V(-L - 2.4, 0, P)] }); }
  voirCotes();
}
function voirCotes() { cotes.children.forEach(g => { g.visible = g.userData.vue === etat.vue; }); }

// --- Caméra
const VUES = {
  ile: { ensemble: { cible: [-8, 2.6, 0], dir: [-.95, .17, 1], l: 29, h: 13 }, face: { cible: [-33, 3, 0], dir: [-1, .12, .55], l: 8, h: 5.4 }, profil: { cible: [0, 3, 0], dir: [0, .1, 1], l: 40, h: 8 }, gare: { cible: [0, 3.5, -5], dir: [.5, .34, 1], l: 27, h: 14 } },
  planche: { ensemble: { cible: [-2, 1.2, 0], dir: [-.85, .5, 1], l: 36, h: 17 }, face: { cible: [-36, 2, 0], dir: [-1, 0, 0], l: 3.2, h: 2.9 }, profil: { cible: [2.6, 3, 0], dir: [0, 0, 1], l: 43, h: 9 } },
};
let trajet = null;
function cadrer(immediat) {
  const p = enPlanche(), v = VUES[etat.mode][etat.vue], fov = !p ? 28 : etat.vue === 'ensemble' ? 7 : 1.5, w = innerWidth, ht = innerHeight, etroit = w < 700, haut = etroit ? 100 : 60, bas = ht - $('outils').getBoundingClientRect().top + 14 + (etroit && p ? 50 : 0);
  const utile = (ht - haut - bas) / ht, tan = Math.tan(fov * Math.PI / 360), d = Math.max(v.h / utile, v.l / (w / ht)) / tan;
  const dir = V(...v.dir).normalize(), cible = V(...v.cible);
  // recentre la vue entre l'en-tête et les réglages
  const hautEcran = V(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); cible.addScaledVector(hautEcran, -(bas - haut) / 2 / ht * 2 * d * tan);
  const but = { pos: cible.clone().addScaledVector(dir, d), cible, fov };
  if (immediat || calme.matches || camera.fov !== fov) { camera.fov = fov; camera.position.copy(but.pos); orbite.target.copy(cible); trajet = null; }
  else trajet = { but, t: 0, pos: camera.position.clone(), cible: orbite.target.clone() };
  orbite.maxDistance = d * 3; orbite.minDistance = d * .08; proj();
}
canvas.addEventListener('pointerdown', () => { trajet = null; }); canvas.addEventListener('wheel', () => { trajet = null; }, { passive: true });
function proj() { const d = camera.position.distanceTo(orbite.target); camera.near = Math.max(.1, d * .02); camera.far = enPlanche() ? d * 3 + 500 : 5200; camera.updateProjectionMatrix(); }
function taille() { const w = innerWidth, h = innerHeight; rendu.setPixelRatio(Math.min(devicePixelRatio, 2)); rendu.setSize(w, h, false); camera.aspect = w / h; res.set(w, h); cadrer(true); }
addEventListener('resize', taille);

function appliquer(quoi) {
  // la planche décrit le train, pas la gare
  if (enPlanche() && etat.vue === 'gare') { if (quoi === 'mode') { etat.vue = 'ensemble'; $('vue-ensemble').checked = true; } else { etat.mode = 'ile'; $('mode-ile').checked = true; } }
  if (quoi === 'train') { lancer(); return; }
  if (enPlanche()) { etat.train = 'quai'; $('train-quai').checked = true; lancer(); }
  document.body.classList.toggle('planche', enPlanche()); $('train').hidden = $('air').hidden = enPlanche();
  habiller(); voirCotes(); cadrer(false);
}

const tmp = V(0, 0, 0);
function image(dt) {
  if (trajet) { trajet.t = Math.min(1, trajet.t + dt / .9); const k = 1 - (1 - trajet.t) ** 3; camera.position.lerpVectors(trajet.pos, trajet.but.pos, k); orbite.target.lerpVectors(trajet.cible, trajet.but.cible, k); if (trajet.t === 1) trajet = null; }
  if (reste > 0) { const v = Math.sqrt(2 * FREIN * reste); reste = Math.max(0, reste - Math.max(v, .15) * dt); etat.vitesse = Math.sqrt(2 * FREIN * reste) * 3.6; direVitesse(); if (!reste) { etat.train = 'quai'; $('train-quai').checked = true; } }
  leve = calme.matches ? +(!reste && !enPlanche()) : THREE.MathUtils.damp(leve, +(!reste && !etat.vitesse && !enPlanche()), 3.5, dt); T.lever(leve);
  T.groupe.position.x = -reste; T.rouler(-reste);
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
construireCotes(); habiller(); direVitesse(); taille(); $('etat').remove();
let avant = 0; rendu.setAnimationLoop(t => { const dt = Math.min(.05, (t - avant) / 1000); avant = t; image(dt); });
window.atelier = { etat, appliquer, image, THREE, T, gare, voie, poser(r) { reste = r; }, rendu, scene, camera };
