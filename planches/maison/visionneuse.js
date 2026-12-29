import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { creerMaison, cote, faitage, fleches, BILAN, COTES } from './maison.js';
import { reperes, PLACE, TAILLES } from './equipements.js';

import { creerDecor, creerPersonne, creerCloture, patiner, boite } from '../commun/decor.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new THREE.Vector3(x, y, z);
const fr = (v, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const enCoupe = () => etat.vue === 'coupe' || etat.vue === 'equipements';
const etat = { mode: 'ile', vue: 'ensemble', etape: 'avant' };
const CHOIX = {
  mode: [['ile', 'Sur l’île'], ['pertes', 'Pertes de chaleur'], ['planche', 'Planche cotée']],
  vue: [['ensemble', 'Ensemble'], ['facade', 'Façade'], ['coupe', 'Coupe'], ['equipements', 'Équipements'], ['arriere', 'Arrière']],
  etape: [['avant', 'Avant'], ['apres', 'Après']],
};
const POSTES = { toit: 'Toiture', murs: 'Murs', baies: 'Fenêtres', air: 'Air renouvelé', sol: 'Plancher bas', ponts: 'Ponts thermiques' };
for (const [nom, liste] of Object.entries(CHOIX)) {
  $(nom).querySelector('.choix').innerHTML = liste.map(([v, t]) => `<label><input type="radio" name="${nom}" id="${nom}-${v}" value="${v}" ${etat[nom] === v ? 'checked' : ''}><span>${t}</span></label>`).join('');
  $(nom).addEventListener('change', e => { etat[nom] = e.target.value; appliquer(nom); });
}
function direBilan() {
  const b = BILAN[etat.etape];
  $('bilan').innerHTML = `<h2>Étiquette ${b.etiquette}, ${b.total} W/K perdus</h2><dl>` + Object.entries(POSTES).map(([k, t]) => `<dt>${t}</dt><dd><i style="width:${b.postes[k] / 2.5}%"></i></dd><dd>${b.postes[k]}</dd>`).join('') + '</dl><p>Calcul RénoSim. Une flèche vaut environ 10 W/K. Plus une paroi est sombre, plus elle laisse passer la chaleur.</p>';
}

// --- Rendu
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
rendu.shadowMap.enabled = true; rendu.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 3000), orbite = new OrbitControls(camera, canvas);
orbite.enableDamping = true; orbite.maxPolarAngle = Math.PI * .56; orbite.minDistance = 1; orbite.listenToKeyEvents(canvas);
const ciel = new THREE.HemisphereLight(0xf2f9fb, 0xd2dccf, 1.9); scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xfff8ea, 2.0); soleil.position.set(26, 34, 30); soleil.castShadow = true;
soleil.shadow.mapSize.set(4096, 4096); soleil.shadow.bias = -.0003; soleil.shadow.normalBias = .02;
Object.assign(soleil.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 5, far: 120 });
scene.add(soleil, soleil.target);

