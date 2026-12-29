// Équipements de la maison, repris de la maquette 3D de RénoSim (app/src/components/house3d). Mètres, même repère que maison.js.
// Ce sont ceux du calcul affiché : chaudière au fioul avant ; pompe à chaleur, ballon thermodynamique et VMC hygroréglable après.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Dimensions hors tout [largeur, hauteur, profondeur], les mêmes que dans RénoSim (fiches des fabricants). */
export const TAILLES = {
  exterieur: [.886, .632, .325], // Atlantic Alféa Extensa A.I. R32, capot des vannes compris
  module: [.45, .847, .493],     // son module hydraulique
  ballon: [.602, 1.689, .691],   // Atlantic Calypso 200 L
  vmc: [.294, .284, .343],       // Aldes EasyHome Classic
};
const TEINTES = { blanc: 0xf7f7f4, gris: 0x9aa5a0, carter: 0xb9bfbd, ecran: 0x1d2422, laiton: 0xb08d4a, cuivre: 0xc47a45, fer: 0x2d2f2f, beton: 0xb9b5aa, eau: 0x4c7ea8, rouge: 0xa5452f, gaine: 0xc6cccb, platre: 0xfaf9f5 };
const { PI } = Math;
/** Bloc de deux angles opposés. */
const bloc = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const doux = (r, x0, x1, y0, y1, z0, z1) => new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 3, r).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const tube = (r, x, y0, y1, z, n = 24) => new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(x, (y0 + y1) / 2, z);
const disque = (r, x, y, z, e = .01) => new THREE.CylinderGeometry(r, r, e, 32).rotateX(PI / 2).translate(x, y, z);
const tour = (x, z, profil) => new THREE.LatheGeometry(profil.map(p => new THREE.Vector2(...p)), 40).translate(x, 0, z);
/** Conduit le long de plusieurs points, avec des coudes arrondis de rayon c. */
function conduit(r, points, c = .06) {
  const v = points.map(p => new THREE.Vector3(...p)), t = new THREE.CurvePath(); let a = v[0];
  for (let i = 1; i < v.length - 1; i++) { const p = v[i], e = p.clone().add(v[i - 1].clone().sub(p).setLength(c)), s = p.clone().add(v[i + 1].clone().sub(p).setLength(c)); t.add(new THREE.LineCurve3(a, e)); t.add(new THREE.QuadraticBezierCurve3(e, p, s)); a = s; }
  t.add(new THREE.LineCurve3(a, v.at(-1))); return new THREE.TubeGeometry(t, 12 * t.curves.length, r, 12);
}

/** Un équipement : pièces rangées par teinte, un seul maillage par teinte. Genre : 'lisse' (silhouette sur la planche), 'arete' (arêtes) ou 'detail' (sans trait). */
function atelier(matieres) {
  const lots = new Map();
  const poser = genre => (teinte, ...g) => { const k = teinte + '|' + genre; lots.set(k, [...lots.get(k) ?? [], ...g]); };
  return {
    lisse: poser('lisse'), arete: poser('arete'), detail: poser('detail'),
    groupe(nom) {
      const g = new THREE.Group(); g.name = nom;
      for (const [k, l] of lots) {
        const [teinte, genre] = k.split('|');
        const m = new THREE.Mesh(mergeGeometries(l.map(q => { const n = q.index ? q.toNonIndexed() : q; n.deleteAttribute('uv'); return n; })), matieres[teinte] ??= new THREE.MeshStandardMaterial({ name: 'eq-' + teinte, color: TEINTES[teinte], roughness: ['laiton', 'cuivre'].includes(teinte) ? .4 : .6 }));
        m.name = 'eq-' + teinte; m.castShadow = m.receiveShadow = true; if (genre !== 'arete') m.userData[genre === 'lisse' ? 'lisse' : 'sansTrait'] = true; g.add(m);
      }
      return g;
    },
  };
}

