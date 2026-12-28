// La page elle-même : textes, menu, planches. Elle fonctionne sans la 3D ; ile.js lit seulement l'état du défilement.
import * as FR from './lieux.js';
import { SUPPLEMENTS, SUPPLEMENTS_EN } from './supplements.js';
import { PHOTO } from './photo.js';
import { EN_LIGNE, A_PART } from './reglages.js';
import { LANGUES, MOTS } from './interface.js';
import { JOURNEE as J } from './journee.js';

// Dossier du site : la page anglaise vit dans en/, les fichiers restent à la racine.
const RACINE = new URL('.', import.meta.url);
const $ = i => document.getElementById(i), etroit = matchMedia('(max-width: 800px)');
/** Garde « : », « ? » ou « % » sur la ligne du mot qui précède, en français. */
const insecable = t => t.replace(/ (?=[:;?!%€»](?:[\s.,)]|$))/g, '\u00a0');
const el = (n, texte, o = {}, ...enfants) => { const e = Object.assign(document.createElement(n), o); if (texte != null) e.textContent = insecable(texte); e.append(...enfants.filter(Boolean)); return e; };
const bouton = (t, className, f) => { const b = el('button', t, { type: 'button', className }); b.addEventListener('click', f); return b; };
const { LIEUX, GROUPES } = FR; for (const [id, s] of Object.entries(SUPPLEMENTS)) Object.assign(LIEUX[id], s);
export const VISITE = Object.values(GROUPES).flat().filter(id => !LIEUX[id].masque);
let C = FR, langue = 'fr', mots = MOTS.fr, actif = null;
const DOSSIER = { eolien: 'eolienne', solaire: 'panneau', maison: 'maison', batterie: 'batterie', gare: 'ter', labo: 'labo', usine: 'usine' };
/** « de » et « vers » : deux arrêts voisins ; « k » : l'avancée de l'un à l'autre, de 0 à 1. */
export const etapeDe = id => LIEUX[id]?.etape ?? id;
export const ARRETS = ['profil', ...VISITE, 'parcours', 'contact'], defilement = { de: 0, vers: 0, k: 0, heure: null, saut: 0, planche: null };
const externe = ([t, href], second) => el('a', t, { href, target: '_blank', rel: 'noopener', className: 'lien' + (second ? ' second' : '') });

