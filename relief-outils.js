// Lecture du relief produit par outils/terrain.py : hauteur du sol et densité d'herbe en tout point.
import { T, NH, HMIN, HAMP, H64, G64, CHEMINS } from './relief.js';
const octets = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const H = Float32Array.from(new Uint16Array(octets(H64).buffer), v => v / 65535 * HAMP + HMIN), G = octets(G64);
const lire = (A, x, z) => { const u = Math.min(NH - 1.001, Math.max(0, (x / T + .5) * (NH - 1))), v = Math.min(NH - 1.001, Math.max(0, (z / T + .5) * (NH - 1))), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NH + i; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + NH] * (1 - a) + A[k + NH + 1] * a) * b; };
export const sol = (x, z) => lire(H, x, z), herbe = (x, z) => lire(G, x, z) / 255;
/** Même courbe que dans terrain.py : points d'un chemin, rapprochés. */
export function chemin(nom, n = 60) { const p = CHEMINS[nom], q = [[2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]], ...p, [2 * p.at(-1)[0] - p.at(-2)[0], 2 * p.at(-1)[1] - p.at(-2)[1]]], r = []; for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = q.slice(i - 1, i + 3); r.push([0, 1].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3))); } r.push(p.at(-1)); return r; }
export function hasard(graine) { let s = graine; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
