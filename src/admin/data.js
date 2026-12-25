import { useEffect, useMemo, useState } from 'react';
import {
  arrayUnion, collection, deleteDoc, deleteField, doc, FieldPath, getDoc, onSnapshot, runTransaction,
  serverTimestamp, setDoc, updateDoc, writeBatch,
} from 'firebase/firestore';
import { adminDb as db } from './fb.js';
import { primeMedia } from './media.jsx';
import { compressImage } from './image.js';

const PUB = () => doc(db, 'pub', 'catalog');

// ---------- Lecture en direct ----------
export function useCollection(path) {
  const [state, setState] = useState({ items: [], loading: true, error: null });
  useEffect(() => onSnapshot(collection(db, path),
    (snap) => setState({ items: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false, error: null }),
    (error) => setState((s) => ({ ...s, loading: false, error }))), [path]);
  return state;
}

export function useDocument(path) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => onSnapshot(doc(db, path), (snap) => {
    // réponse vide venant du cache juste après l'ouverture : on attend celle du serveur
    if (!snap.exists() && snap.metadata.fromCache) return;
    setState({ data: snap.exists() ? snap.data() : null, loading: false, error: null });
  }, (error) => setState((s) => ({ ...s, loading: false, error }))), [path]);
  return state;
}

export const millis = (t) => (t?.toMillis ? t.toMillis() : typeof t === 'string' ? Date.parse(t) : typeof t === 'number' ? t : 0);
export const fmtDA = (n) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n) || 0).replace(/[  ]/g, ' ')} DA`;
export const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
export const brandSlug = (name) => String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

// ---------- Catalogue (un seul document lu : pub/catalog) ----------
/** Résumé publié pour le site : tout sauf les descriptions (lues sur la fiche produit). */
export function summaryOf(p) {
  const variants = (p.variants || []).filter((v) => v.label);
  return JSON.stringify({
    n: p.name, b: p.brand || '', p: Number(p.price) || 0, o: Number(p.oldPrice) || undefined,
    vol: volumeOf(p) || undefined, c: p.categories || [],
    v: variants.length ? variants.map((v) => [v.label, Number(v.price) || 0, v.stock === null || v.stock === undefined || v.stock === '' ? null : Number(v.stock)]) : undefined,
    pk: p.format?.type === 'pack' && p.format.items?.length ? p.format.items : undefined,
    i: p.images || [], st: variants.length ? null : (p.stock === null || p.stock === undefined || p.stock === '' ? null : Number(p.stock)),
    nw: p.isNew ? 1 : undefined, bs: p.best ? 1 : undefined, r: Number(p.rank) || 0, d: Number(p.created) || 0, e: p.edited ? 1 : undefined, a: p.active === false ? 0 : undefined,
  });
}

export function volumeOf(p) {
  const f = p.format || {};
  if (f.type === 'ml' && f.value) return `${f.value} ml`;
  if (f.type === 'g' && f.value) return `${f.value} g`;
  if (f.type === 'pack') return f.items?.length ? `Pack de ${f.items.length}` : 'Pack';
  if (f.type === 'text') return (f.text || '').trim();
  return '';
}

/** Catalogue de l'admin, en direct : [{ id, name, brand, price, … }] */
export function useCatalog() {
  const { data, loading, error } = useDocument('pub/catalog');
  const items = useMemo(() => {
    if (!data?.items) return [];
    const out = [];
    for (const [id, raw] of Object.entries(data.items)) {
      try {
        const x = JSON.parse(raw);
        out.push({
          id, name: x.n, brand: x.b, price: x.p, oldPrice: x.o || null, volume: x.vol || '', categories: x.c || [],
          variants: (x.v || []).map(([label, price, stock]) => ({ label, price, stock })), stock: x.st ?? null,
          images: x.i || [], isNew: Boolean(x.nw), best: Boolean(x.bs), rank: x.r || 0, active: x.a !== 0, pack: x.pk || null,
        });
      } catch { /* fiche illisible */ }
    }
    return out.sort((a, b) => a.rank - b.rank);
  }, [data]);
  return { products: items, loading, error, imported: Boolean(data?.items) };
}

/** Stock total d'un produit ; null = non suivi (toujours en vente) */
export function stockOf(p) {
  if (p.variants?.length) {
    const tracked = p.variants.filter((v) => v.stock !== null && v.stock !== undefined);
    return tracked.length ? tracked.reduce((n, v) => n + (Number(v.stock) || 0), 0) : null;
  }
  return p.stock ?? null;
}

// ---------- Photos ----------
/** Compresse et enregistre une photo ; renvoie l'identifiant « m:<id> » utilisé dans les produits. */
export async function uploadPhoto(file, uid, opts) {
  const { data, w, h, small } = await compressImage(file, opts);
  const ref = doc(collection(db, 'media'));
  const b = writeBatch(db);
  b.set(ref, { data, w, h, by: uid || null, createdAt: serverTimestamp() });
  b.set(doc(db, 'media', `${ref.id}-s`), { data: small, by: uid || null, createdAt: serverTimestamp() });
  await b.commit();
  const id = `m:${ref.id}`;
  primeMedia(id, small);
  return id;
}

export async function deletePhotos(ids) {
  await Promise.all((ids || []).filter((id) => id?.startsWith('m:')).flatMap((id) => [id.slice(2), `${id.slice(2)}-s`]).map((id) => deleteDoc(doc(db, 'media', id)).catch(() => {})));
}

// ---------- Produits ----------
export const getProduct = (id) => getDoc(doc(db, 'products', id)).then((s) => (s.exists() ? { id, ...s.data() } : null));

export async function saveProduct(id, data, user, isNew) {
  const b = writeBatch(db);
  const full = { ...data, updatedAt: serverTimestamp(), updatedBy: user?.name || user?.email || null };
  if (isNew) full.createdAt = serverTimestamp();
  b.set(doc(db, 'products', id), full, { merge: true });
  b.set(PUB(), { items: { [id]: summaryOf(data) }, updatedAt: serverTimestamp() }, { merge: true });
  await b.commit();
}

export async function deleteProduct(id, images) {
  const b = writeBatch(db);
  b.delete(doc(db, 'products', id));
  b.update(PUB(), new FieldPath('items', id), deleteField());
  await b.commit();
  await deletePhotos(images);
}

/** Modifie une fiche (transaction) et republie son résumé. */
async function mutateProduct(id, change) {
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'products', id);
    const s = await tx.get(ref);
    if (!s.exists()) throw new Error('missing');
    const p = change({ ...s.data() });
    tx.set(ref, { ...p, updatedAt: serverTimestamp() });
    tx.set(PUB(), { items: { [id]: summaryOf(p) } }, { merge: true });
  });
}

/** idx = numéro de l'option, ou null pour un produit sans option. qty null = stock non suivi */
export const setStock = (id, idx, qty) => mutateProduct(id, (p) => {
  const value = qty === null || qty === '' ? null : Math.max(0, Math.round(Number(qty) || 0));
  if (idx === null || idx === undefined) return { ...p, stock: value };
  const variants = [...(p.variants || [])];
  if (variants[idx]) variants[idx] = { ...variants[idx], stock: value };
  return { ...p, variants };
});

export const setActive = (id, active) => mutateProduct(id, (p) => ({ ...p, active }));

// ---------- Commandes ----------
export const STATUSES = [
  { id: 'nouvelle', label: 'Nouvelle', hint: 'À appeler pour confirmer' },
  { id: 'confirmée', label: 'Confirmée', hint: 'Cliente jointe, à préparer' },
  { id: 'expédiée', label: 'Expédiée', hint: 'Chez le livreur' },
  { id: 'livrée', label: 'Livrée', hint: 'Payée à la livraison' },
  { id: 'retournée', label: 'Retournée', hint: 'Refusée ou revenue' },
  { id: 'annulée', label: 'Annulée', hint: 'Annulée avant envoi' },
];
export const statusLabel = (id) => STATUSES.find((s) => s.id === id)?.label || id;
const HOLDS_STOCK = new Set(['confirmée', 'expédiée', 'livrée']);

/** Change le statut ; à la confirmation le stock est retiré, à l'annulation ou au retour il est remis. */
export async function setOrderStatus(orderId, status, user) {
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'orders', orderId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('missing');
    const o = snap.data();
    const take = HOLDS_STOCK.has(status) && !o.stockApplied;
    const give = !HOLDS_STOCK.has(status) && o.stockApplied;
    const items = Array.isArray(o.items) ? o.items : [];
    const prods = new Map();
    if (take || give) {
      for (const id of [...new Set(items.map((i) => i.productId).filter(Boolean))]) {
        const ps = await tx.get(doc(db, 'products', id));
        if (ps.exists()) prods.set(id, { ...ps.data() });
      }
      const sign = take ? -1 : 1;
      const touched = new Set();
      for (const it of items) {
        const p = prods.get(it.productId);
        if (!p) continue;
        const q = Number(it.qty) || 0;
        if (it.optionIndex !== null && it.optionIndex !== undefined && p.variants?.[it.optionIndex]) {
          const v = p.variants[it.optionIndex];
          if (v.stock === null || v.stock === undefined) continue;
          p.variants = p.variants.map((x, k) => (k === it.optionIndex ? { ...x, stock: Math.max(0, (Number(x.stock) || 0) + sign * q) } : x));
        } else {
          if (p.stock === null || p.stock === undefined) continue;
          p.stock = Math.max(0, (Number(p.stock) || 0) + sign * q);
        }
        touched.add(it.productId);
      }
      for (const id of touched) {
        const p = prods.get(id);
        tx.update(doc(db, 'products', id), { stock: p.stock ?? null, variants: p.variants || [], updatedAt: serverTimestamp() });
        tx.set(PUB(), { items: { [id]: summaryOf(p) } }, { merge: true });
      }
    }
    tx.update(ref, {
      status,
      stockApplied: take ? true : give ? false : Boolean(o.stockApplied),
      updatedAt: serverTimestamp(),
      history: arrayUnion({ status, at: new Date().toISOString(), by: user?.name || 'admin' }),
    });
  });
}

/** Note sur chaque commande son envoi à Yalidine (fichier d’importation). */
export async function markYalidine(list, user) {
  const batch = writeBatch(db);
  const by = user?.name || 'admin';
  for (const { id, deskId, open } of list) {
    batch.update(doc(db, 'orders', id), { yalidine: { at: serverTimestamp(), by, deskId: deskId || null, open }, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}
/** Paniers abandonnés (déposés par le site) */
export const setCartState = (id, state, user) => updateDoc(doc(db, 'carts', id), { state, by: user?.name || user?.email || 'admin' });
export const deleteCart = (id) => deleteDoc(doc(db, 'carts', id));
/** Notes internes : dans une collection à part, réservée à l’équipe (la cliente peut relire sa commande). */
export const setOrderNote = (orderId, text) => setDoc(doc(db, 'orderNotes', orderId), { text, updatedAt: serverTimestamp() });
/** Supprime une commande ; si ses articles étaient déduits du stock et pas encore partis, ils y reviennent. */
export async function deleteOrder(order, user) {
  if (order.stockApplied && order.status === 'confirmée') await setOrderStatus(order.id, 'annulée', user);
  await deleteDoc(doc(db, 'orders', order.id));
  await deleteDoc(doc(db, 'orderNotes', order.id)).catch(() => {});
}

// ---------- Messages, newsletter, clientes ----------
export const setMessageState = (id, state) => updateDoc(doc(db, 'messages', id), { state });
export const deleteMessage = (id) => deleteDoc(doc(db, 'messages', id));
export const deleteSubscriber = (id) => deleteDoc(doc(db, 'newsletter', id));
export const deleteCustomer = (id) => deleteDoc(doc(db, 'customers', id));

// ---------- Réglages : catégories, marques, livraison ----------
export const saveCategories = (tree) => setDoc(doc(db, 'settings', 'categories'), { tree, updatedAt: serverTimestamp() });
export const saveBrands = (list) => setDoc(doc(db, 'settings', 'brands'), { list, updatedAt: serverTimestamp() });
export const saveShipping = (rates) => setDoc(doc(db, 'settings', 'shipping'), { rates, updatedAt: serverTimestamp() });
export const saveSite = (info) => setDoc(doc(db, 'settings', 'site'), { info, updatedAt: serverTimestamp() });
export const saveContent = (values) => setDoc(doc(db, 'settings', 'content'), { values, updatedAt: serverTimestamp() });

/** Liste à plat des catégories, avec leur chemin (« Soins visage › Sérums ») */
export function flattenTree(tree) {
  const out = [];
  const walk = (list, path, depth) => (list || []).forEach((c) => {
    const p = [...path, c.label];
    out.push({ slug: c.slug, label: c.label, ar: c.ar || '', path: p.join(' › '), depth });
    walk(c.children, p, depth + 1);
  });
  walk(tree, [], 0);
  return out;
}

// ---------- Données de départ (premier lancement) ----------
/** Copie dans la base ce que le site affiche déjà : produits, catégories, marques, tarifs et coordonnées. */
export async function seedShop() {
  const { default: seed } = await import('../seed.json');
  const b = writeBatch(db);
  const items = {};
  const brands = new Map();
  Object.entries(seed.products).forEach(([id, p]) => {
    const full = { ...p, brandSlug: brandSlug(p.brand), format: { type: 'none' }, volume: '', variants: [], active: true, isNew: true, best: true, edited: false };
    items[id] = summaryOf(full);
    brands.set(full.brandSlug, { name: p.brand, slug: full.brandSlug, logo: '' });
    b.set(doc(db, 'products', id), { ...full, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  });
  b.set(PUB(), { items, updatedAt: serverTimestamp() });
  b.set(doc(db, 'settings', 'categories'), { tree: seed.tree, updatedAt: serverTimestamp() });
  b.set(doc(db, 'settings', 'brands'), { list: [...brands.values()], updatedAt: serverTimestamp() });
  b.set(doc(db, 'settings', 'shipping'), { rates: seed.rates, updatedAt: serverTimestamp() });
  b.set(doc(db, 'settings', 'site'), { info: seed.site, updatedAt: serverTimestamp() });
  b.set(doc(db, 'settings', 'content'), { values: {}, updatedAt: serverTimestamp() });
  await b.commit();
}