// --- Contenu
function projet(id) {
  const l = C.LIEUX[id];
  return [el('p', mots[GROUPES.perso.includes(id) ? 'perso' : 'recherche'], { className: 'groupe' }), l.prevu && el('p', mots.bientot, { className: 'bientot' }), el('h2', l.titre ?? l.projet), el('p', l.texte), l.preuve && el('p', l.preuve, { className: 'preuve' }), l.detail && el('details', null, {}, el('summary', mots.suite), ...l.detail.flatMap(([t, d]) => [el('h3', t), el('p', d)])), id === 'enr' && journee(),
    l.attente && el('p', l.attente, { className: 'bientot' }), l.outil && externe(l.outil), l.planche && bouton(mots.en3d + l.planche, 'lien' + (l.outil ? ' second' : ''), () => ouvrirPlanche(id)),
    l.planches && el('div', null, { className: 'machines' }, el('p', mots.machines3d), ...l.planches.map(m => bouton(C.LIEUX[m].nom, 'lien second', () => ouvrirPlanche(m))))];
}
function journee() {
  const prod = J.h.map((_, i) => J.solaire[i] + J.eolien[i] + J.autres[i]), max = Math.max(...prod, ...J.conso), pts = l => l.map((m, i) => `${(i / 23 * 1000).toFixed(1)},${(100 - m / max * 92).toFixed(1)}`), base = J.h.map((_, i) => J.eolien[i] + J.autres[i]);
  const d = el('details', null, { id: 'journee' }); d.innerHTML = `<summary>${mots.jour}</summary><p>${insecable(mots.jourAide)}</p><svg id="courbes" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><polygon fill="#8fc7d1" points="0,100 ${pts(base).join(' ')} 1000,100"/><polygon fill="#ffc21a" points="${pts(base).join(' ')} ${pts(prod).reverse().join(' ')}"/><polyline fill="none" stroke="#fff" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${pts(J.conso).join(' ')}"/><line id="trait" y1="0" y2="100" stroke="#fff" stroke-width="2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/></svg><input id="heure" type="range" min="0" max="23" step="any" value="${10 - J.h[0]}" aria-label="${mots.jourHeure}"><p id="instant"></p><p id="legende"><span><i style="background:#8fc7d1"></i>${mots.jourEolien}</span><span><i style="background:#ffc21a"></i>${mots.jourSolaire}</span><span><i style="background:#fff;border:2px solid #10262e;height:8px"></i>${mots.jourConso}</span></p>`;
  const q = s => d.querySelector(s), dire = () => { const t = +q('#heure').value, i = Math.round(t), x = t / 23 * 1000; q('#trait').setAttribute('x1', x); q('#trait').setAttribute('x2', x); q('#instant').textContent = insecable(mots.jourDire(J.h[i], Math.round(prod[i]), Math.round(J.conso[i]))); };
  q('#heure').addEventListener('input', () => { defilement.heure = +q('#heure').value; dire(); }); dire(); return d;
}
const lienVers = (id, t, className = '') => el('a', t, { href: '#' + id, className });
const CARTES = {
  profil: () => [el('div', null, { className: 'tete' }, el('div', null, {}, el('h1', 'Noé Quetin'), el('p', C.PROFIL.phrase, { className: 'phrase' })), el('img', null, { src: PHOTO, alt: mots.portrait, width: 116, height: 145 })), ...C.PROFIL.texte.map(t => el('p', t)), el('p', mots.chaqueLieu, { className: 'chaque' }), lienVers('projets', mots.voirProjets, 'lien'), el('div', null, { className: 'paire' }, cv(), lienVers('contact', mots.ecrire, 'lien second'))],
  ...Object.fromEntries(VISITE.map(id => [id, () => projet(id)])),
  parcours: () => [el('h2', mots.monParcours), cv(), ...['experience', 'formation'].flatMap(t => [el('h3', mots[t], { className: 'rubrique' }), el('ol', null, { className: 'etapes' }, ...C.PARCOURS.filter(p => p.type === t).map(p => el('li', null, {}, etape(p))))]), el('h3', mots.competences, { className: 'rubrique' }), el('dl', null, {}, ...C.PROFIL.savoir.flatMap(([a, b]) => [el('dt', a), el('dd', b)]))],
  contact: () => [el('h2', mots.ecrire), el('p', mots.texteContact), ...mail(), externe(C.PROFIL.liens[0], true), externe(C.PROFIL.liens[1], true), cv(), lienVers('profil', mots.haut, 'lien second')],
};
/** Une étape du parcours : elle se déplie sur place dès qu'il y a quelque chose à lire. */
function etape(p) {
  const tete = [el('span', p.quand, { className: 'quand' }), el('strong', p.quoi), el('span', p.ou)], suite = [...[p.texte, ...p.detail ?? []].filter(Boolean).map(t => el('p', t)), VISITE.includes(p.lieu) && lienVers(p.lieu, mots.surIle, 'voir')].filter(Boolean);
  return suite.length ? el('details', null, {}, el('summary', null, {}, el('span', null, { className: 'tete-etape' }, ...tete)), ...suite) : el('div', null, { className: 'tete-etape' }, ...tete);
}
/** L'adresse reste lisible et copiable, pour qui n'a pas de logiciel de messagerie réglé. */
function mail() {
  const adresse = C.PROFIL.mail.join('@'), copier = bouton(mots.copier, 'lien second', async () => {
    try { await navigator.clipboard.writeText(adresse); copier.textContent = mots.copie; } catch { getSelection().selectAllChildren($('adresse')); copier.textContent = mots.aCopier; }
  });
  return [el('p', adresse, { id: 'adresse' }), el('div', null, { className: 'paire' }, el('a', mots.ecrireMail, { href: 'mailto:' + adresse, className: 'lien' }), copier)];
}
/** Le CV se télécharge sur le site en ligne ; dans le prototype, le bouton l'explique. */
function cv() { return EN_LIGNE ? el('a', mots.cv, { href: new URL(C.CV.fichier, RACINE).href, download: C.CV.nom, className: 'lien second' }) : bouton(mots.cv, 'lien second', e => { e.target.textContent = mots.cvAttente; }); }
$('page').replaceChildren(...ARRETS.map(id => el('section', null, { id }, el('div', null, { className: 'carte' }))));
$('lieux').append(...Object.entries(GROUPES).flatMap(([g, ids]) => [el('p', '', { id: 'groupe-' + g }), ...ids.filter(id => VISITE.includes(id)).map(id => lienVers(id, ''))]));
const liens = [...$('lieux').querySelectorAll('a')]; for (const id of GROUPES.perso) if (VISITE.includes(id)) $(id).classList.add('petit');
const cartes = ARRETS.map(id => $(id).firstElementChild);
async function parler(l) {
  langue = l; mots = MOTS[l]; C = l === 'fr' ? FR : { ...FR, ...await import(`./lieux.${l}.js`) }; if (l === 'en') for (const [id, s] of Object.entries(SUPPLEMENTS_EN)) Object.assign(C.LIEUX[id], s); document.documentElement.lang = l;
  ARRETS.forEach((id, i) => cartes[i].replaceChildren(...CARTES[id]().filter(Boolean))); for (const a of $('menu').querySelectorAll('a')) a.textContent = mots[a.hash.slice(1)]; liens.forEach((a, i) => { a.textContent = C.LIEUX[VISITE[i]].nom; }); for (const g in GROUPES) $('groupe-' + g).textContent = mots[g];
  $('aide').textContent = mots.aide; $('fermer').textContent = mots.retour; $('langue').textContent = mots.autre; $('langue').lang = l === 'fr' ? 'en' : 'fr'; document.title = mots.titre; $('seule').textContent = mots.aPart; for (const [id, k] of [['menu', 'navMenu'], ['lieux', 'projets'], ['pins', 'navPins'], ['scene', 'scene']]) $(id).setAttribute('aria-label', mots[k]); dispatchEvent(new Event('langue'));
}
export const mot = k => mots[k], nomDe = id => C.LIEUX[id].nom;
$('langue').hidden = LANGUES.length < 2;
$('langue').addEventListener('click', async () => { const id = actif; await parler(LANGUES[(LANGUES.indexOf(langue) + 1) % LANGUES.length]); adresser(); try { localStorage.setItem('langue', langue); } catch { /* sans mémoire */ } aller(id); });
/** Sur le site en ligne, chaque langue a son adresse : la racine en français, en/ en anglais. */
function adresser() { if (EN_LIGNE) try { history.replaceState(null, '', new URL(langue === 'en' ? 'en/' : '', RACINE).pathname + location.hash); } catch { /* cadre restreint */ } }
// Ordre : l'ancien ?lang=en, puis l'adresse en/. À la racine, le dernier choix, sinon le français (la langue du navigateur
// n'est plus devinée : Google, qui lit en anglais, n'aurait jamais vu la page française).
{ let l = document.documentElement.lang; try { l = new URLSearchParams(location.search).get('lang') ?? (l === 'en' ? l : localStorage.getItem('langue') ?? l); } catch { /* sans mémoire */ } await parler(LANGUES.includes(l) ? l : 'fr'); adresser(); }

