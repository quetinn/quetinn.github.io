// L'île en arrière-plan : la caméra suit le défilement de la page (page.js), sauf pendant l'exploration libre.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { creerMonde } from './monde.js';
import { creerCiel, CIEL } from './paysage.js';
import { LIEUX } from './lieux.js';
import * as IMG from './images.js';
import { ARRETS, VISITE, defilement, visiter, mot, nomDe } from './page.js';
import { JOURNEE as J } from './journee.js';

const $ = i => document.getElementById(i), calme = matchMedia('(prefers-reduced-motion: reduce)'), { clamp, lerp, smoothstep } = THREE.MathUtils, V = (...a) => new THREE.Vector3(...a);
const canvas = $('scene'), rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 200), orbite = new OrbitControls(camera, canvas); orbite.enabled = false;
rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = .92;
Object.assign(orbite, { enableDamping: true, maxPolarAngle: Math.PI * .46, minDistance: 6, maxDistance: 75, enablePan: false });
const fin = !matchMedia('(max-width: 800px), (pointer: coarse)').matches, soleil = new THREE.DirectionalLight(0xffffff, 3); soleil.castShadow = true; soleil.shadow.mapSize.setScalar(fin ? 4096 : 2048); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .018; soleil.shadow.radius = 2.5;
Object.assign(soleil.shadow.camera, { left: -10.5, right: 10.5, top: 10.5, bottom: -10.5, near: 2, far: 60 }); scene.add(soleil, soleil.target);
const charger = (f, o = {}) => new THREE.TextureLoader().loadAsync(f).then(t => Object.assign(t, { flipY: false, anisotropy: 8, ...o })), [couleur, ombre, detail] = await Promise.all([charger(IMG.sol, { colorSpace: THREE.SRGBColorSpace }), charger(IMG.ombre), charger(IMG.detail, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })]); detail.repeat.set(46, 46);
const M = creerMonde({ couleur, ombre, detail, fin }), { dome, envScene } = creerCiel(), pmrem = new THREE.PMREMGenerator(rendu); scene.add(M.groupe, dome); let env = null, jourEnv = -9;
const C3 = h => new THREE.Color(h), mel = (c, a, b, t) => c.copy(a).lerp(b, t), TEINTES = { zenith: [C3(0x16305c), C3(0x2f6fb5)], horizon: [C3(0x3a5478), C3(0xb5d3e4)], terre: [C3(0x1c2828), C3(0x5c6a48)] };

// --- Lumière : l'heure avance avec la page, du matin au soir ; le curseur de la journée la reprend à la main
const etat = { t: 10, libre: false }, v = (l, t) => { const i = Math.min(22, Math.floor(t)); return lerp(l[i], l[i + 1], t - i); };
const prod = J.h.map((_, i) => J.solaire[i] + J.eolien[i] + J.autres[i]), heureDe = i => (i === 0 ? 10.5 : i <= VISITE.length ? 11 + 4.5 * (i - 1) / (VISITE.length - 1) : i === VISITE.length + 1 ? 16.2 : 17.3) - J.h[0];
function eclairer(t) {
  const h = J.h[0] + t, p = v(prod, t), c = v(J.conso, t), e = p - c; etat.t = t;
  // soleil : lever vers 8 h 30, coucher vers 19 h (heure d'été, fin octobre)
  const s = clamp((h - 8.5) / 10.6, 0, 1), jour = smoothstep(h, 7.8, 9.8) * (1 - smoothstep(h, 18, 19.8)), a = Math.PI * s;
  const a2 = Math.PI * clamp((h - 8.2) / 11.4, .04, .96), rase = 1 - smoothstep(Math.sin(a2), .1, .75); soleil.position.set(20 * Math.cos(a2), 3.2 + 12.5 * Math.sin(a2), 13); soleil.intensity = lerp(1.0, 3.6, jour); soleil.color.set(0x9db9ff).lerp(C3(0xfff1dc).lerp(C3(0xffb877), rase * .8), jour);
  for (const k of ['zenith', 'horizon', 'terre']) mel(CIEL[k].value, TEINTES[k][0], TEINTES[k][1], jour); CIEL.horizon.value.lerp(C3(0xf0b98a), rase * jour * .45); CIEL.soleil.value.copy(soleil.position).normalize(); CIEL.eclat.value.copy(soleil.color).multiplyScalar(jour * 3 + .12);
  if (Math.abs(jour + rase * .5 - jourEnv) > .05) { jourEnv = jour + rase * .5; const n = pmrem.fromScene(envScene, .02, .1, 500); scene.environment = n.texture; env?.dispose(); env = n; scene.environmentIntensity = lerp(1.9, .85, jour); }
  M.nuit(1 - jour);
  etat.debits = { eolien: (v(J.eolien, t) + v(J.autres, t)) / 90, solaire: v(J.solaire, t) / 60, maison: c / 130, ecole: c / 130, usine: c / 130, labo: c / 130, batterie: Math.max(0, e) / 90, gare: c / 130 };
  etat.vent = clamp(v(J.eolien, t) / 100, 0, 1);
}