/** Unité extérieure, tournée vers +z, posée au sol. L'hélice tourne à part. */
export function uniteExterieure(M) {
  const a = atelier(M), [w, h, d] = TAILLES.exterieur, bas = .14, x0 = -w / 2, x1 = x0 + .799, dos = -.145, av = .145;
  a.arete('beton', bloc(-w / 2 - .08, w / 2 + .08, -.02, .09, -d / 2 - .08, d / 2 + .08));
  a.detail('fer', ...[x0 + .13, x1 - .13].map(x => doux(.01, x - .04, x + .04, .09, bas, -d / 2, d / 2)));
  a.lisse('blanc', doux(.02, x0, x1, bas, bas + h, dos, av), doux(.015, x1 - .01, w / 2, bas + .16, bas + .42, dos + .05, av - .05));
  a.detail('carter', bloc(x0 + .004, x1 - .004, bas + h - .045, bas + h - .041, dos - .001, av + .001));
  a.detail('laiton', ...[.05, .11].map(y => new THREE.CylinderGeometry(.016, .016, .07, 12).rotateZ(PI / 2).translate(x1 + .03, bas + y, -.03)));
  const r = h * .4, cx = x0 + r + .05, cy = bas + h / 2 - .01, joint = cx + r + .035;
  a.detail('ecran', disque(r, cx, cy, av, .012));
  a.detail('blanc', ...[...Array(8)].map((_, i) => new THREE.TorusGeometry(r * (i + 1) / 8, i === 7 ? .009 : .0028, 6, 40).translate(cx, cy, av + .02)), ...[...Array(12)].map((_, i) => new THREE.BoxGeometry(.005, r, .005).translate(0, r / 2, 0).rotateZ(i * PI / 6).translate(cx, cy, av + .02)), disque(r * .2, cx, cy, av + .024));
  a.detail('carter', bloc(joint, joint + .004, bas + .02, bas + h - .05, av, av + .001), ...[...Array(5)].map((_, i) => doux(.003, joint + .03, x1 - .03, bas + .1 + i * .075, bas + .108 + i * .075, av - .004, av + .004)));
  const g = a.groupe('pac'), p = atelier(M); p.detail('gris', ...[0, 1, 2].map(i => new THREE.CircleGeometry(r * .86, 12, i * 2 * PI / 3, 1.1)));
  const helice = p.groupe('helice'); helice.position.set(cx, cy, av + .009); helice.children[0].castShadow = false; g.add(helice);
  return { groupe: g, helice, vannes: { x: x1 + .065, y: [bas + .05, bas + .11], z: -.03 } };
}

/** Appareils muraux ou posés contre un mur : dos en z = 0, tournés vers +z. */
function moduleHydraulique(M) {
  const a = atelier(M), [w, h, d] = TAILLES.module;
  a.lisse('blanc', doux(.02, -w / 2, w / 2, 0, h, 0, d)); a.detail('carter', bloc(-w / 2 + .005, w / 2 - .005, .235, .24, d - .01, d + .001));
  a.detail('ecran', doux(.006, -.07, .07, h - .27, h - .17, d - .01, d + .006)); a.detail('eau', bloc(-.045, .045, h - .25, h - .19, d + .006, d + .007));
  for (const x of [-.14, -.06, .06, .14]) { a.detail('laiton', tube(.022, x, -.07, 0, .14)); a.detail('fer', bloc(x - .008, x + .008, -.045, -.03, .14, .19)); a.lisse('cuivre', tube(.013, x, -.88, -.06, .14, 12)); }
  return a.groupe('module');
}
function ballonThermodynamique(M) {
  const a = atelier(M), [, h, d] = TAILLES.ballon, r = .301, z = d - r - .04;
  a.detail('fer', ...[.5, 2.6, 4.7].map(t => tube(.03, Math.cos(t) * .2, 0, .03, z + Math.sin(t) * .2)));
  a.lisse('blanc', tour(0, z, [[0, .03], [r - .03, .03], [r, .06], [r, 1.19], [0, 1.19]]));
  a.lisse('gris', tour(0, z, [[0, 1.19], [r, 1.19], [r, h - .05], [r - .03, h - .02], [0, h - .02]]));
  a.lisse('gris', doux(.012, -.09, .09, 1.21, h - .06, z + r - .06, d)); a.detail('ecran', doux(.004, -.055, .055, 1.42, 1.54, d - .01, d + .004));
  return a.groupe('ballon');
}
/** Chaudière au fioul des années 1990 : forme simple, sans cote. */
function chaudiereFioul(M) {
  const a = atelier(M);
  a.lisse('rouge', doux(.02, -.3, .3, .06, 1.0, .06, .8)); a.lisse('fer', doux(.015, -.31, .31, 1.0, 1.1, .04, .82)); a.arete('fer', bloc(-.27, .27, 0, .06, .1, .76));
  a.lisse('carter', doux(.01, -.2, .2, .56, .84, .79, .815)); a.lisse('gris', doux(.03, -.13, .13, .2, .44, .8, .98)); a.detail('ecran', disque(.045, 0, .32, .985, .012));
  a.detail('blanc', ...[-.16, 0, .16].map(x => disque(.032, x, 1.05, .822, .008))); a.detail('ecran', ...[-.16, 0, .16].map(x => bloc(x - .003, x + .003, 1.05, 1.075, .826, .829)));
  return a.groupe('chaudiere');
}
function caissonVmc(M) {
  const a = atelier(M), [w, h, d] = TAILLES.vmc;
  a.lisse('gris', doux(.035, -w / 2, w / 2, 0, h, -d / 2, d / 2)); a.detail('fer', bloc(-w / 2 - .002, w / 2 + .002, h * .52, h * .52 + .006, -d / 2 + .03, d / 2 - .03));
  a.detail('carter', disque(.064, 0, .14, d / 2 + .02, .06)); a.detail('ecran', disque(.054, 0, .14, d / 2 + .046, .012));
  return a.groupe('vmc');
}