// --- Défilement : un arrêt commence quand sa carte entre franchement dans l'écran et finit quand elle est à moitié sortie
function mesurer() {
  const h = innerHeight, r = cartes.map(c => c.getBoundingClientRect()); let i = 0, k = 0; while (i < r.length - 1 && r[i + 1].top < h * .82) i++;
  const suivant = r[i + 1], sorti = h * .5 - r[i].bottom; if (suivant && sorti > 0) k = Math.min(1, sorti / Math.max(1, suivant.top - r[i].bottom - h * .32));
  Object.assign(defilement, { de: i, vers: Math.min(i + 1, r.length - 1), k }); document.body.classList.toggle('lit', r.some(b => b.top < 170 && b.bottom > 60));
  const id = ARRETS[k > .5 ? defilement.vers : i]; if (id === actif) return;
  actif = id; if (id !== 'enr') defilement.heure = null; const projets = VISITE.includes(id); document.body.classList.toggle('projets', projets);
  for (const a of $('menu').querySelectorAll('a')) a.hash === '#' + (projets ? 'projets' : id) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  for (const a of liens) if (a.hash === '#' + id) { a.setAttribute('aria-current', 'true'); if (etroit.matches) $('lieux').scrollTo({ left: a.offsetLeft - innerWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); } else a.removeAttribute('aria-current');
  if (!defilement.planche) noter(id, true);
}
addEventListener('scroll', mesurer, { passive: true }); document.addEventListener('toggle', mesurer, true); addEventListener('resize', mesurer);

/** Va droit à un arrêt : le texte change tout de suite et la caméra fait le trajet, sans traverser toute la page. */
function aller(id) {
  const i = ARRETS.indexOf(id); if (i < 0) return; const r = cartes[i].getBoundingClientRect(), h = innerHeight, nav = $('menu').offsetHeight + (etroit.matches && VISITE.includes(id) ? 45 : 0);
  const place = etroit.matches ? Math.max(nav + 12, Math.min(h * .48, h - r.height - 12)) : Math.max(nav + 24, (h + nav - r.height) / 2); defilement.saut++; scrollTo({ top: i ? r.top + scrollY - place : 0, behavior: 'instant' }); mesurer();
}

// --- Adresse : chaque arrêt et chaque planche ont un nom, pour que la touche Retour fonctionne
function noter(nom, remplacer) { try { history[remplacer ? 'replaceState' : 'pushState'](null, '', '#' + nom); } catch { /* cadre restreint : la page marche sans */ } }
document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a) { e.preventDefault(); visiter(a.hash.slice(1)); } });
export function visiter(nom) { const id = nom === 'projets' ? VISITE[0] : etapeDe(nom); if (id !== actif) noter(id, false); aller(id); const t = $(id).querySelector('h1,h2'); t.tabIndex = -1; t.focus({ preventScroll: true }); }
try { history.scrollRestoration = 'manual'; } catch { /* idem */ }
addEventListener('popstate', () => { const nom = location.hash.slice(1); if (nom.startsWith('planche-')) return montrerPlanche(nom.slice(8)); if (defilement.planche) { const id = etapeDe(defilement.planche); cacherPlanche(); if (nom === id) return scrollTo({ top: hauteur, behavior: 'instant' }); } if (nom) aller(nom); });

