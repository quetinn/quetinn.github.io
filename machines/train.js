// TER à batteries : AGC B 81500 de quatre caisses, dont les moteurs diesel ont été remplacés par des batteries. Unités en mètres.
// x : le long de la voie, y : haut (0 = dessus du rail), z : vers le spectateur.
// Toutes les dimensions sont dans COTES : changer une valeur ici suffit à corriger le modèle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COTES = {
  longueur: 72.8,        // sourcé (fr.wikipedia.org, B 81500, version 4 caisses)
  largeur: 2.95,         // sourcé (idem)
  hauteur: 4.02,         // sourcé (idem)
  extremite: 21,         // sourcé (idem), longueur d'une caisse d'extrémité
  intermediaire: 15.4,   // sourcé (idem), longueur d'une caisse intermédiaire
  pivots: 16.4,          // sourcé (idem), empattement d'une caisse d'extrémité
  voie: 1.435,           // voie normale
  empattement: 2.7,      // à confirmer : 2,3 m ou 2,7 m selon les sources
  roue: .84,             // estimation, diamètre
  porte: 1.4,            // estimation, largeur
  plancher: .6,          // estimation, hauteur du seuil
  fil: 5.5,              // estimation, hauteur du fil de contact
};
export const MASSE = 163.2, VMAX = 160; // tonnes (B 81500 d'origine, 4 caisses), km/h
export const energie = v => .5 * MASSE * 1000 * (v / 3.6) ** 2 / 3.6e6; // kWh

const boite = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const fusion = l => mergeGeometries(l.map(g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));
const courbe = pts => { const e = new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(b, a, 0)), false, 'centripetal').getPoints(300); return y => { let i = 1; while (i < e.length - 1 && e[i].y < y) i++; const a = e[i - 1], b = e[i], t = THREE.MathUtils.clamp((y - a.y) / (b.y - a.y || 1), 0, 1); return a.x + (b.x - a.x) * t; }; };