/** Emplacements, partagés avec les étiquettes et les cotes. La cloison du cellier est face à la coupe : rien n'en cache un autre. */
export const PLACE = { cloison: -2.3, dos: -2.255, ballon: -4.38, module: -3.72, chaudiere: -4.05, fin: -3.2, exterieur: -1.75, vmc: [-1.4, -1.1] };

/** Tout ce qui se voit en coupe. toit(z) : hauteur du dessus du toit. nord : face extérieure du mur nord (valeur absolue). */
export function creerEquipements({ apres, bord, nord, coupe, sol, plafond, toit, laine, vannes }) {
  const g = new THREE.Group(), M = {}, S = sol + .015, P = PLACE, tuyaux = atelier(M); g.name = 'equipements';
  const adosser = (e, z, y = S) => { e.position.set(P.dos, y, z); e.rotation.y = PI / 2; g.add(e); };
  tuyaux.arete('platre', bloc(P.cloison - .04, P.cloison + .04, S, plafond, -bord, P.fin), bloc(P.cloison + .04, coupe - .55, S, plafond, P.fin - .04, P.fin + .04));
  if (apres) {
    const zb = P.ballon, xb = P.dos + TAILLES.ballon[2] - .341, zm = P.module;
    adosser(ballonThermodynamique(M), zb); adosser(moduleHydraulique(M), zm, S + .9);
    // air du ballon : pris et rejeté dehors, à travers le mur nord
    for (const [dz, y] of [[-.15, 1.88], [.15, 2.12]]) tuyaux.lisse('gaine', conduit(.075, [[xb, S + 1.66, zb + dz], [xb, S + y, zb + dz], [xb, S + y, -nord - .04]], .1));
    // liaison entre l'unité extérieure et le module
    vannes.forEach(([x, y, z], i) => tuyaux.lisse('cuivre', conduit(.014, [[x, y, z], [x - .06, y, z], [x - .06, y, -nord + .1], [x - .06, S + .05 + i * .05, -nord + .1], [x - .06, S + .05 + i * .05, -bord + .06], [P.dos + .05, S + .05 + i * .05, -bord + .06], [P.dos + .05, S + .05 + i * .05, zm - .3 + i * .05], [P.dos + .05, S + .8, zm - .3 + i * .05]], .03)));
    // VMC : caisson dans les combles, bouche du cellier, autre bouche vers la cuisine et la salle de bain, rejet en toiture
    const [xv, zv] = P.vmc, y = plafond + .02 + laine + .02, c = caissonVmc(M); c.position.set(xv, y, zv); c.rotation.y = PI / 2; g.add(c);
    const ya = y + .14, zc = -3.62; tuyaux.lisse('gaine', conduit(.06, [[xv, ya, zv - .13], [xv, ya, zc], [xv, plafond - .01, zc]], .12), conduit(.06, [[xv, ya, zv + .13], [xv, ya, zv + .5], [coupe, ya, zv + .5]], .12), tube(.07, xv, y + .27, toit(zv) + .28, zv));
    tuyaux.lisse('fer', tube(.12, xv, toit(zv) + .28, toit(zv) + .35, zv)); tuyaux.lisse('blanc', tube(.08, xv, plafond - .03, plafond, zc));
  } else {
    const z = P.chaudiere, x = P.dos + .3; adosser(chaudiereFioul(M), z);
    tuyaux.lisse('gaine', conduit(.075, [[x, S + 1.08, z], [x, S + 1.95, z], [coupe, S + 1.95, z]], .12));
    for (const dz of [-.36, .36]) tuyaux.lisse('cuivre', conduit(.016, [[P.dos + .12, S, z + dz], [P.dos + .12, S + .8, z + dz], [P.dos + .12, S + .8, z + dz * .8]], .03));
  }
  g.add(tuyaux.groupe('conduits'));
  return { groupe: g, liberer() { Object.values(M).forEach(m => m.dispose()); } };
}
/** Étiquettes de la vue en coupe : [nom, point montré, place du nom], pour que le nom ne cache pas l'appareil. */
export function reperes({ apres, coupe, sol, plafond, laine, nord }) {
  const P = PLACE, S = sol, x = coupe;
  return apres
    ? [['Pompe à chaleur', [P.exterieur + .1, .72, -nord - .62], [P.exterieur + .1, 1.75, -nord - .75]], ['Module hydraulique', [P.dos + .4, S + 1, P.module], [x, -.55, -2.8]], ['Ballon thermodynamique', [P.dos + .69, S + .3, P.ballon - .17], [x, -.55, -4.7]], ['VMC hygroréglable', [P.vmc[0] + .1, plafond + laine + .3, P.vmc[1]], [P.vmc[0], plafond + laine + 1.2, P.vmc[1] + .9]]]
    : [['Chaudière au fioul : chauffage et eau chaude', [P.dos + .8, S + .15, P.chaudiere], [x, -.6, P.chaudiere]]];
}
