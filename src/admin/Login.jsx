import { useEffect, useRef, useState } from 'react';
import { authMessage, useSession } from './session.jsx';
import { Btn, Field } from './kit.jsx';
import { Icon } from './icons.jsx';
import logoWhite from './assets/logo-blanc.png';
import logoColor from './assets/logo-couleur.png';

// Le lien d'ouverture (…/admin/?code=…) porte le code qui autorise la création du premier compte.
const LINK_CODE = new URLSearchParams(window.location.search).get('code') || '';

// On accepte le code seul ou le lien complet collé dans le champ.
const readCode = (v) => (/[?&]code=([\w-]+)/.exec(v) || [])[1] || v.trim();

function Password({ id, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <span className="ainput-wrap">
      <input id={id} className="ainput" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete} required minLength={6} />
      <button type="button" className="ainput-wrap__btn" onClick={() => setShow((v) => !v)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
        <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
      </button>
    </span>
  );
}

export default function Login() {
  const s = useSession();
  const [already, setAlready] = useState(false); // « J’ai déjà un compte »
  const opening = s.setupDone === false;
  const resume = opening && Boolean(s.user) && !s.staff; // compte créé, droits pas encore donnés
  const setup = opening && (resume || !already);
  const [mode, setMode] = useState('in'); // in | reset
  const [name, setName] = useState(s.user?.displayName || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState(LINK_CODE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const tried = useRef(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setInfo('');
    if (setup) {
      if (name.trim().length < 2) return setError('Indiquez votre nom.');
      if (!resume && password.length < 8) return setError('Choisissez un mot de passe d’au moins 8 caractères.');
      if (!code.trim()) return setError('Ouvrez cette page avec le lien d’ouverture complet : il contient le code.');
      if (!resume && password !== confirm) return setError('Les deux mots de passe ne sont pas identiques.');
    }
    setBusy(true);
    tried.current = true;
    try {
      if (setup) {
        await s.setupFirstAdmin({ name, email, password, code: readCode(code) });
        if (LINK_CODE) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      }
      else if (mode === 'reset') { await s.resetPassword(email); setInfo('Si ce compte existe, un lien de réinitialisation vient d’être envoyé par e-mail.'); }
      else await s.signIn(email, password);
    } catch (err) {
      setError(setup && String(err?.code).includes('permission') ? 'Code d’ouverture incorrect : utilisez le lien complet que vous avez reçu.' : authMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // Compte déjà créé mais droits manquants : on termine tout seul, sans rien redemander.
  useEffect(() => {
    if (!resume || busy || tried.current) return;
    tried.current = true;
    setBusy(true);
    s.setupFirstAdmin({ name: s.user.displayName || s.user.email.split('@')[0], email: s.user.email, code: readCode(code) })
      .then(() => { if (LINK_CODE) window.history.replaceState(null, '', window.location.pathname + window.location.hash); })
      .catch((err) => { if (!String(err?.code).includes('permission')) setError(`${authMessage(err)} (${err?.code || 'inconnu'})`); })
      .finally(() => setBusy(false));
  }, [resume, busy, code, s]);

  const noAccess = !busy && s.user && !s.staff && !opening;

  return (
    <div className="alogin">
      <aside className="alogin__wall" aria-hidden="true">
        <img src={logoWhite} alt="" width="600" height="256" />
        <p>Espace de gestion</p>
      </aside>
      <main className="alogin__panel">
        <img className="alogin__logo" src={logoColor} alt="ihcen beauty" width="600" height="253" />
        {noAccess && s.staffError ? (
          <div className="alogin__card">
            <h1 className="alogin__title">Vérification impossible</h1>
            <p className="alogin__lead">Connecté en tant que <b>{s.user.email}</b>, mais la base n’a pas répondu. Vérifiez la connexion puis réessayez.<small className="alogin__code"> Code : {s.staffError}</small></p>
            <Btn icon="check" onClick={s.retry}>Réessayer</Btn>
            <Btn variant="line" icon="logout" onClick={s.logout}>Se déconnecter</Btn>
          </div>
        ) : noAccess ? (
          <div className="alogin__card">
            <h1 className="alogin__title">Accès retiré</h1>
            <p className="alogin__lead">Le compte <b>{s.user.email}</b> ne fait pas partie de l’équipe. Demandez à un administrateur de vous ajouter dans l’équipe.</p>
            <Btn variant="line" icon="logout" onClick={s.logout}>Se déconnecter</Btn>
          </div>
        ) : (
          <form className="alogin__card" onSubmit={submit} noValidate>
            <h1 className="alogin__title">{resume ? 'Terminer la création' : setup ? 'Créer le compte administrateur' : mode === 'reset' ? 'Mot de passe oublié' : 'Connexion'}</h1>
            <p className="alogin__lead">
              {resume && busy ? 'Un instant, nous préparons votre espace. Ne fermez pas cette page.'
                : resume ? <>Le compte <b>{s.user.email}</b> est créé. Il reste à lui donner les droits d’administrateur.</>
                : setup ? 'Premier lancement : ce compte aura tous les droits. Vous ajouterez ensuite vos employés depuis la page Équipe.'
                : mode === 'reset' ? 'Saisissez l’e-mail du compte : vous recevrez un lien pour choisir un nouveau mot de passe.'
                  : 'Accès réservé à l’équipe ihcen beauty.'}
            </p>
            {setup && (!LINK_CODE || resume) && (
              <Field label="Code d’ouverture" hint="Il se trouve à la fin du lien d’ouverture reçu.">{(id) => <input id={id} className="ainput" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" required />}</Field>
            )}
            {setup && (
              <Field label="Votre nom">{(id) => <input id={id} className="ainput" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />}</Field>
            )}
            {!resume && <Field label="E-mail">{(id) => <input id={id} className="ainput" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete={setup ? 'email' : 'username'} required />}</Field>}
            {mode !== 'reset' && !resume && (
              <Field label="Mot de passe" hint={setup ? '8 caractères minimum. Notez-le en lieu sûr.' : undefined}>
                {(id) => <Password id={id} value={password} onChange={setPassword} autoComplete={setup ? 'new-password' : 'current-password'} />}
              </Field>
            )}
            {setup && !resume && (
              <Field label="Confirmer le mot de passe">{(id) => <Password id={id} value={confirm} onChange={setConfirm} autoComplete="new-password" />}</Field>
            )}
            {error && <p className="alogin__error" role="alert"><Icon name="alert" size={17} /> {error}</p>}
            {info && <p className="alogin__info" role="status"><Icon name="check" size={17} /> {info}</p>}
            <Btn type="submit" size="lg" busy={busy} className="alogin__submit">
              {resume ? 'Terminer et entrer' : setup ? 'Créer le compte et entrer' : mode === 'reset' ? 'Envoyer le lien' : 'Se connecter'}
            </Btn>
            {resume && !busy && <button type="button" className="alogin__switch" onClick={s.logout}>Utiliser un autre compte</button>}
            {setup && !resume && <button type="button" className="alogin__switch" onClick={() => { setAlready(true); setError(''); }}>J’ai déjà un compte : me connecter</button>}
            {!setup && (
              <button type="button" className="alogin__switch" onClick={() => { setMode(mode === 'reset' ? 'in' : 'reset'); setError(''); setInfo(''); }}>
                {mode === 'reset' ? 'Retour à la connexion' : 'Mot de passe oublié ?'}
              </button>
            )}
          </form>
        )}
      </main>
    </div>
  );
}
