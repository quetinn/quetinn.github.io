// Maison type de RénoSim, unités en mètres. x : est, y : haut, z : sud. Le faîtage est parallèle à x.
// Toutes les dimensions sont dans COTES : changer une valeur ici suffit à corriger le modèle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { creerMeubles } from './meubles.js';

export const COTES = {
  interieur: 10,       // RénoSim : plan carré de 100 m²
  hauteurPiece: 2.5,   // RénoSim : hauteur sous plafond par défaut
  laineCombles: .28,   // RénoSim : épaisseur proposée par défaut
  laineMurs: .15,      // RénoSim
  lainePlancher: .12,  // RénoSim
  mur: .2,             // estimation (bloc creux)
  sol: .2,             // niveau du sol fini, estimation
  hautMur: 2.9,        // estimation
  pente: 30,           // degrés, estimation
  debord: .4,          // aux gouttières, estimation
  rive: .3,            // aux pignons, estimation
};
/** Baies : [centre le long du mur, bas, largeur, hauteur]. Total 16,7 m², la valeur de RénoSim (100 / 6). */
export const BAIES = {
  sud: [[-3.7, 1.1, 1.2, 1.25], [.9, .2, 2.4, 2.15], [3.7, 1.1, 1.2, 1.25]],
  nord: [[-3.2, 1.1, 1.2, 1.25], [1.2, 1.3, 1, 1.05]],
  est: [[-2.4, 1.1, 1.2, 1.25], [2.4, 1.1, 1.2, 1.25]],
  ouest: [[-2.4, 1.1, 1.2, 1.25], [2.4, 1.1, 1.2, 1.25]],
};
const PORTE = [-1.75, .2, .9, 2.15];

/** Sorties du moteur RénoSim 0.12.0 : maison de 1970, 100 m², zone H2b, fioul, puis bouquet complet. W/K, et U en W/(m².K). */
export const BILAN = {
  avant: { etiquette: 'G', total: 638, primaire: 385, postes: { toit: 250, murs: 142, baies: 80, air: 97, sol: 37, ponts: 32 }, U: { toit: 2.5, murs: 1.7, baies: 4.8 } },
  apres: { etiquette: 'B', total: 204, primaire: 70, postes: { toit: 14, murs: 19, baies: 23, air: 93, sol: 25, ponts: 29 }, U: { toit: .135, murs: .233, baies: 1.4 } },
};

const rad = THREE.MathUtils.degToRad;
export const cote = C => C.interieur + 2 * C.mur;
export const faitage = C => C.hautMur + cote(C) / 2 * Math.tan(rad(C.pente));

const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const fusion = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));
/** Barre de section l × h entre deux points du plan (y, z), à l'abscisse x. */
function barre(x, [y1, z1], [y2, z2], l, h) {
  return new THREE.BoxGeometry(l, h, Math.hypot(y2 - y1, z2 - z1)).rotateX(-Math.atan2(y2 - y1, z2 - z1)).translate(x, (y1 + y2) / 2, (z1 + z2) / 2);
}
function percer(contour, trous) {
  const s = new THREE.Shape(contour.map(p => new THREE.Vector2(...p)));
  for (const [c, y, l, h] of trous) s.holes.push(new THREE.Path([[c - l / 2, y], [c - l / 2, y + h], [c + l / 2, y + h], [c + l / 2, y]].map(p => new THREE.Vector2(...p))));
  return s;
}
const extruder = (s, z0, z1) => new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);

/** Rangs de tuiles : surface ondulée, avec un ressaut à chaque rang. */
function tuiles(x0, x1, long) {
  const n = Math.round((x1 - x0) / .036), rangs = Math.round(long / .36), pos = [], idx = [];
  for (let r = 0; r < rangs; r++) for (const [v, dy] of [[0, .035], [1, 0]]) for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n; pos.push(x, .045 + dy + .028 * Math.cos((x - x0) / .216 * 2 * Math.PI), -(r + v) * long / rangs);
  }
  const w = n + 1;
  for (let r = 0; r < 2 * rangs - 1; r++) for (let i = 0; i < n; i++) { const a = r * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}