// --- Décor : jardin, haies, rue et campagne jusqu'à la mer
const rangee = (x0, z0, x1, z1, t, pas = .8) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / pas); return [...Array(n + 1)].map((_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, t]); };
const dans = (x, z, a, b, c, d) => x > a && x < b && z > c && z < d;
const D = creerDecor({ rendu, scene, soleil, hemi: ciel, plat: 34, cote: 330, collines: 13, direction: V(.52, .56, .6),
  sol: `float te=bx(p,vec4(.9,6.7,2.6,1.55));float al=seg(p,vec2(-1.75,5.),vec2(-1.75,7.2)),a2=seg(p,vec2(-1.75,7.2),vec2(-4.5,13.)),a3=seg(p,vec2(-4.5,13.),vec2(-5.5,24.));float ch=min(min(al,a2)-.62,a3-1.7)+irr(p)*.22;
    c=mix(gravier(p)*vec3(1.12,1.05,.95),c,smoothstep(-.05,.12,ch));float ma=bx(p,vec4(0.,0.,5.55,5.55))+irr(p)*.25;c=mix(terre(p)*1.15,c,smoothstep(-.02,.14,ma));
    vec2 q=vec2(p.x+.3*floor(mod(p.y/.6,2.)),p.y)/.6;vec2 j=abs(fract(q)-.5);vec3 da=vec3(.50,.45,.38)*(.82+.2*dt(p*.6)+.16*h31(vec3(floor(q),1.)));da*=mix(1.,.5,smoothstep(.465,.485,max(j.x,j.y)));c=mix(da,c,step(0.,te));
    float ru=abs(p.y-27.)-3.1+irr(p)*.12;vec3 bi=vec3(.115,.115,.12)*(.75+.3*dt(p*.8)+.25*dt(p*3.3));bi=mix(vec3(.62),bi,clamp(smoothstep(.05,.07,abs(p.y-27.))+step(.5,fract(p.x/4.5)),0.,1.));c=mix(bi,c,smoothstep(0.,.1,ru));
    c*=mix(.42,1.,smoothstep(-.1,1.1,bx(p,vec4(0.,0.,5.2,5.2))));`,
  nu: (x, z) => dans(x, z, -5.7, 5.7, -5.7, 5.7) || dans(x, z, -1.75, 3.55, 5, 8.3) || (z > 4 && z < 24.5 && Math.abs(x - (z < 7.2 ? -1.75 : z < 13 ? -1.75 - 2.75 * (z - 7.2) / 5.8 : -4.5 - (z - 13) / 11)) < (z < 13 ? .72 : 1.8)) || Math.abs(z - 27) < 3.3,
  haies: [...rangee(-16, -17, 17, -17, 1.9), ...rangee(-16, -17, -16, 21, 1.8), ...rangee(17, -17, 17, 21, .8, .5), [4.6, 6.4, .8], [5.6, 6.1, .6], [6.2, 5.2, .75], [-4.7, 6.2, .7], [-5.6, 6, .55], [-3.4, 6.1, .5], [6.3, -4, .9], [6.4, -2.6, .7]],
  arbres: [[11, -14.8, 8], [25, -17, 8], [2.5, -21, 11], [-13, 3.5, 5.2], [-21, -6, 10], [31, -20, 11], [32, 19, 9], [-21, 12, 8.5], [-5, -27, 12], [12, -26, 10], [25, -24, 13], [-26, -22, 12, 'peuplier'], [-28, -19, 15, 'peuplier'], [-29.5, -15.5, 14, 'peuplier']],
  bois: (x, z) => Math.abs(z - 27) < 6 ? 0 : z > 0 && Math.abs(x) < 60 && z < 75 ? 0 : .8, rBois: [46, 290], nBois: 300, herbe: { rayon: 27, haut: .085, n: 60000 } }), decor = D.groupe;
{ const pose = (g, m) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; decor.add(k); return k; }, bois = patiner(new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: .8 }), .3, 5), metal = new THREE.MeshStandardMaterial({ color: 0x3d4a48, roughness: .5, metalness: .4 }), pierre = patiner(new THREE.MeshStandardMaterial({ color: 0xb9ab93, roughness: .95 }), .3, 4, .3);
  // salon de jardin, boîte aux lettres, muret sur la rue
  pose(boite(1.55, 3.05, .7, .74, 6.55, 7.4), bois); for (const x of [1.65, 2.95]) for (const z of [6.65, 7.3]) pose(boite(x - .03, x + .03, 0, .7, z - .03, z + .03), bois);
  for (const [x, z, s] of [[1.95, 6.2, 1], [2.65, 6.2, 1], [1.95, 7.75, -1], [2.65, 7.75, -1]]) { pose(boite(x - .22, x + .22, .43, .46, z - .22, z + .22), bois); pose(boite(x - .22, x + .22, .5, .88, z - s * .22 - .015, z - s * .22 + .015), bois); for (const a of [-.19, .19]) for (const b of [-.19, .19]) pose(boite(x + a - .015, x + a + .015, 0, .43, z + b - .015, z + b + .015), metal); }
  pose(boite(-3.1, 17, 0, .75, 21.6, 21.85), pierre); pose(boite(-16, -7.9, 0, .75, 21.6, 21.85), pierre); pose(boite(-2.95, -2.55, .75, 1.1, 21.55, 21.9), metal); }

// repère d'échelle : une personne de 1,75 m dans l'allée
const personne = creerPersonne(); scene.add(personne); personne.position.set(-4.3, 0, 7.9); personne.rotation.y = 2.6;

