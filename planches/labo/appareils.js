// Capteur d'ambiance, sous-compteur, passerelle et coffret électrique, en mètres, face avant vers +z.
// Dimensions des appareils : fiches des fabricants. Le coffret et le câblage sont une proposition.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const APPAREILS = {
  capteur: { l: .120, h: .080, p: .025 },      // fiche Enginko MCF-LW12CO2E
  compteur: { l: .0878, h: .0905, p: .062 },   // fiche Ewattch SQUID Pro, 5 modules
  passerelle: { l: .165, h: .135, p: .036 },   // fiche MultiTech Conduit AP ; modèle exact supposé
  coffret: { l: .6, h: 1, p: .2 },             // estimation
};
/** Les quatre circuits suivis par le compteur, trois pinces chacun (une par phase). */
export const CIRCUITS = [['Ondulé', 0x7a4fb0], ['Éclairage', 0xe6a700], ['Prises', 0x2476c8], ['Autres', 0x5d6b70]];

export const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
export const mou = (x0, x1, y0, y1, z0, z1, r = .05, n = 3) => new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, n, r).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
export const tube = (r0, r1, h, x, y, z, n = 20) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
export const fusion = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));
export function atelier(nom) {
  const groupe = new THREE.Group(); groupe.name = nom;
  return { groupe, add(l, m, name, o = {}) { const k = new THREE.Mesh(fusion([l].flat()), m); k.name = name; k.castShadow = k.receiveShadow = true; Object.assign(k.userData, o); groupe.add(k); return k; } };
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o });
export const MA = {
  coque: std(0xf3f3f0, { roughness: .45 }), trou: std(0x2a2f33), vert: std(0x2fae5a, { emissive: 0x2fae5a, emissiveIntensity: .9 }), ambre: std(0xc98a2a), rouge: std(0xb5382f),
  gris: std(0xcfd2d1), marine: std(0x232c4c, { roughness: .4 }), noir: std(0x22262a), metal: std(0xaab2b5, { metalness: .6, roughness: .35 }), cuivre: std(0xb87448, { metalness: .5 }), tole: std(0xdfe2e0, { roughness: .5 }), disj: std(0xf4f4f1, { roughness: .5 }), manette: std(0x31383d), orange: std(0xe4662a),
  circuits: CIRCUITS.map(([, c]) => std(c, { roughness: .5 })),
};
const muet = { sansTrait: true }, doux = { lisse: true };

