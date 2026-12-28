// Outils de construction, presse et compresseur, en mètres. x : est, y : haut, z : sud (façade des quais).
// Encombrements de la presse et du compresseur : fiches de fabricants. Leur forme est simplifiée.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const MACHINES = { presse: { l: 2.144, h: 1.443, p: 2.28, moteur: 75 }, compresseur: { l: 1.68, h: 1.98, p: 1.221, moteur: 55 } };
const PI = Math.PI;
export const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
export const mou = (x0, x1, y0, y1, z0, z1, r = .05, n = 2) => new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, n, r).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** Cylindre ou cône vertical : r0 en bas, r1 en haut. */
export const tube = (r0, r1, h, x, y, z, n = 24) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
/** Cylindre couché, centré, le long de x ou de z. */
export const couche = (r, l, x, y, z, a = 'x', n = 28) => { const g = new THREE.CylinderGeometry(r, r, l, n); return (a === 'x' ? g.rotateZ(PI / 2) : g.rotateX(PI / 2)).translate(x, y, z); };
/** Barre droite entre deux points. */
export const barre = (a, b, r, n = 10) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r, r, l, n).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a); };
/** Tuyau coudé : segments droits, coudes arrondis. */
export function tuyau(pts, r, rayon = r * 2.4, n = 16) {
  const P = pts.map(p => new THREE.Vector3(...p)), c = new THREE.CurvePath(); let d = P[0];
  for (let i = 1; i < P.length - 1; i++) { const a = P[i].clone().add(P[i - 1].clone().sub(P[i]).setLength(rayon)), b = P[i].clone().add(P[i + 1].clone().sub(P[i]).setLength(rayon)); c.add(new THREE.LineCurve3(d, a)); c.add(new THREE.QuadraticBezierCurve3(a, P[i], b)); d = b; }
  c.add(new THREE.LineCurve3(d, P.at(-1))); return new THREE.TubeGeometry(c, P.length * 14, r, n);
}
export const fusion = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));
export function atelier(nom) {
  const groupe = new THREE.Group(); groupe.name = nom;
  return { groupe, add(l, m, name, o = {}) { const k = new THREE.Mesh(fusion([l].flat(3)), m); k.name = name; k.castShadow = k.receiveShadow = true; Object.assign(k.userData, o); groupe.add(k); return k; } };
}
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });
export const MA = {
  acier: std(0xb9bfc0, { roughness: .38, metalness: .55 }), fonte: std(0x8d979b, { roughness: .5, metalness: .3 }), noir: std(0x262b2f), socle: std(0x4b555b, { roughness: .6, metalness: .3 }), jaune: std(0xe9b21c, { roughness: .5 }), blanc: std(0xeef0ee, { roughness: .45 }),
  ecran: std(0x0e2a3a, { emissive: 0x4fb3d9, emissiveIntensity: .8, roughness: .2 }), moteur: std(0x1f6f9f, { roughness: .45, metalness: .2 }), neuf: std(0x2b7f8f, { roughness: .42, metalness: .1 }),
};
const muet = { sansTrait: true }, doux = { lisse: true };

/** Moteur électrique couché : carter à ailettes, capot, boîte à bornes. */
export const moteur = (x, y, z, r, l, a = 'z') => {
  const k = a === 'z' ? (g => g) : (g => g.rotateY(PI / 2)), corps = [couche(r * .9, l * .74, 0, 0, 0, 'z'), couche(r, l * .16, 0, 0, -l * .42, 'z'), couche(r * .8, l * .1, 0, 0, l * .42, 'z'), ...[...Array(20)].map((_, i) => new THREE.BoxGeometry(.012, r * .16, l * .7).translate(0, r * .94, 0).rotateZ(i / 20 * 2 * PI)), boite(-r * .45, r * .45, r * .8, r * 1.35, -l * .12, l * .2), boite(-r * .85, r * .85, -r * 1.12, -r * .8, -l * .3, l * .3)];
  return corps.map(g => k(g).translate(x, y, z));
};

/** Presse à granuler, origine au sol, au centre. Deux moteurs de part et d'autre, filière en façade. */
export function creerPresse() {
  const { l, h, p } = MACHINES.presse, a = atelier('presse'), X = l / 2, Z = p / 2, yc = .88, rf = h - yc;
  a.add([boite(-X, X, 0, .16, -Z, Z - .3), boite(-X, X, .16, .2, -Z, -Z + .06)], MA.socle, 'p-socle');
  a.add([mou(-.44, .44, .16, 1.3, -.86, .3, .06), boite(-.36, .36, 1.3, 1.36, -.7, .1)], MA.blanc, 'p-corps');
  a.add(mou(-X + .02, X - .02, .24, 1.2, -Z, -Z + .22, .07), MA.jaune, 'p-carter');
  a.add([couche(rf, .42, 0, yc, .5, 'z', 48), couche(rf - .05, .1, 0, yc, .74, 'z', 48)], MA.blanc, 'p-filiere', doux);
  a.add([couche(.3, .04, 0, yc, .81, 'z', 40), ...[...Array(12)].map((_, i) => couche(.02, .03, .43 * Math.cos(i * PI / 6), yc + .43 * Math.sin(i * PI / 6), .8, 'z', 10)), barre([.2, yc - .1, .9], [.2, yc + .1, .9], .014), boite(-.62, -.52, yc - .22, yc + .22, .56, .78)], MA.fonte, 'p-porte', muet);
  a.add([boite(-.24, .24, .16, .42, .3, .72), new THREE.BoxGeometry(.44, .04, .6).rotateX(.5).translate(0, .26, .92)], MA.acier, 'p-sortie');
  const m = a.add([-1, 1].map(s => moteur(s * .76, .56, -.3, .27, 1.16)), MA.moteur, 'p-moteurs');
  a.add([-1, 1].map(s => [boite(s * .76 - .2, s * .76 + .2, .16, .27, -.7, .1)]), MA.socle, 'p-cales', muet);
  a.moteurs = m; return a.groupe;
}
/** Compresseur à vis capoté, origine au sol, au centre, façade vers +z. */
export function creerCompresseur() {
  const { l, h, p } = MACHINES.compresseur, a = atelier('compresseur'), X = l / 2, Z = p / 2;
  a.add(boite(-X + .04, X - .04, 0, .12, -Z + .04, Z - .04), MA.noir, 'c-socle');
  a.add(mou(-X, X, .12, h - .06, -Z, Z, .05, 3), MA.neuf, 'c-capot', doux); a.add(boite(-X + .08, X - .08, h - .07, h, -Z + .1, Z - .1), MA.noir, 'c-toit');
  a.add([boite(X * .3, X - .1, 1.02, 1.72, Z - .02, Z + .004)], MA.blanc, 'c-facade'); a.add(boite(X * .42, X * .8, 1.36, 1.6, Z, Z + .012), MA.ecran, 'c-ecran', muet);
  a.add([...[...Array(9)].map((_, i) => boite(-X + .14, -.12, .3 + i * .075, .335 + i * .075, Z - .01, Z + .006)), boite(-.02, -.008, .16, h - .1, Z - .01, Z + .003), ...[...Array(8)].map((_, i) => boite(X - .01, X + .004, 1.1 + i * .075, 1.135 + i * .075, -.4, .4)), couche(.045, .02, X * .62, 1.16, Z + .01, 'z', 16)], MA.noir, 'c-grilles', muet);
  return a.groupe;
}