// --- Cadrages : chaque arrêt a sa vue, placée dans la partie de l'écran que la carte laisse libre
const LARGES = { profil: { c: [-.1, .5, -.1], l: 17.6, h: 12.6, dir: [1, .74, 1] }, parcours: { c: [0, .5, 0], l: 19, h: 13, dir: [-.75, .62, 1] }, contact: { c: [0, .6, 0], l: 20, h: 12, dir: [.35, .36, 1] } };
let L = 0, H = 0; const etroit = () => L <= 800;
function vueDe(id) {
  const l = LIEUX[id], g = LARGES[id], libre = etat.libre, tel = etroit(), ht = innerHeight;
  const x0 = tel || libre ? 0 : { profil: 540, parcours: 600 }[id] ?? 480, x1 = L - (tel || libre ? 0 : l ? 250 : 20), y0 = libre ? 60 : tel ? (l ? 105 : 70) : 80, y1 = libre ? ht - 80 : tel ? ht * (id === 'profil' ? .38 : .52) : ht - 30;
  const c = V(...(l ? l.vue.slice(0, 3) : g.c)), larg = l ? l.vue[3] * 1.12 : tel ? 15 : g.l, haut = l ? l.vue[3] * .8 : tel ? 10.5 : g.h, upp = Math.max(larg / (x1 - x0), haut / (y1 - y0)), dir = V(...(l ? l.dir ?? [1, .74, 1] : g.dir)).normalize();
  const droite = V(0, 1, 0).cross(dir).normalize(), haute = dir.clone().cross(droite); c.addScaledVector(droite, -((x0 + x1) / 2 - L / 2) * upp).addScaledVector(haute, -(H / 2 - (y0 + y1) / 2) * upp);
  return { c, dir, d: upp * H / (Math.tan(camera.fov * Math.PI / 360) * 2) };
}
/** Passage d'une vue à une autre : la caméra prend un peu de recul au milieu du trajet. */
const melange = (a, b, k, recul = .35) => { const s = k * k * (3 - 2 * k); return { c: a.c.clone().lerp(b.c, s), dir: a.dir.clone().lerp(b.dir, s).normalize(), d: lerp(a.d, b.d, s) + Math.sin(Math.PI * s) * a.c.distanceTo(b.c) * recul }; };
const poser = q => { orbite.target.copy(q.c); camera.position.copy(q.c).addScaledVector(q.dir, q.d); camera.lookAt(q.c); };
let vues = [], courante = null, saut = null, dernierSaut = 0;
function suivre(dt) {
  const f = defilement, k = calme.matches ? Math.round(f.k) : f.k, voulue = melange(vues[f.de], vues[f.vers], k), t = f.heure ?? lerp(heureDe(f.de), heureDe(f.vers), k);
  if (f.saut !== dernierSaut) { dernierSaut = f.saut; if (courante) saut = { de: courante, t: 0 }; }
  if (!courante || calme.matches) { courante = voulue; saut = null; }
  else if (saut) { saut.t = Math.min(1, saut.t + dt / 1.3); courante = melange(saut.de, voulue, saut.t, .5); if (saut.t === 1) saut = null; }
  else { const a = 1 - Math.exp(-dt * 9); courante = { c: courante.c.clone().lerp(voulue.c, a), dir: courante.dir.clone().lerp(voulue.dir, a).normalize(), d: lerp(courante.d, voulue.d, a) }; }
  poser(courante); const n = f.heure != null || calme.matches ? t : THREE.MathUtils.damp(etat.t, t, 4, dt); if (Math.abs(n - etat.t) > .004) eclairer(n);
}

