// Étage universitaire en coupe horizontale, en mètres. x : est, y : haut (0 = sol fini), z : sud.
// PLAN INVENTÉ : il a les mêmes usages que l'étage étudié, mais ne reproduit pas le bâtiment réel.
import * as THREE from 'three';
import { boite, mou, tube, atelier, creerCapteur, creerPasserelle, creerCoffret, APPAREILS } from './appareils.js';

export const COTES = {
  longueur: 24, nord: 4.8, couloir: 1.8, sud: 6,   // entre murs extérieurs : estimations
  coupe: 2.1,                                      // hauteur du plan de coupe, choix de dessin
  allege: .9, facade: .3, cloison: .1, porte: .9,  // estimations
  capteur: 1.5,                                    // hauteur de pose, estimation
  etage: 3.9,                                      // du terrain au sol de l'étage, estimation
};
const C = COTES, X = C.longueur / 2, Z1 = .3, Z0 = Z1 - C.couloir, ZN = Z0 - C.nord, ZS = Z1 + C.sud, F = C.facade, H = C.coupe;
export const BORDS = { x: X + F, zn: ZN - F, zs: ZS + F, ZN, Z0, Z1, ZS };
/** Pièces : [x0, x1, côté, usage, places]. Usages et places : tableau 2.1 du rapport. */
export const PIECES = [
  ...[...Array(6)].map((_, i) => ({ id: 'b' + (i + 1), x0: -X + 3 * i, x1: -X + 3 * i + 3, nord: true, usage: 'bureau', places: 2 })),
  { id: 'local', x0: 6, x1: 8.4, nord: true, usage: 'local' }, { id: 'escalier', x0: 8.4, x1: X, nord: true, usage: 'escalier' },
  { id: 'b7', x0: -X, x1: -9, usage: 'bureau', places: 2 }, { id: 'b8', x0: -9, x1: -6, usage: 'bureau', places: 2 },
  { id: 'tp', x0: -6, x1: 3.6, usage: 'tp', places: 25 }, { id: 'cafe', x0: 3.6, x1: 6.4, usage: 'cafe' }, { id: 'reunion', x0: 6.4, x1: X, usage: 'reunion', places: 10 },
];
/** Dix capteurs : huit bureaux, la salle de réunion, la salle de TP. */
export const CAPTEURS = PIECES.filter(p => p.places).map(p => p.nord ? { piece: p.id, pos: [p.x0 + C.cloison / 2 + (p.x0 === -X ? -C.cloison / 2 : 0), C.capteur, -3.1], ry: Math.PI / 2 }
  : { piece: p.id, pos: [p.usage === 'tp' ? 2.7 : p.usage === 'reunion' ? 8.6 : p.x0 + .75, C.capteur, Z1 + C.cloison / 2], ry: 0 });
export const PASSERELLE = [1.5, 1.72, Z0 + C.cloison / 2], COFFRET = [7.2, 1.35, ZN];

const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: .85, ...o });

