// Le monde de l'île : relief, machines (modèles cotés réduits à l'échelle de la maquette), bâtiments simples, voie et réseau.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creerEolienne } from './machines/eolienne.js';
import { creerTable, pas, COTES as PV } from './machines/panneau.js';
import { creerMaison } from './machines/maison.js';
import { creerBatterie } from './machines/batterie.js';
import { creerTrain, creerGare, COTES as TR } from './machines/train.js';

import { creerEcole, creerUsine, creerLabo, creerPoste, cloture, VITRE } from './batiments.js';
import { creerSol, creerMer, creerVegetation, creerHerbe, temps, BRUIT } from './paysage.js';
import { sol, chemin } from './relief-outils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, PI } = Math;
export const R = a => 7.9 + .75 * sin(2 * a + .6) + .5 * sin(3 * a + 2) + .28 * sin(5 * a);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });
const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const HUB = V(.2, 0, .1);
/** Fine irrégularité de teinte et de rugosité, pour que les surfaces ne soient plus parfaitement unies. */
const FORCE = { tuile: .5, ardoise: .3, brique: .4, enduit: .12, beton: .22, bois: .3, soubassement: .25, blanc: .06, bardage: .08, tole: .12 };
function patiner(m) {
  if (m.userData.patine || !m.isMeshStandardMaterial) return; m.userData.patine = true; const k = (FORCE[m.name] ?? .08).toFixed(3), rang = m.name === 'tuile' ? 'pv*=1.+.2*(h31(floor(vec3(vObj.x*4.6,vObj.y*5.5,vObj.z*2.8)))-.5);' : '';
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;\n' + BRUIT).replace('#include <color_fragment>', `#include <color_fragment>\n{float n=br3(vObj*.9)*.55+br3(vObj*3.7)*.3+br3(vObj*17.)*.15;float pv=1.+${k}*(n-.5)*2.;${rang}pv*=mix(.82,1.,smoothstep(-.1,.7,vObj.y));diffuseColor.rgb*=pv;}`); }; m.customProgramCacheKey = () => 'patine' + k + rang.length;
}