// --- Exploration libre : sur demande seulement, pour ne jamais bloquer le défilement
const boutonLibre = $('explorer'); boutonLibre.hidden = false; boutonLibre.addEventListener('click', () => explorer(!etat.libre));
const nommer = () => { boutonLibre.textContent = mot(etat.libre ? 'page' : 'explorer'); }; nommer();
function explorer(oui) {
  if (oui === etat.libre) return; etat.libre = oui; for (const e of [document.documentElement, document.body]) e.classList.toggle('explore', oui); nommer(); canvas.tabIndex = oui ? 0 : -1;
  if (oui) saut = { de: courante, vers: vueDe('profil'), t: 0 };
  else { orbite.enabled = false; const p = camera.position.clone().sub(orbite.target), d = p.length(); saut = { de: { c: orbite.target.clone(), d, dir: p.normalize() }, t: 0 }; courante = saut.de; }
}
addEventListener('keydown', e => { if (e.key === 'Escape') explorer(false); });
// Une étiquette par projet, au-dessus de son bâtiment ; celle des énergies renouvelables est sur les éoliennes.
const PIN = { enr: 'eolien' }, pins = VISITE.map(id => { const b = document.createElement('button'); b.type = 'button'; b.textContent = nomDe(id); b.addEventListener('click', () => { explorer(false); visiter(id); }); $('pins').append(b); return { id, b, lieu: M.lieux[PIN[id] ?? id] }; });
addEventListener('langue', () => { nommer(); pins.forEach(p => { p.b.textContent = nomDe(p.id); }); });

// --- Train : un tour en 50 s environ, arrêt de 5 s en gare
const T = { d: 0, v: 0, pause: 0 }, VT = 1.15, AT = .35;
function avancerTrain(dt) {
  if (T.pause > 0) { T.pause -= dt; return; }
  const reste = ((M.arretGare - T.d) % M.longueur + M.longueur) % M.longueur, cible = Math.min(VT, Math.sqrt(2 * AT * Math.max(reste, 1e-4)) + .01);
  T.v = Math.min(cible, T.v + AT * dt); const pasd = T.v * dt; if (reste > .0005 && pasd >= reste - .003) { T.d = M.arretGare + .001; T.v = 0; T.pause = 5; } else T.d = (T.d + pasd) % M.longueur;
}
// Allègement automatique : si les images tardent, on baisse la définition, puis la fréquence des ombres.
let allege = 0, lent = 0, nb = 0, n = 0; rendu.shadowMap.autoUpdate = false;
function mesurerCadence(ms) { if (ms > 400) return; lent += ms; if (++nb < 90) return; const m = lent / nb; lent = nb = 0; if (m > 30 && allege < 2) { allege++; taille(true); } }
function taille(force) {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (force === true || w !== L || Math.abs(h - H) > 2) { L = w; H = h; rendu.setPixelRatio(Math.min(devicePixelRatio, [w <= 800 ? 1.75 : 2, 1.25, 1][allege])); rendu.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  vues = ARRETS.map(vueDe);
}
addEventListener('resize', taille);
const tmp = V();
function image(dt) {
  if (!etat.libre) suivre(dt);
  else if (saut) { saut.t = calme.matches ? 1 : Math.min(1, saut.t + dt / 1.1); courante = melange(saut.de, saut.vers, saut.t, .2); poser(courante); if (saut.t === 1) { saut = null; orbite.enabled = true; } }
  else orbite.update();
  const anime = calme.matches ? 0 : dt; M.rotors.forEach((r, i) => { r.rotation.z -= anime * (etat.vent < .02 ? 0 : .5 + 1.6 * etat.vent) * (1 + i * .04); }); avancerTrain(anime); M.poserTrain(T.d); M.temps.value += anime; M.couler(anime, etat.debits);
  rendu.shadowMap.needsUpdate = n++ % (allege ? 5 : 2) === 0; rendu.render(scene, camera);
  // étiquettes : en haut de page et pendant l'exploration
  const accueil = !etat.libre && !etroit() && defilement.de === 0 && scrollY < 200 && !saut, gauche = 580;
  const ici = !etat.libre && !saut ? ARRETS[defilement.k > .5 ? defilement.vers : defilement.de] : null;
  for (const { id, b, lieu } of pins) { tmp.copy(lieu).project(camera); let x = (tmp.x + 1) / 2 * L; const y = Math.max((1 - tmp.y) / 2 * H - 14, id === ici ? (etroit() ? 152 : 104) : 0);
    if (id === ici && etroit() && y < 190) x = Math.min(x, L - 140 - b.offsetWidth / 2); // sans passer sous « Explorer l'île »
    b.style.visibility = tmp.z < 1 && y > 100 && (etat.libre || (accueil && x > gauche) || id === ici) ? 'visible' : 'hidden'; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
}
T.d = M.arretGare - 7; taille(true); eclairer(heureDe(0));
let avant = 0; rendu.setAnimationLoop(t => { const dt = Math.min(.05, (t - avant) / 1000); if (!defilement.planche) { mesurerCadence(t - avant); image(dt); } avant = t; });
window.atelier = { THREE, rendu, scene, camera, orbite, etat, M, T, image, explorer, defilement, visiter };