export function creerTrain(C = COTES) {
  const groupe = new THREE.Group(), m = C.largeur / 2, h = C.hauteur, D = 2.1, n = 2.5, BAS = .95; groupe.name = 'train';
  const std = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: .55, side: THREE.DoubleSide, ...o });
  const M = { blanc: std('blanc', 0xf4f6f5), bleu: std('bleu', 0x2747c4), argent: std('argent', 0xb9c1c6), gris: std('gris', 0x5b646b), noir: std('noir', 0x22292d), verre: std('verre', 0x243844, { roughness: .2 }), vert: std('vert', 0x2fae9b), fer: std('fer', 0x8a9295), feu: std('feu', 0xfff1c4, { emissive: 0xffe9a8, emissiveIntensity: .5 }) };
  const L = courbe([[BAS, m * .965], [1.4, m * .99], [1.9, m], [2.5, m * .985], [3.0, m * .93], [3.4, m * .81], [3.72, m * .6], [3.92, m * .33], [h, 0]]);
  const F = courbe([[BAS, .55], [1.2, .38], [1.55, .42], [1.95, .75], [2.5, 1.28], [3.1, 1.95], [3.6, 2.6], [3.9, 3.15], [h, 3.6]]);
  const f = t => t >= 1 ? 1 : (1 - (1 - Math.max(0, t)) ** n) ** (1 / n);
  const Znez = (x, y) => L(y) * f((x - F(y)) / D), X = (y, z) => F(y) + D * (1 - (1 - Math.min(1, Math.abs(z) / L(y)) ** n) ** (1 / n));
  function grille(nu, nv, pt) { const p = [], ix = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.push(...pt(i / nu, j / nv)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }
  const ovale = (y0, y1, k, e) => grille(14, 64, (r, a) => { const t = a * 2 * Math.PI, p = v => Math.sign(v) * Math.abs(v) ** .62, y = (y0 + y1) / 2 + (y1 - y0) / 2 * p(Math.sin(t)) * r, z = p(Math.cos(t)) * r * k * L(y); return [X(y, z) - e, y, z]; });
  const roues = [], caisses = [];

  // Une caisse, dessinée de x = 0 à x = l ; « nez » : cabine du côté x = 0.
  function caisse(l, nez, centre, tour, bogies, pivots) {
    const g = new THREE.Group(), q = new THREE.Group(); g.rotation.y = tour ? Math.PI : 0; g.position.x = centre - C.longueur / 2; q.position.x = -l / 2; g.add(q); groupe.add(g); caisses.push({ groupe: g, l, pivots: tour ? pivots.map(x => l / 2 - x).reverse() : pivots.map(x => x - l / 2) });
    const ajouter = (geo, mat, nom, o = {}, parent = q) => { const k = new THREE.Mesh(geo, mat); k.name = nom; k.castShadow = k.receiveShadow = true; Object.assign(k.userData, o); parent.add(k); return k; };
    const A = nez ? 0 : .3, B = l - .3, Z = nez ? Znez : (x, y) => L(y);
    const fonc = v => typeof v === 'function' ? v : () => v;
    const flanc = (x0, x1, y0, y1, e, nx = 1, nv = 20, p = 1) => { const a = fonc(x0), b = fonc(x1); return [1, -1].map(s => grille(nx, nv, (u, v) => { const y = y1 > 3.9 ? y0 + (y1 - y0) * Math.sin(v * Math.PI / 2) : y0 + (y1 - y0) * v, x = a(y) + (b(y) - a(y)) * u ** p; const z = Z(x, y); return [p > 1 ? x - e * (1 - u) : x, y1 > 3.9 ? y + e * v : y, s * (z + e * Math.min(1, z * 6))]; })); };
    // coque pleine, sous les bandes de couleur
    { const N = 96, T = nez ? 40 : 1, tourne = grille(N, T + (nez ? 1 : 0), (w, v) => { const u = 1 - w, s = Math.abs(1 - 2 * u), y = h - (h - BAS) * s ** 1.7, j = Math.round(v * (T + (nez ? 1 : 0))); if (!nez) return [j ? B : A, y, (u < .5 ? 1 : -1) * L(y)]; const t = 1 - Math.cos(Math.min(j, T) / T * Math.PI / 2); return [j > T ? B : F(y) + D * t, y, (u < .5 ? 1 : -1) * L(y) * f(t)]; }); ajouter(tourne, M.blanc, 'coque', { lisse: true }); }
    const bouts = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const u = i / 40, a = Math.abs(1 - 2 * u), y = h - (h - BAS) * a ** 1.7, z = (u < .5 ? 1 : -1) * L(y); i ? bouts.lineTo(z, y) : bouts.moveTo(z, y); }
    ajouter(fusion([...(nez ? [B] : [A, B])].map(x => new THREE.ShapeGeometry(bouts).rotateY(-Math.PI / 2).translate(x, 0, 0))), M.gris, 'bout');
    ajouter(boite(nez ? 1 : A, B, BAS - .06, BAS + .02, -m * .93, m * .93), M.noir, 'plancher', { sansTrait: true });
    ajouter(boite(B, l, .9, 3.5, -1.05, 1.05), M.noir, 'soufflet'); if (!nez) ajouter(boite(0, A, .9, 3.5, -1.05, 1.05), M.noir, 'soufflet');
    // bandes de couleur
    const debut = nez ? y => F(y) + 2.5 : A, nx = nez ? 8 : 1;
    ajouter(fusion(flanc(debut, B, BAS + .01, 1.95, .008, nx)), M.argent, 'bas'); ajouter(fusion(flanc(debut, B, 1.95, 2.98, .008, nx)), M.gris, 'bandeau'); ajouter(fusion(flanc(debut, B, 3.42, h, .008, nx, 28)), M.bleu, 'toit');
    if (nez) { const fin = y => F(y) + 2.5; ajouter(fusion(flanc(F, fin, 1.72, h, .01, 40, 48, 2.6)), M.bleu, 'nez'); ajouter(fusion(flanc(F, fin, BAS + .01, 1.72, .01, 40, 16, 2.6)), M.argent, 'nez-bas'); }
    // portes, vitres
    const p0 = nez ? 11.7 : l / 2 - C.porte / 2, p1 = p0 + C.porte, pm = (p0 + p1) / 2, S = C.plancher, vit = [];
    const serie = (a, b, k) => { const w = (b - a) / k; for (let i = 0; i < k; i++) vit.push([a + i * w + .06, a + (i + 1) * w - .06]); };
    if (nez) { serie(5.3, p0 - .45, 4); serie(p1 + .45, B - .7, 4); } else { serie(A + .75, p0 - .45, 3); serie(p1 + .45, B - .75, 3); }
    ajouter(fusion(vit.flatMap(([a, b]) => flanc(a, b, 2.03, 2.9, .018))), M.verre, 'vitres');
    if (nez) ajouter(fusion(flanc(y => F(y) + 2.05, y => F(y) + 2.95 - (y - 2) * .35, 2.0, 2.85, .022, 10)), M.verre, 'vitre-cabine');
    ajouter(fusion([boite(p0, p1, S, BAS + .05, m * .9, m * .97), boite(p0, p1, S, BAS + .05, -m * .97, -m * .9), ...flanc(p0, pm - .01, BAS, 3.08, .03), ...flanc(pm + .01, p1, BAS, 3.08, .03)]), M.blanc, 'portes');
    ajouter(fusion([...flanc(p0 + .2, pm - .14, 1.45, 2.85, .036), ...flanc(pm + .14, p1 - .2, 1.45, 2.85, .036)]), M.verre, 'vitres-portes'); ajouter(fusion([...flanc(pm - .1, pm - .04, 1.2, 2.9, .036), ...flanc(pm + .04, pm + .1, 1.2, 2.9, .036)]), M.vert, 'reperes-portes');
    // dessous de caisse : jupes entre les bogies
    const jupe = nez ? [[C.extremite - C.pivots + 2.3, p0 - .15], [p1 + .15, l - 2.3]] : [[2.3, p0 - .15], [p1 + .15, l - 2.3]]; ajouter(fusion(jupe.map(([a, b]) => boite(a, b, .38, BAS, -m * .955, m * .955))), M.argent, 'jupes'); ajouter(boite(p0 - .15, p1 + .15, .4, BAS, -m * .88, m * .88), M.noir, 'seuil', { sansTrait: true });
    if (nez) {
      ajouter(ovale(1.98, 3.55, .84, .03), M.verre, 'pare-brise');
      const disque = (y, z, r, e) => new THREE.CylinderGeometry(r, r, .07, 28).rotateZ(Math.PI / 2).translate(X(y, z) - e, y, z);
      ajouter(fusion([-1.08, -.86, .86, 1.08].map(z => disque(1.52, z, .095, .0))), M.feu, 'feux');
      ajouter(fusion([boite(.02, .7, .82, 1.16, -.24, .24), boite(.0, .16, .74, 1.24, -.32, .32), boite(.3, .72, .62, 1.3, -.55, .55)]), M.noir, 'attelage'); ajouter(fusion([boite(.62, 2.4, .42, BAS, -m * .8, m * .8)]), M.argent, 'chasse-corps');
    }
    // toiture
    ajouter(fusion((nez ? [[6, 10.6], [13.6, 18.8]] : [[2, 5.4]]).map(([a, b]) => boite(a, b, h - .36, h - .02, -.8, .8))), M.gris, 'toiture');
    // bogies
    for (const xb of bogies) {
      const e = C.empattement / 2, r = C.roue / 2, v = C.voie / 2;
      ajouter(fusion([1, -1].flatMap(k => [boite(xb - e - .5, xb + e + .5, .46, .64, k * 1.06 - .08, k * 1.06 + .08), boite(xb - .4, xb + .4, .34, .84, k * 1.08 - .12, k * 1.08 + .12), ...[-e, e].map(d => boite(xb + d - .17, xb + d + .17, .28, .56, k * 1.12 - .09, k * 1.12 + .09))]).concat(boite(xb - .3, xb + .3, .34, .8, -1, 1))), M.gris, 'bogie');
      for (const d of [-e, e]) { const w = new THREE.Group(); w.position.set(xb + d, r, 0); q.add(w); roues.push({ w, s: tour ? -1 : 1 });
        ajouter(fusion([1, -1].flatMap(k => [new THREE.CylinderGeometry(r, r, .12, 40).rotateX(Math.PI / 2).translate(0, 0, k * (v + .06)), new THREE.CylinderGeometry(r + .028, r + .028, .03, 40).rotateX(Math.PI / 2).translate(0, 0, k * (v - .017))]).concat(new THREE.CylinderGeometry(.085, .085, C.voie, 16).rotateX(Math.PI / 2))), M.fer, 'roue', {}, w);
        ajouter(fusion([1, -1].flatMap(k => [0, 1, 2].map(i => boite(-.025, .025, .11, r - .08, k * (v + .12), k * (v + .12) + .008).rotateZ(i * 2 * Math.PI / 3)))), M.noir, 'reperes', { sansTrait: true }, w); }
    }
    return q;
  }
  const E = C.extremite, I = C.intermediaire, av = E - C.pivots;
  caisse(E, true, E / 2, false, [av], [av, E]); const porteuse = caisse(I, false, E + I / 2, false, [0], [0, I]); caisse(I, false, E + I * 1.5, false, [0, I], [0, I]); caisse(E, true, C.longueur - E / 2, true, [av], [av, E]);

  // Pantographe à deux bras, sur la deuxième caisse
  const panto = new THREE.Group(), bras = 1.05, base = h - .02; panto.name = 'panto'; panto.position.set(10.9, base, 0); porteuse.add(panto);
  const piece = (g, m2, nom) => { const k = new THREE.Mesh(g, m2); k.name = nom; k.castShadow = true; panto.add(k); return k; };
  piece(fusion([boite(-.7, .7, -.05, .06, -.5, .5)]), M.gris, 'panto-base'); const b1 = piece(boite(0, bras, -.035, .035, -.05, .05), M.noir, 'panto-bras'), b2 = piece(boite(0, bras, -.025, .025, -.04, .04), M.noir, 'panto-bras'), arc = piece(fusion([boite(-.2, -.14, 0, .05, -.8, .8), boite(.14, .2, 0, .05, -.8, .8), boite(-.2, .2, -.04, 0, -.3, .3)]), M.noir, 'panto-archet');
  function lever(t) { const d = THREE.MathUtils.lerp(.14, C.fil - base - .05, t), a = Math.asin(Math.min(1, d / 2 / bras)), x0 = -.5; b1.position.set(x0, .05, 0); b1.rotation.z = a; b2.position.set(x0 + bras * Math.cos(a), .05 + bras * Math.sin(a), 0); b2.rotation.z = Math.PI - a; arc.position.set(x0, d, 0); }
  lever(0);
  return { groupe, caisses, panto, materiaux: M, cotes: C, lever, rouler(d) { roues.forEach(({ w, s }) => { w.rotation.z = -s * d / (C.roue / 2); }); } };
}