export function creerEtage() {
  const a = atelier('etage'), { add, groupe } = a, muet = { sansTrait: true }, doux = { lisse: true }, ile = { ile: true, sansTrait: true };
  const M = {
    mur: std('mur', 0xf4f2ec), tranche: std('tranche', 0x39424a), enduit: std('enduit', 0xeceeeb), dalle: std('dalle', 0xb9bab4), bardage: std('bardage', 0xa9794b), fonce: std('fonce', 0x343d42, { roughness: .6 }), vitre: std('vitre', 0x35505c, { roughness: .08, metalness: .3 }),
    clair: std('clair', 0xbfd8df, { roughness: .1, transparent: true, opacity: .45 }), parquet: std('parquet', 0xbf9465, { roughness: .6 }), parquet2: std('parquet2', 0xb1865a, { roughness: .6 }), lino: std('lino', 0xb9c4c2, { roughness: .55 }), couloir: std('couloir', 0x9aa5a8, { roughness: .6 }), carreau: std('carreau', 0xd8cfbd, { roughness: .5 }), beton: std('beton', 0xaeb0ab),
    porte: std('porte', 0x5f8a80, { roughness: .6 }), blanc: std('blanc', 0xf6f6f2, { roughness: .5 }), chene: std('chene', 0xc9a06c, { roughness: .6 }), metal: std('metal', 0x59646a, { roughness: .4, metalness: .5 }), noir: std('noir', 0x24292d, { roughness: .5 }), ecran: std('ecran', 0x0e2a3a, { emissive: 0x3f86a8, emissiveIntensity: .7, roughness: .2 }), onde: std('onde', 0x10301c, { emissive: 0x54c878, emissiveIntensity: .8 }),
    chaise: std('chaise', 0x3d6b78), tissu: std('tissu', 0xd08a3c), tabouret: std('tabouret', 0x2f3b42), appareil: std('appareil', 0xd9d4c4), feuille: std('feuille', 0x4f7f45, { side: THREE.DoubleSide }), pot: std('pot', 0xb8694a), tableau: std('tableau', 0xfbfbf9, { roughness: .25 }), bleu: std('bleu', 0x35557a), rouge: std('rouge', 0xa8483a), inox: std('inox', 0xb9c0c2, { roughness: .3, metalness: .7 }),
  };
  // --- Dalle, sols
  add(boite(-X - F, X + F, -.3, -.02, ZN - F, ZS + F), M.dalle, 'dalle');
  const lames = [[], []], lattes = p => { const z0 = p.nord ? ZN : Z1, z1 = p.nord ? Z0 : ZS; let i = 0; for (let z = z0; z < z1 - .01; z += .2, i++) for (let x = p.x0 - (i * .73) % 1.4, k = 0; x < p.x1; x += 1.4, k++) { const g0 = Math.max(x, p.x0), g1 = Math.min(x + 1.396, p.x1); if (g1 > g0 + .01) lames[(i * 7 + k * 3) % 3 ? 0 : 1].push(boite(g0, g1, -.02, 0, z + .002, Math.min(z + .2, z1))); } };
  PIECES.filter(p => p.usage === 'bureau' || p.usage === 'reunion').forEach(lattes); add(lames[0], M.parquet, 'parquet', { ...muet, ile: true }); add(lames[1], M.parquet2, 'parquet', { ...muet, ile: true });
  const sol = (p, m, n) => add(boite(p.x0, p.x1, -.02, 0, p.nord ? ZN : Z1, p.nord ? Z0 : ZS), m, n); const P = Object.fromEntries(PIECES.map(p => [p.id, p]));
  for (const p of PIECES) if (p.usage === 'bureau' || p.usage === 'reunion') Object.assign(sol(p, M.parquet, 'sol-' + p.usage).userData, { planche: true });
  const solTP = sol(P.tp, M.lino, 'sol-tp'); sol(P.cafe, M.carreau, 'sol-cafe'); sol(P.local, M.beton, 'sol-local'); sol(P.escalier, M.beton, 'sol-escalier'); add(boite(-X, X, -.02, 0, Z0, Z1), M.couloir, 'sol-couloir');

  // --- Murs : cloisons pleines jusqu'au plan de coupe, façades sud et est arrêtées à l'allège
  const murs = [], caps = [], vit = [], cadres = [], portes = [], poignees = [];
  const pan = (x0, x1, z0, z1, h = H, y0 = 0) => { murs.push(boite(x0, x1, y0, h, z0, z1)); caps.push(boite(x0, x1, h, h + .012, z0, z1)); };
  const e = C.cloison / 2, w = C.porte;
  // façades
  pan(-X - F, X + F, ZS, ZS + F, C.allege); pan(X, X + F, ZN - F, ZS, C.allege);
  const baie = (u0, u1, faire) => faire(u0, u1);
  { let x = -X - F; for (const p of PIECES.filter(p => p.nord && p.usage !== 'local' && p.usage !== 'escalier')) { const c = (p.x0 + p.x1) / 2, u0 = c - .95, u1 = c + .95; pan(x, u0, ZN - F, ZN); murs.push(boite(u0, u1, 0, C.allege, ZN - F, ZN)); vit.push(boite(u0, u1, C.allege, H, ZN - .17, ZN - .15)); cadres.push(boite(u0, u1, C.allege, C.allege + .05, ZN - .2, ZN - .12), ...[u0, c - .025, u1 - .05].map(v => boite(v, v + .05, C.allege, H, ZN - .2, ZN - .12)), boite(u0 - .02, u1 + .02, C.allege - .03, C.allege, ZN - .02, ZN + .12)); x = u1; } pan(x, X, ZN - F, ZN); }
  { let z = ZN; for (const c of [ZN + 2.4, (Z0 + Z1) / 2, Z1 + 3]) { const d = c < Z0 || c > Z1 ? .95 : .55, u0 = c - d, u1 = c + d; pan(-X - F, -X, z, u0); murs.push(boite(-X - F, -X, 0, C.allege, u0, u1)); vit.push(boite(-X - .17, -X - .15, C.allege, H, u0, u1)); cadres.push(boite(-X - .2, -X - .12, C.allege, C.allege + .05, u0, u1), ...[u0, c - .025, u1 - .05].map(v => boite(-X - .2, -X - .12, C.allege, H, v, v + .05))); z = u1; } pan(-X - F, -X, z, ZS); }
  // cloisons entre pièces
  for (const p of PIECES) if (p.x0 > -X) p.nord ? pan(p.x0 - e, p.x0 + e, ZN, Z0 - e) : pan(p.x0 - e, p.x0 + e, Z1 + e, ZS);
  // murs du couloir, une porte par pièce
  for (const nord of [true, false]) { const z = nord ? Z0 : Z1; let x = -X;
    for (const p of PIECES.filter(p => !!p.nord === nord)) { const c = p.usage === 'tp' ? -4.7 : p.usage === 'reunion' ? 7.3 : p.usage === 'escalier' ? 9.4 : p.usage === 'local' ? 6.8 : p.x1 - .75, l = p.usage === 'escalier' || p.usage === 'cafe' ? 1.3 : w; pan(x, c - l / 2, z - e, z + e); x = c + l / 2;
      if (l === w) { const s = nord ? -1 : 1, g = boite(0, w - .02, .01, 2.04, -.02, .02), q = boite(w - .12, w - .06, 1, 1.02, -.06, .06), r = (nord ? 1 : -1) * 1.35, gx = c - w / 2 + .01; for (const [k, liste] of [[g, portes], [q, poignees]]) liste.push(k.rotateY(r).translate(gx, 0, z + s * (e + .02))); } }
    pan(x, X, z - e, z + e); }
  add(murs, M.mur, 'murs'); add(caps, M.tranche, 'tranche', muet); add(vit, M.clair, 'vitres').castShadow = false; add(cadres, M.blanc, 'cadres', muet); add(portes, M.porte, 'portes'); add(poignees, M.metal, 'poignees', muet);

  // --- Bureaux de deux personnes
  const L = Object.fromEntries(Object.keys(M).map(k => [k, []])), met = (k, ...g) => L[k].push(...g.flat());
  const tourner = (l, r, x, z) => l.map(g => g.rotateY(r).translate(x, 0, z));
  const chaise = (x, z, r, m = 'chaise') => { met(m, tourner([mou(-.22, .22, .43, .49, -.21, .21, .025, 2), mou(-.2, .2, .56, .92, .19, .23, .018, 2)], r, x, z)); met('metal', tourner([tube(.02, .02, .4, 0, .04, 0, 10), boite(-.24, .24, .02, .05, -.025, .025), boite(-.025, .025, .02, .05, -.24, .24), boite(-.03, .03, .45, .7, .2, .215)], r, x, z)); };
  const ecran = (x, z, r, y = .74) => { met('noir', tourner([boite(-.27, .27, y + .12, y + .45, -.02, .01), boite(-.02, .02, y, y + .15, -.03, -.015), boite(-.1, .1, y, y + .012, -.08, .07)], r, x, z)); met('ecran', tourner([boite(-.255, .255, y + .135, y + .435, .01, .013)], r, x, z)); };
  const plante = (x, z, h = .8) => { met('pot', tube(.12, .16, .28, x, 0, z)); for (let i = 0; i < 13; i++) { const t = i * 2.4, b = .35 + .6 * (i % 4) / 4, g = new THREE.PlaneGeometry(.1, h, 1, 4), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const s = q.getY(k) / h + .5; q.setXYZ(k, q.getX(k) * (.2 + 1.3 * Math.sin(Math.PI * Math.min(1, s * .95 + .05))), h * s * Math.cos(b * s), h * s * Math.sin(b * s)); } g.computeVertexNormals(); met('feuille', g.rotateY(t).translate(x, .25, z)); } };
  for (const p of PIECES.filter(p => p.usage === 'bureau')) {
    const s = p.nord ? 1 : -1, zf = p.nord ? ZN : ZS, z = d => zf + s * d, x = p.x1 - e, table = (z0, z1) => { const [a0, a1] = [z(z0), z(z1)].sort((m, n) => m - n); met('blanc', boite(x - .8, x - .02, .7, .74, a0, a1)); met('metal', ...[a0 + .05, a1 - .09].map(v => boite(x - .75, x - .07, 0, .7, v, v + .04))); };
    // deux postes le long de la cloison est, dos à dos avec un caisson
    table(.35, 1.75); table(2.0, 3.4); for (const d of [1.05, 2.7]) { ecran(x - .24, z(d), -Math.PI / 2); met('noir', boite(x - .62, x - .48, .74, .755, z(d) - .2, z(d) + .2)); chaise(x - 1.15, z(d) + .05, -Math.PI / 2 + Math.PI + (d > 2 ? .3 : -.15), d > 2 ? 'chaise' : 'tissu'); }
    // armoire basse, livres, plante
    const w0 = p.x0 + (p.x0 === -X ? 0 : e) + .02, [m0, m1] = [z(.3), z(1.5)].sort((m, n) => m - n); met('chene', boite(w0, w0 + .4, 0, 1.05, m0, m1)); for (let i = 0; i < 9; i++) met(['bleu', 'rouge', 'blanc', 'chaise'][i % 4], boite(w0 + .08, w0 + .3, 1.05, 1.28 + .05 * (i % 3), m0 + .12 + i * .05, m0 + .16 + i * .05)); if (PIECES.indexOf(p) % 2) plante(w0 + .3, z(2.0));
  }
  // --- Salle de TP : douze paillasses de deux places, bureau de l'enseignant
  for (let i = 0; i < 4; i++) for (const z of [1.5, 3.02, 5.2]) { const x = -3.1 + i * 1.65, d = .7;
    met('blanc', boite(x - .38, x + .38, .84, .88, z - d, z + d)); met('metal', ...[-d + .04, d - .08].flatMap(v => [boite(x - .33, x - .29, 0, .84, z + v, z + v + .04), boite(x + .29, x + .33, 0, .84, z + v, z + v + .04)]), boite(x - .36, x - .34, 1.22, 1.25, z - d, z + d), ...[-d, d - .03].map(v => boite(x - .37, x - .33, .88, 1.25, z + v, z + v + .03)));
    for (const k of [-.36, .36]) { ecran(x - .16, z + k - .08 * Math.sign(k), Math.PI / 2, .88); met('tabouret', tube(.17, .17, .05, x + .68, .6, z + k, 24)); met('metal', tube(.025, .025, .58, x + .68, .02, z + k, 10), tube(.2, .2, .02, x + .68, 0, z + k, 20), new THREE.TorusGeometry(.14, .009, 6, 20).rotateX(Math.PI / 2).translate(x + .68, .26, z + k)); }
    // oscilloscope et générateur, partagés par les deux places
    met('appareil', boite(x + .02, x + .2, .88, 1.05, z - .16, z + .16), boite(x + .02, x + .22, 1.055, 1.14, z - .13, z + .13)); met('onde', boite(x + .2, x + .203, .915, 1.03, z - .14, z + .03)); met('noir', ...[.06, .1, .135].flatMap(v => [.93, .98].map(y => boite(x + .2, x + .212, y, y + .018, z + v, z + v + .018)))); met('ecran', boite(x + .22, x + .223, 1.075, 1.12, z - .11, z)); }
  met('chene', boite(-5.0, -4.3, .7, .74, 2.6, 4.2)); met('metal', ...[2.65, 4.11].map(v => boite(-4.95, -4.35, 0, .7, v, v + .04))); ecran(-4.62, 3.7, -Math.PI / 2); chaise(-5.35, 3.4, -Math.PI / 2 + Math.PI * 0, 'tissu');
  met('tableau', boite(-6 + e, -6 + e + .03, .85, 1.95, 1.6, 5.2)); met('metal', boite(-6 + e, -6 + e + .09, .82, .85, 1.6, 5.2));
  { const x1 = 3.6 - e; met('chene', boite(x1 - .45, x1, 0, 1.9, 2.2, 5.8)); met('noir', ...[2.8, 3.4, 4, 4.6, 5.2].map(v => boite(x1 - .455, x1 - .45, .05, 1.85, v - .004, v + .004))); }
  // --- Salle de réunion : dix places
  { const x0 = 7.7, x1 = 10.9, z = 3.5; met('chene', mou(x0, x1, .71, .75, z - .65, z + .65, .018, 2)); met('metal', boite(x0 + .5, x0 + .6, 0, .71, z - .3, z + .3), boite(x1 - .6, x1 - .5, 0, .71, z - .3, z + .3)); for (let i = 0; i < 4; i++) { chaise(8.1 + i * .8, z + 1.0, 0); chaise(8.1 + i * .8, z - 1.0, Math.PI); } chaise(x0 - .4, z, -Math.PI / 2, 'tissu'); chaise(x1 + .4, z, Math.PI / 2, 'tissu');
    const w0 = 6.4 + e; met('noir', boite(w0, w0 + .05, .95, 1.85, 2.7, 4.3)); met('ecran', boite(w0 + .05, w0 + .053, .98, 1.82, 2.73, 4.27)); plante(11.5, 5.8, 1); }
  // --- Coin café : plan de travail, évier et la bouilloire des pics imprévisibles
  { const x1 = 6.4 - e; met('chene', boite(x1 - .6, x1, 0, .86, 1.0, 4.4)); met('blanc', boite(x1 - .62, x1, .86, .9, 1.0, 4.4), boite(x1 - .6, x1, 0, 1.75, 4.45, 5.05)); met('inox', boite(x1 - .5, x1 - .12, .9, .905, 1.3, 1.9), tube(.012, .012, .25, x1 - .08, .9, 1.6, 8), boite(x1 - .24, x1 - .08, 1.14, 1.16, 1.59, 1.61), boite(x1 - .62, x1 - .605, .9, 1.4, 4.52, 4.54), boite(x1 - .45, x1 - .1, .9, 1.17, 3.6, 4.15)); met('noir', boite(x1 - .455, x1 - .45, .93, 1.14, 3.63, 3.98));
    met('inox', tube(.085, .07, .2, x1 - .32, .92, 2.7, 24)); met('noir', tube(.09, .09, .02, x1 - .32, .9, 2.7, 24), tube(.05, .02, .03, x1 - .32, 1.12, 2.7, 16), new THREE.TorusGeometry(.065, .011, 8, 16, Math.PI).rotateZ(-Math.PI / 2).rotateY(Math.PI / 2).translate(x1 - .32, 1.03, 2.78)); met('blanc', ...[3.05, 3.18, 3.31].map(z => tube(.03, .038, .09, x1 - .3, .9, z, 16))); met('blanc', tube(.38, .38, .03, 4.55, .72, 4.6, 32)); met('metal', tube(.03, .03, .72, 4.55, 0, 4.6, 10), tube(.24, .24, .02, 4.55, 0, 4.6, 24)); chaise(4.55, 5.25, 0, 'tissu'); chaise(4.55, 3.95, Math.PI, 'tissu'); }
  // --- Escalier, local technique, couloir
  for (let i = 0; i < 11; i++) met('beton', boite(10.3, X - .05, Math.max(0, i * .17 - .06), (i + 1) * .17, -2.0 - (i + 1) * .27, -2.0 - i * .27)); met('beton', boite(8.45, X - .05, 1.72, 1.87, ZN, -4.97)); met('metal', ...[...Array(6)].map((_, i) => tube(.015, .015, .85, 10.26, i * .34, -2.15 - i * .54, 8)), new THREE.BoxGeometry(.04, .04, 3.28).rotateX(Math.atan(.17 / .27)).translate(10.26, 1.72, -3.5));
  met('metal', boite(7.75, 8.3, 0, 1.9, ZN + .05, ZN + .75)); met('noir', boite(7.79, 8.26, .1, 1.8, ZN + .75, ZN + .755)); met('onde', ...[0, 1, 2, 3, 4].map(i => boite(7.85, 7.89, .5 + i * .22, .51 + i * .22, ZN + .755, ZN + .76)));
  met('chene', boite(-7.9, -6.4, .42, .47, Z0 + e + .04, Z0 + e + .4)); met('metal', ...[-7.8, -6.55].map(v => boite(v, v + .05, 0, .42, Z0 + e + .08, Z0 + e + .36))); met('rouge', tube(.075, .075, .45, 5.0, .55, Z0 + e + .1, 18)); plante(-11.6, -.6, .9);
  for (const [k, l] of Object.entries(L)) if (l.length) add(l, M[k], 'm-' + k, ['feuille', 'pot', 'tabouret'].includes(k) ? muet : {});

  // --- Appareils de mesure
  const capteurs = CAPTEURS.map(c => { const g = creerCapteur(); g.position.set(...c.pos); g.rotation.y = c.ry; groupe.add(g); return g; });
  const pass = creerPasserelle(); pass.position.set(...PASSERELLE); groupe.add(pass); const coffret = creerCoffret(); coffret.position.set(...COFFRET); groupe.add(coffret);

  // --- Rez-de-chaussée fermé, seulement dans le paysage
  const B = X + F, y0 = -C.etage, b = [], v = [], f = []; add(boite(-B + .02, B - .02, y0 - .4, -.3, ZN - F + .02, ZS + F - .02), M.enduit, 'rdc', ile); add(boite(-B - .06, B + .06, y0 - .4, y0 + .3, ZN - F - .06, ZS + F + .06), M.dalle, 'soubassement', ile); add(boite(-B - .08, B + .08, -.32, -.03, ZN - F - .08, ZS + F + .08), M.dalle, 'bandeau', ile);
  const zf = ZS + F; for (let x = -B + .1; x < -3; x += .16) b.push(boite(x, x + .13, y0 + .3, -.32, zf - .02, zf + .04)); v.push(boite(-2.2, 11.4, y0 + 1, -.95, zf - .02, zf + .01), boite(-10.4, -8.6, y0 + .05, y0 + 2.6, zf + .04, zf + .06)); for (let x = -2.2; x <= 11.41; x += 1.7) f.push(boite(x - .04, x + .04, y0 + 1, -.95, zf, zf + .08)); f.push(boite(-2.3, 11.5, y0 + .94, y0 + 1, zf, zf + .14), boite(-2.3, 11.5, -.95, -.88, zf, zf + .14), boite(-10.5, -8.5, y0 + 2.6, y0 + 2.7, zf, zf + 1.4), boite(-9.53, -9.47, y0 + .05, y0 + 2.6, zf + .05, zf + .1));
  v.push(boite(B - .01, B + .01, y0 + 1, -.95, -4.8, 5)); for (let z = -4.8; z <= 5.01; z += 1.96) f.push(boite(B, B + .08, y0 + 1, -.95, z - .04, z + .04)); f.push(boite(B, B + .12, y0 + .94, y0 + 1, -4.9, 5.1), boite(B, B + .12, -.95, -.88, -4.9, 5.1));
  add(b, M.bardage, 'bardage', ile); add(v, M.vitre, 'vitrage', ile); add(f, M.fonce, 'menuiserie', ile); add(boite(-10.9, -8.1, y0 - .1, y0 + .05, zf, zf + 1.6), M.dalle, 'perron', ile);
  return { groupe, materiaux: M, solTP, capteurs, coffret, passerelle: pass, pieces: P, L: APPAREILS };
}