// Regroupe un modèle en un seul maillage par matière : beaucoup moins d'appels de dessin.
function cuire(racine, { sauf = [], coupe = null } = {}) {
  racine.updateMatrixWorld(true); const inv = racine.matrixWorld.clone().invert(), lots = new Map();
  (function va(o) {
    if (o === coupe || sauf.includes(o.name) || o.visible === false) return;
    if (o.isMesh && !o.isInstancedMesh) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k) && !(k === 'uv' && o.material.map)) g.deleteAttribute(k); g.clearGroups(); (lots.get(o.material) ?? lots.set(o.material, []).get(o.material)).push(g); }
    o.children.forEach(va);
  })(racine);
  const s = new THREE.Group(); lots.forEach((l, m) => { patiner(m); const k = new THREE.Mesh(mergeGeometries(l), m); k.castShadow = k.receiveShadow = true; s.add(k); }); return s;
}
export function creerMonde({ couleur, ombre, detail, fin }) {
  const monde = new THREE.Group(), fixe = (g, m, p = monde) => { const k = new THREE.Mesh(g, m); k.castShadow = k.receiveShadow = true; p.add(k); return k; };
  // --- Paysage
  const mer = creerMer(detail); monde.add(creerSol({ couleur, ombre, detail, fin }), mer);

  // --- Voie en boucle et train
  const tour = new THREE.CatmullRomCurve3([...Array(48)].map((_, i) => { const a = -i / 48 * 2 * PI, r = R(a) * .87; return V(r * cos(a), .07, r * sin(a)); }), true); tour.arcLengthDivisions = 1200;
  const long = tour.getLength(), ruban = (e0, e1, y, n = 400, u0 = 0, u1 = 1) => { const p = [], ix = []; for (let i = 0; i <= n; i++) { const u = (u0 + (u1 - u0) * i / n + 1) % 1, c = tour.getPointAt(u), t = tour.getTangentAt(u), nx = -t.z, nz = t.x; p.push(c.x + nx * e0, y, c.z + nz * e0, c.x + nx * e1, y, c.z + nz * e1); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const plat = (c, o = {}) => mat(c, { side: THREE.DoubleSide, roughness: 1, ...o });
  fixe(ruban(-.17, .17, .012), plat(0x8d8172)).castShadow = false; for (const s of [-1, 1]) fixe(ruban(s * .048 - .007, s * .048 + .007, .045, 700), plat(0x8b8783, { metalness: .8, roughness: .35 })).castShadow = false;
  { const n = Math.round(long / .1), t = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .02, .21), mat(0x5c4a3c), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.copy(tour.getPointAt(i / n)).setY(.026); const q = tour.getTangentAt(i / n); o.rotation.y = Math.atan2(-q.z, q.x); o.updateMatrix(); t.setMatrixAt(i, o.matrix); } t.receiveShadow = true; monde.add(t); }
  const Et = .065, modele = creerTrain(); modele.lever(1);
  const caisses = modele.caisses.map(({ groupe: c, l, pivots }) => { const k = cuire(c), g = new THREE.Group(), x = c.position.x * Et; k.position.set(0, 0, 0); k.rotation.y = c.rotation.y; g.add(k); g.scale.setScalar(Et); monde.add(g); return { g, x, p: pivots.map(p => p * Et) }; });
  const surVoie = s => tour.getPointAt((s / long % 1 + 1) % 1);
  function poserTrain(d) { for (const { g, x, p } of caisses) { const a = surVoie(d + x + p[0]), b = surVoie(d + x + p[1]), q = b.clone().sub(a); g.position.copy(a).addScaledVector(q, -p[0] / (p[1] - p[0])).setY(.047); g.rotation.y = Math.atan2(-q.z, q.x); } }
  // caténaire : poteaux à l'extérieur de la boucle, fil au-dessus de la voie
  { const yf = .047 + TR.fil * Et, n = 36, m = mat(0x5f7078), geo = mergeGeometries([new THREE.BoxGeometry(.022, yf + .1, .022).translate(0, (yf + .1) / 2, .2), new THREE.BoxGeometry(.014, .014, .22).translate(0, yf + .05, .1)]), po = new THREE.InstancedMesh(geo, m, n), o = new THREE.Object3D(), pts = [...Array(n)].map((_, i) => tour.getPointAt(i / n));
    pts.forEach((p, i) => { const t = tour.getTangentAt(i / n), e = -t.z * p.x + t.x * p.z > 0 ? 1 : -1; o.position.copy(p).setY(0); o.rotation.y = Math.atan2(-t.z * e, t.x * e); o.updateMatrix(); po.setMatrixAt(i, o.matrix); }); po.castShadow = true; monde.add(po);
    const fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(200)].map((_, i) => tour.getPointAt(i / 200).setY(yf)), true), 400, .006, 4, true), m); monde.add(fil); }
  const axe = [...Array(240)].map((_, i) => tour.getPointAt(i / 240)), distVoie = (x, z) => Math.sqrt(Math.min(...axe.map(p => (p.x - x) ** 2 + (p.z - z) ** 2)));
  // gare : au plus près de l'angle voulu, quai le long de la courbe, bâtiment vers l'intérieur
  let ug = 0, dm = 9; for (let i = 0; i < 1200; i++) { const p = tour.getPointAt(i / 1200), d = Math.abs(Math.atan2(p.z, p.x) - 1.02); if (d < dm) { dm = d; ug = i / 1200; } }
  { const c = tour.getPointAt(ug), t = tour.getTangentAt(ug), n = V(-t.z, 0, t.x), s = n.dot(c) > 0 ? -1 : 1, k = 2.45 / long, haut = .075; fixe(ruban(s * .17, s * .5, haut, 60, ug - k, ug + k), plat(0xb9b2a4)).castShadow = false; fixe(ruban(s * .165, s * .2, haut + .002, 60, ug - k, ug + k), plat(0xe8e4d8)).castShadow = false;
    const g = cuire(creerGare(), { sauf: ['quai', 'bordure'] }), e = c.clone().addScaledVector(n, s * .05); g.scale.setScalar(.075); g.position.set(e.x, .04, e.z); g.rotation.y = Math.atan2(-n.x * s, -n.z * s); monde.add(g); }

  // --- Machines cotées
  const Ee = .03, eol = creerEolienne({ epais: 1.6 }), corps = cuire(eol.groupe, { coupe: eol.rotor }), helice = cuire(eol.rotor); eol.groupe.updateMatrixWorld(true); const mr = eol.rotor.matrixWorld.clone(), rotors = [];
  for (const [x, z, a] of [[-4.75, -2.0, .3], [-3.15, -2.95, 1.2], [-2.35, -4.55, 3.5]]) { const g = new THREE.Group(), p = new THREE.Group(), h = helice.clone(); g.add(corps.clone(), p); mr.decompose(p.position, p.quaternion, p.scale); p.add(h); h.rotation.z = a; rotors.push(h); g.scale.setScalar(Ee); g.position.set(x, sol(x, z), z); g.rotation.y = PI / 4 + (a - 2) * .04; monde.add(g); }
  const Ep = .085, table = cuire(creerTable().groupe); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const g = table.clone(); g.scale.setScalar(Ep); g.position.set(3.05 + j * 1.38, 0, -3.15 + i * (pas(PV) * Ep + .02)); monde.add(g); }
  const maison = creerMaison({ etat: 'apres' }), mg = cuire(maison.groupe, { sauf: ['couverture'] }); mg.scale.setScalar(.17); mg.position.set(-1.0, 0, 4.15); mg.rotation.y = .35; monde.add(mg);
  const bat = creerBatterie({ detail: false }); bat.charger(1); const bg = cuire(bat.groupe); for (let i = 0; i < 4; i++) { const g = bg.clone(); g.scale.setScalar(.17); g.position.set(1.25 + i * .56, 0, 2.75 - i * .04); g.rotation.y = PI / 2; monde.add(g); }

  // --- Bâtiments d'ambiance
  const place = (c, x, z, ry = 0, e = .17, y = 0) => { const k = cuire(c); k.scale.setScalar(e); k.position.set(x, y, z); k.rotation.y = ry; monde.add(k); return k; }, vitre = VITRE;
  place(creerPoste(), HUB.x - .05, HUB.z); place(creerEcole(), -4.85, 1.95, .25); place(creerUsine(), 4.2, .75); place(creerLabo(), .75, -4.4);
  { const g = new THREE.Group(); g.add(new THREE.Mesh(mergeGeometries(cloture([[-9.3, 9], [9.3, 9], [9.3, -10], [-9.3, -10], [-9.3, 9]], 1.7, 2, [0, 1]).map(q => q.toNonIndexed())), mat(0x8d999e, { metalness: .5, roughness: .5 }))); place(g, 3.75, -2.55); }
  monde.add(creerVegetation([[.2, .1, .85], [3.05, -2.0, 1.1], [4.4, -2.0, 1.1], [3.05, -3.2, 1.1], [4.4, -3.2, 1.1], [-1, 4.15, 1.45], [-4.85, 1.95, 1.4], [4.35, .75, 1.5], [.75, -4.4, 1.05], [1.6, 2.7, .85], [2.6, 2.7, .85], [1.9, 4.4, .9], [-4.75, -2, .35], [-3.15, -2.95, .35], [-2.35, -4.55, .35]], distVoie, fin), creerHerbe(couleur, ombre, fin));

  // --- Réseau : câbles le long des chemins ; des impulsions lumineuses montrent le sens et la force du courant
  const cables = {};
  for (const nom of ['eolien', 'solaire', 'maison', 'ecole', 'usine', 'labo', 'batterie', 'gare']) {
    const c = chemin(nom, 24), p = [], u = [], ix = []; let l = 0; c.forEach(([x, z], i) => { const [a, b] = [c[Math.max(0, i - 1)], c[Math.min(c.length - 1, i + 1)]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if (i) l += Math.hypot(x - c[i - 1][0], z - c[i - 1][1]); for (const e of [.135, .185]) { const X = x + nx * e, Z = z + nz * e; p.push(X, sol(X, Z) + .022, Z); u.push(e < .16 ? 0 : 1, l); } if (i) { const k = 2 * i; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    const phase = { value: 0 }, force = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: 0x8a6a14, roughness: .6, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'cable';
    m.onBeforeCompile = s => { s.uniforms.phase = phase; s.uniforms.force = force; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;uniform float phase,force;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float f=fract(vC.y/.42-phase);float k=smoothstep(0.,.55,f)*smoothstep(1.,.93,f);totalEmissiveRadiance+=vec3(1.,.52,.04)*(.12+2.2*k*force)*(1.-.55*abs(vC.x*2.-1.));}'); };
    const k = fixe(g, m); k.castShadow = false; k.name = 'cable'; cables[nom] = { phase, force };
  }
  function couler(dt, debits) { for (const [nom, c] of Object.entries(cables)) { const v = debits[nom] ?? 0; c.phase.value = (c.phase.value + dt * v / .42) % 1; c.force.value = Math.min(1, v * 6); } }

  return { groupe: monde, train: caisses.map(c => c.g), temps, rotors, couler, poserTrain, longueur: long, arretGare: ug * long, nuit(n) { vitre.emissiveIntensity = n * .9; const v = maison.materiaux.vitre; v.emissive.set(0xffb347); v.emissiveIntensity = n * .9; },
    lieux: { eolien: V(-3.15, 5.5, -2.95), solaire: V(5.0, .4, -2.9), maison: V(-1, 1.25, 4.15), ecole: V(-4.85, 1.45, 1.95), batterie: V(2.75, .7, 2.6), gare: V(4.15, .5, 4.75), usine: V(4.35, 1.4, .75), labo: V(.75, 1.65, -4.4) } };
}