// Caténaire de gare : poteaux et fil, dimensions de principe
export function creerCatenaire(long, C = COTES) {
  const g = new THREE.Group(), fer = new THREE.MeshStandardMaterial({ color: 0x5f7078, roughness: .6 }), fil = new THREE.MeshStandardMaterial({ color: 0x31474f, roughness: .6 }), l = long / 2, H = C.fil; g.name = 'catenaire';
  const add = (li, m) => { const k = new THREE.Mesh(fusion(li), m); k.castShadow = true; g.add(k); }, n = 3, xs = [...Array(n)].map((_, i) => -l + i * long / (n - 1));
  add(xs.flatMap(x => [boite(x - .11, x + .11, -.6, H + 1.6, 3.1, 3.32), boite(x - .05, x + .05, H + 1.05, H + 1.15, -.2, 3.2), boite(x - .04, x + .04, H + .3, H + .36, -.4, 3.2)]), fer);
  const porteur = x => { const p = (x + l) / (long / (n - 1)) % 1; return H + .55 + 2.0 * (p - .5) ** 2; }, seg = []; for (let i = 0; i < 48; i++) { const a = -l + i * long / 48, b = a + long / 48, ya = porteur(a + 1e-6), yb = porteur(b - 1e-6); seg.push(new THREE.BoxGeometry(Math.hypot(b - a, yb - ya), .035, .035).rotateZ(Math.atan2(yb - ya, b - a)).translate((a + b) / 2, (ya + yb) / 2, 0)); if (i % 3 === 1) seg.push(boite(a - .012, a + .012, H, ya, -.012, .012)); }
  g.scale.z = -1; add([boite(-l, l, H - .02, H + .02, -.02, .02), ...seg], fil); return g;
}

