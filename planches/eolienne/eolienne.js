// Éolienne paramétrique, unités en mètres. Axe vertical : y. Le rotor regarde vers +z.
// Toutes les dimensions sont dans COTES : changer une valeur ici suffit à corriger le modèle.
import * as THREE from 'three';

export const COTES = {
  moyeu: 91,            // sourcé
  rotor: 116.8,         // sourcé
  pale: 57.3,           // sourcé (N117/3600, même rotor)
  inclinaison: 5,       // degrés, sourcé (N117/3600)
  conicite: 3.5,        // degrés, sourcé (N117/3600)
  matBase: 4.3,         // estimation
  matSommet: 3.0,       // estimation
  nacelleLongueur: 10.5,// estimation
  nacelleHauteur: 3.7,  // estimation
  nacelleLargeur: 3.6,  // estimation
  cordeMax: 3.0,        // estimation
  piedPale: 2.2,        // estimation
  deport: 4.4,          // distance axe du mât - moyeu, estimation
};

const rad = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp, lisse = THREE.MathUtils.smoothstep;

/** Surface tendue entre des anneaux de même nombre de points, avec bouchons plats. */
function tendre(anneaux, retourner = false) {
  const n = anneaux[0].length, pos = [], idx = [];
  anneaux.forEach(a => a.forEach(p => pos.push(p.x, p.y, p.z)));
  for (let i = 0; i < anneaux.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  [[0, 1], [anneaux.length - 1, -1]].forEach(([k, sens]) => {
    const base = pos.length / 3, centre = new THREE.Vector3();
    anneaux[k].forEach(p => { centre.add(p); pos.push(p.x, p.y, p.z); });
    centre.divideScalar(n); pos.push(centre.x, centre.y, centre.z);
    for (let j = 0; j < n; j++) { const a = base + j, b = base + (j + 1) % n; sens > 0 ? idx.push(base + n, a, b) : idx.push(base + n, b, a); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (retourner) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Interpolation lisse d'une table [x, v] croissante. */
function table(t) {
  return x => {
    let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++;
    const p = k => t[clamp(k, 0, t.length - 1)], [x1, a] = p(i), [x2, b] = p(i + 1), h = x2 - x1, u = clamp((x - x1) / h, 0, 1);
    const pente = (k) => { const A = p(k - 1), B = p(k + 1); return (B[1] - A[1]) / (B[0] - A[0] || 1); };
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * pente(i) + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * pente(i + 1);
  };
}

function geometriePale(C, f) {
  const k = C.cordeMax / 3, pied = C.piedPale;
  const corde = table([[0, pied], [.035, pied], [.08, pied * 1.08], [.14, 2.72 * k], [.2, 3 * k], [.26, 2.92 * k], [.36, 2.5 * k], [.5, 1.95 * k], [.65, 1.5 * k], [.8, 1.12 * k], [.9, .86 * k], [.96, .62 * k], [.99, .34 * k], [1, .05]]);
  const epaisseur = table([[0, 1], [.035, 1], [.08, .85], [.14, .58], [.2, .41], [.26, .34], [.36, .28], [.5, .23], [.65, .2], [1, .16]]);
  const depart = C.rotor / 2 / Math.cos(rad(C.conicite)) - C.pale;
  const N = 72, M = 36, anneaux = [];
  for (let i = 0; i <= N; i++) {
    const r = 1 - Math.pow(1 - i / N, 1.25), c = corde(r) * f, t = epaisseur(r), profil = lisse(r, .035, .2);
    const vrillage = rad(14) * Math.pow(clamp(1 - (r - .1) / .9, 0, 1), 2) * profil, axe = .5 - .18 * profil;
    const cs = Math.cos(vrillage), sn = Math.sin(vrillage), avance = 1.4 * Math.pow(r, 2.5), a = [];
    for (let j = 0; j < M; j++) {
      const ph = j / M * 2 * Math.PI, u = (1 - Math.cos(ph)) / 2, extrados = ph < Math.PI ? 1 : -1;
      const cercle = -.5 * Math.sin(ph) * t;
      const yt = 5 * t * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4), cambrure = .12 * u * (1 - u);
      const z = THREE.MathUtils.lerp(cercle, -(extrados * yt + cambrure), profil) * c, x = (axe - u) * c;
      a.push(new THREE.Vector3(x * cs - z * sn, depart + r * C.pale, x * sn + z * cs + avance));
    }
    anneaux.push(a);
  }
  return tendre(anneaux, true);
}

/** Demi-profil de la nacelle à l'abscisse s (0 = avant, 1 = arrière). */
function coupeNacelle(C, s) {
  const L = C.nacelleLongueur, H = C.nacelleHauteur, d0 = s * L, d1 = (1 - s) * L;
  const retrait = (d, r) => d >= r ? 0 : r - Math.sqrt(r * r - (r - d) ** 2);
  const e = Math.max(retrait(d0, .35), retrait(d1, .7));
  const haut = H / 2 - .12 * lisse(s, .5, 1) - e, bas = -H / 2 + .95 * lisse(s, .45, 1) + e;
  return { haut, bas, l: C.nacelleLargeur / 2 * (1 - .1 * lisse(s, .6, 1)) - e, z: -1.95 - d0 };
}
const EXPO = 5.5;
function largeurA(c, y) { const v = (y - (c.haut + c.bas) / 2) / ((c.haut - c.bas) / 2); return c.l * Math.pow(Math.max(0, 1 - Math.abs(v) ** EXPO), 1 / EXPO); }
function anneauNacelle(C, s, marge = 0, M = 64) {
  const c = coupeNacelle(C, s), a = [], pw = v => Math.sign(v) * Math.abs(v) ** (2 / EXPO);
  for (let j = 0; j < M; j++) {
    const ph = j / M * 2 * Math.PI;
    a.push(new THREE.Vector3(pw(Math.cos(ph)) * (c.l + marge), (c.haut + c.bas) / 2 + pw(Math.sin(ph)) * ((c.haut - c.bas) / 2 + marge), c.z));
  }
  return a;
}

export function creerEolienne({ cotes = COTES, epais = 1 } = {}) {
  const C = cotes, f = epais, groupe = new THREE.Group(); groupe.name = 'eolienne';
  const M = {
    coque: new THREE.MeshStandardMaterial({ name: 'coque', color: 0xf5f7f6, roughness: .5, metalness: .02 }),
    acier: new THREE.MeshStandardMaterial({ name: 'acier', color: 0xaeb9bc, roughness: .45, metalness: .35 }),
    beton: new THREE.MeshStandardMaterial({ name: 'beton', color: 0xb5b8b4, roughness: .95 }),
    sombre: new THREE.MeshStandardMaterial({ name: 'sombre', color: 0x4a565b, roughness: .7 }),
    joint: new THREE.LineBasicMaterial({ name: 'joint', color: 0x93a2a6 }),
  };
  const mesh = (g, m, parent, nom) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.name = nom || ''; parent.add(o); return o; };
  const trait = (pts, parent, ferme = false) => { const p = ferme ? [...pts, pts[0]] : pts, s = []; for (let i = 0; i < p.length - 1; i++) s.push(p[i], p[i + 1]); const o = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(s), M.joint); parent.add(o); return o; };
  const boulons = (n, r, taille, place, parent) => { const o = new THREE.InstancedMesh(new THREE.SphereGeometry(taille, 8, 6), M.acier, n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; m.makeTranslation(...place(r * Math.cos(a), r * Math.sin(a))); o.setMatrixAt(i, m); } parent.add(o); };

  // --- Mât : quatre viroles, brides, porte
  const theta = rad(C.inclinaison), sommet = C.moyeu - (C.nacelleHauteur / 2 + .34) * f - C.deport * f * Math.sin(theta);
  const rayon = y => THREE.MathUtils.lerp(C.matBase / 2, C.matSommet / 2, y / sommet) * f;
  const mat = new THREE.Group(); mat.name = 'mat'; groupe.add(mat);
  mesh(new THREE.CylinderGeometry(rayon(sommet), rayon(0), sommet, 72, 1), M.coque, mat, 'tube').position.y = sommet / 2;
  [.22, .47, .74].forEach(k => { const y = k * sommet, b = mesh(new THREE.CylinderGeometry(rayon(y) + .035, rayon(y) + .035, .16, 72), M.coque, mat, 'bride'); b.position.y = y; });
  mesh(new THREE.CylinderGeometry(rayon(0) + .28, rayon(0) + .28, .22, 72), M.acier, mat, 'embase').position.y = .11;
  boulons(48, rayon(0) + .16, .07, (a, b) => [a, .27, b], mat);
  mesh(new THREE.CylinderGeometry(rayon(0) + 2.1, rayon(0) + 2.3, .6, 72), M.beton, mat, 'socle').position.y = -.3;
  const porte = new THREE.Group(); porte.rotation.y = rad(38); mat.add(porte);
  const pr = rayon(2.6), forme = new THREE.Shape(); forme.moveTo(-.45, 0); forme.lineTo(.45, 0); forme.lineTo(.45, 1.75); forme.absarc(0, 1.75, .45, 0, Math.PI); forme.lineTo(-.45, 0);
  mesh(new THREE.ExtrudeGeometry(forme, { depth: .2, bevelEnabled: false }), M.acier, porte, 'porte').position.set(0, 1.4, pr - .1);
  for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(1.1, .06, .3), M.sombre, porte, 'marche').position.set(0, .22 + i * .22, pr + 1.75 - i * .28);

  // --- Tête : inclinée de 5°, origine au centre du moyeu
  const tete = new THREE.Group(); tete.name = 'tete'; tete.position.set(0, C.moyeu, C.deport * f); tete.rotation.x = -theta; groupe.add(tete);
  mesh(new THREE.CylinderGeometry(rayon(sommet) + .12, rayon(sommet) + .12, 1.1 * f, 72), M.acier, groupe, 'couronne').position.set(0, sommet + .3 * f, 0);
  const nacelle = new THREE.Group(); nacelle.name = 'nacelle'; nacelle.scale.setScalar(f); tete.add(nacelle);
  const ab = [0, .003, .008, .016, .025, .034]; for (let i = 1; i <= 28; i++) ab.push(.034 + i / 28 * (.93 - .034)); ab.push(.945, .96, .975, .986, .994, .998, 1);
  mesh(tendre(ab.map(s => anneauNacelle(C, s))), M.coque, nacelle, 'capot');
  [.3, .62].forEach(s => trait(anneauNacelle(C, s, .012), nacelle, true));
  const flanc = (s, y, k) => { const c = coupeNacelle(C, s); return new THREE.Vector3(k * (largeurA(c, y) + .015), y, c.z); };
  for (const k of [-1, 1]) {
    trait(Array.from({ length: 40 }, (_, i) => flanc(.04 + i / 39 * .9, .78, k)), nacelle);
    const p = [], [a, b, y0, y1] = [.72, .86, -.62, .62];
    for (let i = 0; i <= 8; i++) p.push(flanc(a + (b - a) * i / 8, y0, k)); for (let i = 0; i <= 8; i++) p.push(flanc(b, y0 + (y1 - y0) * i / 8, k));
    for (let i = 8; i >= 0; i--) p.push(flanc(a + (b - a) * i / 8, y1, k)); for (let i = 8; i >= 0; i--) p.push(flanc(a, y0 + (y1 - y0) * i / 8, k));
    trait(p, nacelle);
  }
  const toit = z => coupeNacelle(C, clamp((-1.95 - z) / C.nacelleLongueur, 0, 1)).haut;
  const boite = (l, h, p, x, z, m, nom) => { const o = mesh(new THREE.BoxGeometry(l, h, p), m, nacelle, nom); o.position.set(x, toit(z) + h / 2 - .02, z); return o; };
  boite(1.3, .1, 1.1, 0, -3.6, M.coque, 'trappe');
  const refroidisseur = boite(2.1, .75, 1.0, 0, -9.7, M.coque, 'refroidisseur');
  for (let i = 0; i < 6; i++) for (const k of [-1, 1]) { const o = mesh(new THREE.BoxGeometry(1.8, .035, .03), M.sombre, refroidisseur, 'ouie'); o.position.set(0, -.25 + i * .1, k * .51); }
  const tube = (pts, r, m = M.acier) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .05), 24, r, 8), m, nacelle, 'tube');
  for (const k of [-1, 1]) { const y = toit(-3.6); tube([[k * 1.05, y - .1, -2.9], [k * 1.05, y + .38, -2.95], [k * 1.05, y + .38, -4.45], [k * 1.05, y - .1, -4.5]], .035); }
  const ym = toit(-11), cyl = (r, h, x, y, z, m = M.acier) => { const o = mesh(new THREE.CylinderGeometry(r, r, h, 12), m, nacelle, 'mesure'); o.position.set(x, y, z); return o; };
  for (const x of [-.95, .95]) { cyl(.035, 1.5, x, ym + .7, -11); tube([[x, ym + .75, -11], [x * .7, ym, -10.75]], .02); }
  const anemo = new THREE.Group(); anemo.name = 'anemometre'; anemo.position.set(.95, ym + 1.48, -11); nacelle.add(anemo);
  for (let i = 0; i < 3; i++) { const a = i * 2 * Math.PI / 3, o = mesh(new THREE.SphereGeometry(.09, 12, 8), M.sombre, anemo, 'coupelle'); o.position.set(.27 * Math.cos(a), 0, .27 * Math.sin(a)); const b = mesh(new THREE.CylinderGeometry(.013, .013, .27, 6), M.acier, anemo, 'bras'); b.rotation.set(0, -a, Math.PI / 2, 'YXZ'); b.position.set(.135 * Math.cos(a), 0, .135 * Math.sin(a)); }
  const gir = new THREE.Shape(); gir.moveTo(0, 0); gir.lineTo(.42, .02); gir.lineTo(.5, .32); gir.lineTo(.3, .3); gir.lineTo(0, 0);
  const girouette = mesh(new THREE.ExtrudeGeometry(gir, { depth: .02, bevelEnabled: false }), M.acier, nacelle, 'girouette'); girouette.rotation.y = Math.PI / 2; girouette.position.set(-.95, ym + 1.44, -10.9);
  cyl(.018, .5, -.95, ym + 1.46, -10.75).rotation.x = Math.PI / 2;

  // --- Rotor
  const rotor = new THREE.Group(); rotor.name = 'rotor'; tete.add(rotor);
  const ogive = new THREE.Group(); ogive.scale.setScalar(f); rotor.add(ogive);
  const courbe = new THREE.SplineCurve([[1.62, -1.8], [1.82, -1.45], [1.9, -.7], [1.9, .3], [1.78, 1.05], [1.48, 1.75], [1.02, 2.3], [.5, 2.62], [0, 2.72]].map(p => new THREE.Vector2(...p)));
  const profil = courbe.getPoints(48).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)); profil.unshift(new THREE.Vector2(0, -1.8)); profil[profil.length - 1].x = 0;
  // le profil est parcouru de l'arrière vers l'avant : normales vers l'extérieur
  mesh(new THREE.LatheGeometry(profil, 72).rotateX(Math.PI / 2), M.coque, ogive, 'ogive');
  boulons(24, 1.66, .04, (a, b) => [a, b, 1.42], ogive);
  const gPale = geometriePale(C, f), pales = [];
  for (let i = 0; i < 3; i++) {
    const bras = new THREE.Group(); bras.rotation.z = -i * 2 * Math.PI / 3; rotor.add(bras);
    const cone = new THREE.Group(); cone.rotation.x = rad(C.conicite); bras.add(cone);
    const col = mesh(new THREE.CylinderGeometry((C.piedPale / 2 + .14) * f, (C.piedPale / 2 + .22) * f, .75 * f, 48), M.coque, cone, 'collerette'); col.position.y = 1.72 * f;
    boulons(28, (C.piedPale / 2 + .07) * f, .045 * f, (a, b) => [a, 2.12 * f, b], cone);
    const p = mesh(gPale, M.coque, cone, 'pale'); pales.push(p);
  }

  return {
    groupe, tete, rotor, pales, anemo, materiaux: M, sommet, rayon, cotes: C, epais: f,
    /** Sens horaire vu de face. trMin : vitesse du rotor ; calage : 0 = production, 1 = pales en drapeau. */
    avancer(dt, trMin, vent = 8, calage = 0) {
      rotor.rotation.z -= trMin / 60 * 2 * Math.PI * dt;
      anemo.rotation.y -= vent * .9 * dt;
      pales.forEach(p => p.rotation.y = -calage * rad(86));
    },
    liberer() { groupe.traverse(o => o.geometry?.dispose()); Object.values(M).forEach(m => m.dispose()); },
  };
}

/** Vitesse de rotation simplifiée : 7,5 tr/min au démarrage, 11,8 tr/min au vent nominal, arrêt au-delà de 20 m/s. */
export function trMin(vent) { return vent < 3 || vent > 20 ? 0 : 7.5 + (11.8 - 7.5) * clamp((vent - 3) / 8, 0, 1); }
