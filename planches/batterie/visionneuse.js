import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { creerBatterie, COTES, ENERGIE, PUISSANCE, BESOIN, NOMBRE } from './batterie.js';

import { creerDecor, creerPersonne, creerCloture, patiner, boite } from '../commun/decor.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const fr = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const etat = { mode: 'ile', vue: 'ensemble', portes: 'ouvertes', charge: .6 };
const CHOIX = {
  mode: [['ile', 'Sur l’île'], ['planche', 'Planche cotée']],
  vue: [['ensemble', 'Ensemble'], ['face', 'Face'], ['profil', 'Côté'], ['parc', 'Parc complet']],
  portes: [['fermees', 'Fermées'], ['ouvertes', 'Ouvertes']],
};
for (const [nom, liste] of Object.entries(CHOIX)) {
  $(nom).querySelector('.choix').innerHTML = liste.map(([v, t]) => `<label><input type="radio" name="${nom}" id="${nom}-${v}" value="${v}" ${etat[nom] === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  $(nom).addEventListener('change', e => { etat[nom] = e.target.value; appliquer(nom); });
}
$('charge').addEventListener('input', () => { etat.charge = +$('charge').value / 100; direCharge(); });
function direCharge() {
  $('lcharge').textContent = `Charge ${Math.round(etat.charge * 100)} % : ${fr(etat.charge * ENERGIE)} MWh, soit ${fr(etat.charge * ENERGIE / PUISSANCE)} h à ${fr(PUISSANCE)} MW`;
  T.charger(etat.charge);
}

// --- Rendu
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.shadowMap.enabled = true; rendu.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), orbite = new OrbitControls(camera, canvas);
orbite.enableDamping = true; orbite.maxPolarAngle = Math.PI * .56; orbite.minDistance = 1; orbite.listenToKeyEvents(canvas);
const ciel = new THREE.HemisphereLight(0xf2f9fb, 0xd2dccf, 1.9); scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xfff8ea, 2.0); soleil.position.set(10, 30, 24); soleil.castShadow = true;
soleil.shadow.mapSize.set(4096, 4096); soleil.shadow.bias = -.0003; soleil.shadow.normalBias = .02;
Object.assign(soleil.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 5, far: 120 });
scene.add(soleil, soleil.target);

// --- Décor : plateforme gravillonnée, conteneurs du parc à l'arrière, transformateurs, clôture, campagne
const ZP = -32, PAR = 19, DX = COTES.largeur + 3, DZ = COTES.longueur + 5, ligne = (x0, z0, x1, z1, t) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5); return [...Array(n + 1)].map((_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, t]); };
const D = creerDecor({ rendu, scene, soleil, hemi: ciel, plat: 105, cote: 430, collines: 18, direction: V(.3, .62, .6), nu: (x, z) => (Math.abs(x) < 63.5 && z < 7.5 && z > -57) || (Math.abs(x - 24) < 2.4 && z > 0),
  haies: [...ligne(-72, -63, 72, -63, 2.6), ...ligne(-72, -63, -72, 12, 2.4), ...ligne(72, -63, 72, 12, 2.4)], arbres: [[-55, -70, 11], [-38, -72, 9], [-20, -69, 12], [2, -73, 10], [19, -70, 12], [41, -72, 9], [58, -69, 11], [-80, -40, 12], [80, -30, 10]],
  bois: (x, z) => z > 0 && z < 130 && Math.abs(x) < 110 ? 0 : .8, rBois: [88, 380], nBois: 320, herbe: { rayon: 34, haut: .16, n: 36000, z: 14 },
  sol: `float pl=bx(p,vec4(0.,-25.,62.,31.)),ro=abs(p.x-24.)-2.1;pl=min(pl,max(ro,-p.y))+irr(p)*.35;c=mix(gravier(p)*1.12,c,smoothstep(-.05,.2,pl));
    vec2 g=vec2(p.x-${DX.toFixed(3)}*clamp(floor(p.x/${DX.toFixed(3)}+.5),-9.,9.),p.y+32.-${DZ.toFixed(3)}*clamp(floor((p.y+32.)/${DZ.toFixed(3)}+.5),-1.,1.));
    c*=mix(.42,1.,smoothstep(-.35,.9,bx(g,vec4(0.,0.,1.22,3.03))));` }), decor = D.groupe;
{ const pose = (g, m) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; decor.add(k); }, vert = patiner(new THREE.MeshStandardMaterial({ color: 0x5f7a69, roughness: .7 }), .12, 1, .5), gris = patiner(new THREE.MeshStandardMaterial({ color: 0x8d979a, roughness: .6, metalness: .2 }), .1, 2), beton = patiner(new THREE.MeshStandardMaterial({ color: 0xaaa89f, roughness: 1 }), .2, 2), inox = new THREE.MeshStandardMaterial({ color: 0x59656a, roughness: .5, metalness: .5 });
  decor.add(creerCloture([[-65, 7], [-65, -58], [65, -58], [65, 7]], D.h, 2.4));
  // postes de transformation en bout de rangée, mâts d'éclairage
  for (const x of [-57, 57]) for (const z of [-43, -32, -21]) { pose(boite(x - 1.6, x + 1.6, -.1, .2, z - 3, z + 3), beton); pose(boite(x - 1.2, x + 1.2, .2, 2.5, z - 2.7, z - .3), vert); pose(boite(x - 1.3, x + 1.3, 2.5, 2.62, z - 2.8, z - .2), gris); pose(boite(x - .8, x + .8, .2, 1.9, z + .3, z + 2.3), gris); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) pose(boite(x + s * 1.05 - .2, x + s * 1.05 + .2, .4, 1.7, z + .45 + i * .2, z + .49 + i * .2), gris); }
  for (const [x, z] of [[-34, -13], [34, -13], [-30, -51.5], [30, -51.5]]) { pose(new THREE.CylinderGeometry(.06, .1, 8, 12).translate(x, 4, z), inox); pose(boite(x - .5, x + .5, 8, 8.08, z - .12, z + .12), inox); } }

// repère d'échelle : une personne de 1,75 m
const personne = creerPersonne({ chantier: true }); scene.add(personne); personne.position.set(-3.9, 0, 2.4); personne.rotation.y = 2.2;

// --- Habillage « planche » : aplats blancs, silhouette à l'encre
const res = new THREE.Vector2(), ENCRE = 0x1b2a6b;
const papier = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const encre = new LineMaterial({ color: ENCRE, linewidth: 1.2 });
const contour = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { res: { value: res }, c: { value: new THREE.Color(ENCRE) } },
  vertexShader: 'uniform vec2 res;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*vec4(normalize(normalMatrix*normal),0.);vec2 d=q.xy*res;float l=length(d);if(l>1e-5)gl_Position.xy+=d/l*2.8/res*gl_Position.w;}',
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
});
const T = creerBatterie(); for (const [n, f, g, pied] of [['blanc', .05, 1.2, .7], ['cadre', .08, 2, .5], ['beton', .25, 3], ['pack', .12, 4], ['rail', .12, 4]]) patiner(T.materiaux?.[n] ?? new THREE.MeshBasicMaterial(), f, g, pied); scene.add(T.groupe);
// parc complet : un modèle simplifié, répété par instances sur trois rangées
const parc = new THREE.Group(), R = creerBatterie({ detail: false }); scene.add(parc); parc.position.z = ZP;
{ R.charger(1); R.groupe.updateMatrixWorld(true); const m = new THREE.Matrix4(), tour = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  R.groupe.traverse(o => { if (!o.isMesh || ['cuvette', 'poignee', 'coins'].includes(o.name)) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld), k = new THREE.InstancedMesh(g, o.material, NOMBRE); k.name = o.name; k.castShadow = k.receiveShadow = true;
    for (let i = 0; i < NOMBRE; i++) k.setMatrixAt(i, m.makeTranslation((i % PAR - (PAR - 1) / 2) * DX, 0, ((i / PAR | 0) - 1) * DZ).multiply(tour)); k.frustumCulled = false; parc.add(k); }); }
let cotes; const traits = [], enPlanche = () => etat.mode === 'planche', enParc = () => etat.vue === 'parc';
{ const liste = []; [T.groupe, personne].forEach(g => g.traverse(o => o.isMesh && liste.push(o)));
  liste.forEach(o => { if (o.userData.sansTrait) return; const k = o.userData.lisse ? new THREE.Mesh(o.geometry, contour) : new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(o.geometry, 30)), encre); k.userData.trait = true; o.add(k); traits.push(k); }); }
const aplats = Object.fromEntries(Object.entries({ packs: 0xd5d9e2, connecteurs: 0xee7a22, refroidissement: 0x2f7fc1, plots: 0xd5d9e2, fonds: 0x8d95b5, cuvette: 0x8d95b5, voyant: 0xffffff }).map(([k, c]) => [k, Object.assign(papier.clone(), { color: new THREE.Color(c) })]));
let ouverture = 1;
function habiller() {
  const p = enPlanche(), loin = enParc();
  [T.groupe, personne].forEach(g => g.traverse(o => { if (o.userData.trait || !o.isMesh) return; o.userData.m ??= o.material; o.material = p ? aplats[o.name] ?? papier : o.userData.m; }));
  traits.forEach(o => { o.visible = p; }); D.activer(!p); cotes.visible = p; soleil.castShadow = !p;
  T.groupe.visible = !loin; parc.visible = !p; personne.visible = !p; personne.position.set(loin ? -53 : -3.9, 0, loin ? ZP + 21 : 2.4);
  const c = soleil.shadow.camera, q = loin ? 68 : 14; soleil.target.position.z = loin ? ZP : 0; if (c.right !== q) { Object.assign(c, { left: -q, right: q, top: q, bottom: -q, far: loin ? 260 : 120 }); c.updateProjectionMatrix(); soleil.position.copy(D.direction).multiplyScalar(loin ? 120 : 45); soleil.position.z += loin ? ZP : 0; soleil.shadow.normalBias = loin ? .15 : .02; }
  $('sous').textContent = loin ? `${NOMBRE} conteneurs pour ${BESOIN} MWh, la variante avec batterie du simulateur Mauges` : '5 MWh, 48 packs, 20 pieds de long';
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
  const C = COTES, G = {}, L = C.longueur / 2, P = C.largeur / 2, b = C.plot, H = b + C.hauteur, sol = new LineMaterial({ color: ENCRE, linewidth: 2 }), est = true;
  for (const v of ['ensemble', 'face', 'profil', 'parc']) { G[v] = new THREE.Group(); G[v].userData.vue = v; cotes.add(G[v]); }
  { const z = P + 1, o = { parent: G.face, vues: ['face'] };
    coter(V(-L, H + .4, z), V(L, H + .4, z), `${fr(C.longueur, 3)} m`, { ...o, rappel: [V(-L, H, z), V(-L, H + .5, z), V(L, H, z), V(L, H + .5, z)] });
    coter(V(-L - .95, b, z), V(-L - .95, H, z), `${fr(C.hauteur, 3)} m`, { ...o, rappel: [V(-L, b, z), V(-L - 1.05, b, z), V(-L, H, z), V(-L - 1.05, H, z)] });
    coter(V(L - C.local, -.3, z), V(L, -.3, z), `≈ ${fr(C.local)} m`, { ...o, est, rappel: [V(L - C.local, b, z), V(L - C.local, -.4, z), V(L, b, z), V(L, -.4, z)] });
    coter(V(T.X(0) - C.pasColonne / 2, -.3, z), V(T.X(0) + C.pasColonne / 2, -.3, z), `≈ ${fr(C.pasColonne, 2)} m`, { ...o, est, rappel: [V(T.X(0) - C.pasColonne / 2, b, z), V(T.X(0) - C.pasColonne / 2, -.4, z), V(T.X(0) + C.pasColonne / 2, b, z), V(T.X(0) + C.pasColonne / 2, -.4, z)] });
    segs([V(-L - 1.2, 0, z), V(L + .7, 0, z)], sol, G.face); }
  { const x = L + .3, o = { parent: G.profil, vues: ['profil'] };
    coter(V(x, H + .4, P), V(x, H + .4, -P), `${fr(C.largeur, 3)} m`, { ...o, rappel: [V(x, H, P), V(x, H + .5, P), V(x, H, -P), V(x, H + .5, -P)] });
    coter(V(x, b, -P - .5), V(x, H, -P - .5), `${fr(C.hauteur, 3)} m`, { ...o, rappel: [V(x, b, -P), V(x, b, -P - .6), V(x, H, -P), V(x, H, -P - .6)] });
    segs([V(x, 0, P + 1.3), V(x, 0, -P - 1)], sol, G.profil); }
  { const o = { parent: G.ensemble, vues: ['ensemble'] }, y = b;
    coter(V(-L, y, P + 1.15), V(L, y, P + 1.15), `${fr(C.longueur, 3)} m`, { ...o, rappel: [V(-L, y, P), V(-L, y, P + 1.25), V(L, y, P), V(L, y, P + 1.25)] });
    coter(V(L + .5, y, P), V(L + .5, y, -P), `${fr(C.largeur, 3)} m`, { ...o, rappel: [V(L, y, P), V(L + .6, y, P), V(L, y, -P), V(L + .6, y, -P)] });
    coter(V(L + .4, b, -P), V(L + .4, H, -P), `${fr(C.hauteur, 3)} m`, { ...o, rappel: [V(L, H, -P), V(L + .5, H, -P)] }); }
  voirCotes();
}
function voirCotes() { cotes.children.forEach(g => { g.visible = g.userData.vue === etat.vue; }); }

// --- Caméra
const VUES = {
  ile: { ensemble: { cible: [.1, 1.5, .3], dir: [.62, .2, 1], l: 5.2, h: 2.9 }, face: { cible: [0, 1.6, 0], dir: [0, .05, 1], l: 4.2, h: 2 }, profil: { cible: [0, 1.6, .2], dir: [1, .15, .25], l: 3.2, h: 2 }, parc: { cible: [0, 0, -32], dir: [.45, .3, 1], l: 58, h: 27 } },
  planche: { ensemble: { cible: [.1, 1.5, .3], dir: [.62, .4, 1], l: 5.2, h: 2.9 }, face: { cible: [-.2, 1.6, 0], dir: [0, 0, 1], l: 4.6, h: 2.1 }, profil: { cible: [0, 1.6, 0], dir: [1, 0, 0], l: 3.2, h: 2.1 } },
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
  // la planche décrit un conteneur, pas le parc
  if (enPlanche() && enParc()) { if (quoi === 'mode') { etat.vue = 'ensemble'; $('vue-ensemble').checked = true; } else { etat.mode = 'ile'; $('mode-ile').checked = true; } }
  document.body.classList.toggle('planche', enPlanche()); $('portes').hidden = $('air').hidden = enParc();
  habiller(); voirCotes(); if (quoi !== 'portes') cadrer(false);
}

const tmp = V(0, 0, 0);
function image(dt) {
  if (trajet) { trajet.t = Math.min(1, trajet.t + dt / .9); const k = 1 - (1 - trajet.t) ** 3; camera.position.lerpVectors(trajet.pos, trajet.but.pos, k); orbite.target.lerpVectors(trajet.cible, trajet.but.cible, k); if (trajet.t === 1) trajet = null; }
  ouverture = calme.matches ? +(etat.portes === 'ouvertes') : THREE.MathUtils.damp(ouverture, +(etat.portes === 'ouvertes'), 5, dt); T.ouvrir(ouverture); if (!calme.matches) T.helices.forEach(h => { h.rotation.y -= dt * 6; });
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
construireCotes(); habiller(); direCharge(); taille(); $('etat').remove();
let avant = 0; rendu.setAnimationLoop(t => { const dt = Math.min(.05, (t - avant) / 1000); avant = t; image(dt); });
window.atelier = { etat, appliquer, image, THREE, T, parc, NOMBRE, rendu, scene, camera };
