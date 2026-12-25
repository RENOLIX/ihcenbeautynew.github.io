/* Lien boutique ↔ Firebase (version légère, chargée après l’affichage). */
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { configured, db } from './app.js';

export { configured };

const read = (path) => getDoc(doc(db, path)).then((s) => (s.exists() ? s.data() : null));

/** Tout ce que la boutique affiche : catalogue publié, catégories, tarifs, coordonnées, textes. */
export async function fetchShop() {
  const [catalog, cats, ship, site, content] = await Promise.all(
    ['pub/catalog', 'settings/categories', 'settings/shipping', 'settings/site', 'settings/content'].map(read),
  );
  return { items: catalog?.items || null, tree: cats?.tree || null, rates: ship?.rates || null, site: site?.info || null, content: content?.values || null };
}

export const getProductDoc = (id) => read(`products/${id}`);
export const getMedia = (id) => read(`media/${id}`).then((d) => d?.data || null);

const denied = (e) => String(e?.code).includes('permission');

/** Enregistre la commande ; si le numéro existe déjà (très rare), on en tire un autre. */
export async function createOrder(order, renumber) {
  let o = order;
  for (let i = 0; ; i += 1) {
    try {
      await setDoc(doc(db, 'orders', o.number), { ...o, createdAt: serverTimestamp() });
      return o.number;
    } catch (e) {
      if (!denied(e) || i === 2) throw e;
      o = { ...o, number: renumber() };
    }
  }
}

/** Panier abandonné : dépôt puis mise à jour (le site ne peut pas relire les paniers). */
export function saveCartDoc(id, data, isNew) {
  return setDoc(doc(db, 'carts', id), { ...data, ...(isNew ? { first: serverTimestamp(), state: 'nouveau', done: false } : {}), last: serverTimestamp() }, { merge: true });
}

const newId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
export const sendMessage = (m) => setDoc(doc(db, 'messages', newId()), { ...m, state: 'nouveau', createdAt: serverTimestamp() });

/** Newsletter : une adresse déjà inscrite n’est pas une erreur pour la cliente. */
export async function subscribe(email) {
  try {
    await setDoc(doc(db, 'newsletter', email), { email, createdAt: serverTimestamp() });
  } catch (e) {
    if (!denied(e)) throw e;
  }
}