// --- Habillage « planche » : aplats blancs, silhouette à l'encre
const res = new THREE.Vector2(), ENCRE = 0x1b2a6b;
const papier = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const rangs = new LineMaterial({ color: ENCRE, linewidth: .8, transparent: true, opacity: .45 }), encre = new LineMaterial({ color: ENCRE, linewidth: 1.2 });
const contour = new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { res: { value: res }, c: { value: new THREE.Color(ENCRE) } },
  vertexShader: 'uniform vec2 res;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 q=projectionMatrix*vec4(normalize(normalMatrix*normal),0.);vec2 d=q.xy*res;float l=length(d);if(l>1e-5)gl_Position.xy+=d/l*2.8/res*gl_Position.w;}',
  fragmentShader: 'uniform vec3 c;void main(){gl_FragColor=linearToOutputTexel(vec4(c,1.));}',
});
// U de 0 à 5 W/(m².K) : du vert pâle au rouge sombre, clarté décroissante
const RAMPE = [[0, 0xe4efd9], [.05, 0xf3dfa0], [.34, 0xee9a4d], [.5, 0xd9562f], [1, 0x8a1f1c]].map(([t, c]) => [t, new THREE.Color(c)]);
function chaleur(u) { const t = Math.min(1, u / 5); let i = 0; while (i < RAMPE.length - 2 && t > RAMPE[i + 1][0]) i++; const [a, ca] = RAMPE[i], [b, cb] = RAMPE[i + 1]; return ca.clone().lerp(cb, (t - a) / (b - a)); }
let T, cotes, traits = []; const enPlanche = () => etat.mode === 'planche', enPertes = () => etat.mode === 'pertes';
// flèches de chaleur
const formeFleche = (() => { const s = new THREE.Shape(); [[-.07, 0], [.07, 0], [.07, .5], [.19, .5], [0, .85], [-.19, .5], [-.07, .5]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }).translate(0, 0, -.025); })();
const flux = new THREE.InstancedMesh(formeFleche, new THREE.MeshBasicMaterial({ color: 0xe8431f }), 90); flux.frustumCulled = false; scene.add(flux);
let departs = [], temps = 0;
function placerFlux() {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), k = V(1, 1, 1), y = V(0, 1, 0), x = V(0, 0, 0), z = V(0, 0, 0), base = new THREE.Matrix4();
  departs.forEach(([, d, u], i) => {
    const t = calme.matches ? .5 : (temps * .45 + i * .618) % 1;
    p.copy(d).addScaledVector(u, .1 + 1.1 * t); z.copy(camera.position).sub(p); x.crossVectors(u, z).normalize(); z.crossVectors(x, u); q.setFromRotationMatrix(base.makeBasis(x, u, z));
    flux.setMatrixAt(i, m.compose(p, q, k.setScalar(Math.min(1, 5 * t, 4 * (1 - t)))));
  });
  flux.count = departs.length; flux.instanceMatrix.needsUpdate = true;
}
function construire() {
  if (T) { traits.forEach(o => o.removeFromParent()); scene.remove(T.groupe); T.liberer(); }
  const coupe = enCoupe(); T = creerMaison({ etat: etat.etape, coupe: coupe ? -.75 : null }); scene.add(T.groupe);
  departs = fleches(etat.etape).filter(([, p]) => !coupe || p.x < -.9);
  traits = []; const liste = []; [T.groupe, personne].forEach(g => g.traverse(o => { if (o.isMesh || o.userData.rangs) liste.push(o); }));
  for (const o of liste) { let k;
    if (o.userData.rangs) k = new LineSegments2(new LineSegmentsGeometry().setPositions(o.userData.rangs), rangs);
    else if (o.userData.sansTrait) continue;
    else if (o.userData.lisse) k = new THREE.Mesh(o.geometry, contour);
    else k = new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(o.geometry, 30)), encre);
    k.userData.trait = true; o.add(k); traits.push(k); }
  for (const [n, f, g, pied] of [['enduit', .07, .8, .7], ['tuile', .32, 2.2], ['bois', .25, 3], ['beton', .2, 2], ['souche', .15, 2], ['porte', .1, 3], ['zinc', .12, 2]]) patiner(T.materiaux[n], f, g, pied);
  habiller();
}
const HACHE = { 'laine-murs': 0xf6d25a, 'laine-combles': 0xf6d25a, 'laine-sol': 0xf6d25a, dalle: 0xd5d9e2, chape: 0xd5d9e2, vitres: 0xd9eaf2, couverture: 0xf3d9cc };
for (const n of ['canape', 'coussins', 'tapis', 'bibliotheque', 'lit', 'sommier', 'matelas', 'couette', 'revers', 'oreillers', 'tete-de-lit', 'armoire', 'chevet', 'abat-jour', 'feuilles', 'pot', 'suspension', 'table-basse', 'radiateur', 'cadre']) HACHE[n] = 0xe3e8f1;
HACHE.parquet = 0xd5d9e2;
Object.assign(HACHE, { 'eq-gris': 0xd5d9e2, 'eq-carter': 0xaab2c6, 'eq-ecran': 0x5b678f, 'eq-fer': 0x8b95b3, 'eq-cuivre': 0xe8c9b4, 'eq-laiton': 0xc9b48a, 'eq-rouge': 0xefd0c6, 'eq-gaine': 0xe3e8f1, 'eq-eau': 0xb8cfe6 });
const aplats = Object.fromEntries(Object.entries(HACHE).map(([k, c]) => [k, Object.assign(papier.clone(), { color: new THREE.Color(c) })]));
function habiller() {
  const p = enPlanche(), chaud = enPertes(), U = BILAN[etat.etape].U, M = T.materiaux;
  [T.groupe, personne].forEach(g => g.traverse(o => { if (o.userData.trait || !o.isMesh) return; o.userData.m ??= o.material; o.material = p ? aplats[o.name] ?? papier : o.userData.m; if (o.userData.ile) o.visible = !p; if (o.userData.planche) o.visible = p; }));
  if (chaud) { M.enduit.color.copy(chaleur(U.murs)); M.porte.color.copy(chaleur(U.murs)); M.tuile.color.copy(chaleur(U.toit)); M.vitre.color.copy(chaleur(U.baies)); }
  else { M.enduit.color.set(0xf6f2e8); M.porte.color.set(0x4f7a63); M.tuile.color.set(0xc06a48); M.vitre.color.set(p ? 0x9fc4d3 : 0x2c3d45); }
  M.vitre.roughness = chaud ? .4 : .05; M.vitre.metalness = 0; M.vitre.envMapIntensity = 1.6;
  traits.forEach(o => { o.visible = p; }); D.activer(!p, chaud); if (cotes) cotes.visible = p; soleil.castShadow = !p; flux.visible = chaud;
  personne.visible = !p && !enCoupe(); document.body.classList.toggle('planche', p); document.body.classList.toggle('pertes', chaud);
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
function noter(p, q, texte, { est = false, parent, vues }) {
  segs([p, q], est ? orange : rouge, parent); const el = document.createElement('b'); el.textContent = texte; if (est) el.className = 'est'; $('cotes').append(el); etiquettes.push({ el, p: q, vues, parent });
}
function construireCotes() {
  if (cotes) { cotes.traverse(o => o.geometry?.dispose()); scene.remove(cotes); }
  $('cotes').replaceChildren(); etiquettes = []; cotes = new THREE.Group(); scene.add(cotes);
  const C = COTES, G = {}, B = cote(C) / 2, H = faitage(C), z = B + 1.1, est = true, sol = new LineMaterial({ color: ENCRE, linewidth: 2 });
  for (const v of ['ensemble', 'facade', 'coupe', 'arriere', 'equipements']) { G[v] = new THREE.Group(); G[v].userData.vue = v; cotes.add(G[v]); }
  for (const [v, s] of [['facade', 1], ['arriere', -1]]) {
    const o = { est, parent: G[v], vues: [v] };
    coter(V(-B, -.9, s * z), V(B, -.9, s * z), `≈ ${fr(2 * B)} m`, { ...o, rappel: [V(-B, 0, s * z), V(-B, -1.1, s * z), V(B, 0, s * z), V(B, -1.1, s * z)] });
    coter(V(B + 1.3, 0, s * z), V(B + 1.3, H, s * z), `≈ ${fr(H)} m`, { ...o, rappel: [V(B + C.rive, H, s * z), V(B + 1.5, H, s * z)] });
    coter(V(-B - 1.1, 0, s * z), V(-B - 1.1, C.hautMur, s * z), `≈ ${fr(C.hautMur)} m`, { ...o, rappel: [V(-B, C.hautMur, s * z), V(-B - 1.3, C.hautMur, s * z)] });
    segs([V(-B - 1.8, 0, s * z), V(B + 2, 0, s * z)], sol, G[v]);
  }
  { const o = { est, parent: G.ensemble, vues: ['ensemble'] };
    coter(V(-B, 0, B + 1.3), V(B, 0, B + 1.3), `≈ ${fr(2 * B)} m`, { ...o, rappel: [V(-B, 0, B), V(-B, 0, B + 1.5), V(B, 0, B), V(B, 0, B + 1.5)] });
    coter(V(B + 1.3, 0, B), V(B + 1.3, 0, -B), `≈ ${fr(2 * B)} m`, { ...o, rappel: [V(B, 0, B), V(B + 1.5, 0, B), V(B, 0, -B), V(B + 1.5, 0, -B)] }); }
  { const x = -.5, I = C.interieur / 2, y0 = C.sol, y1 = C.sol + C.hauteurPiece, o = { parent: G.coupe, vues: ['coupe'] };
    coter(V(x, y0 + .7, I), V(x, y0 + .7, -I), `${fr(2 * I)} m`, { ...o, t: .4 }); coter(V(x, y0, 3), V(x, y1, 3), `${fr(C.hauteurPiece)} m`, { ...o, t: .65 });
    coter(V(x, 0, B + 1.5), V(x, H, B + 1.5), `≈ ${fr(H)} m`, { ...o, est, rappel: [V(x, H, 0), V(x, H, B + 1.7)] });
    segs([V(x, 0, B + 2), V(x, 0, -B - 2.4)], sol, G.coupe);
    noter(V(x, C.hautMur + 1.2 * Math.tan(C.pente * Math.PI / 180), B - 1.2), V(x, H - .5, B - 1), `pente ${C.pente}°`, { ...o, est });
    noter(V(x, 1.9, -B + .1), V(x, 1.9, -B - 2), `bloc ≈ ${fr(C.mur * 100)} cm`, { ...o, est });
    if (etat.etape === 'apres') {
      noter(V(x, y1 + .16, -B + 1.5), V(x, 4.4, -B - 2), `laine ${fr(C.laineCombles * 100)} cm`, o);
      noter(V(x, 1.2, -I + C.laineMurs / 2), V(x, 1.2, -B - 2), `laine ${fr(C.laineMurs * 100)} cm`, o);
      noter(V(x, y0 - .11, -B + 1.2), V(x, .45, -B - 2), `laine ${fr(C.lainePlancher * 100)} cm`, o);
    } }
  if (etat.etape === 'apres') { // hauteurs des appareils, les mêmes que dans RénoSim
    const x = -.5, S = C.sol + .015, o = { parent: G.equipements, vues: ['equipements'] }, cm = v => `${fr(v * 100)} cm`;
    coter(V(x, S, PLACE.ballon + .02), V(x, S + TAILLES.ballon[1], PLACE.ballon + .02), cm(TAILLES.ballon[1]), { ...o, t: .22 });
    coter(V(x, S + .9, PLACE.module + .32), V(x, S + .9 + TAILLES.module[1], PLACE.module + .32), cm(TAILLES.module[1]), o);
    coter(V(x, .14, -B - .95), V(x, .14 + TAILLES.exterieur[1], -B - .95), cm(TAILLES.exterieur[1]), o);
  }
  voirCotes(); cotes.visible = enPlanche();
}
function voirCotes() { cotes.children.forEach(g => { g.visible = g.userData.vue === etat.vue; }); }

// --- Noms des équipements, en coupe
const noms = document.createElement('div'); noms.id = 'noms'; document.body.insertBefore(noms, $('cotes'));
let marques = [];
function nommer() {
  const C = COTES, l = enCoupe() && !enPertes() && !(enPlanche() && etat.vue === 'coupe') ? reperes({ coupe: -.75, apres: etat.etape === 'apres', sol: C.sol + .015, plafond: C.sol + C.hauteurPiece, laine: C.laineCombles, nord: cote(C) / 2 }) : [];
  marques = l.map(([texte, p, q]) => { const el = document.createElement('span'), trait = document.createElement('i'); el.textContent = texte; return { el, trait, p: V(...p), q: V(...q) }; }); noms.replaceChildren(...marques.map(m => m.trait), ...marques.map(m => m.el));
  document.body.classList.toggle('proche', etat.vue === 'equipements');
}

// --- Caméra
const VUES = {
  ile: { ensemble: { cible: [0, 2.6, 0], dir: [.62, .17, 1], l: 11, h: 6 }, facade: { cible: [0, 2.6, 0], dir: [0, .06, 1], l: 8, h: 4 }, coupe: { cible: [-1.5, 2.6, 0], dir: [1, .22, .28], l: 8, h: 4.2 }, arriere: { cible: [0, 2.3, 0], dir: [-.6, .24, -1], l: 10, h: 5 }, equipements: { cible: [-1.8, 1.95, -3.9], dir: [1, .16, .12], l: 3.4, h: 2.9 } },
  planche: { ensemble: { cible: [0, 2.2, 0], dir: [.62, .42, 1], l: 10.5, h: 5.8 }, facade: { cible: [0, 2.8, 0], dir: [0, 0, 1], l: 8.2, h: 4.7 }, coupe: { cible: [0, 2.7, -.3], dir: [1, 0, 0], l: 8.8, h: 3.6 }, arriere: { cible: [0, 2.8, 0], dir: [0, 0, -1], l: 8.2, h: 4.7 }, equipements: { cible: [0, 1.95, -3.9], dir: [1, 0, 0], l: 3.4, h: 2.9 } },
};
VUES.pertes = VUES.ile;
let trajet = null;
function cadrer(immediat) {
  const p = enPlanche(), v = VUES[etat.mode][etat.vue], fov = !p ? 28 : etat.vue === 'ensemble' ? 7 : 1.5, w = innerWidth, ht = innerHeight, etroit = w < 700, haut = etroit ? (enPertes() ? 262 : 100) : 60, bas = ht - $('outils').getBoundingClientRect().top + 14 + (etroit && p ? 50 : 0);
  const utile = (ht - haut - bas) / ht, tan = Math.tan(fov * Math.PI / 360), d = Math.max(v.h / utile, v.l / (w / ht)) / tan;
  const dir = V(...v.dir).normalize(), cible = V(...v.cible);
  if (enPertes() && !etroit) cible.addScaledVector(V(dir.z, 0, -dir.x).normalize(), 70 / ht * 2 * d * tan);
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
  const refaire = quoi === 'etape' || (quoi === 'vue' && enCoupe() !== coupee);
  if (refaire) { construire(); construireCotes(); } coupee = enCoupe();
  habiller(); voirCotes(); nommer(); direBilan(); if (quoi !== 'etape') cadrer(false);
}
let coupee = false;

const tmp = V(0, 0, 0);
function image(dt) {
  if (trajet) { trajet.t = Math.min(1, trajet.t + dt / .9); const k = 1 - (1 - trajet.t) ** 3; camera.position.lerpVectors(trajet.pos, trajet.but.pos, k); orbite.target.lerpVectors(trajet.cible, trajet.but.cible, k); if (trajet.t === 1) trajet = null; }
  temps += dt; if (T.helice) T.helice.rotation.z -= calme.matches ? 0 : dt * 5; if (flux.visible) placerFlux();
  orbite.update(); D.image(calme.matches ? 0 : dt, camera, dt); proj(); rendu.render(scene, camera);
  const pris = [];
  for (const m of marques) {
    const ecran = p => { tmp.copy(p).project(camera); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; }, demi = m.el.offsetWidth / 2 + 8, ht = m.el.offsetHeight + 4, [x0, y0] = ecran(m.p), [xq, yq] = ecran(m.q), x1 = THREE.MathUtils.clamp(xq, demi, innerWidth - demi); let y1 = yq;
    for (const [x, y, d] of pris) if (Math.abs(x - x1) < d + demi - 8 && Math.abs(y - y1) < ht) y1 = y + ht; // deux noms ne se recouvrent pas
    pris.push([x1, y1, demi]);
    m.el.style.transform = `translate(${x1.toFixed(1)}px,${y1.toFixed(1)}px) translate(-50%,-50%)`;
    m.trait.style.width = Math.hypot(x1 - x0, y1 - y0).toFixed(1) + 'px'; m.trait.style.transform = `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px) rotate(${Math.atan2(y1 - y0, x1 - x0).toFixed(4)}rad)`;
  }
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
construire(); construireCotes(); direBilan(); taille(); $('etat').remove();
let avant = 0; rendu.setAnimationLoop(t => { const dt = Math.min(.05, (t - avant) / 1000); avant = t; image(dt); });
window.atelier = { etat, appliquer, image, THREE, get T() { return T; }, fleches, BILAN, rendu, scene, camera };
