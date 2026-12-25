import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword, getAuth, inMemoryPersistence, onAuthStateChanged, sendPasswordResetEmail,
  setPersistence, signInWithEmailAndPassword, signOut, updateProfile,
} from 'firebase/auth';
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { adminAuth as auth, adminDb as db } from './fb.js';
import { firebaseConfig } from '../firebase-config.js';
import { seedShop } from './data.js';

const Ctx = createContext(null);
export const useSession = () => useContext(Ctx);

// Messages d'erreur Firebase en français, avec la marche à suivre.
export function authMessage(err) {
  const code = err?.code || '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'E-mail ou mot de passe incorrect.';
  if (code.includes('invalid-email')) return 'Cette adresse e-mail n’est pas valide.';
  if (code.includes('too-many-requests')) return 'Trop d’essais. Attendez quelques minutes avant de réessayer.';
  if (code.includes('email-already-in-use')) return 'Un compte existe déjà avec cet e-mail.';
  if (code.includes('weak-password')) return 'Mot de passe trop court : 6 caractères minimum.';
  if (code.includes('network-request-failed') || code.includes('unavailable')) return 'Connexion internet trop faible. Vérifiez le réseau et réessayez.';
  if (code.includes('permission-denied')) return 'Action refusée : votre compte n’a pas ce droit.';
  if (code.includes('operation-not-allowed')) return 'La connexion par e-mail n’est pas activée dans Firebase.';
  return 'Une erreur est survenue. Réessayez dans un instant.';
}

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = en cours, null = déconnecté
  const [staff, setStaff] = useState(undefined);
  const [staffError, setStaffError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [setupDone, setSetupDone] = useState(undefined);
  const [opening, setOpening] = useState(false); // création du premier compte en cours

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u || null)), []);

  useEffect(() => {
    let tries = 0;
    let stop = false;
    let unsub = () => {};
    const listen = () => {
      unsub = onSnapshot(doc(db, 'meta', 'setup'), (s) => {
        if (!s.exists() && s.metadata.fromCache) return;
        setSetupDone(s.exists());
      }, () => {
        if (stop) return;
        // réseau lent : on réessaie au lieu de conclure trop vite
        if (tries < 6) { tries += 1; setTimeout(listen, 800 * tries); return; }
        setSetupDone(true);
      });
    };
    listen();
    return () => { stop = true; unsub(); };
  }, []);

  useEffect(() => {
    if (!user) { setStaff(user === null ? null : undefined); setStaffError(null); return undefined; }
    setStaff(undefined);
    setStaffError(null);
    // Juste après la connexion, Firebase peut refuser la toute première lecture (jeton pas encore
    // transmis à la base) : on attend le jeton, on ignore la réponse « vide » du cache local et
    // on réessaie avant de conclure que le compte n'a pas accès. Une fois entré, une coupure
    // réseau ne fait jamais sortir de l'admin.
    let stop = false;
    let unsub = () => {};
    let tries = 0;
    let known = false;
    const listen = async () => {
      try { await user.getIdToken(tries > 0); } catch { /* hors ligne : on tente quand même */ }
      if (stop) return;
      unsub = onSnapshot(doc(db, 'staff', user.uid), (s) => {
        if (!s.exists() && s.metadata.fromCache) return;
        tries = 0;
        setStaffError(null);
        known = s.exists();
        setStaff(s.exists() ? { uid: user.uid, ...s.data() } : null);
      }, (err) => {
        if (stop) return;
        unsub();
        if (known || tries < 5) { tries += 1; setTimeout(listen, Math.min(8000, 800 * tries)); return; }
        setStaffError(err?.code || 'unknown');
        setStaff(null);
      });
    };
    listen();
    return () => { stop = true; unsub(); };
  }, [user, attempt]);

  const signIn = useCallback((email, password) => signInWithEmailAndPassword(auth, email.trim(), password), []);
  const logout = useCallback(() => signOut(auth), []);
  const resetPassword = useCallback((email) => sendPasswordResetEmail(auth, email.trim()), []);

  /** Premier lancement : crée le compte administrateur (code du lien d'ouverture exigé), puis copie le catalogue du site.
      Si un compte est déjà connecté (essai précédent interrompu), on lui donne simplement les droits. */
  const setupFirstAdmin = useCallback(async ({ name, email, password, code }) => {
    setOpening(true); // garde l'écran en place : un refus doit rester lisible
    try {
      let account = auth.currentUser;
      if (!account) {
        try {
          account = (await createUserWithEmailAndPassword(auth, email.trim(), password)).user;
        } catch (e) {
          // compte créé lors d'un essai précédent : on reprend avec le même mot de passe
          if (!String(e?.code).includes('email-already-in-use')) throw e;
          account = (await signInWithEmailAndPassword(auth, email.trim(), password)).user;
        }
      }
      await updateProfile(account, { displayName: name.trim() }).catch(() => {});
      for (let n = 0; ; n += 1) {
        await account.getIdToken(true).catch(() => {});
        const b = writeBatch(db);
        b.set(doc(db, 'staff', account.uid), { name: name.trim(), email: account.email, role: 'admin', createdAt: serverTimestamp() });
        b.set(doc(db, 'meta', 'setup'), { by: account.uid, at: serverTimestamp(), code: String(code || '').trim() });
        try { await b.commit(); break; } catch (e) {
          // juste après l'inscription, la base peut refuser une première fois (jeton pas encore reçu)
          if (n >= 2 || !String(e?.code).includes('permission')) throw e;
          await new Promise((r) => { setTimeout(r, 700); });
        }
      }
      await seedShop().catch(() => {}); // sinon : bouton « Copier le catalogue » du tableau de bord
    } finally {
      setOpening(false);
    }
  }, []);

  /** Ajoute un membre de l'équipe sans déconnecter l'admin (application Firebase secondaire),
      sans e-mail de confirmation : le compte est utilisable tout de suite. */
  const addStaff = useCallback(async ({ name, email, password, role }) => {
    const sec = initializeApp(firebaseConfig, `staff-${Date.now()}`);
    const sa = getAuth(sec);
    await setPersistence(sa, inMemoryPersistence).catch(() => {});
    try {
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(sa, email.trim(), password);
      } catch (e) {
        // compte déjà créé auparavant (ancien employé) : on le réactive si le mot de passe correspond
        if (!String(e?.code).includes('email-already-in-use')) throw e;
        cred = await signInWithEmailAndPassword(sa, email.trim(), password);
      }
      await updateProfile(cred.user, { displayName: name.trim() }).catch(() => {});
      await setDoc(doc(db, 'staff', cred.user.uid), { name: name.trim(), email: email.trim().toLowerCase(), role, createdAt: serverTimestamp() });
      await signOut(sa).catch(() => {});
    } finally {
      await deleteApp(sec).catch(() => {});
    }
  }, []);

  const removeStaff = useCallback((uid) => deleteDoc(doc(db, 'staff', uid)), []);
  const setRole = useCallback((uid, role) => updateDoc(doc(db, 'staff', uid), { role }), []);

  const value = useMemo(() => ({
    loading: user === undefined || setupDone === undefined || (user && staff === undefined && !opening),
    user, staff, setupDone, staffError, retry: () => setAttempt((n) => n + 1),
    isAdmin: staff?.role === 'admin',
    me: staff ? { uid: staff.uid, name: staff.name, email: staff.email } : null,
    signIn, logout, resetPassword, setupFirstAdmin, addStaff, removeStaff, setRole,
  }), [user, staff, setupDone, staffError, opening, signIn, logout, resetPassword, setupFirstAdmin, addStaff, removeStaff, setRole]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
