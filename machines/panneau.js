// Table photovoltaïque paramétrique, unités en mètres. x : est, y : haut, z : sud.
// Toutes les dimensions sont dans COTES : changer une valeur ici suffit à corriger le modèle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COTES = {
  longueur: 15,          // sourcé (avis MRAe, Beaupréau-en-Mauges)
  profondeur: 4.5,       // sourcé, mesurée dans le plan des modules
  moduleLargeur: 1.13,   // sourcé
  moduleHauteur: 2.25,   // sourcé, arrondi : le dessin garde 12 mm de jeu entre les deux rangées
  colonnes: 13,          // déduit des dimensions
  rangs: 2,              // déduit des dimensions
  bordBas: .8,           // sourcé
  inclinaison: 20,       // degrés, haut de la plage sourcée (15 à 20)
  espace: 2.7,           // sourcé, entre deux rangées
  epaisseur: .035,       // estimation
  portiques: 5,          // estimation
  entraxe: 3,            // entre portiques, estimation
  poteaux: [.95, 3.45],  // position le long de la pente, estimation
  pannes: [.5, 1.75, 2.75, 4.0], // estimation
};
const rad = THREE.MathUtils.degToRad, JEU = .012, PANNE = .08, POUTRE = .13;

/** Hauteur du bord haut et pas entre rangées, calculés. */
export const bordHaut = C => C.bordBas + C.profondeur * Math.sin(rad(C.inclinaison));
export const pas = C => C.profondeur * Math.cos(rad(C.inclinaison)) + C.espace;

/** Profilé en C extrudé le long de z, centré, ouverture vers +x. l : largeur, h : hauteur. */
function profileC(l, h, long, e = .005, levre = .018) {
  const a = l / 2, b = h / 2, s = new THREE.Shape();
  [[-a, -b], [a, -b], [a, -b + levre], [a - e, -b + levre], [a - e, -b + e], [-a + e, -b + e], [-a + e, b - e], [a - e, b - e], [a - e, b - levre], [a, b - levre], [a, b], [-a, b]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p));
  return new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false }).translate(0, 0, -long / 2);
}
const boite = (l, h, p, x, y, z) => new THREE.BoxGeometry(l, h, p).translate(x, y, z);
const fusion = liste => mergeGeometries(liste.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));

