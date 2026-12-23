import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { creerTable, bordHaut, pas, soleilA, ombre, COTES } from './panneau.js';

import { creerDecor, creerPersonne, creerCloture, patiner, boite } from '../commun/decor.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const fr = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const etat = { mode: 'ile', vue: 'ensemble', saison: 'mars', heure: 10 };
const CHOIX = {
  mode: [['ile', 'Sur l’île'], ['planche', 'Planche cotée']],
  vue: [['ensemble', 'Ensemble'], ['table', 'Modules'], ['profil', 'Profil'], ['structure', 'Structure']],
  saison: [['juin', '21 juin'], ['mars', '21 mars'], ['decembre', '21 déc.']],
};
const DECLINAISON = { juin: 23.44, mars: 0, decembre: -23.44 };
for (const [nom, liste] of Object.entries(CHOIX)) {
  $(nom).querySelector('.choix').innerHTML = liste.map(([v, t]) => `<label><input type="radio" name="${nom}" id="${nom}-${v}" value="${v}" ${etat[nom] === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  $(nom).addEventListener('change', e => { etat[nom] = e.target.value; appliquer(nom); });
}
$('heure').addEventListener('input', () => { etat.heure = +$('heure').value; eclairer(); });
function eclairer() {
  const d = soleilA(etat.heure, DECLINAISON[etat.saison]), haut = THREE.MathUtils.radToDeg(Math.asin(d.y)), p = ombre(d), k = THREE.MathUtils.smoothstep(haut, 0, 25);
  const h = Math.floor(etat.heure), m = Math.round((etat.heure - h) * 60);
  $('lheure').textContent = `${h} h ${m ? String(m).padStart(2, '0') : ''} (solaire) : ` + (haut <= 0 ? 'soleil couché' : `soleil à ${fr(haut, 0)}°` + (p > .005 ? `, ombre sur ${fr(p * 100, 0)} % de la rangée` : ''));
  if (enPlanche()) { soleil.position.set(.4, .8, .5).normalize().multiplyScalar(60); return; }
  soleil.position.copy(d).multiplyScalar(60); D.eclairer(d);
}

// --- Rendu
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.shadowMap.enabled = true; rendu.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), orbite = new OrbitControls(camera, canvas);
orbite.enableDamping = true; orbite.maxPolarAngle = Math.PI * .56; orbite.minDistance = 1; orbite.listenToKeyEvents(canvas);
const ciel = new THREE.HemisphereLight(0xf2f9fb, 0xd2dccf, 1.9); scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xfff8ea, 2.0); soleil.castShadow = true;
soleil.shadow.mapSize.set(4096, 4096); soleil.shadow.bias = -.0003; soleil.shadow.normalBias = .02;
Object.assign(soleil.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 120 });
scene.add(soleil, soleil.target);

// --- Décor : prairie du parc solaire, piste, clôture, poste électrique, haies et mer au loin
const PZ = pas(COTES), dansParc = (x, z) => x > -78 && x < 21 && z > -5.6 * PZ && z < 20, ligne = (x0, z0, x1, z1, t) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5); return [...Array(n + 1)].map((_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, t]); };
const D = creerDecor({ rendu, scene, soleil, hemi: ciel, plat: 85, cote: 430, collines: 16, nu: (x, z) => (Math.abs(x - 12.5) < 1.8 && z > -40) || (Math.abs(x - 16.5) < 2 && Math.abs(z + 17) < 3.2),
  haies: [...ligne(-84, -45, 27, -45, 2.4), ...ligne(-84, -45, -84, 28, 2.4)], arbres: [[-40, -52, 11], [-12, -50, 9], [6, -53, 12], [24, -50, 10], [-66, -49, 9], [-90, -20, 12], [34, -34, 9]],
  bois: (x, z) => dansParc(x, z) || (z > 0 && z < 90 && x > -20 && x < 70) ? 0 : .8, rBois: [62, 370], nBois: 300, herbe: { rayon: 34, haut: .2, n: 60000, x: -3 },
  sol: `float pi=abs(p.x-12.5)-1.7+irr(p)*.35;c=mix(gravier(p),c,smoothstep(-.05,.2,pi)*1.);c=mix(c,mix(gravier(p),c,.65),(1.-smoothstep(.2,.45,abs(p.x-12.5)))*step(pi,0.));
    float ra=mod(p.y+${(pas(COTES) / 2).toFixed(3)},${pas(COTES).toFixed(3)})-${(pas(COTES) / 2).toFixed(3)};c*=mix(.72,1.,clamp(smoothstep(1.,2.6,abs(ra))+step(7.6,p.x)+step(p.x,-69.)+step(9.5,p.y)+step(p.y,-38.),0.,1.));` }), decor = D.groupe;
{ const pose = (g, m) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; decor.add(k); }, vert = patiner(new THREE.MeshStandardMaterial({ color: 0x6b8068, roughness: .8 }), .12, 1, .6), gris = new THREE.MeshStandardMaterial({ color: 0x4a5552, roughness: .6 });
  decor.add(creerCloture([[23, 20], [23, -5.7 * PZ], [-80, -5.7 * PZ], [-80, 20]], D.h)); pose(boite(15.2, 17.8, .15, 2.7, -19.6, -14.4), vert); pose(boite(15, 18, 2.7, 2.88, -19.8, -14.2), gris); pose(boite(15, 18, 0, .15, -19.8, -14.2), gris); pose(boite(15.17, 15.2, .25, 2.3, -17.6, -16.4), gris); pose(boite(15.17, 15.2, 1.2, 2.1, -15.9, -15), gris); }

// repère d'échelle : une personne de 1,75 m dans l'allée
const personne = creerPersonne({ chantier: true }); scene.add(personne);

// --- Habillage « planche » : aplats blancs, silhouette à l'encre
const res = new THREE.Vector2(), ENCRE = 0x1b2a6b;
const papier = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const encre = new LineMaterial({ color: ENCRE, linewidth: 1.2 });
const contour = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { res: { value: res }, c: { value: new THREE.Color(ENCRE) } },
  vertexShader: 'uniform vec2 res;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*vec4(normalize(normalMatrix*normal),0.);vec2 d=q.xy*res;float l=length(d);if(l>1e-5)gl_Position.xy+=d/l*2.8/res*gl_Position.w;}',
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
});
const T = creerTable(), RANGS = [0, 1, 2].map(i => { const g = i ? T.groupe.clone() : T.groupe; g.position.z = i === 0 ? 0 : i === 1 ? -pas(COTES) : pas(COTES); scene.add(g); return g; });
T.materiaux.cellules.color.set(0x7d8596); T.materiaux.cellules.envMapIntensity = .7; for (const n of ['acier', 'dos', 'cadre']) patiner(T.materiaux[n], .1, 2);
// le reste du parc : la même table, répétée, seulement dans le paysage
{ T.groupe.updateMatrixWorld(true); const places = []; for (let i = -4; i <= 0; i++) for (let j = -5; j <= 1; j++) if (i || j < -1) places.push([i * 15.35, j * PZ]); const m = new THREE.Matrix4();
  T.groupe.traverse(o => { if (!o.isMesh || (!D.fin && o.name === 'noir')) return; const k = new THREE.InstancedMesh(o.geometry, o.material, places.length); places.forEach(([x, z], i) => k.setMatrixAt(i, m.makeTranslation(x, 0, z).multiply(o.matrixWorld))); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; decor.add(k); }); }
let cotes; const traits = [], enPlanche = () => etat.mode === 'planche';
{ const aretes = new Map(), liste = []; [...RANGS, personne].forEach(g => g.traverse(o => o.isMesh && liste.push(o)));
  liste.forEach(o => { if (o.userData.sansTrait) return; let k;
    if (o.userData.lisse) k = new THREE.Mesh(o.geometry, contour);
    else { if (!aretes.has(o.geometry)) aretes.set(o.geometry, new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(o.geometry, 30))); k = new LineSegments2(aretes.get(o.geometry), encre); }
    k.userData.trait = true; o.add(k); traits.push(k); }); }
function habiller() {
  const p = enPlanche(), profil = etat.vue === 'profil';
  [...RANGS, personne].forEach(g => g.traverse(o => { if (o.userData.trait || !o.isMesh) return; o.userData.m ??= o.material; o.material = p ? (o.name === 'cellules' ? T.materiaux.encre : papier) : o.userData.m; }));
  traits.forEach(o => { o.visible = p; }); D.activer(!p); cotes.visible = p; soleil.castShadow = !p;
  RANGS[1].visible = !p || profil; RANGS[2].visible = !p;
  personne.visible = !p || profil; personne.position.set(p ? 0 : 3.2, 0, -(COTES.profondeur * Math.cos(COTES.inclinaison * Math.PI / 180) + COTES.espace) / 2); personne.rotation.y = p ? Math.PI / 2 : .5;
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
  const C = COTES, G = {}, a = C.inclinaison * Math.PI / 180, cs = Math.cos(a), L = C.longueur / 2, P = C.profondeur, haut = bordHaut(C), zb = P * cs / 2, zh = -zb;
  for (const v of ['ensemble', 'table', 'profil', 'structure']) { G[v] = new THREE.Group(); G[v].userData.vue = v; cotes.add(G[v]); }
  // cotes dans le plan des modules
  for (const v of ['table', 'ensemble']) {
    const N = new THREE.Group(); N.position.copy(T.plan.position); N.rotation.copy(T.plan.rotation); G[v].add(N);
    const o = { parent: N, vues: [v] };
    coter(V(-L, 0, -P - .55), V(L, 0, -P - .55), `${fr(C.longueur)} m`, { ...o, rappel: [V(-L, 0, -P), V(-L, 0, -P - .75), V(L, 0, -P), V(L, 0, -P - .75)] });
    coter(V(L + .5, 0, 0), V(L + .5, 0, -P), `${fr(P)} m`, { ...o, rappel: [V(L, 0, 0), V(L + .7, 0, 0), V(L, 0, -P), V(L + .7, 0, -P)] });
    if (v === 'table') {
      const w = C.moduleLargeur, h = C.moduleHauteur;
      coter(V(-L, 0, .45), V(-L + w, 0, .45), `${fr(w, 2)} m`, { ...o, rappel: [V(-L, 0, 0), V(-L, 0, .65), V(-L + w, 0, 0), V(-L + w, 0, .65)] });
      coter(V(-L - .45, 0, 0), V(-L - .45, 0, -h), `${fr(h, 2)} m`, { ...o, rappel: [V(-L, 0, 0), V(-L - .65, 0, 0), V(-L, 0, -h), V(-L - .65, 0, -h)] });
    }
  }
  // profil, dans un plan devant les tables
  const x = L + .3, o = { parent: G.profil, vues: ['profil'] }, zs = zh - C.espace;
  coter(V(x, 0, zb + .5), V(x, C.bordBas, zb + .5), `${C.bordBas.toFixed(2).replace('.', ',')} m`, { ...o, rappel: [V(x, C.bordBas, zb), V(x, C.bordBas, zb + .65)] });
  coter(V(x, 0, zh - .3), V(x, haut, zh - .3), `${fr(haut, 2)} m`, { ...o, t: .6, rappel: [V(x, haut, zh), V(x, haut, zh - .45)] });
  coter(V(x, -.95, zh), V(x, -.95, zs), `${fr(C.espace)} m`, { ...o, rappel: [V(x, haut, zh), V(x, -1.1, zh), V(x, C.bordBas, zs), V(x, -1.1, zs)] });
  coter(V(x, -1.45, zb), V(x, -1.45, zb - pas(C)), `pas ≈ ${fr(pas(C))} m`, { ...o, est: true, rappel: [V(x, C.bordBas, zb), V(x, -1.6, zb), V(x, -1.1, zs), V(x, -1.6, zs)] });
  const arc = [], R = 1.7, pt = t => V(x, C.bordBas + R * Math.sin(t), zb - R * Math.cos(t)); for (let i = 0; i < 12; i++) arc.push(pt(a * i / 12), pt(a * (i + 1) / 12));
  segs([...arc, V(x, C.bordBas, zb), V(x, C.bordBas, zb - 2.1)], rouge, G.profil);
  const el = document.createElement('b'); el.textContent = `${C.inclinaison}°`; $('cotes').append(el); etiquettes.push({ el, p: V(x, C.bordBas + .3, zb - 2.1), vues: ['profil'], parent: G.profil });
  segs([V(x, 0, zb + 1), V(x, 0, zs - P * cs - .6)], new LineMaterial({ color: ENCRE, linewidth: 2 }), G.profil);
  // structure, vue de dos
  const xs = -C.entraxe * (C.portiques - 1) / 2 - .058, zr = zh - .1;
  coter(V(xs, -.95, zr), V(xs + C.entraxe, -.95, zr), `≈ ${fr(C.entraxe)} m`, { est: true, parent: G.structure, vues: ['structure'], rappel: [V(xs, -.5, zr), V(xs, -1.1, zr), V(xs + C.entraxe, -.5, zr), V(xs + C.entraxe, -1.1, zr)] });
  segs([V(-L - .6, 0, zr), V(L + .6, 0, zr)], new LineMaterial({ color: ENCRE, linewidth: 2 }), G.structure);
  voirCotes();
}
function voirCotes() { cotes.children.forEach(g => { g.visible = g.userData.vue === etat.vue; }); }

// --- Caméra
const N20 = COTES.inclinaison * Math.PI / 180, MI = (COTES.bordBas + bordHaut(COTES)) / 2, PAS = pas(COTES);
const VUES = {
  ile: { ensemble: { cible: [-1.5, 1, -1], dir: [.75, .26, 1], l: 11.5, h: 6.5 }, table: { cible: [0, MI, 0], dir: [0, Math.cos(N20), Math.sin(N20)], l: 8.6, h: 3.4 }, profil: { cible: [0, 1.2, -1], dir: [1, .12, .1], l: 11, h: 4 }, structure: { cible: [5.2, 1.25, -.2], dir: [.75, -.06, -1], l: 3.6, h: 1.9 } },
  planche: { ensemble: { cible: [0, 1.4, 0], dir: [.45, .5, 1], l: 10, h: 4.4 }, table: { cible: [0, MI, 0], dir: [0, Math.cos(N20), Math.sin(N20)], l: 9.2, h: 3.5 }, profil: { cible: [0, .5, -PAS / 2], dir: [1, 0, 0], l: 7.4, h: 2.7 }, structure: { cible: [0, .8, 0], dir: [0, 0, -1], l: 8.6, h: 2.4 } },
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
function proj() { const d = camera.position.distanceTo(orbite.target); camera.near = Math.max(.1, d * .02); camera.far = enPlanche() ? d * 3 + 150 : 5200; camera.updateProjectionMatrix(); }
function taille() { const w = innerWidth, h = innerHeight; rendu.setPixelRatio(Math.min(devicePixelRatio, 2)); rendu.setSize(w, h, false); camera.aspect = w / h; res.set(w, h); cadrer(true); }
addEventListener('resize', taille);

function appliquer(quoi) {
  document.body.classList.toggle('planche', enPlanche());
  habiller(); voirCotes(); eclairer(); if (quoi !== 'saison') cadrer(false);
}

const tmp = V(0, 0, 0);
function image(dt) {
  if (trajet) { trajet.t = Math.min(1, trajet.t + dt / .9); const k = 1 - (1 - trajet.t) ** 3; camera.position.lerpVectors(trajet.pos, trajet.but.pos, k); orbite.target.lerpVectors(trajet.cible, trajet.but.cible, k); if (trajet.t === 1) trajet = null; }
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
construireCotes(); habiller(); eclairer(); taille(); $('etat').remove();
let avant = 0; rendu.setAnimationLoop(t => { const dt = Math.min(.05, (t - avant) / 1000); avant = t; image(dt); });
window.atelier = { etat, appliquer, image, THREE, T, RANGS, soleilA, ombre, rendu, scene, camera };
