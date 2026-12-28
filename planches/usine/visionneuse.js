import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { creerUsine, COTES, LIEUX, COMPRESSEURS } from './usine.js';
import { creerPresse, creerCompresseur, MACHINES } from './pieces.js';
import { MESURE, SANS, TRAVAUX, AJOUT } from './deuxans.js';
import { creerDecor, creerPersonne, patiner } from '../commun/decor.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const fr = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const etat = { mode: 'ile', vue: 'ensemble', mois: 23, joue: false };
const CHOIX = {
  mode: [['ile', 'Sur l’île'], ['annees', 'Deux années'], ['planche', 'Planche cotée']],
  vue: [['ensemble', 'Usine'], ['presse', 'Presse'], ['air', 'Air comprimé'], ['palettiseur', 'Palettiseur']],
};
for (const [nom, liste] of Object.entries(CHOIX)) {
  $(nom).querySelector('.choix').innerHTML = liste.map(([v, t]) => `<label><input type="radio" name="${nom}" id="${nom}-${v}" value="${v}" ${etat[nom] === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  $(nom).addEventListener('change', e => { etat[nom] = e.target.value; appliquer(nom); });
}
const enPlanche = () => etat.mode === 'planche', enAnnees = () => etat.mode === 'annees';

// --- Rendu
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.shadowMap.enabled = true; rendu.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), orbite = new OrbitControls(camera, canvas);
orbite.enableDamping = true; orbite.maxPolarAngle = Math.PI * .49; orbite.listenToKeyEvents(canvas);
const ciel = new THREE.HemisphereLight(0xf2f9fb, 0xd2dccf, 1.9); scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xfff8ea, 2.0); soleil.position.set(30, 44, 38); soleil.castShadow = true;
soleil.shadow.mapSize.set(4096, 4096); soleil.shadow.bias = -.0003; soleil.shadow.normalBias = .02;
Object.assign(soleil.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26, near: 5, far: 150 });
scene.add(soleil, soleil.target);


// --- Décor : une cour devant les quais, une route, des arbres autour
const dans = (x, z, a, b, c, d) => x > a && x < b && z > c && z < d;
const rangee = (x0, z0, x1, z1, t, pas = .9) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / pas); return [...Array(n + 1)].map((_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, t]); };
const D = creerDecor({ rendu, scene, soleil, hemi: ciel, plat: 56, cote: 380, collines: 13, direction: V(.42, .72, .5),
  sol: `float co=min(bx(p,vec4(0.,20.,22.,7.5)),bx(p,vec4(22.,-3.,4.4,16.)))+irr(p)*.1;vec3 bi=vec3(.135,.135,.14)*(.75+.3*dt(p*.8)+.25*dt(p*3.3));float ro=abs(p.y-32.)-3.2+irr(p)*.12;float ac=bx(p,vec4(-10.,28.,3.4,2.))+irr(p)*.1;
    c=mix(bi,c,smoothstep(-.05,.1,min(ro,ac)));c=mix(beton(p)*.86,c,smoothstep(-.05,.1,co));c*=mix(.4,1.,smoothstep(-.1,1.8,bx(p,vec4(0.,0.,18.3,12.3))));`,
  nu: (x, z) => dans(x, z, -22.4, 26.8, -19.4, 28) || dans(x, z, -13.8, -6.2, 25, 30) || (z > 28.5 && z < 35.6),
  haies: [...rangee(-24, -14, -24, 26, 1.7, .8), ...rangee(-3, 29.6, 24, 29.6, .9, .6), ...rangee(-20, -21, 26, -21, 1.8)],
  arbres: [[-28, 12, 9], [-29, -2, 11], [-27, -15, 10], [30, 8, 9], [31, -8, 12], [29, 22, 8], [8, -26, 12], [-9, -27, 11], [22, -26, 13], [-20, -25, 10], [38, 2, 13, 'peuplier'], [39, 7, 14, 'peuplier'], [38.5, 12, 12, 'peuplier']],
  bois: (x, z) => z > 0 && Math.abs(x) < 80 && z < 90 ? 0 : .8, rBois: [60, 320], nBois: 300, herbe: { rayon: 46, haut: .1, n: 60000 } });
D.groupe.position.y = -.06;

// --- L'usine, et les deux machines isolées pour la planche
const T = creerUsine(); scene.add(T.groupe);
for (const [n, f, g] of [['dalle', .16, .5], ['brique', .3, 5], ['bardage', .05, .7], ['toit', .12, .8], ['bois', .3, 5], ['sac', .12, 6], ['tole', .08, 1.5], ['cloison', .05, 1], ['fonte', .1, 2]]) patiner(T.materiaux[n], f, g);
const seuls = { presse: creerPresse(), air: creerCompresseur() }; for (const [k, g] of Object.entries(seuls)) { g.name = 'seul-' + k; scene.add(g); }
const poser = (x, z, r, haut) => { const p = creerPersonne({ chantier: !haut, haut }); p.position.set(x, 0, z); p.rotation.y = r; scene.add(p); return p; };
const personnes = [poser(-1.7, 1.5, 2.2), poser(-5.2, .9, -2.4), poser(12.2, 6.7, Math.PI, 0x39566b)], manuels = [poser(-11.2, .2, -2.2), poser(-13.2, -.1, 1.7)];

// --- Deux états : avant et après les travaux, puis le palettiseur en plus
const VIEUX = 0x7a6a58, NEUF = { moteur: 0x1f6f9f, neuf: 0x2b7f8f }, moisVu = () => enAnnees() ? etat.mois : 23;
const presseNeuve = T.materiaux.moteur.clone(); T.presse.traverse(o => { if (o.name === 'p-moteurs') o.material = presseNeuve; });
function equiper() { const m = moisVu(), fait = m >= TRAVAUX, plus = m >= AJOUT; presseNeuve.color.set(fait ? NEUF.moteur : VIEUX); T.materiaux.neuf.color.set(fait ? NEUF.neuf : VIEUX); T.palettiseur.visible = plus; T.manuel.visible = !plus; manuels.forEach(p => { p.visible = !plus && !enPlanche(); }); }

// --- Sacs sur le convoyeur, robot
const sacs = new THREE.InstancedMesh(T.sac(), T.materiaux.sac, 7); sacs.frustumCulled = false; sacs.castShadow = true; scene.add(sacs);
const mat = new THREE.Matrix4(), quat = new THREE.Quaternion(), droit = new THREE.Quaternion(), pt = V(0, 0, 0), ech = V(1, 1, 1), lisse = THREE.MathUtils.smoothstep;
/** Pose du robot : cap, épaule et coude pour que la pince soit à la distance r et à la hauteur y. */
function viser(cap, r, y) { const a = 1.25, h = y + .33 - 1.1, d = Math.min(2.48, Math.hypot(r, h)), e = Math.atan2(h, r) + Math.acos(d / 2 / a), k = Math.PI - 2 * Math.asin(d / 2 / a); const R = T.robot; R.tour.rotation.y = cap; R.bras.rotation.z = e - Math.PI / 2; R.avant.rotation.z = Math.PI / 2 - k; R.pince.rotation.z = -(e - k); }
let temps = 0;
function produire(dt) {
  temps += dt * (enAnnees() ? .35 + .65 * MESURE[etat.mois] / 200 : 1); const plus = T.palettiseur.visible, fin = plus ? -12.4 : -10.9, pas = 1.1, t = calme.matches ? .4 : temps * .28 % 1;
  for (let i = 0; i < 7; i++) { const x = -7.1 - (i + t) * pas, vu = x > fin; sacs.setMatrixAt(i, mat.compose(pt.set(x, .71, LIEUX.presse[1]), droit, ech.setScalar(vu ? 1 : 0))); } sacs.instanceMatrix.needsUpdate = true;
  // un cycle sur deux temps du convoyeur : prise, transport, dépose, retour
  if (plus) { const c = calme.matches ? .35 : temps * .14 % 1, aller = lisse(c, .14, .42) - lisse(c, .62, .94), bas = 1 - lisse(c, .08, .16) + lisse(c, .92, 1) + lisse(c, .42, .5) - lisse(c, .56, .64), prise = 1.25, r = THREE.MathUtils.lerp(1.5, 1.75, aller); viser(-aller * Math.PI / 2, r, THREE.MathUtils.lerp(1.55, aller > .5 ? .85 : prise - .3, Math.min(1, bas))); T.robot.sac.visible = c > .03 && c < .54; }
}

// --- Repères et pile d'énergie : une brique pour 10 MWh
const REPERES = [[1.07, 1.1, -1, TRAVAUX], [11.24, 1.3, -10.2, TRAVAUX], [13.84, 1.3, -10.2, TRAVAUX], [-13.9, 1.6, -1, AJOUT]];
const anneaux = new THREE.InstancedMesh(new THREE.RingGeometry(.84, 1, 56), new THREE.MeshBasicMaterial({ color: 0xff5a1f, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: .95 }), REPERES.length); anneaux.renderOrder = 6; anneaux.frustumCulled = false; scene.add(anneaux);
const PILE = [15.2, 15.4], MWH = 10, HB = .34, brique = new THREE.BoxGeometry(2.6, HB - .1, 2.6), pleines = new THREE.InstancedMesh(brique, new THREE.MeshStandardMaterial({ color: 0x2a78d6, emissive: 0x2a78d6, emissiveIntensity: .12, roughness: .5 }), 24), vides = new THREE.InstancedMesh(brique, new THREE.MeshStandardMaterial({ color: 0xf08a1c, emissive: 0xe07a00, emissiveIntensity: .2, transparent: true, opacity: .85, roughness: .5 }), 24), socle = new THREE.Mesh(new THREE.BoxGeometry(3.2, .12, 3.2).translate(PILE[0], .02, PILE[1]), T.materiaux.socle); socle.receiveShadow = true;
for (const k of [pleines, vides]) { k.frustumCulled = false; k.castShadow = true; scene.add(k); } scene.add(socle);
let mesureVue = MESURE[23], sansVu = SANS[23], avance = 0;
const empiler = (k, a, b) => { let n = 0; if (b - a > .05) for (let i = Math.floor(a / MWH); i * MWH < b - .01 && n < 24; i++) { const y0 = Math.max(a, i * MWH), y1 = Math.min(b, (i + 1) * MWH), f = (y1 - y0) / MWH; k.setMatrixAt(n++, mat.compose(pt.set(PILE[0], .1 + (y0 + y1) / 2 / MWH * HB, PILE[1]), droit, ech.set(1, f, 1))); } ech.set(1, 1, 1); k.count = n; k.instanceMatrix.needsUpdate = true; };
function animer(dt) {
  const an = enAnnees(), loin = etat.vue === 'ensemble'; if (!enPlanche()) produire(dt); sacs.visible = !enPlanche();
  if (an && etat.joue) { avance += dt / 1.5; if (avance >= 1) { avance = 0; if (etat.mois === 23) jouer(false); else { etat.mois++; direMois(); } } }
  const m = etat.mois, k = Math.min(1, dt * 6); mesureVue += (MESURE[m] - mesureVue) * k; sansVu += ((SANS[m] ?? MESURE[m]) - sansVu) * k;
  pleines.visible = vides.visible = socle.visible = an && loin; if (an && loin) { empiler(pleines, 0, mesureVue); empiler(vides, mesureVue, sansVu); }
  anneaux.visible = an && loin; if (anneaux.visible) { REPERES.forEach(([x, y, z, quand], i) => { const vu = quand === TRAVAUX ? m >= TRAVAUX && m < TRAVAUX + 3 : m >= AJOUT; anneaux.setMatrixAt(i, mat.compose(pt.set(x, y, z), camera.quaternion, ech.setScalar(vu ? (quand === AJOUT ? 2.7 : 1.6) * (1 + (calme.matches ? 0 : .05 * Math.sin(temps * 4))) : 0))); }); ech.set(1, 1, 1); anneaux.instanceMatrix.needsUpdate = true; }
}
// --- Panneau des deux années
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const NOTES = [[0, 6, 'Année de référence : le modèle apprend comment la consommation suit la production et la météo.'], [7, 7, 'L’usine ferme trois semaines en août : la consommation chute, et ce n’est pas une économie.'], [8, 11, 'Année de référence : le modèle apprend comment la consommation suit la production et la météo.'], [12, 14, 'Travaux : moteurs de la presse et compresseurs remplacés.'], [15, 18, 'L’économie est l’écart entre la mesure et l’estimation sans les travaux.'], [19, 19, 'Nouvelle fermeture d’août. Le modèle le sait, et l’économie du mois reste petite.'], [20, 22, 'Un palettiseur s’ajoute : environ 400 kWh par jour ouvré, que l’on compte aussi dans l’estimation.'], [23, 23, 'Bilan : 269 MWh économisés, à 33 MWh près. Sans compter le palettiseur, on aurait annoncé 231 MWh.']];
{ const y = v => (48 - v / 240 * 45).toFixed(1), pts = l => l.map((v, i) => v === null ? null : i + ',' + y(v)).filter(Boolean).join(' '), S = SANS.map((v, i) => v === null ? null : [i, v]).filter(Boolean);
  $('graphe').firstElementChild.innerHTML = `<polygon fill="#e07a00" opacity=".22" points="${pts(SANS)} ${S.map(([i]) => i + ',' + y(MESURE[i])).reverse().join(' ')}"/><line x1="11.5" x2="11.5" y1="0" y2="50" stroke="#8796a0" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/><polyline fill="none" stroke="#2a78d6" stroke-width="2" vector-effect="non-scaling-stroke" points="${pts(MESURE)}"/><polyline fill="none" stroke="#b35c00" stroke-width="2" stroke-dasharray="5 3" vector-effect="non-scaling-stroke" points="${pts(SANS)}"/><line id="trait" y1="0" y2="50" stroke="#10262e" stroke-width="2" vector-effect="non-scaling-stroke"/>`; }
function direMois() {
  const m = etat.mois, s = SANS[m]; let cumul = 0; for (let i = TRAVAUX; i <= m; i++) cumul += SANS[i] - MESURE[i];
  $('instant').textContent = `${MOIS[m % 12]} ${m < 12 ? 2024 : 2025}`; $('mesure').textContent = `${fr(MESURE[m], 0)} MWh`; $('sans').textContent = s === null ? 'sans objet' : `${fr(s, 0)} MWh`; $('cumul').textContent = s === null ? '0 MWh' : `${fr(cumul, 0)} MWh`;
  $('curseur').value = m; $('curseur').setAttribute('aria-valuetext', $('instant').textContent); for (const a of ['x1', 'x2']) $('trait').setAttribute(a, m); $('note').textContent = NOTES.find(([a, b]) => m >= a && m <= b)[2]; equiper();
}
function jouer(oui) { etat.joue = oui; $('jouer').textContent = oui ? 'Pause' : 'Lecture'; }
$('jouer').addEventListener('click', () => { if (!etat.joue && etat.mois === 23) { etat.mois = 0; avance = 0; direMois(); } jouer(!etat.joue); }); $('curseur').addEventListener('input', e => { jouer(false); etat.mois = +e.target.value; direMois(); }); jouer(false); direMois();

// --- Habillage « planche » : aplats, silhouette à l'encre
const res = new THREE.Vector2(), ENCRE = 0x1b2a6b;
const papier = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), encre = new LineMaterial({ color: ENCRE, linewidth: 1.1 }), encreFine = new LineMaterial({ color: ENCRE, linewidth: .7, transparent: true, opacity: .55 });
const contour = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { res: { value: res }, c: { value: new THREE.Color(ENCRE) } },
  vertexShader: 'uniform vec2 res;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*vec4(normalize(normalMatrix*normal),0.);vec2 d=q.xy*res;float l=length(d);if(l>1e-5)gl_Position.xy+=d/l*2.8/res*gl_Position.w;}',
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
});

const ROSE = 0xf4c3cb, BEIGE = 0xfbdcb8, PALE = 0xe3e8f1;
const TEINTES = { tranche: ENCRE, dalle: 0xf4f6f9, brique: 0xd5d9e2, mur: 0xffffff, toit: PALE, vitres: 0xd9eaf2, silos: PALE, cuve: PALE, plateforme: PALE, sacs: 0xf6ecd9, palettes: PALE, marquage: 0xe3e6ea, air: 0xc9d6ee, 'p-moteurs': ROSE, 'p-corps': ROSE, 'p-carter': ROSE, 'p-filiere': ROSE, 'p-socle': ROSE, 'c-capot': ROSE, 'c-socle': ROSE, 'c-ecran': 0x2c3a72, robot: BEIGE, 'robot-pied': BEIGE, cage: BEIGE, grille: 0xc9a77e, compteur: 0xd9eaf2 };
const aplats = Object.fromEntries(Object.entries(TEINTES).map(([k, c]) => [k, Object.assign(papier.clone(), { color: new THREE.Color(c) })]));
const FINS = new Set(['sacs', 'structure', 'tole', 'moteurs', 'noirs', 'armoires', 'cage', 'p-sortie', 'quais']);
const traits = [], groupes = [T.groupe, ...Object.values(seuls)]; let prete = false;
/** Les traits à l'encre ne sont calculés qu'à la première ouverture de la planche. */
function encrer() {
  if (prete) return; prete = true; const liste = []; groupes.forEach(g => g.traverse(o => { if (o.isMesh && !o.userData.sansTrait) liste.push(o); }));
  for (const o of liste) { const k = o.userData.lisse ? new THREE.Mesh(o.geometry, contour) : new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(o.geometry, 30)), FINS.has(o.name) ? encreFine : encre); k.userData.trait = true; o.add(k); traits.push(k); }
}
function habiller() {
  const p = enPlanche(); if (p) encrer(); const seul = p && seuls[etat.vue] ? etat.vue : null;
  groupes.forEach(g => g.traverse(o => { if (o.userData.trait || !o.isMesh) return; o.userData.m ??= o.material; o.material = p ? aplats[o.name] ?? papier : o.userData.m; if (o.userData.ile) o.visible = !p; if (o.userData.planche) o.visible = p; }));
  T.groupe.visible = !seul; for (const [k, g] of Object.entries(seuls)) g.visible = seul === k;
  traits.forEach(o => { o.visible = p; }); D.activer(!p); if (cotes) cotes.visible = p; soleil.castShadow = !p;
  personnes.forEach(q => { q.visible = !p; }); document.body.classList.toggle('planche', p); document.body.classList.toggle('annees', enAnnees()); equiper();
}
let cotes;

// --- Cotes
const rouge = new LineMaterial({ color: 0xe4002b, linewidth: 1.7 }), fin = new LineMaterial({ color: 0xe4002b, linewidth: .9, transparent: true, opacity: .6 });
const orange = new LineMaterial({ color: 0xe07a00, linewidth: 1.7, dashed: true, dashSize: .35, gapSize: .2 }), axe = new LineMaterial({ color: ENCRE, linewidth: 1, dashed: true, dashSize: .2, gapSize: .12 });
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
function noter(p, q, texte, { est = false, parent, vues }) {
  segs([p, q], est ? orange : rouge, parent); const el = document.createElement('b'); el.textContent = texte; if (est) el.className = 'est'; $('cotes').append(el); etiquettes.push({ el, p: q, vues, parent });
}
function construireCotes() {
  cotes = new THREE.Group(); scene.add(cotes); const C = COTES, X = C.longueur / 2, Z = C.largeur / 2, G = {}, est = true, etroit = innerWidth < 700, mm = v => fr(v * 1000) + ' mm';
  for (const [v] of CHOIX.vue) { G[v] = new THREE.Group(); G[v].userData.vue = v; cotes.add(G[v]); }
  { const o = { parent: G.ensemble, vues: ['ensemble'] }, z = Z + 3, x = X + 6.6, s = LIEUX.silos[1];
    coter(V(-X, 0, z), V(X, 0, z), `≈ ${C.longueur} m`, { ...o, est, t: .6, rappel: [V(-X, 0, Z), V(-X, 0, z + .6), V(X, 0, Z), V(X, 0, z + .6)] });
    coter(V(x, 0, Z), V(x, 0, -Z), `≈ ${C.largeur} m`, { ...o, est, t: .3, rappel: [V(X, 0, Z), V(x + .6, 0, Z), V(X, 0, -Z), V(x + .6, 0, -Z)] });
noter(V(6, C.haut, -10), V(6, C.haut + 2.2, -10), `faîtage, ≈ ${C.haut} m`, { ...o, est });
    noter(V(1.07, 1.3, -1), V(1.07, 5.2, 3), etroit ? 'presse' : 'presse, 2 x 75 kW', o); noter(V(12.5, 1.9, -10.2), V(12.5, 6.4, -8), etroit ? 'compresseurs' : 'compresseurs, 2 x 55 kW', o); noter(V(-13.9, 1.8, -1), V(-13.9, 5.6, 2), etroit ? 'palettiseur' : 'palettiseur, 24 kW', o);
    if (!etroit) { const e = { ...o, est }; noter(V(-6.6, 3.6, -1), V(-7.4, 6.6, -3), 'ensacheuse', e); noter(V(7, 4.6, -.4), V(6.4, 7.4, 1), 'mélangeuse', e); noter(V(12.6, 2.4, -.8), V(13.6, 4.6, 4), 'broyeur', e); noter(V(-2.8, 4, -1), V(-3, 7, -1), 'refroidisseur', e); noter(V(-15.4, 1.6, -11.6), V(-14.6, 4.6, -10), 'compteur général', e); noter(V(s[0], 10, s[1]), V(s[0] + 1, 12.4, s[1]), `silos, ≈ ${C.silo.h} m`, e); } }
  for (const [vue, dim, dz] of [['presse', MACHINES.presse, .22], ['air', MACHINES.compresseur, .22]]) { const { l, h, p } = dim, o = { parent: G[vue], vues: [vue] }, X = l / 2, Z = p / 2, d = dz;
    coter(V(-X, 0, Z + d), V(X, 0, Z + d), mm(l), { ...o, rappel: [V(-X, 0, Z), V(-X, 0, Z + d * 1.3), V(X, 0, Z), V(X, 0, Z + d * 1.3)] });
    coter(V(X + d, 0, Z), V(X + d, 0, -Z), mm(p), { ...o, rappel: [V(X, 0, Z), V(X + d * 1.3, 0, Z), V(X, 0, -Z), V(X + d * 1.3, 0, -Z)] });
    coter(V(-X - d, 0, Z), V(-X - d, h, Z), mm(h), { ...o, rappel: [V(-X, 0, Z), V(-X - d * 1.3, 0, Z), V(-X, h, Z), V(-X - d * 1.3, h, Z)] });
    if (vue === 'presse') { noter(V(.76, .85, -.2), V(1.0, 1.75, -.2), 'moteur de 75 kW', o); noter(V(0, 1.35, .6), V(-.35, 1.8, .4), 'filière', o); } else noter(V(0, h, 0), V(0, h + .3, 0), 'moteur de 55 kW', o); }
  { const o = { parent: G.palettiseur, vues: ['palettiseur'], est }, [cx, cz] = LIEUX.cage, k = C.cage / 2, z = cz + k + .7, x = cx + k + .7;
    coter(V(cx - k, 0, z), V(cx + k, 0, z), `≈ ${fr(C.cage)} m`, { ...o, rappel: [V(cx - k, 0, cz + k), V(cx - k, 0, z + .2), V(cx + k, 0, cz + k), V(cx + k, 0, z + .2)] });
    coter(V(x, 0, cz + k), V(x, 0, cz - k), `≈ ${fr(C.cage)} m`, { ...o, t: .3, rappel: [V(cx + k, 0, cz + k), V(x + .2, 0, cz + k), V(cx + k, 0, cz - k), V(x + .2, 0, cz - k)] });
    noter(V(cx, 1.9, cz), V(cx, 3.6, cz), '24 kW, ajouté en septembre', { ...o, est: false }); }
  voirCotes(); cotes.visible = enPlanche();
}
function voirCotes() { cotes.children.forEach(g => { g.visible = g.userData.vue === etat.vue; }); }

// --- Caméra
const [ax, az] = [(COMPRESSEURS[0][0] + COMPRESSEURS[1][0]) / 2 + 1, COMPRESSEURS[0][1]], cage = LIEUX.cage;
const VUES = {
  ile: { ensemble: { cible: [1, 1.6, .5], dir: [.3, .78, 1], l: 24.5, h: 13.4 }, presse: { cible: [1.2, 1.35, -.6], dir: [.42, .34, 1], l: 3, h: 2 }, air: { cible: [ax, 1.1, az + .6], dir: [-.12, .62, 1], l: 3.9, h: 2 }, palettiseur: { cible: [cage[0] + .6, 1, cage[1]], dir: [-.22, .62, 1], l: 4.4, h: 3 } },
  planche: { ensemble: { cible: [1.6, 3, 0], dir: [.36, .85, 1], l: 27, h: 14.6 }, presse: { cible: [0, .8, 0], dir: [.5, .45, 1], l: 1.85, h: 1.45 }, air: { cible: [0, 1.05, 0], dir: [.5, .4, 1], l: 1.6, h: 1.5 }, palettiseur: { cible: [cage[0] + .2, 1.2, cage[1] + .2], dir: [.5, .8, 1], l: 5, h: 3.9 } },
};
VUES.annees = { ...VUES.ile, ensemble: { cible: [1.4, 1.8, 2.2], dir: [.3, .78, 1], l: 24.5, h: 14.6 } };
let trajet = null;
function cadrer(immediat) {
  const p = enPlanche(), v = VUES[etat.mode][etat.vue], fov = !p ? 28 : etat.vue === 'ensemble' || etat.vue === 'palettiseur' ? 7 : 3, w = innerWidth, ht = innerHeight, etroit = w < 700, haut = etroit ? (enAnnees() ? $('bilan').getBoundingClientRect().bottom + 6 : 110) : 60, bas = ht - $('outils').getBoundingClientRect().top + 14 + (etroit && p ? 104 : 0);
  const large = enAnnees() && !etroit ? w - 340 : w, utile = (ht - haut - bas) / ht, tan = Math.tan(fov * Math.PI / 360), d = Math.max(v.h / utile, v.l / (large / ht)) / tan;
  const dir = V(...v.dir).normalize(), cible = V(...v.cible);
  if (large < w) cible.addScaledVector(V(dir.z, 0, -dir.x).normalize(), 165 / ht * 2 * d * tan);
  // recentre la vue entre l'en-tête et les réglages
  const hautEcran = Math.abs(dir.y) > .999 ? V(0, 0, -1) : V(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); cible.addScaledVector(hautEcran, -(bas - haut) / 2 / ht * 2 * d * tan);
  const but = { pos: cible.clone().addScaledVector(dir, d), cible, fov };
  if (immediat || calme.matches || camera.fov !== fov) { camera.fov = fov; camera.position.copy(but.pos); orbite.target.copy(cible); trajet = null; }
  else trajet = { but, t: 0, pos: camera.position.clone(), cible: orbite.target.clone() };
  orbite.maxDistance = d * (d < 5 ? 1.6 : 3); orbite.minDistance = d * .08; orbite.update(); proj();
}
canvas.addEventListener('pointerdown', () => { trajet = null; }); canvas.addEventListener('wheel', () => { trajet = null; }, { passive: true });
function proj() { const d = camera.position.distanceTo(orbite.target); camera.near = Math.max(.004, d * .02); camera.far = enPlanche() ? d * 3 + 150 : 5200; camera.updateProjectionMatrix(); }
function taille() { const w = innerWidth, h = innerHeight; rendu.setPixelRatio(Math.min(devicePixelRatio, 2)); rendu.setSize(w, h, false); camera.aspect = w / h; res.set(w, h); cadrer(true); }
addEventListener('resize', taille);
function appliquer(quoi) { habiller(); voirCotes(); if (quoi === 'mode') { if (enAnnees()) { etat.mois = calme.matches ? 23 : 0; avance = 0; direMois(); jouer(!calme.matches); } else jouer(false); } cadrer(false); }

const tmp = V(0, 0, 0);
function image(dt) {
  if (trajet) { trajet.t = Math.min(1, trajet.t + dt / .9); const k = 1 - (1 - trajet.t) ** 3; camera.position.lerpVectors(trajet.pos, trajet.but.pos, k); orbite.target.lerpVectors(trajet.cible, trajet.but.cible, k); if (trajet.t === 1) trajet = null; }
  orbite.update(); D.image(calme.matches ? 0 : dt, camera, dt); proj(); camera.updateMatrixWorld(); animer(dt); rendu.render(scene, camera);
  if (enPlanche()) {
    const u = camera.position.distanceTo(orbite.target) * Math.tan(camera.fov * Math.PI / 360) / innerHeight * 2;
    cotes.traverse(o => { if (!o.userData.pointe) return; const s = 6 * u; o.scale.setScalar(s); o.position.copy(o.userData.pointe[0]).addScaledVector(o.userData.pointe[1], -s); });
    for (const e of etiquettes) {
      e.el.hidden = !e.vues.includes(etat.vue); if (e.el.hidden) continue; tmp.copy(e.p).project(camera); const demi = e.el.offsetWidth / 2 + 6;
      e.el.style.transform = `translate(${THREE.MathUtils.clamp((tmp.x + 1) / 2 * innerWidth, demi, innerWidth - demi).toFixed(1)}px,${((1 - tmp.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
}
construireCotes(); habiller(); taille(); $('etat').remove();
let avant = 0; rendu.setAnimationLoop(t => { const dt = Math.min(.05, (t - avant) / 1000); avant = t; image(dt); });
window.atelier = { etat, appliquer, image, THREE, T, rendu, scene, camera };