/** Face avant d'un module : 6 × 24 demi-cellules. */
function textureCellules(encre) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const x = c.getContext('2d'), m = 14, milieu = 16, l = (512 - 2 * m) / 6, h = (1024 - 2 * m - milieu) / 24;
  x.fillStyle = encre ? '#fff' : '#c9d2de'; x.fillRect(0, 0, 512, 1024);
  for (let r = 0; r < 24; r++) for (let k = 0; k < 6; k++) {
    const X = m + k * l + 2, Y = m + r * h + (r > 11 ? milieu : 0) + 1.5, L = l - 4, H = h - 3;
    x.fillStyle = encre ? '#33417f' : '#1b2b57'; x.fillRect(X, Y, L, H);
    if (!encre) { x.fillStyle = 'rgba(190,205,230,.28)'; for (let i = 1; i < 6; i++) x.fillRect(X + L * i / 6 - .5, Y, 1, H); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function creerTable({ cotes = COTES } = {}) {
  const C = cotes, th = rad(C.inclinaison), cs = Math.cos(th), sn = Math.sin(th), groupe = new THREE.Group(); groupe.name = 'table';
  const M = {
    cellules: new THREE.MeshPhysicalMaterial({ name: 'cellules', map: textureCellules(false), roughness: .32, metalness: 0, clearcoat: .6, clearcoatRoughness: .15, shadowSide: THREE.DoubleSide }),
    encre: new THREE.MeshBasicMaterial({ name: 'encre', map: textureCellules(true), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    cadre: new THREE.MeshStandardMaterial({ name: 'cadre', color: 0xdde2e5, roughness: .4, metalness: .1 }),
    dos: new THREE.MeshStandardMaterial({ name: 'dos', color: 0xeef1f1, roughness: .8 }),
    acier: new THREE.MeshStandardMaterial({ name: 'acier', color: 0xb4c0c5, roughness: .5, metalness: .1 }),
    noir: new THREE.MeshStandardMaterial({ name: 'noir', color: 0x20262b, roughness: .7 }),
  };
  const ajouter = (g, m, parent, nom) => { const o = new THREE.Mesh(g, m); o.name = nom; o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // Repère du plan des modules : x le long de la table, y perpendiculaire, z = -distance depuis le bord bas
  const plan = new THREE.Group(); plan.name = 'plan'; plan.rotation.x = th; plan.position.set(0, C.bordBas, C.profondeur * cs / 2); groupe.add(plan);
  const W = C.moduleLargeur, H = (C.profondeur - JEU * (C.rangs - 1)) / C.rangs, e = C.epaisseur, b = .012;
  const jx = (C.longueur - C.colonnes * W) / (C.colonnes - 1), X = k => -C.longueur / 2 + W / 2 + k * (W + jx), D = r => H / 2 + r * (H + JEU);
  const verre = [], cadre = [], dos = [], noir = [], brides = [];
  for (let r = 0; r < C.rangs; r++) for (let k = 0; k < C.colonnes; k++) {
    const x = X(k), z = -D(r);
    verre.push(new THREE.PlaneGeometry(W - 2 * b, H - 2 * b).rotateX(-Math.PI / 2).translate(x, -.002, z));
    dos.push(new THREE.PlaneGeometry(W - 2 * b, H - 2 * b).rotateX(Math.PI / 2).translate(x, -.008, z));
    for (const s of [-1, 1]) cadre.push(boite(W, e, b, x, -e / 2, z + s * (H - b) / 2), boite(b, e, H - 2 * b, x + s * (W - b) / 2, -e / 2, z));
    noir.push(boite(.13, .024, .09, x, -.021, z - .12));
    if (k < C.colonnes - 1) { // câble d'un boîtier au suivant, avec un léger ventre
      const p = i => new THREE.Vector3(x + .065 + (W + jx - .13) * i, -.03 - .11 * Math.sin(Math.PI * i), z - .12);
      noir.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(p)), 14, .006, 6));
    }
  }
  for (const d of C.pannes) for (let k = 0; k <= C.colonnes; k++) {
    const x = k === 0 ? -C.longueur / 2 - .012 : k === C.colonnes ? C.longueur / 2 + .012 : X(k) - W / 2 - jx / 2;
    brides.push(boite(k % C.colonnes ? .05 : .03, .005, .06, x, .0035, -d), boite(.012, e, .04, x, -e / 2, -d));
  }
  const V = mergeGeometries(verre); ajouter(V, M.cellules, plan, 'cellules').userData.papier = M.encre;
  ajouter(fusion(cadre), M.cadre, plan, 'cadres'); ajouter(mergeGeometries(dos), M.dos, plan, 'dos').castShadow = false;
  ajouter(fusion(noir), M.noir, plan, 'cables').userData.sansTrait = true; ajouter(fusion(brides), M.cadre, plan, 'brides');

  // --- Structure
  const pannes = C.pannes.map(d => profileC(.05, PANNE, C.longueur + .06).rotateY(Math.PI / 2).translate(0, -e - PANNE / 2, -d));
  ajouter(fusion(pannes), M.acier, plan, 'pannes');
  const poutres = [], sol = [], boulons = [], x0 = -(C.portiques - 1) / 2 * C.entraxe, hp = -e - PANNE - POUTRE / 2;
  const monde = (d, h) => [C.bordBas + d * sn + h * cs, C.profondeur * cs / 2 - d * cs + h * sn];
  for (let i = 0; i < C.portiques; i++) {
    const x = x0 + i * C.entraxe;
    poutres.push(profileC(.06, POUTRE, C.profondeur - .5).translate(x, hp, -C.profondeur / 2));
    for (const d of C.pannes) poutres.push(boite(.09, .07, .006, x, -e - PANNE / 2, -d + .03));
    const px = x - .058;
    const [yh, zh] = monde(C.poteaux[1], hp + .03), [yb, zb] = monde(C.poteaux[0], hp + .03), bas = -.6;
    for (const [y, z] of [[yb, zb], [yh, zh]]) {
      sol.push(profileC(.05, .1, y - bas).rotateX(Math.PI / 2).translate(px, (y + bas) / 2, z));
      for (const k of [-.03, .03]) boulons.push(new THREE.CylinderGeometry(.013, .013, .016, 6).rotateZ(Math.PI / 2).translate(px - .032, y - .06, z + k));
    }
    // contrefiche : du poteau arrière à la poutre
    const [y1, z1] = monde(1.9, hp), y2 = .55, L = Math.hypot(y1 - y2, z1 - zh), a = Math.atan2(y1 - y2, z1 - zh);
    sol.push(profileC(.04, .05, L).rotateX(-a).translate(x + .052, (y1 + y2) / 2, (z1 + zh) / 2));
    sol.push(boite(.1, .012, .012, x, y2 + .01, zh)); 
    for (const [y, z] of [[y1, z1], [y2 + .01, zh]]) boulons.push(new THREE.CylinderGeometry(.013, .013, .016, 6).rotateZ(Math.PI / 2).translate(x + .08, y, z));
  }
  ajouter(fusion(poutres), M.acier, plan, 'poutres'); ajouter(fusion(sol), M.acier, groupe, 'poteaux'); ajouter(fusion(boulons), M.cadre, groupe, 'boulons').userData.sansTrait = true;
  return { groupe, plan, materiaux: M, cotes: C };
}

const LAT = rad(47.2); // Beaupréau-en-Mauges
/** Direction du soleil (heure solaire) : x est, y haut, z sud. */
export function soleilA(heure, declinaison) {
  const h = rad((heure - 12) * 15), d = rad(declinaison);
  return new THREE.Vector3(-Math.cos(d) * Math.sin(h), Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(h), Math.sin(LAT) * Math.cos(d) * Math.cos(h) - Math.cos(LAT) * Math.sin(d));
}
/** Part de la pente ombrée par la rangée de devant, pour des rangées très longues. */
export function ombre(dir, C = COTES) {
  if (dir.y <= 0 || dir.z <= 0) return 0;
  const t = dir.y / dir.z, a = rad(C.inclinaison), d = (C.profondeur * Math.sin(a) - C.espace * t) / (Math.sin(a) + Math.cos(a) * t);
  return THREE.MathUtils.clamp(d / C.profondeur, 0, 1);
}
