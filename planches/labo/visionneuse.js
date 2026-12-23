import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { creerEtage, COTES, BORDS, CAPTEURS, PASSERELLE, COFFRET, PIECES } from './etage.js';
import { creerCapteur, creerCompteur, creerPince, APPAREILS, CIRCUITS } from './appareils.js';
import { JOURS, PUISSANCE, CO2 } from './semaine.js';
import { creerDecor, creerPersonne, patiner } from '../commun/decor.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const fr = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const etat = { mode: 'ile', vue: 'ensemble', heure: 4 * 24 + 10, joue: false };
const CHOIX = {
  mode: [['ile', 'Sur l’île'], ['semaine', 'Une semaine'], ['planche', 'Planche cotée']],
  vue: [['ensemble', 'Étage'], ['tp', 'Salle de TP'], ['capteur', 'Capteur'], ['compteur', 'Compteur']],
};
for (const [nom, liste] of Object.entries(CHOIX)) {
  $(nom).querySelector('.choix').innerHTML = liste.map(([v, t]) => `<label><input type="radio" name="${nom}" id="${nom}-${v}" value="${v}" ${etat[nom] === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  $(nom).addEventListener('change', e => { etat[nom] = e.target.value; appliquer(nom); });
}
const enPlanche = () => etat.mode === 'planche', enSemaine = () => etat.mode === 'semaine';

// --- Rendu
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.shadowMap.enabled = true; rendu.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), orbite = new OrbitControls(camera, canvas);
orbite.enableDamping = true; orbite.maxPolarAngle = Math.PI * .56; orbite.listenToKeyEvents(canvas);
const ciel = new THREE.HemisphereLight(0xf2f9fb, 0xd2dccf, 1.9); scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xfff8ea, 2.0); soleil.position.set(26, 34, 30); soleil.castShadow = true;
soleil.shadow.mapSize.set(4096, 4096); soleil.shadow.bias = -.0003; soleil.shadow.normalBias = .02;
Object.assign(soleil.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 5, far: 120 });
scene.add(soleil, soleil.target);


// --- Décor : l'étage est posé sur un rez-de-chaussée, le terrain est donc plus bas
const BAS = COTES.etage + .1, dans = (x, z, a, b, c, d) => x > a && x < b && z > c && z < d;
const rangee = (x0, z0, x1, z1, t, pas = .9) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / pas); return [...Array(n + 1)].map((_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, t]); };
const D = creerDecor({ rendu, scene, soleil, hemi: ciel, plat: 42, cote: 340, collines: 13, direction: V(.42, .72, .5),
  sol: `float pa=min(bx(p,vec4(0.,0.,14.2,8.6)),min(bx(p,vec4(-9.5,14.,1.9,8.)),bx(p,vec4(4.,20.5,30.,2.))));c=mix(beton(p)*1.05,c,smoothstep(-.04,.08,pa+irr(p)*.05));
    vec2 q=abs(fract(p/1.2)-.5);c*=mix(.72,1.,smoothstep(.0,.05,.5-max(q.x,q.y)+step(0.,pa)));c*=mix(.4,1.,smoothstep(-.1,1.6,bx(p,vec4(0.,0.,12.3,6.7))));`,
  nu: (x, z) => dans(x, z, -14.4, 14.4, -8.8, 8.8) || dans(x, z, -11.6, -7.4, 6, 22.2) || dans(x, z, -26.2, 34.2, 18.3, 22.7),
  haies: [...rangee(-6.4, 9.8, 13, 9.8, .75, .55), ...rangee(16.2, -8, 16.2, 8, .8, .6), ...rangee(-20, -15, 20, -15, 1.7)],
  arbres: [[-18, 11, 8], [-19.5, 1, 9], [20, 13, 7], [21.5, -6, 9.5], [6, -18, 11], [-7, -19, 10], [15, -20, 12], [-22, -14, 11], [28, 4, 10], [-28, 8, 12, 'peuplier'], [-30, 4, 14, 'peuplier'], [-31.5, 0, 13, 'peuplier']],
  bois: (x, z) => z > 0 && Math.abs(x) < 70 && z < 90 ? 0 : .8, rBois: [50, 300], nBois: 300, herbe: { rayon: 34, haut: .09, n: 60000 } });
D.groupe.position.y = -BAS;

// --- L'étage, et les deux appareils isolés pour la planche
const T = creerEtage(); scene.add(T.groupe);
for (const [n, f, g] of [['mur', .04, .8], ['enduit', .06, .6], ['dalle', .15, 1.5], ['parquet', .2, 3], ['parquet2', .2, 3], ['lino', .08, 3], ['couloir', .08, 2], ['carreau', .1, 4], ['beton', .15, 2], ['bardage', .25, 4], ['chene', .15, 4]]) patiner(T.materiaux[n], f, g);
const seuls = { capteur: creerCapteur(), compteur: new THREE.Group() }; Object.entries(seuls).forEach(([k, g]) => { g.name = 'seul-' + k; scene.add(g); });
{ const g = seuls.compteur; g.add(creerCompteur()); CIRCUITS.forEach((_, c) => { for (let k = 0; k < 3; k++) { const p = creerPince(c); p.position.set(-.1585 + c * .088 + k * .0265, -.105, .03); g.add(p); } }); }
const personnes = [[-3.9, 4.15, 2.2, 0x39566b], [-9.9, -.55, 1.3, 0x7a4a3a], [-1.95, 4.1, 1.2, 0x56724f]].map(([x, z, r, haut]) => { const p = creerPersonne({ haut }); p.position.set(x, 0, z); p.rotation.y = r; scene.add(p); return p; });

// --- Repères : un anneau par capteur, des messages radio vers la passerelle
const ANNEAU = 0xff5a1f, anneaux = new THREE.InstancedMesh(new THREE.RingGeometry(.72, 1, 40), new THREE.MeshBasicMaterial({ color: ANNEAU, side: THREE.DoubleSide, depthTest: false, transparent: true }), CAPTEURS.length); anneaux.renderOrder = 6; anneaux.frustumCulled = false; scene.add(anneaux);
const arrivee = V(...PASSERELLE), trajets = CAPTEURS.map(c => { const a = V(...c.pos), m = a.clone().lerp(arrivee, .5); m.y = 2.9 + a.distanceTo(arrivee) * .09; return new THREE.QuadraticBezierCurve3(a, m, arrivee); });
const NB = 7, messages = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: ANNEAU }), CAPTEURS.length * NB); messages.frustumCulled = false; scene.add(messages);
// --- Semaine : un point pour 5 ppm de CO2 au-dessus de l'air extérieur, une brique pour 250 W
const DEHORS = 400, PPM = 5, WATTS = 250, tp = T.pieces.tp, hasard = (() => { let s = 91; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const graines = [...Array(170)].map(() => [tp.x0 + .3 + hasard() * (tp.x1 - tp.x0 - .6), .9 + hasard() * 1.9, BORDS.Z1 + .3 + hasard() * (COTES.sud - .6), hasard() * 6.3]);
const gaz = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 12, 9), new THREE.MeshBasicMaterial({ color: 0xd6336c }), graines.length), briques = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, .13, 1.5), new THREE.MeshStandardMaterial({ color: 0x14a89f, emissive: 0x0b8a83, emissiveIntensity: .45, roughness: .5 }), 40);
for (const k of [gaz, briques]) { k.frustumCulled = false; scene.add(k); }
const mat = new THREE.Matrix4(), quat = new THREE.Quaternion(), droit = new THREE.Quaternion(), pt = V(0, 0, 0), ech = V(1, 1, 1);
for (let i = 0; i < 40; i++) briques.setMatrixAt(i, mat.makeTranslation(7.2, 2.35 + i * .2, -3.9));
let temps = 0, gazVu = 0;
function animer(dt) {
  temps += dt; const pres = etat.vue === 'capteur' || etat.vue === 'compteur', vus = !enPlanche() || etat.vue === 'ensemble' || etat.vue === 'tp';
  anneaux.visible = vus && !pres; messages.visible = !enPlanche() && !pres;
  if (anneaux.visible) { const u = camera.position.distanceTo(orbite.target) * Math.tan(camera.fov * Math.PI / 360) / innerHeight * 2; CAPTEURS.forEach((c, i) => { pt.set(...c.pos); anneaux.setMatrixAt(i, mat.compose(pt, camera.quaternion, ech.setScalar(Math.max(.13, 8 * u)))); }); anneaux.instanceMatrix.needsUpdate = true; }
  if (messages.visible) { trajets.forEach((c, i) => { const t = calme.matches ? 0 : (temps * .3 + i * .37) % 1.9; for (let k = 0; k < NB; k++) { const s = calme.matches ? (k + 1) / (NB + 1) : t - k * .035, vu = s > 0 && s < 1; if (vu) c.getPoint(s, pt); messages.setMatrixAt(i * NB + k, mat.compose(pt, droit, ech.setScalar(vu ? .06 * (1 - k * .09) : 0))); } }); messages.instanceMatrix.needsUpdate = true; }
  const semaine = enSemaine(); gaz.visible = semaine && etat.vue !== 'compteur' && etat.vue !== 'capteur'; briques.visible = semaine && !pres;
  if (semaine) {
    if (etat.joue) { avance += dt * 3.2; if (avance >= 1) { etat.heure = (etat.heure + Math.floor(avance)) % 168; avance %= 1; direHeure(); } }
    const but = (CO2[etat.heure] - DEHORS) / PPM; gazVu += (but - gazVu) * Math.min(1, dt * 5); briques.count = Math.round(PUISSANCE[etat.heure] / WATTS);
    graines.forEach(([x, y, z, a], i) => { const t = calme.matches ? 0 : temps; pt.set(x + .16 * Math.sin(t * .5 + a), y + .12 * Math.sin(t * .7 + 2 * a), z + .16 * Math.cos(t * .4 + a)); gaz.setMatrixAt(i, mat.compose(pt, droit, ech.setScalar(THREE.MathUtils.clamp(gazVu - i, 0, 1)))); }); gaz.instanceMatrix.needsUpdate = true;
  }
}
let avance = 0;
// --- Panneau de la semaine
const NOTES = [[33, 38, 'Du monde en salle de TP : le CO2 et la consommation montent presque ensemble.'], [48, 71, 'La consommation bouge alors que la salle de TP reste calme : l’activité vient d’ailleurs dans l’étage.'], [80, 85, 'Nouveau pic de consommation, avec deux fois moins de CO2 en plus que mardi.'], [104, 116, 'Le CO2 monte deux fois dans la journée. Entre les deux, il retombe, pas la consommation.'], [120, 167, 'Le week-end, l’étage presque vide consomme encore près de 1 500 W : c’est son talon permanent.']];
{ const y = (v, a, b) => (48 - (v - a) / (b - a) * 45).toFixed(1), ligne = (l, a, b, c) => `<polyline fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke" points="${l.map((v, i) => i + ',' + y(v, a, b)).join(' ')}"/>`;
  $('graphe').firstElementChild.innerHTML = [...Array(6)].map((_, i) => `<line x1="${24 * i + 24}" x2="${24 * i + 24}" y1="0" y2="50" stroke="#d5dde2" vector-effect="non-scaling-stroke"/>`).join('') + ligne(PUISSANCE, 1000, 3700, '#0b8a83') + ligne(CO2, 380, 1250, '#d6336c') + '<line id="trait" y1="0" y2="50" stroke="#10262e" stroke-width="2" vector-effect="non-scaling-stroke"/>'; }
function direHeure() {
  const h = etat.heure; $('instant').textContent = `${JOURS[h / 24 | 0]} janvier 2025, ${h % 24} h`; $('watts').textContent = `${fr(PUISSANCE[h])} W`; $('ppm').textContent = `${fr(CO2[h])} ppm`; $('heure').value = h; $('heure').setAttribute('aria-valuetext', $('instant').textContent);
  for (const a of ['x1', 'x2']) $('trait').setAttribute(a, h); $('note').textContent = NOTES.find(([a, b]) => h >= a && h <= b)?.[2] ?? 'Valeurs horaires, lues sur une figure de mon rapport de recherche.';
}
function jouer(oui) { etat.joue = oui; $('jouer').textContent = oui ? 'Pause' : 'Lecture'; }
$('jouer').addEventListener('click', () => jouer(!etat.joue)); $('heure').addEventListener('input', e => { jouer(false); etat.heure = +e.target.value; direHeure(); }); jouer(false); direHeure();

// --- Habillage « planche » : aplats, silhouette à l'encre
const res = new THREE.Vector2(), ENCRE = 0x1b2a6b;
const papier = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), encre = new LineMaterial({ color: ENCRE, linewidth: 1.1 }), encreFine = new LineMaterial({ color: ENCRE, linewidth: .7, transparent: true, opacity: .55 });
const contour = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { res: { value: res }, c: { value: new THREE.Color(ENCRE) } },
  vertexShader: 'uniform vec2 res;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*vec4(normalize(normalMatrix*normal),0.);vec2 d=q.xy*res;float l=length(d);if(l>1e-5)gl_Position.xy+=d/l*2.8/res*gl_Position.w;}',
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
});