/** etat : 'avant' ou 'apres'. coupe : abscisse du plan de coupe (la partie est est retirée) ou null. */
export function creerMaison({ cotes = COTES, etat = 'apres', coupe = null } = {}) {
  const C = cotes, B = cote(C) / 2, I = C.interieur / 2, apres = etat === 'apres', xb = coupe ?? B, tan = Math.tan(rad(C.pente)), cs = Math.cos(rad(C.pente)), haut = faitage(C);
  const groupe = new THREE.Group(); groupe.name = 'maison';
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: .85, ...o });
  const M = {
    enduit: std('enduit', 0xf6f2e8), tuile: std('tuile', 0xc06a48, { side: THREE.DoubleSide }), bois: std('bois', 0xc99b66), souche: std('souche', 0xf6f2e8), beton: std('beton', 0xbcbdb8), laine: std('laine', 0xf2cb4e),
    platre: std('platre', 0xfaf9f5), blanc: std('blanc', 0xfcfcfa, { roughness: .5 }), porte: std('porte', 0x4f7a63), zinc: std('zinc', 0x9aa6ab, { roughness: .5 }), sombre: std('sombre', 0x38434a),
    vitre: std('vitre', 0x9fc4d3, { roughness: .12, metalness: .1 }),
  };
  const ajouter = (g, m, nom, parent = groupe, o = {}) => { const k = new THREE.Mesh(g, m); k.name = nom; k.castShadow = k.receiveShadow = true; Object.assign(k.userData, o); parent.add(k); return k; };

  // --- Dalle
  const zi = B, y0 = C.sol - .05 - C.lainePlancher;
  if (apres) { ajouter(boite(-B, xb, -.25, y0, -zi, zi), M.beton, 'dalle'); ajouter(boite(-I, coupe ?? I, y0, C.sol - .05, -I, I), M.laine, 'laine-sol'); ajouter(boite(-I, coupe ?? I, C.sol - .05, C.sol, -I, I), M.beton, 'chape'); }
  else ajouter(boite(-B, xb, -.25, C.sol, -zi, zi), M.beton, 'dalle');
  const pied = apres ? y0 : C.sol;

  // --- Murs : repère local u le long du mur, y vers le haut, z vers l'extérieur
  const cadres = [], vitres = [], appuis = [], enPlace = (g, a, d) => g.rotateY(a).translate(d * Math.sin(a), 0, d * Math.cos(a));
  const murs = [], laine = [], platre = [], portes = [];
  const pignon = [[-I, pied], [I, pied], [I, C.hautMur], [B, C.hautMur], [0, haut], [-B, C.hautMur], [-I, C.hautMur]];
  for (const [nom, a] of [['sud', 0], ['nord', Math.PI], ['ouest', -Math.PI / 2], ['est', Math.PI / 2]]) {
    if (nom === 'est' && coupe !== null) continue;
    const long = nom === 'sud' || nom === 'nord', s = nom === 'nord' ? -1 : 1;
    const bornes = b => { const e = [-b * s, Math.min(b, xb) * s].sort((p, q) => p - q); return long ? e : [-b, b]; };
    const [u0, u1] = bornes(B), dedans = ([c, , l]) => c - l / 2 > u0 && c + l / 2 < u1;
    const baies = BAIES[nom].filter(dedans), trous = nom === 'sud' && dedans(PORTE) ? [...baies, PORTE] : baies;
    murs.push(enPlace(extruder(percer(long ? [[u0, pied], [u1, pied], [u1, C.hautMur], [u0, C.hautMur]] : pignon, trous), -C.mur, 0), a, B));
    const plafond = C.sol + C.hauteurPiece;
    if (apres) {
      const [v0, v1] = bornes(long ? I : I - C.laineMurs), r = [[v0, C.sol], [v1, C.sol], [v1, plafond], [v0, plafond]];
      laine.push(enPlace(extruder(percer(r, trous), -C.mur - C.laineMurs, -C.mur), a, B)); platre.push(enPlace(extruder(percer(r, trous), -C.mur - C.laineMurs - .013, -C.mur - C.laineMurs), a, B));
    }
    for (const [c, y, l, h] of baies) {
      const e = .055, z = -.12, x0 = c - l / 2, x1 = c + l / 2, cadre = (p, q, r, t) => cadres.push(enPlace(boite(p, q, r, t, z, z + .06), a, B));
      cadre(x0, x1, y, y + e); cadre(x0, x1, y + h - e, y + h); cadre(x0, x0 + e, y + e, y + h - e); cadre(x1 - e, x1, y + e, y + h - e); cadre(c - e / 2 - .015, c + e / 2 + .015, y + e, y + h - e);
      vitres.push(enPlace(boite(x0 + e, x1 - e, y + e, y + h - e, z + .02, z + .04), a, B));
      if (y > .5) appuis.push(enPlace(boite(x0 - .06, x1 + .06, y - .07, y, -.12, .06), a, B));
    }
    if (trous.includes(PORTE)) {
      const [c, y, l, h] = PORTE; portes.push(enPlace(boite(c - l / 2, c + l / 2, y, y + h, -.14, -.08), a, B));
      ajouter(boite(c + l / 2 - .12, c + l / 2 - .07, y + 1, y + 1.03, B - .08, B - .03), M.zinc, 'poignee', groupe, { sansTrait: true });
      ajouter(boite(c - .65, c + .65, -.02, .16, B, B + .55), M.beton, 'marche');
    }
  }
  const baieSud = BAIES.sud[1]; if (baieSud[0] + baieSud[2] / 2 < xb) ajouter(boite(baieSud[0] - 1.35, baieSud[0] + 1.35, -.02, .16, B, B + .55), M.beton, 'seuil');
  ajouter(fusion(murs), M.enduit, 'murs'); ajouter(fusion(vitres), M.vitre, 'vitres'); ajouter(fusion(cadres), M.blanc, 'cadres'); ajouter(fusion(appuis), M.beton, 'appuis');
  if (portes.length) ajouter(fusion(portes), M.porte, 'porte');
  if (apres) { ajouter(fusion(laine), M.laine, 'laine-murs'); ajouter(fusion(platre), M.platre, 'platre'); }

  // --- Plafond, combles et fermettes
  const yp = C.sol + C.hauteurPiece; ajouter(boite(-I, coupe ?? I, yp, yp + .02, -I, I), M.platre, 'plafond');
  if (apres) ajouter(boite(-I, (coupe ?? I) - (coupe === null ? 0 : .04), yp + .02, yp + .02 + C.laineCombles, -I, I), M.laine, 'laine-combles');
  const bois = [], xs = []; for (let x = -I + .3; x < xb - .1; x += .6) xs.push(x); if (coupe !== null) xs.push(coupe - .018);
  const dessous = z => haut - Math.abs(z) * tan - .06 / cs;
  for (const x of xs) {
    bois.push(boite(x - .018, x + .018, yp + .02, yp + .12, -I, I));
    for (const s of [-1, 1]) {
      bois.push(barre(x, [dessous(0), 0], [dessous(B + C.debord - .05), s * (B + C.debord - .05)], .036, .1));
      bois.push(barre(x, [yp + .1, s * 1.7], [dessous(0) - .08, s * .03], .036, .08), barre(x, [yp + .1, s * 1.7], [dessous(2.7) - .05, s * 2.7], .036, .08));
    }
  }
  ajouter(fusion(bois), M.bois, 'fermettes');

  // --- Toiture : un groupe par pan, origine au bas du pan
  const x0 = -B - C.rive, x1 = coupe ?? B + C.rive, D = B + C.debord, long = D / cs, bas = haut - D * tan, rangs = 18;
  for (const s of [1, -1]) {
    const pan = new THREE.Group(); pan.name = s > 0 ? 'pan-sud' : 'pan-nord'; groupe.add(pan);
    pan.position.set(0, bas, s * D); pan.rotation.set(rad(C.pente), 0, 0); if (s < 0) { pan.rotation.set(-rad(C.pente), Math.PI, 0, 'XYZ'); }
    const [a, b] = s > 0 ? [x0, x1] : [-x1, -x0];
    ajouter(boite(a, b, 0, .035, -long, 0), M.bois, 'voliges', pan);
    ajouter(tuiles(a, b, long), M.tuile, 'tuiles', pan, { sansTrait: true, ile: true });
    ajouter(boite(a, b, .035, .1, -long, 0), M.tuile, 'couverture', pan, { planche: true });
    const l = []; for (let i = 1; i < rangs; i++) l.push(a, .103, -long * i / rangs, b, .103, -long * i / rangs);
    pan.userData.rangs = l;
    // gouttière et descentes
    ajouter(new THREE.CylinderGeometry(.07, .07, b - a, 16, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate((a + b) / 2, 0, 0), M.zinc, 'gouttiere', groupe, { sansTrait: true }).position.set(0, bas + .02, s * (D + .07));
    if (s < 0) groupe.children.at(-1).position.x = -(a + b);
    for (const x of coupe === null ? [-B + .15, B - .15] : [-B + .15]) {
      const p = [[bas - .04, D + .07], [bas - .16, D + .07], [bas - .4, B + .07], [.05, B + .07]].map(([y, z]) => new THREE.Vector3(x, y, s * z)), t = new THREE.CurvePath();
      for (let i = 0; i < 3; i++) t.add(new THREE.LineCurve3(p[i], p[i + 1]));
      ajouter(new THREE.TubeGeometry(t, 40, .04, 10), M.zinc, 'descente', groupe, { sansTrait: true });
    }
  }
  M.zinc.side = THREE.DoubleSide;
  ajouter(new THREE.CylinderGeometry(.12, .12, x1 - x0, 16, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate((x0 + x1) / 2, haut + .07, 0), M.tuile, 'faitiere', groupe, { sansTrait: true });
  if (coupe === null) {
    const c = [1.4, 2]; ajouter(boite(...c, haut - .7, haut + .65, -.75, -.25), M.souche, 'cheminee'); ajouter(boite(c[0] - .05, c[1] + .05, haut + .65, haut + .73, -.8, -.2), M.beton, 'chapeau');
  }

  // --- Mobilier : seulement en coupe, là où l'intérieur se voit
  let mobilier = null; if (coupe !== null) { mobilier = creerMeubles({ bord: I - (apres ? C.laineMurs + .013 : 0), coupe, sol: C.sol, plafond: yp }); groupe.add(mobilier.groupe); }

  // --- Pompe à chaleur, au nord
  let helice = null;
  if (apres) {
    const p = new THREE.Group(); p.name = 'pac'; p.position.set(-1.75, 0, -B - .62); p.rotation.y = Math.PI; groupe.add(p);
    ajouter(boite(-.62, .62, -.02, .08, -.28, .28), M.beton, 'socle', p); for (const s of [-1, 1]) ajouter(boite(s * .4 - .05, s * .4 + .05, .08, .16, -.2, .2), M.sombre, 'pied', p);
    ajouter(boite(-.55, .55, .16, 1.16, -.19, .19), M.blanc, 'caisson', p);
    const disque = ajouter(new THREE.CircleGeometry(.36, 48).translate(-.12, .66, .192), M.sombre, 'fond', p, { sansTrait: true }); disque.castShadow = false;
    helice = new THREE.Group(); helice.position.set(-.12, .66, .2); p.add(helice);
    for (let i = 0; i < 3; i++) { const f = ajouter(new THREE.CircleGeometry(.33, 12, 0, .9), M.zinc, 'pale', helice, { sansTrait: true }); f.rotation.z = i * 2 * Math.PI / 3; f.castShadow = false; }
    for (const r of [.1, .19, .28, .37]) ajouter(new THREE.TorusGeometry(r, .007, 6, 48).translate(-.12, .66, .215), M.zinc, 'grille', p, { sansTrait: true });
    ajouter(boite(-.4, -.28, .4, .52, -.45, -.19), M.zinc, 'liaison', p);
  }
  return { groupe, materiaux: M, helice, cotes: C, etat, liberer() { groupe.traverse(o => o.geometry?.dispose()); Object.values(M).forEach(m => m.dispose()); mobilier?.liberer(); } };
}

/** Départs des flèches de chaleur : [position, direction], une flèche pour 10 W/K. */
export function fleches(etat, C = COTES) {
  const P = BILAN[etat].postes, n = k => Math.round(P[k] / 10), B = cote(C) / 2, V = (...a) => new THREE.Vector3(...a), R = [], a = rad(C.pente);
  const N = n('toit'); for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, x = N < 3 ? 0 : -4.6 + 9.2 * ((i >> 1) % 5 + .5 * ((i >> 1) / 5 | 0) % 1) / 4.4, z = [1.2, 3, 4.6][(i >> 1) / 5 | 0]; R.push(['toit', V(x, faitage(C) - z * Math.tan(a) + .2, s * z), V(0, Math.cos(a), s * Math.sin(a))]); }
  const cotesMur = [[0, 1], [1, 0], [0, -1], [-1, 0]], m = n('murs');
  for (let i = 0; i < m; i++) { const [sx, sz] = cotesMur[i % 4], u = [0, 4.6, -4.6, -.6][i / 4 | 0], y = [2.6, 1.6, 1.6, .7][i / 4 | 0]; R.push(['murs', V(sx ? sx * B : u + (sz > 0 && !u ? -.9 : 0), y, sz ? sz * B : u), V(sx, 0, sz)]); }
  const b = [[.9, 1, B, 0, 1], [B, 1.7, 2.4, 1, 0], [-1.2, 1.8, -B, 0, -1], [-B, 1.7, 2.4, -1, 0], [-3.7, 1.7, B, 0, 1], [3.7, 1.7, B, 0, 1], [3.2, 1.7, -B, 0, -1], [B, 1.7, -2.4, 1, 0]];
  for (let i = 0; i < n('baies'); i++) { const [x, y, z, dx, dz] = b[i]; R.push(['baies', V(x, y, z), V(dx, 0, dz)]); }
  for (let i = 0; i < n('air'); i++) { const t = i * 2.4; R.push(['air', V(1.7 + .16 * Math.sqrt(i) * Math.cos(t), faitage(C) + .8, -.5 + .16 * Math.sqrt(i) * Math.sin(t)), V(.12 * Math.cos(t), 1, .12 * Math.sin(t)).normalize()]); }
  const s = [[0, B, 0, 1], [B, 0, 1, 0], [0, -B, 0, -1], [-B, 0, -1, 0]]; for (let i = 0; i < n('sol'); i++) { const [x, z, dx, dz] = s[i]; R.push(['sol', V(x, .08, z), V(dx, 0, dz)]); }
  const q = [[1, 1], [-1, 1], [1, -1]]; for (let i = 0; i < n('ponts'); i++) { const [x, z] = q[i]; R.push(['ponts', V(x * B, 2.75, z * B), V(x, 0, z).normalize()]); }
  return R;
}