export function creerCapteur() {
  const { l, h, p } = APPAREILS.capteur, a = atelier('capteur'), f = p;
  a.add(mou(-l / 2, l / 2, -h / 2, h / 2, 0, p, .007, 5), MA.coque, 'coque', doux);
  // ouïes à gauche, grille ronde à droite, trois voyants au centre
  const fente = (x, y, w, t) => new THREE.BoxGeometry(t, w, .0012).rotateZ(-.25).translate(x, y, f);
  const trous = [...[0, 1, 2, 3, 4, 5].map(i => fente(-.050 + i * .0042, .029, .009, .0017)), ...[0, 1, 2, 3, 4, 5].map(i => fente(-.050 + i * .0046, -.024, .018, .0021))];
  for (const [r, n] of [[0, 1], [.0032, 6], [.0064, 12], [.0092, 18]]) for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI; trous.push(new THREE.CylinderGeometry(.0009, .0009, .0012, 8).rotateX(Math.PI / 2).translate(.040 + r * Math.cos(t), .022 + r * Math.sin(t), f)); }
  a.add(trous, MA.trou, 'ouies', muet);
  [MA.vert, MA.ambre, MA.rouge].forEach((m, i) => a.add(new THREE.CylinderGeometry(.0014, .0014, .0016, 14).rotateX(Math.PI / 2).translate(-.010 + i * .009, .021, f), m, 'led', muet));
  return a.groupe;
}
export function creerCompteur() {
  const { l, h, p } = APPAREILS.compteur, a = atelier('compteur'), X = l / 2, Y = h / 2;
  a.add([boite(-X, X, -Y, Y, 0, p * .72), boite(-X, X, -Y * .52, Y * .56, p * .72, p * .97)], MA.gris, 'boitier');
  a.add(boite(-X + .002, X - .002, -Y * .48, Y * .52, p * .97, p), MA.marine, 'facade');
  a.add([MA.vert, MA.noir, MA.noir].slice(0, 1).map(() => new THREE.CylinderGeometry(.0013, .0013, .001, 12).rotateX(Math.PI / 2).translate(-.020, .017, p)), MA.vert, 'voyant', muet);
  a.add([.010, .003].map(y => new THREE.CylinderGeometry(.0013, .0013, .001, 12).rotateX(Math.PI / 2).translate(-.020, y, p)), MA.gris, 'voyant', muet);
  a.add([boite(-.031, -.028, -.004, .005, p, p + .0006), ...[...Array(12)].map((_, i) => boite(-X + .006 + i * .0066, -X + .0105 + i * .0066, -Y - .003, -Y + .006, .012, .026))], MA.noir, 'connecteurs', muet);
  a.add(boite(-.012, .012, -Y - .014, -Y, .001, .003), MA.metal, 'patte', muet); a.add(boite(-.004, .004, -Y - .003, -Y + .002, .004, .010), MA.orange, 'verrou', muet);
  return a.groupe;
}
/** Pince ampèremétrique ouverte sur un câble vertical, centrée sur ce câble. */
export function creerPince(i) {
  const a = atelier('pince'), m = MA.circuits[i], e = .0115, s = new THREE.Shape(); s.moveTo(-e, -e); s.lineTo(e, -e); s.lineTo(e, e); s.lineTo(-e, e); s.closePath(); const t = new THREE.Path(); t.absarc(0, 0, .0052, 0, 2 * Math.PI, true); s.holes.push(t);
  a.add([new THREE.ExtrudeGeometry(s, { depth: .026, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2).translate(0, -.013, 0)], m, 'pince-' + i); a.add(boite(-e - .0004, e + .0004, -.0135, .0135, -.0008, .0008), MA.noir, 'joint', muet);
  return a.groupe;
}
export function creerPasserelle() {
  const { l, h, p } = APPAREILS.passerelle, a = atelier('passerelle');
  a.add(mou(-l / 2, l / 2, -h / 2, h / 2, 0, p, .012, 4), MA.coque, 'coque', doux); a.add([0, 1, 2, 3].map(i => new THREE.CylinderGeometry(.0018, .0018, .001, 10).rotateX(Math.PI / 2).translate(-.024 + i * .016, -.045, p)), MA.vert, 'voyant', muet); return a.groupe;
}
/** Coffret ouvert, origine au centre du fond. */
export function creerCoffret() {
  const { l, h, p } = APPAREILS.coffret, a = atelier('coffret'), X = l / 2, Y = h / 2, e = .012, rails = [.32, .06, -.26];
  a.add([boite(-X, X, -Y, Y, 0, e), boite(-X, -X + e, -Y, Y, e, p), boite(X - e, X, -Y, Y, e, p), boite(-X + e, X - e, Y - e, Y, e, p), boite(-X + e, X - e, -Y, -Y + e, e, p)], MA.tole, 'caisse');
  const porte = atelier('porte'); porte.add(boite(0, l, -Y, Y, 0, .015), MA.tole, 'porte'); porte.add(boite(l - .04, l - .025, -.06, .06, .015, .03), MA.noir, 'serrure', muet); porte.groupe.position.set(-X, 0, p); porte.groupe.rotation.y = -2.0; a.groupe.add(porte.groupe);
  a.add(rails.map(y => boite(-.25, .25, y - .0175, y + .0175, .05, .057)), MA.metal, 'rails', muet);
  const Z = .057, mod = .0175, disj = (x, y, n, haut = .085) => [boite(x, x + n * mod - .0006, y - haut / 2, y + haut / 2, Z, Z + .045), boite(x, x + n * mod - .0006, y - .0225, y + .0225, Z + .045, Z + .066)], man = (x, y, n) => boite(x + .004, x + n * mod - .0045, y - .007, y + .007, Z + .066, Z + .076);
  // rang du haut : arrivée générale et différentiels ; rang du bas : les départs, un groupe par circuit
  const D = [], N = []; for (const [x, n] of [[-.24, 4], [-.14, 4], [-.06, 4], [.02, 4], [.10, 4]]) { D.push(...disj(x, rails[0], n)); N.push(man(x, rails[0], n)); }
  const cx = c => -.232 + c * .122, phases = []; for (let c = 0; c < 4; c++) { for (let k = 0; k < 6; k++) { D.push(...disj(cx(c) + k * mod, rails[2], 1)); N.push(man(cx(c) + k * mod, rails[2], 1)); } }
  a.add(D, MA.disj, 'disjoncteurs'); a.add(N, MA.manette, 'manettes', muet);
  a.add([boite(.12, .19, rails[1] - .045, rails[1] + .045, Z, Z + .06)], MA.disj, 'alimentation');
  const sq = creerCompteur(); sq.position.set(-.06, rails[1], Z); a.groupe.add(sq); const { l: sl, h: sh } = APPAREILS.compteur;
  // câbles : du rang du haut aux départs, par les côtés ; une pince par phase
  const V = (x, y, z) => new THREE.Vector3(x, y, z), fil = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 36, r, 8), gros = [], fins = [], yP = -.135;
  const boutZ = Z + .03;
  for (let c = 0; c < 4; c++) for (let k = 0; k < 3; k++) {
    const x = cx(c) + .0165 + k * .036, i = c * 3 + k; phases.push([x, c]);
    gros.push(fil([V(x, rails[2] + .042, boutZ), V(x, yP, boutZ), V(x, yP + .05, boutZ - .012), V(x, -.02, .03), V(x * .8, rails[0] - .1, .03), V(-.22 + i * .034, rails[0] - .043, boutZ)], .0042));
    const p = creerPince(c); p.position.set(x, yP, boutZ); a.groupe.add(p);
    const sx = -.06 - sl / 2 + .008 + i * .0066; fins.push(fil([V(x, yP + .012, boutZ + .011), V(x * .7 + sx * .3, yP + .045, boutZ + .034), V(sx, rails[1] - sh / 2 - .035, Z + .035), V(sx, rails[1] - sh / 2 - .002, Z + .019)], .0014));
  }
  a.add(gros, MA.manette, 'cables', muet); a.add(fins, MA.noir, 'fils', muet); a.add(fil([V(.155, rails[1] - .045, Z + .03), V(.15, rails[1] - .075, Z + .05), V(.05, rails[1] - .07, Z + .05), V(-.02, rails[1] - .046, Z + .03)], .002), MA.orange, 'alim', muet);
  a.compteur = sq; return a.groupe;
}