const TEINTES = { tranche: 0x1b2a6b, dalle: 0xd5d9e2, 'sol-bureau': 0xf6ecd9, 'sol-reunion': 0xf3dfc0, 'sol-tp': 0xd6e9ee, 'sol-cafe': 0xeef0f2, 'sol-local': 0xf4d9d4, 'sol-escalier': 0xeef0f2, 'sol-couloir': 0xeef0f2, vitres: 0xd9eaf2, facade: 0x2c3a72, ouies: ENCRE, led: 0xd6336c, joint: ENCRE, connecteurs: ENCRE, ...Object.fromEntries(CIRCUITS.map(([, c], i) => ['pince-' + i, c])) };
for (const n of ['m-chene', 'm-chaise', 'm-tissu', 'm-pot', 'm-tabouret', 'portes']) TEINTES[n] = 0xe3e8f1;
const aplats = Object.fromEntries(Object.entries(TEINTES).map(([k, c]) => [k, Object.assign(papier.clone(), { color: new THREE.Color(c) })]));
const traits = [], groupes = [T.groupe, ...Object.values(seuls)]; let prete = false;
/** Les traits à l'encre ne sont calculés qu'à la première ouverture de la planche. */
function encrer() {
  if (prete) return; prete = true; const liste = []; groupes.forEach(g => g.traverse(o => { if (o.isMesh && !o.userData.sansTrait) liste.push(o); }));
  for (const o of liste) { const k = o.userData.lisse ? new THREE.Mesh(o.geometry, contour) : new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(o.geometry, 30)), o.name.startsWith('m-') ? encreFine : encre); k.userData.trait = true; o.add(k); traits.push(k); }
}
function habiller() {
  const p = enPlanche(); if (p) encrer(); const seul = p && seuls[etat.vue] ? etat.vue : null;
  groupes.forEach(g => g.traverse(o => { if (o.userData.trait || !o.isMesh) return; o.userData.m ??= o.material; o.material = p ? aplats[o.name] ?? papier : o.userData.m; if (o.userData.ile) o.visible = !p; if (o.userData.planche) o.visible = p; }));
  T.groupe.visible = !seul; for (const [k, g] of Object.entries(seuls)) g.visible = seul === k;
  traits.forEach(o => { o.visible = p; }); D.activer(!p); D.groupe.position.y = -BAS; if (cotes) cotes.visible = p; soleil.castShadow = !p;
  personnes.forEach(q => { q.visible = etat.mode === 'ile'; }); document.body.classList.toggle('planche', p); document.body.classList.toggle('semaine', enSemaine());
}
let cotes;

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
function noter(p, q, texte, { est = false, parent, vues }) {
  segs([p, q], est ? orange : rouge, parent); const el = document.createElement('b'); el.textContent = texte; if (est) el.className = 'est'; $('cotes').append(el); etiquettes.push({ el, p: q, vues, parent });
}
function construireCotes() {
  cotes = new THREE.Group(); scene.add(cotes); const C = COTES, B = BORDS, G = {}, est = true, etroit = innerWidth < 700, mm = v => fr(v * 1000) + ' mm';
  for (const [v] of CHOIX.vue) { G[v] = new THREE.Group(); G[v].userData.vue = v; cotes.add(G[v]); }
  { const o = { parent: G.ensemble, vues: ['ensemble'] }, z = B.zs + 1.2, x = B.x + 1.2, y = -.3, k = C.coupe;
    coter(V(-B.x, y, z), V(B.x, y, z), `≈ ${fr(2 * B.x)} m`, { ...o, est, t: .72, rappel: [V(-B.x, y, B.zs), V(-B.x, y, z + .3), V(B.x, y, B.zs), V(B.x, y, z + .3)] });
    coter(V(x, y, B.zs), V(x, y, B.zn), `≈ ${fr(B.zs - B.zn)} m`, { ...o, est, rappel: [V(B.x, y, B.zs), V(x + .3, y, B.zs), V(B.x, y, B.zn), V(x + .3, y, B.zn)] });
    noter(V(-4.3, .75, -4), V(-2.2, 4.6, -8), etroit ? '8 bureaux' : '8 bureaux de 2 places, un capteur chacun', o); noter(V(-1.4, 1, 3.3), V(-1.4, .4, 9.2), etroit ? 'salle de TP' : 'salle de TP, 25 places, 1 capteur', { ...o }); noter(V(9.3, .75, 3.5), V(9.3, 3.9, 1.2), etroit ? 'réunion' : 'réunion, 10 places, 1 capteur', o);
    noter(V(...COFFRET), V(8.6, 3.6, -7.2), etroit ? 'compteur' : 'compteur, 12 pinces', o); noter(V(...PASSERELLE), V(3.2, 4.2, -7.5), etroit ? 'passerelle' : 'passerelle radio', o); }
  { const o = { parent: G.tp, vues: ['tp'] }, a = tp.x0, b = tp.x1, y = 2.4;
    coter(V(a, y, B.zs + .7), V(b, y, B.zs + .7), `≈ ${fr(b - a)} m`, { ...o, est, rappel: [V(a, y, B.ZS), V(a, y, B.zs + 1), V(b, y, B.ZS), V(b, y, B.zs + 1)] });
    coter(V(b + .9, y, B.ZS), V(b + .9, y, B.Z1), `≈ ${fr(C.sud)} m`, { ...o, est, rappel: [V(b, y, B.ZS), V(b + 1.2, y, B.ZS), V(b, y, B.Z1), V(b + 1.2, y, B.Z1)] });
    const c = CAPTEURS.find(c => c.piece === 'tp').pos; noter(V(c[0], y, c[2]), V(c[0], y, -.6), 'capteur', o); noter(V(-1.45, y, 1.9), V(-1.45, y, -.6), '25 places', o); }
  { const { l, h, p } = APPAREILS.capteur, o = { parent: G.capteur, vues: ['capteur'] }, X = l / 2, Y = h / 2, d = .016;
    coter(V(-X, -Y - d, p), V(X, -Y - d, p), mm(l), { ...o, rappel: [V(-X, -Y, p), V(-X, -Y - d * 1.3, p), V(X, -Y, p), V(X, -Y - d * 1.3, p)] });
    coter(V(-X - d, -Y, p), V(-X - d, Y, p), mm(h), { ...o, rappel: [V(-X, -Y, p), V(-X - d * 1.3, -Y, p), V(-X, Y, p), V(-X - d * 1.3, Y, p)] });
    coter(V(X + d, -Y, p), V(X + d, -Y, 0), mm(p), { ...o, t: 2.3, rappel: [V(X, -Y, p), V(X + d * 1.3, -Y, p), V(X, -Y, 0), V(X + d * 1.3, -Y, 0)] });
    noter(V(.040, .022, p), V(.062, .062, p), 'air de la pièce', o); noter(V(-.001, .022, p), V(-.012, .062, p), 'trois voyants', o); }
  { const { l, h, p } = APPAREILS.compteur, o = { parent: G.compteur, vues: ['compteur'] }, X = l / 2, Y = h / 2, d = .016, q = p * .72;
    coter(V(-X, Y + d, q), V(X, Y + d, q), mm(l), { ...o, rappel: [V(-X, Y, q), V(-X, Y + d * 1.3, q), V(X, Y, q), V(X, Y + d * 1.3, q)] });
    coter(V(-X - d, -Y, q), V(-X - d, Y, q), mm(h), { ...o, rappel: [V(-X, -Y, q), V(-X - d * 1.3, -Y, q), V(-X, Y, q), V(-X - d * 1.3, Y, q)] });
    coter(V(X + d, -Y, p), V(X + d, -Y, 0), mm(p), { ...o, t: 1.6, rappel: [V(X, -Y, p), V(X + d * 1.3, -Y, p), V(X, -Y, 0), V(X + d * 1.3, -Y, 0)] });
    CIRCUITS.forEach(([n], c) => { const x = -.132 + c * .088; noter(V(x, -.12, .03), V(x, -.140 - (c % 2) * .014, .03), n.toLowerCase(), o); }); }
  voirCotes(); cotes.visible = enPlanche();
}
function voirCotes() { cotes.children.forEach(g => { g.visible = g.userData.vue === etat.vue; }); }

