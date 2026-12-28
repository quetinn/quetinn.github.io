// Deux années de l'usine FICTIVE, mois par mois, de janvier 2024 à décembre 2025. Données inventées, aucune mesure réelle.
// Calculé à partir du site de démonstration de l'outil : modèle sur 2024 (production, jours d'arrêt, degrés-jours).
/** Électricité mesurée, en MWh. */
export const MESURE = [218.3, 204.3, 197.8, 208.9, 206.9, 191.6, 207.3, 75.4, 194.1, 217.2, 196.7, 159.7, 200.7, 172.8, 186.8, 179.5, 181.2, 167.6, 175.0, 68.3, 189.3, 188.4, 173.9, 161.6];
/** Consommation estimée sans les travaux, palettiseur compris, en MWh ; 2025 seulement. */
export const SANS = [null, null, null, null, null, null, null, null, null, null, null, null, 222.2, 194.2, 211.1, 208.2, 206.6, 191.4, 199.8, 73.1, 217.0, 213.4, 196.5, 180.2];
/** Production, en tonnes. */
export const PRODUCTION = [3916, 3570, 3586, 3896, 3912, 3875, 4125, 1237, 3713, 4007, 3674, 2740, 4032, 3475, 3841, 3870, 3973, 3742, 3915, 1132, 4099, 3858, 3342, 2848];
/** Mois des travaux et du palettiseur (0 = janvier 2024). */
export const TRAVAUX = 12, AJOUT = 20;