// --- Planche d'une machine : par-dessus la page, qui reste à sa place
let retourA = null, hauteur = 0;
function ouvrirPlanche(id) { retourA = document.activeElement; noter('planche-' + id, false); montrerPlanche(id); }
function montrerPlanche(id) {
  if (!DOSSIER[id] || defilement.planche === id) return; cacherPlanche(); hauteur = scrollY; defilement.planche = id; $('titre-planche').textContent = C.LIEUX[id].planche; $('seule').href = $('secours').href = A_PART[id] ?? new URL(`planches/${DOSSIER[id]}/`, RACINE).href;
  $('planche').append(el('iframe', null, { src: new URL(`planches/${DOSSIER[id]}/index.html`, RACINE).href, title: C.LIEUX[id].planche })); $('planche').hidden = false; document.documentElement.style.overflow = 'hidden'; $('fermer').focus();
}
function cacherPlanche() { if (!defilement.planche) return; defilement.planche = null; $('planche').querySelector('iframe')?.remove(); $('planche').hidden = true; document.documentElement.style.overflow = ''; retourA?.focus({ preventScroll: true }); }
$('fermer').addEventListener('click', () => { const id = defilement.planche; cacherPlanche(); if (id) noter(etapeDe(id), true); });
addEventListener('keydown', e => { if (e.key === 'Escape' && defilement.planche) $('fermer').click(); });

{ const nom = etapeDe(location.hash.slice(1).replace(/^planche-/, '')); mesurer(); if (ARRETS.includes(nom) && nom !== 'profil') aller(nom); }
