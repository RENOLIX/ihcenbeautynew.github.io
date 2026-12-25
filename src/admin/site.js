// Adresse de la boutique à partir de celle de l'admin (/…/admin/ → /…/) : marche aussi avec un nom de domaine.
import seed from '../seed.json';

export const SITE = new URL('../', window.location.href.split('#')[0].split('?')[0]).href;
/** Page de la boutique d'un produit */
export const productUrl = (id) => `${SITE}${seed.pages[id] || `produit/?id=${encodeURIComponent(id)}`}`;
/** Petite version d'une photo du site */
export const thumbOf = (path) => seed.vignettes[path] || path;
export const WILAYAS = Object.entries(seed.wilayas).map(([code, name]) => {
  const [fr, ar = ''] = name.split(' - ');
  return { code: Number(code), name: fr.trim(), ar: ar.trim() };
});
