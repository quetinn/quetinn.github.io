// Conteneur de stockage de 20 pieds, unités en mètres. x : longueur, y : haut, z : vers les portes.
// Toutes les dimensions sont dans COTES : changer une valeur ici suffit à corriger le modèle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COTES = {
  longueur: 6.058,   // sourcé (Suntech STE-5ML-DC, Billion Fusio 5MWh)
  largeur: 2.438,    // sourcé
  hauteur: 2.896,    // sourcé
  colonnes: 6,       // sourcé : 48 packs en 6 x 8 (Billion)
  etages: 8,         // sourcé
  pasColonne: .815,  // estimation
  hauteurPack: .235, // estimation
  local: 1.0,        // largeur du local de refroidissement, estimation
  plot: .2,          // hauteur des plots, estimation
};
export const ENERGIE = 5.015, PUISSANCE = 2.5, BESOIN = 283; // MWh, MW, et MWh de la variante avec batterie du simulateur Mauges
export const NOMBRE = Math.ceil(BESOIN / ENERGIE);

const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const fusion = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));

export function creerBatterie({ cotes = COTES, detail = true } = {}) {
  const C = cotes, L = C.longueur / 2, P = C.largeur / 2, y0 = C.plot, y1 = y0 + C.hauteur, groupe = new THREE.Group(); groupe.name = 'batterie';
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: .6, ...o });
  const M = { blanc: std('blanc', 0xf3f5f4), cadre: std('cadre', 0xe2e7e7), sombre: std('sombre', 0x3c474d), pack: std('pack', 0x4a555c), rail: std('rail', 0xa9b4b8), beton: std('beton', 0xb9bbb5, { roughness: 1 }), orange: std('orange', 0xee7a22), bleu: std('bleu', 0x2f7fc1), eteint: std('eteint', 0x26343c), charge: new THREE.MeshBasicMaterial({ name: 'charge', color: 0xffc91f }) };
  const ajouter = (g, m, nom, parent = groupe, o = {}) => { const k = new THREE.Mesh(g, m); k.name = nom; k.castShadow = k.receiveShadow = true; Object.assign(k.userData, o); parent.add(k); return k; };
  const xl = L - C.local, xg = -L + .1, e = .06; // cloison du local, montant gauche

  // --- Ossature et parois
  const plots = []; for (const x of [-L + .25, 0, L - .25]) for (const z of [-P + .2, P - .2]) plots.push(boite(x - .3, x + .3, -.05, y0, z - .22, z + .22));
  ajouter(fusion(plots), M.beton, 'plots');
  const os = [], coins = [];
  for (const y of [y0, y1 - .14]) for (const z of [-P, P - .1]) os.push(boite(-L + .16, L - .16, y, y + .14, z, z + .1));
  for (const y of [y0, y1 - .14]) for (const x of [-L, L - .1]) os.push(boite(x, x + .1, y, y + .14, -P + .16, P - .16));
  for (const x of [-L, L - .1]) for (const z of [-P, P - .1]) os.push(boite(x, x + .1, y0 + .12, y1 - .12, z, z + .1));
  for (const x of [-L, L - .16]) for (const y of [y0, y1 - .12]) for (const z of [-P, P - .16]) coins.push(boite(x - .004, x + .164, y - .004, y + .124, z - .004, z + .164));
  os.push(boite(xl - .04, xl + .04, y0 + .14, y1 - .14, P - .1, P));
  ajouter(fusion(os), M.cadre, 'ossature'); ajouter(fusion(coins), M.cadre, 'coins');
  ajouter(fusion([boite(-L + .1, L - .1, y0 + .08, y0 + .14, -P + .02, P - .02), boite(-L + .1, L - .1, y1 - .06, y1 - .02, -P + .02, P - .02), boite(-L + .02, -L + .06, y0 + .14, y1 - .14, -P + .1, P - .1), boite(L - .06, L - .02, y0 + .14, y1 - .14, -P + .1, P - .1), boite(xl - .02, xl + .02, y0 + .14, y1 - .14, -P + .1, P - .1)]), M.blanc, 'parois');
  // dos en tôle nervurée
  const s = new THREE.Shape(), n = 20, pasN = (2 * L - .2) / n; s.moveTo(-L + .1, 0);
  for (let i = 0; i < n; i++) { const x = -L + .1 + i * pasN; s.lineTo(x + pasN * .3, 0); s.lineTo(x + pasN * .5, .036); s.lineTo(x + pasN * .8, .036); s.lineTo(x + pasN, 0); } s.lineTo(L - .1, -.012); s.lineTo(-L + .1, -.012);
  ajouter(new THREE.ExtrudeGeometry(s, { depth: C.hauteur - .28, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0 + .14, -P + .05), M.blanc, 'dos');

  // --- Local de refroidissement : porte, grilles, ventilateurs
  const lames = [], fonds = [];
  ajouter(boite(xl + .07, L - .13, y0 + .18, y1 - .55, P - .06, P - .015), M.blanc, 'porte-service'); ajouter(boite(xl + .07, L - .13, y1 - .5, y1 - .18, P - .06, P - .015), M.blanc, 'imposte');
  ajouter(boite(xl + .13, xl + .16, 1.35, 1.6, P - .015, P + .025), M.rail, 'poignee', groupe, { sansTrait: true });
  fonds.push(boite(xl + .25, L - .22, y0 + .35, y0 + .95, P - .016, P - .01), boite(L - .018, L - .012, 1.15, y1 - .3, -P + .22, P - .22));
  for (let i = 0; i < 10; i++) lames.push(boite(xl + .25, L - .22, y0 + .36 + i * .06, y0 + .39 + i * .06, P - .012, P + .006));
  for (let i = 0; i < 24; i++) for (const [a, b] of [[-P + .22, -.03], [.03, P - .22]]) lames.push(boite(L - .014, L + .008, 1.17 + i * .0665, 1.2 + i * .0665, a, b));
  ajouter(fusion(fonds), M.sombre, 'fonds', groupe, { sansTrait: true }); ajouter(fusion(lames), M.cadre, 'grilles');
  const helices = [];
  for (const z of [-.56, .56]) {
    const x = (xl + L) / 2; ajouter(new THREE.CylinderGeometry(.4, .42, .07, 48, 1, false).translate(x, y1 + .015, z), M.cadre, 'virole');
    ajouter(new THREE.CircleGeometry(.36, 48).rotateX(-Math.PI / 2).translate(x, y1 + .052, z), M.sombre, 'puits', groupe, { sansTrait: true });
    const h = new THREE.Group(); h.position.set(x, y1 + .058, z); groupe.add(h); helices.push(h);
    if (detail) { ajouter(fusion([0, 1, 2, 3, 4].map(i => new THREE.CircleGeometry(.33, 10, i * 2 * Math.PI / 5, .7).rotateX(-Math.PI / 2))), M.rail, 'pales', h, { sansTrait: true }); for (const r of [.12, .22, .32]) ajouter(new THREE.TorusGeometry(r, .006, 6, 40).rotateX(-Math.PI / 2).translate(x, y1 + .075, z), M.cadre, 'grille-ventilateur', groupe, { sansTrait: true }); }
  }

  // --- Packs : 6 colonnes de 8, sur rails, avec leurs voyants de charge
  const voyants = [], portes = [], baie = xl - .04 - xg, m0 = (baie - C.colonnes * C.pasColonne) / 2, X = k => xg + m0 + (k + .5) * C.pasColonne, Yp = j => y0 + .24 + j * (C.hauteur - .46) / C.etages, zf = P - .22;
  if (detail) {
    const packs = [], rails = [], or = [], bl = [], l = C.pasColonne - .1;
    for (let k = 0; k < C.colonnes; k++) {
      const x = X(k); for (const d of [-1, 1]) rails.push(boite(x + d * (C.pasColonne / 2 - .02) - .018, x + d * (C.pasColonne / 2 - .02) + .018, y0 + .14, y1 - .14, zf - .08, zf - .03));
      bl.push(new THREE.CylinderGeometry(.016, .016, C.hauteur - .4, 10).translate(x + l / 2 + .028, (y0 + y1) / 2, zf + .03));
      for (let j = 0; j < C.etages; j++) {
        const y = Yp(j); packs.push(boite(x - l / 2, x + l / 2, y, y + C.hauteurPack, -P + .12, zf)); rails.push(boite(x - l / 2 - .03, x + l / 2 + .03, y - .03, y - .008, -P + .12, zf - .02));
        for (const d of [.16, .24]) or.push(boite(x - l / 2 + d - .025, x - l / 2 + d + .025, y + .13, y + .19, zf, zf + .045));
        for (const d of [.07, .14]) bl.push(new THREE.CylinderGeometry(.014, .014, .05, 8).rotateX(Math.PI / 2).translate(x + l / 2 - d, y + .06, zf + .025));
        const v = ajouter(boite(x - .07, x + l / 2 - .2, y + .06, y + .1, zf, zf + .012), M.eteint, 'voyant', groupe, { sansTrait: true }); v.castShadow = false; voyants.push({ v, seuil: (j * C.colonnes + k + .5) / (C.colonnes * C.etages) });
      }
    }
    ajouter(fusion(packs), M.pack, 'packs'); ajouter(fusion(rails), M.rail, 'rails'); ajouter(fusion(or), M.orange, 'connecteurs', groupe, { sansTrait: true }); ajouter(fusion(bl), M.bleu, 'refroidissement', groupe, { sansTrait: true });
  }
  // --- Six portes, par paires
  const lp = baie / C.colonnes, H = y1 - y0 - .36;
  for (let k = 0; k < C.colonnes; k++) {
    const g = new THREE.Group(), d = k % 2 ? -1 : 1; g.position.set(xg + (k + (k % 2)) * lp, y0 + .18, P - .02); groupe.add(g);
    ajouter(boite(d > 0 ? .008 : -lp + .008, d > 0 ? lp - .008 : -.008, 0, H, -.045, 0), M.blanc, 'porte', g);
    const xh = d * (lp - .12); ajouter(boite(xh - .035, xh + .035, H / 2 - .16, H / 2 + .16, -.002, .006), M.sombre, 'cuvette', g, { sansTrait: true }); ajouter(boite(xh - .012, xh + .012, H / 2 - .11, H / 2 + .11, .006, .022), M.rail, 'poignee', g, { sansTrait: true });
    portes.push({ g, d });
  }
  // jauge extérieure, sur l'imposte du local
  const jx = xl + .13, jl = C.local - .33; ajouter(boite(jx, jx + jl, y1 - .4, y1 - .3, P - .015, P - .005), M.eteint, 'jauge-fond', groupe, { sansTrait: true });
  const jauge = ajouter(boite(0, jl, y1 - .39, y1 - .31, P - .006, P + .002), M.charge, 'jauge', groupe, { sansTrait: true }); jauge.position.x = jx;
  return {
    groupe, materiaux: M, helices, cotes: C, X, Yp, zf,
    ouvrir(t) { portes.forEach(({ g, d }) => { g.rotation.y = -d * t * Math.PI / 2; }); },
    charger(t) { jauge.scale.x = Math.max(.001, t); voyants.forEach(({ v, seuil }) => { v.material = v.userData.m = t > seuil ? M.charge : M.eteint; }); },
  };
}
