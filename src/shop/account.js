/* Comptes clientes : inscription immédiate (aucun e-mail de confirmation), connexion, commandes, coordonnées. */
import {
  browserLocalPersistence, createUserWithEmailAndPassword, initializeAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore/lite';
import { app, db } from './app.js';

const auth = initializeAuth(app, { persistence: browserLocalPersistence });
auth.languageCode = 'fr';

export const currentUid = () => auth.authStateReady().then(() => auth.currentUser?.uid || null);
const readProfile = (uid) => getDoc(doc(db, 'customers', uid)).then((s) => (s.exists() ? s.data() : null));
export async function profile() {
  await auth.authStateReady();
  const u = auth.currentUser;
  return u ? { email: u.email, ...(await readProfile(u.uid)) } : null;
}

const STATUS = {
  nouvelle: 'Reçue, nous allons vous appeler', 'confirmée': 'Confirmée, en préparation', 'expédiée': 'Expédiée',
  'livrée': 'Livrée', 'retournée': 'Retournée', 'annulée': 'Annulée',
};

function message(err) {
  const c = String(err?.code || '');
  if (/invalid-credential|wrong-password|user-not-found/.test(c)) return 'E-mail ou mot de passe incorrect.';
  if (c.includes('invalid-email')) return 'Cette adresse e-mail n’est pas valide.';
  if (c.includes('email-already-in-use')) return 'Un compte existe déjà avec cet e-mail : connectez-vous.';
  if (c.includes('weak-password')) return 'Mot de passe trop court : 6 caractères minimum.';
  if (c.includes('too-many-requests')) return 'Trop d’essais. Attendez quelques minutes avant de réessayer.';
  if (/network|unavailable/.test(c)) return 'Connexion internet trop faible. Réessayez.';
  return 'Une erreur est survenue. Réessayez dans un instant.';
}

export function mount(root, { base, wilayas, key, tel, money, esc, wa }) {
  const field = (id, label, attrs, hint = '') => `<p class="ib-f"><label for="${id}">${label}</label><input class="input-text" id="${id}" name="${id}" ${attrs}>${hint ? `<small>${hint}</small>` : ''}</p>`;
  const flag = (on) => { try { if (on) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch { /* stockage bloqué */ } };
  const val = (f, n) => f.elements[n].value.trim();
  let mode = window.location.hash === '#inscription' ? 'up' : 'in';
  let creating = null;

  function guest(info = '') {
    const tab = (id, t) => `<button type="button" role="tab" data-m="${id}" aria-selected="${mode === id}">${t}</button>`;
    const form = {
      in: `<form data-f="in" novalidate>${field('ib_mail', 'E-mail', 'type="email" autocomplete="username" required')}${field('ib_pass', 'Mot de passe', 'type="password" autocomplete="current-password" required')}<button class="button" type="submit">Se connecter</button><button type="button" class="ib-link" data-m="reset">Mot de passe oublié ?</button></form>`,
      up: `<form data-f="up" novalidate>${field('ib_name', 'Prénom et nom', 'type="text" autocomplete="name" required maxlength="120"')}${field('ib_tel', 'Téléphone', 'type="tel" autocomplete="tel" inputmode="tel" required placeholder="05 / 06 / 07…"')}${field('ib_mail', 'E-mail', 'type="email" autocomplete="username" required')}${field('ib_pass', 'Mot de passe', 'type="password" autocomplete="new-password" required minlength="6"', '6 caractères minimum.')}<button class="button" type="submit">Créer mon compte</button><p class="ib-f"><small>Votre compte marche tout de suite, sans e-mail de confirmation.</small></p></form>`,
      reset: `<form data-f="reset" novalidate><p>Écrivez l’e-mail de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.</p>${field('ib_mail', 'E-mail', 'type="email" autocomplete="username" required')}<button class="button" type="submit">Envoyer le lien</button><button type="button" class="ib-link" data-m="in">Retour à la connexion</button></form>`,
    }[mode];
    root.innerHTML = `<div class="ib-auth">${mode === 'reset' ? '<h2>Mot de passe oublié</h2>' : `<div class="ib-tabs" role="tablist">${tab('in', 'Connexion')}${tab('up', 'Créer un compte')}</div>`}<div class="ib-msg" aria-live="polite">${info ? `<p class="ib-ok">${info}</p>` : ''}</div>${form}</div>`;
  }

  async function member(user) {
    root.innerHTML = '<p class="ib-wait">Chargement de votre compte…</p>';
    let p = null;
    let orders = null;
    try { p = await readProfile(user.uid); } catch { /* affiché vide */ }
    try {
      const s = await getDocs(query(collection(db, 'orders'), where('uid', '==', user.uid)));
      orders = s.docs.map((d) => d.data()).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    } catch { /* message plus bas */ }
    if (auth.currentUser?.uid !== user.uid) return;
    p = p || { name: '', phone: '' };
    const date = (t) => (t?.toDate ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(t.toDate()) : '');
    const list = orders === null ? '<p>Vos commandes n’ont pas pu être chargées. Rechargez la page.</p>'
      : !orders.length ? `<p>Vous n’avez pas encore passé de commande avec ce compte.</p><p><a class="button" href="${base}boutique/">Voir la boutique</a></p>`
        : `<ul class="ib-orders">${orders.map((o) => `<li><p class="ib-row"><strong dir="ltr">${esc(o.number)}</strong><span>${date(o.createdAt)}</span></p><p>${o.items.map((i) => `${i.qty} × ${esc(i.name)}${i.option ? ` (${esc(i.option)})` : ''}`).join('<br>')}</p><p class="ib-row"><span class="ib-badge" data-s="${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span><strong>${money(o.total)}</strong></p></li>`).join('')}</ul>`;
    root.innerHTML = `<div class="ib-hello"><h2>Bonjour${p.name ? ` ${esc(p.name.split(' ')[0])}` : ''}</h2><button type="button" class="button" data-out>Se déconnecter</button></div>
      <div class="ib-cols"><section class="ib-panel"><h3>Mes commandes</h3>${list}<p><a target="_blank" rel="noopener" href="${esc(wa('Bonjour, j’ai une question sur ma commande.'))}">Une question ? Écrivez-nous sur WhatsApp</a></p></section>
      <section class="ib-panel"><h3>Mes coordonnées</h3><div class="ib-msg" aria-live="polite"></div><form data-f="me" novalidate>${field('ib_name', 'Prénom et nom', `type="text" autocomplete="name" maxlength="120" value="${esc(p.name)}"`)}${field('ib_tel', 'Téléphone', `type="tel" autocomplete="tel" value="${esc(p.phone)}"`)}
      <p class="ib-f"><label for="ib_w">Wilaya</label><select id="ib_w" name="ib_w"><option value="">Choisir</option>${Object.keys(wilayas).map((k) => `<option value="${k}"${k === String(p.wilaya || '') ? ' selected' : ''}>${esc(wilayas[k])}</option>`).join('')}</select></p>
      <p class="ib-f"><label for="ib_c">Commune</label><select id="ib_c" name="ib_c"><option>${esc(p.commune || '')}</option></select></p>
      ${field('ib_adr', 'Adresse', `type="text" autocomplete="street-address" maxlength="200" value="${esc(p.address || '')}"`)}<p class="ib-f"><small>E-mail du compte : ${esc(user.email)}</small></p><button class="button" type="submit">Enregistrer</button></form></section></div>`;
    const w = root.querySelector('#ib_w');
    const c = root.querySelector('#ib_c');
    const towns = await fetch(`${base}assets/communes.json`).then((r) => r.json()).catch(() => ({}));
    const fill = (keep) => { c.innerHTML = `<option value="">Choisir</option>${(towns[w.value] || []).map((x) => `<option${x === keep ? ' selected' : ''}>${esc(x)}</option>`).join('')}`; c.disabled = !w.value; };
    fill(p.commune);
    w.addEventListener('change', () => fill(''));
  }

  const say = (t, ok) => { const m = root.querySelector('.ib-msg'); if (m) m.innerHTML = t ? `<p class="${ok ? 'ib-ok' : 'ib-err'}"${ok ? '' : ' role="alert"'}>${t}</p>` : ''; };

  root.addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]');
    if (m) { mode = m.dataset.m; guest(); root.querySelector('input')?.focus(); }
    if (e.target.closest('[data-out]')) signOut(auth);
  });
  root.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-f]');
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    const b = f.querySelector('[type=submit]');
    if (b.disabled) return;
    say('');
    const kind = f.dataset.f;
    const name = f.elements.ib_name ? val(f, 'ib_name') : '';
    const phone = f.elements.ib_tel ? tel(val(f, 'ib_tel')) : '';
    if (kind === 'up' || kind === 'me') {
      if (name.length < 2) { say('Écrivez votre prénom et votre nom.'); return; }
      if (!phone) { say('Écrivez un numéro mobile algérien à 10 chiffres (05, 06 ou 07).'); return; }
    }
    b.disabled = true;
    try {
      if (kind === 'in') await signInWithEmailAndPassword(auth, val(f, 'ib_mail'), f.elements.ib_pass.value);
      else if (kind === 'reset') { await sendPasswordResetEmail(auth, val(f, 'ib_mail')); mode = 'in'; guest('Si ce compte existe, un lien vient d’être envoyé par e-mail.'); return; } else if (kind === 'up') {
        // le compte et la fiche cliente sont créés l’un après l’autre : on attend la fiche avant d’afficher le compte
        let ready;
        creating = new Promise((r) => { ready = r; });
        try {
          const { user } = await createUserWithEmailAndPassword(auth, val(f, 'ib_mail'), f.elements.ib_pass.value);
          await setDoc(doc(db, 'customers', user.uid), { name, phone, email: user.email, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }).catch(() => {});
        } finally { ready(); creating = null; }
      } else {
        const u = auth.currentUser;
        const old = await readProfile(u.uid);
        await setDoc(doc(db, 'customers', u.uid), {
          name, phone, email: u.email, wilaya: Number(val(f, 'ib_w')) || null, commune: val(f, 'ib_c'), address: val(f, 'ib_adr'),
          createdAt: old?.createdAt || serverTimestamp(), updatedAt: serverTimestamp(),
        });
        say('Coordonnées enregistrées. Elles rempliront votre prochaine commande.', true);
      }
    } catch (err) { say(message(err)); } finally { b.disabled = false; }
  });

  onAuthStateChanged(auth, async (u) => {
    flag(Boolean(u));
    if (creating) await creating;
    if (u) member(u); else guest();
  });
}