// --- Caméra
const s109 = CAPTEURS.find(c => c.piece === 'tp').pos;
const VUES = {
  ile: { ensemble: { cible: [0, .2, .2], dir: [.36, .92, 1], l: 15, h: 8.8 }, tp: { cible: [-1.2, .6, 3], dir: [.3, .95, 1], l: 5.6, h: 3.6 }, capteur: { cible: [s109[0], s109[1], s109[2]], dir: [.42, .16, 1], l: .13, h: .1 }, compteur: { cible: [COFFRET[0] - .06, COFFRET[1] - .03, COFFRET[2] + .1], dir: [.2, .1, 1], l: .4, h: .4 } },
  planche: { ensemble: { cible: [0, .3, 0], dir: [.42, 1, 1], l: 14.6, h: 9.6 }, tp: { cible: [-1, 0, 3.0], dir: [0, 1, .0001], l: 6.6, h: 4.7 }, capteur: { cible: [0, 0, .012], dir: [.5, .3, 1], l: .098, h: .078 }, compteur: { cible: [0, -.03, .03], dir: [.5, .3, 1], l: .19, h: .13 } },
};
VUES.semaine = { ...VUES.ile, ensemble: { cible: [0, 1, 0], dir: [.36, .85, 1], l: 14.4, h: 8.9 } };
let trajet = null;
function cadrer(immediat) {
  const p = enPlanche(), v = VUES[etat.mode][etat.vue], fov = !p ? 28 : etat.vue === 'ensemble' ? 7 : 1.5, w = innerWidth, ht = innerHeight, etroit = w < 700, haut = etroit ? (enSemaine() ? $('bilan').getBoundingClientRect().bottom + 6 : 110) : 60, bas = ht - $('outils').getBoundingClientRect().top + 14 + (etroit && p ? 50 : 0);
  const large = enSemaine() && !etroit ? w - 340 : w, utile = (ht - haut - bas) / ht, tan = Math.tan(fov * Math.PI / 360), d = Math.max(v.h / utile, v.l / (large / ht)) / tan;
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
function appliquer(quoi) { habiller(); voirCotes(); if (quoi === 'mode') { if (enSemaine()) { direHeure(); jouer(!calme.matches); } else jouer(false); } cadrer(false); }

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
