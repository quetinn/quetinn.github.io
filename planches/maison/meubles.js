// Mobilier de la partie ouest de la maison, celle que montre la coupe. Unités en mètres, même repère que maison.js.
// Séjour au sud (z > cloison), chambre au nord. Tout est une proposition d'ambiance, sans cote.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const fusion = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));
const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const mou = (x0, x1, y0, y1, z0, z1, r = .06) => new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 4, r).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const tube = (r0, r1, h, x, y, z, n = 28) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);

/** bord : abscisse de la face intérieure du mur ouest (valeur absolue). coupe : abscisse du plan de coupe. */
export function creerMeubles({ bord, coupe, sol, plafond }) {
  const g = new THREE.Group(); g.name = 'meubles'; const W = -bord, S = sol + .015, CL = -.9, matieres = [];
  const std = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .85, ...o }); matieres.push(m); return m; };
  const M = { parquet: std(0xb98a5a, { roughness: .6 }), parquet2: std(0xa97b4e, { roughness: .6 }), chene: std(0xc49a68, { roughness: .6 }), noyer: std(0x7b5538, { roughness: .6 }), blanc: std(0xf5f2ea), tissu: std(0x4d6f78, { roughness: 1 }), coussin: std(0xd9a441, { roughness: 1 }), lin: std(0xe9e2d4, { roughness: 1 }), couette: std(0x8fa79a, { roughness: 1 }), tapis: std(0xc9b79c, { roughness: 1 }), tapis2: std(0x9d6b57, { roughness: 1 }), metal: std(0x39434a, { roughness: .4, metalness: .5 }), feuille: std(0x4f7f45, { side: THREE.DoubleSide }), pot: std(0xb8694a), abat: std(0xfff0cf, { emissive: 0xffd58a, emissiveIntensity: .75 }), papier: std(0xd8e3e6), rouge: std(0xa8483a), bleu: std(0x35557a), vert: std(0x5f7d5a), creme: std(0xe7d3a6) };
  const add = (l, m, nom, o = {}) => { const k = new THREE.Mesh(fusion(l), m); k.name = nom; k.castShadow = k.receiveShadow = true; Object.assign(k.userData, o); g.add(k); return k; };
  const doux = { lisse: true }, muet = { sansTrait: true };

  // sol en lames et cloison
  { const a = [], b = [], l = .16; let i = 0; for (let z = -bord; z < bord - .001; z += l, i++) { const d = (i * .73) % 1.4; for (let x = W - d; x < coupe; x += 1.4) (((i * 7 + Math.round(x * 3)) % 3) ? a : b).push(boite(Math.max(x, W), Math.min(x + 1.396, coupe), sol, S, z + .002, Math.min(z + l, bord))); } const plein = l => l.filter(q => { q.computeBoundingBox(); return q.boundingBox.max.x > q.boundingBox.min.x && q.boundingBox.min.x < coupe; }); add(plein(a), M.parquet, 'parquet', muet); add(plein(b), M.parquet2, 'parquet', muet); }
  add([boite(W, -2.1, S, plafond, CL - .04, CL + .04), boite(-1.2, coupe, S, plafond, CL - .04, CL + .04), boite(-2.1, -1.2, S + 2.05, plafond, CL - .04, CL + .04)], M.blanc, 'cloison');
  add([boite(W, -2.1, S, S + .07, CL + .04, CL + .052), boite(W, W + .012, S, S + .07, CL + .04, bord), boite(W, W + .012, S, S + .07, -bord, CL - .04)], M.blanc, 'plinthe', muet);

  // séjour : canapé sous la fenêtre, tapis, table basse, bibliothèque, lampadaire, table à manger
  const c0 = 1.25, c1 = 3.55, x = W + .03;
  add([mou(x, x + .95, S + .12, S + .42, c0, c1), mou(x, x + .24, S + .3, S + .84, c0, c1, .09), mou(x, x + .95, S + .12, S + .62, c0 - .02, c0 + .2, .08), mou(x, x + .95, S + .12, S + .62, c1 - .2, c1 + .02, .08), mou(x + .2, x + .97, S + .4, S + .54, c0 + .2, (c0 + c1) / 2 - .01, .06), mou(x + .2, x + .97, S + .4, S + .54, (c0 + c1) / 2 + .01, c1 - .2, .06)], M.tissu, 'canape', doux);
  add([[c0 + .42, .15], [c1 - .45, -.2]].map(([z, r]) => new RoundedBoxGeometry(.16, .42, .42, 4, .07).rotateX(r).rotateZ(.28).translate(x + .38, S + .74, z)), M.coussin, 'coussins', doux);
  add([[x + .1, c0 + .1], [x + .85, c0 + .1], [x + .1, c1 - .1], [x + .85, c1 - .1]].map(([a, z]) => tube(.018, .025, .13, a, S, z, 10)), M.noyer, 'pieds', muet);
  add([boite(x + .75, -1.75, S, S + .012, c0 - .15, c1 + .15)], M.tapis, 'tapis', muet); add([.1, .22].flatMap(d => [boite(x + .75 + d, x + .79 + d, S + .012, S + .015, c0 - .15, c1 + .15), boite(-1.79 - d, -1.75 - d, S + .012, S + .015, c0 - .15, c1 + .15)]), M.tapis2, 'motif', muet);
  add([tube(.46, .46, .035, x + 1.75, S + .37, 2.4, 48)], M.chene, 'table-basse'); add([0, 1, 2].map(i => tube(.018, .024, .37, x + 1.75 + .32 * Math.cos(i * 2.1), S, 2.4 + .32 * Math.sin(i * 2.1), 10)), M.noyer, 'pieds', muet);
  add([boite(x + 1.6, x + 1.8, S + .405, S + .43, 2.2, 2.48), boite(x + 1.62, x + 1.79, S + .43, S + .45, 2.22, 2.45)], M.bleu, 'livres', muet); add([tube(.035, .042, .09, x + 1.95, S + .405, 2.6, 20)], M.blanc, 'tasse', muet);
  // bibliothèque
  const b0 = CL + .12, b1 = .85, h = 1.95; add([boite(x, x + .32, S, S + h, b0, b0 + .025), boite(x, x + .32, S, S + h, b1 - .025, b1), boite(x, x + .015, S, S + h, b0, b1), ...[0, .39, .78, 1.17, 1.56, 1.925].map(y => boite(x, x + .32, S + y, S + y + .025, b0, b1))], M.chene, 'bibliotheque');
  { const lots = [[], [], [], [], []], T = [M.rouge, M.bleu, M.vert, M.creme, M.papier]; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let e = 0; e < 5; e++) { let z = b0 + .04; const fin = e === 1 ? b1 - .65 : e === 3 ? b1 - .45 : b1 - .1 - r() * .3; while (z < fin) { const l = .022 + r() * .03, H = .2 + r() * .12; lots[Math.floor(r() * 5)].push(boite(x + .05, x + .2 + r() * .06, S + .025 + e * .39, S + .025 + e * .39 + H, z, z + l)); z += l + .003; } } lots.forEach((l, i) => l.length && add(l, T[i], 'livres', muet)); }
  add([tube(.06, .085, .2, x + .17, S + .415, b1 - .3), tube(.05, .07, .13, x + .17, S + 1.195, b1 - .2)], M.pot, 'vases', muet);
  // lampadaire, plante
  add([tube(.15, .15, .02, x + .45, S, 4.35), tube(.012, .012, 1.5, x + .45, S + .02, 4.35, 10)], M.metal, 'lampadaire', muet); add([tube(.21, .14, .28, x + .45, S + 1.45, 4.35, 36)], M.abat, 'abat-jour', doux);
  const plante = (px, pz, H, n) => { add([tube(.13, .17, .3, px, S, pz)], M.pot, 'pot', doux); add([...Array(n)].map((_, i) => { const a = i * 2.4, p = .35 + .75 * (i % 5) / 5, L = H * (.6 + .4 * ((i * 3) % 4) / 4), f = new THREE.PlaneGeometry(.13, L, 2, 6), q = f.attributes.position; for (let k = 0; k < q.count; k++) { const t = q.getY(k) / L + .5, u = q.getX(k) / .065; q.setXYZ(k, u * .075 * Math.max(0, Math.sin(Math.PI * (.08 + .92 * t))) ** .8, L * Math.sin(t * p * 1.5) / (p * 1.5), L * (1 - Math.cos(t * p * 1.5)) / (p * 1.5) + .02 * Math.abs(u)); } return f.rotateY(a).translate(px, S + .28, pz); }), M.feuille, 'feuilles', muet).geometry.computeVertexNormals(); };
  plante(-1.35, 4.25, 1.0, 17);
  // suspension et table à manger côté coupe : évite le milieu de la pièce
  add([tube(.006, .006, .55, x + 1.75, plafond - .55, 2.4, 8)], M.metal, 'cable', muet); add([new THREE.CylinderGeometry(.06, .24, .2, 40, 1, true).translate(x + 1.75, plafond - .62, 2.4)], M.metal, 'suspension', doux).material.side = THREE.DoubleSide; add([new THREE.SphereGeometry(.07, 20, 14).translate(x + 1.75, plafond - .68, 2.4)], M.abat, 'ampoule', muet);
  // cadres
  const cadre = (z0, z1, y0, y1, m, m2) => { add([boite(W, W + .025, y0, y1, z0, z1)], M.noyer, 'cadre'); add([boite(W + .025, W + .028, y0 + .035, y1 - .035, z0 + .035, z1 - .035)], m, 'image', muet); add([boite(W + .028, W + .03, y0 + .035, y0 + (y1 - y0) * .42, z0 + .035, z1 - .035)], m2, 'image', muet); };
  cadre(3.75, 4.2, S + 1.35, S + 1.95, M.creme, M.bleu); cadre(1.0, 1.4, S + 1.3, S + 1.85, M.papier, M.vert);

  // chambre : lit sous la fenêtre, chevets, armoire, radiateur
  const l0 = -3.2, l1 = -1.6; add([mou(x, x + .07, S, S + 1.05, l0 - .06, l1 + .06, .03)], M.noyer, 'tete-de-lit', doux); add([boite(x + .07, x + 2.05, S + .1, S + .3, l0, l1)], M.noyer, 'sommier');
  add([mou(x + .08, x + 2.04, S + .3, S + .52, l0 + .01, l1 - .01, .07)], M.lin, 'matelas', doux); add([mou(x + .72, x + 2.09, S + .38, S + .6, l0 - .05, l1 + .05, .08)], M.couette, 'couette', doux); add([mou(x + .52, x + .82, S + .42, S + .625, l0 - .05, l1 + .05, .07)], M.lin, 'revers', doux);
  add([[l0 + .08, l0 + .74], [l1 - .74, l1 - .08]].map(([a, b]) => new RoundedBoxGeometry(.4, .15, b - a, 4, .07).rotateZ(.3).translate(x + .31, S + .62, (a + b) / 2)), M.blanc, 'oreillers', doux);
  for (const z of [l0 - .38, l1 + .38]) { if (z > CL - .3) continue; add([boite(x, x + .4, S + .12, S + .48, z - .22, z + .22)], M.chene, 'chevet'); add([tube(.05, .05, .015, x + .2, S + .48, z), tube(.01, .01, .2, x + .2, S + .49, z, 8)], M.metal, 'lampe', muet); add([tube(.12, .08, .16, x + .2, S + .66, z, 30)], M.abat, 'abat-jour', doux); }
  add([boite(-3.1, -2.2, S, S + .012, l0 - .5, l1 + .2)], M.tapis2, 'tapis', muet);
  add([boite(x + .02, x + 1.25, S, S + 2.1, -bord + .02, -bord + .6)], M.blanc, 'armoire'); add([boite(x + .62, x + .645, S + .9, S + 1.2, -bord + .6, -bord + .625), boite(x + .67, x + .695, S + .9, S + 1.2, -bord + .6, -bord + .625)], M.metal, 'poignees', muet);
  add([boite(-3.75, -2.65, S + .15, S + .75, -bord + .03, -bord + .11), ...[...Array(13)].map((_, i) => boite(-3.72 + i * .085, -3.67 + i * .085, S + .17, S + .73, -bord + .11, -bord + .125))], M.blanc, 'radiateur');
  return { groupe: g, liberer() { matieres.forEach(m => m.dispose()); } };
}