// Voie sur ballast, longueur donnée, et petite gare de principe (toutes ses dimensions sont inventées)
export function creerVoie(long, C = COTES, talus = false) {
  const g = new THREE.Group(), std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .95, ...o }), add = (geo, mat, nom) => { const k = new THREE.Mesh(geo, mat); k.name = nom; k.receiveShadow = true; k.castShadow = nom === 'rails'; g.add(k); return k; };
  const l = long / 2, r = C.voie / 2; g.name = 'voie';
  add(fusion([1, -1].flatMap(k => { const z = k * (r + .03); return [boite(-l, l, -.03, 0, z - .03, z + .03), boite(-l, l, -.12, -.03, z - .009, z + .009), boite(-l, l, -.135, -.12, z - .055, z + .055)]; })), std(0x7d6a5f, { roughness: .5, metalness: .3 }), 'rails');
  const n = Math.floor(long / .6), t = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .15, 2.6), std(0x6b5a4c), n), m = new THREE.Matrix4(); t.name = 'traverses'; for (let i = 0; i < n; i++) t.setMatrixAt(i, m.makeTranslation(-l + .3 + i * .6, -.2, 0)); t.receiveShadow = true; g.add(t);
  const s = new THREE.Shape(); if (talus) { s.moveTo(-1.9, -.2); s.lineTo(1.9, -.2); s.lineTo(6, -7); s.lineTo(-6, -7); } else { s.moveTo(-1.5, -.2); s.lineTo(1.5, -.2); s.lineTo(2, -.6); s.lineTo(-2, -.6); }
  add(new THREE.ExtrudeGeometry(s, { depth: long, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-l, 0, 0), std(0xb9aa94), 'ballast');
  return g;
}
export function creerGare() {
  const g = new THREE.Group(), std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .9, ...o }), add = (l, mat, nom) => { const k = new THREE.Mesh(fusion(l), mat); k.name = nom; k.castShadow = k.receiveShadow = true; g.add(k); }; g.name = 'gare';
  const sol = -.45, z0 = -1.7, mur = std(0xe3c3a8, { name: 'enduit' }), blanc = std(0xf0eadc, { name: 'blanc' }), tuile = std(0xb8623f, { name: 'tuile' }), bois = std(0x3f6f73, { name: 'peinture' }), verre = std(0x2b4350, { name: 'vitre', roughness: .12, metalness: .3 }), fer = std(0x31474f);
  add([boite(-39, 39, sol, .55, -7, z0)], std(0xd9d3c4), 'quai'); add([boite(-39, 39, .55, .58, z0 - .35, z0)], blanc, 'bordure');
  const y = .55, x0 = -6, x1 = 6, a = -13, b = -7, hm = 6.2, f = 8.2, zc = (a + b) / 2; add([boite(x0, x1, sol, hm + .3, a, b)], mur, 'murs');
  const pignon = new THREE.Shape(); pignon.moveTo(a, hm + .3); pignon.lineTo(b, hm + .3); pignon.lineTo(zc, f + .3); add([new THREE.ExtrudeGeometry(pignon, { depth: x1 - x0, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x1, 0, 0)], mur, 'pignons');
  const p = Math.atan2(f - hm, b - zc), lg = Math.hypot(f - hm, b - zc) + .7; add([1, -1].flatMap(k => [...Array(11)].map((_, i) => new THREE.BoxGeometry(x1 - x0 + 1, .1, lg / 11 * 1.08).rotateX(-.05).translate(0, .1, (i + .5) * lg / 11)).map(q => q.rotateX(p).rotateY(k > 0 ? 0 : Math.PI).translate(0, f + .3, zc))), tuile, 'toit'); add([boite(-3.4, -2.7, f - .6, f + 1.1, zc - .9, zc - .3), boite(3, 3.7, f - .6, f + 1.1, zc - .9, zc - .3)], mur, 'cheminees');
  const cadres = [], vit = [], por = []; for (const x of [-4, -1.35, 1.35, 4]) { cadres.push(boite(x - .7, x + .7, y + 3.7, y + 5.5, b, b + .05)); vit.push(boite(x - .5, x + .5, y + 3.9, y + 5.3, b + .02, b + .08)); cadres.push(boite(x - .8, x + .8, y, y + 2.75, b, b + .05)); por.push(boite(x - .6, x + .6, y, y + 2.55, b + .02, b + .08)); }
  add(cadres, blanc, 'encadrements'); add(vit, verre, 'fenetres'); add(por, bois, 'portes-gare'); add([boite(x0 - .05, x1 + .05, y + 3.15, y + 3.35, a - .05, b + .06)], blanc, 'bandeau');
  add([boite(8.5, 14.5, 2.95, 3.1, -5.6, -2.6), ...[8.8, 14.2].map(x => boite(x - .06, x + .06, y, 2.95, -5.3, -5.18)), boite(8.8, 14.2, 1.0, 2.7, -5.27, -5.21)], fer, 'abri'); add([boite(9.4, 13.6, .7, .78, -5.1, -4.6)], bois, 'banc');
  for (const x of [-33, -22, -11, 20, 32]) add([new THREE.CylinderGeometry(.05, .07, 4, 12).translate(x, 2.3, -5), new THREE.CylinderGeometry(.1, .28, .22, 16).translate(x, 4.35, -5)], fer, 'lampadaire');
  return g;
}
