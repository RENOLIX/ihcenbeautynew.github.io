import { useEffect, useState } from 'react';
import { SessionProvider, useSession } from './session.jsx';
import { ToastProvider } from './kit.jsx';
import { Icon } from './icons.jsx';
import { useCollection } from './data.js';
import { go, useRoute } from './route.js';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import Products from './Products.jsx';
import Stock from './Stock.jsx';
import Orders from './Orders.jsx';
import Categories from './Categories.jsx';
import Brands from './Brands.jsx';
import Shipping from './Shipping.jsx';
import Team from './Team.jsx';
import Carts from './Carts.jsx';
import Customers from './Customers.jsx';
import Messages from './Messages.jsx';
import Content from './Content.jsx';
import Settings from './Settings.jsx';
import { SITE } from './site.js';
import logoWhite from './assets/logo-blanc.png';
import logoColor from './assets/logo-couleur.png';

const NAV = [
  { to: '', label: 'Tableau de bord', icon: 'dashboard', el: Dashboard },
  { to: 'commandes', label: 'Commandes', icon: 'orders', badge: true, el: Orders },
  { to: 'paniers', label: 'Paniers abandonnés', icon: 'cart', el: Carts },
  { to: 'clientes', label: 'Clientes', icon: 'user', el: Customers },
  { to: 'messages', label: 'Messages', icon: 'message', news: true, el: Messages },
  { to: 'produits', label: 'Produits', icon: 'package', el: Products },
  { to: 'stock', label: 'Stock', icon: 'warehouse', el: Stock },
  { to: 'categories', label: 'Catégories', icon: 'layers', admin: true, el: Categories },
  { to: 'marques', label: 'Marques', icon: 'tag', el: Brands },
  { to: 'livraison', label: 'Livraison', icon: 'truck', admin: true, el: Shipping },
  { to: 'contenu', label: 'Textes et photos', icon: 'image', admin: true, el: Content },
  { to: 'reglages', label: 'Coordonnées', icon: 'phone', admin: true, el: Settings },
  { to: 'equipe', label: 'Équipe', icon: 'users', admin: true, el: Team },
];

function Rail({ page, onNavigate }) {
  const { staff, isAdmin, logout } = useSession();
  const { items: orders } = useCollection('orders');
  const { items: messages } = useCollection('messages');
  const fresh = orders.filter((o) => o.status === 'nouvelle').length;
  const unread = messages.filter((m) => m.state === 'nouveau').length;
  return (
    <nav className="arail__nav" aria-label="Admin">
      <a href="#/" className="arail__logo" onClick={onNavigate} aria-label="ihcen beauty, tableau de bord">
        <img src={logoWhite} alt="ihcen beauty" width="600" height="256" />
      </a>
      <ul className="arail__list">
        {NAV.filter((n) => !n.admin || isAdmin).map((n) => (
          <li key={n.to}>
            <a href={`#/${n.to}`} className={`arail__link${page === n.to ? ' active' : ''}`} aria-current={page === n.to ? 'page' : undefined} onClick={onNavigate}>
              <Icon name={n.icon} size={19} />
              <span>{n.label}</span>
              {n.badge && fresh > 0 && <b className="arail__badge" aria-label={`${fresh} nouvelles`}>{fresh}</b>}
              {n.news && unread > 0 && <b className="arail__badge" aria-label={`${unread} non lus`}>{unread}</b>}
            </a>
          </li>
        ))}
      </ul>
      <div className="arail__foot">
        <a className="arail__link arail__link--quiet" href={SITE} target="_blank" rel="noreferrer">
          <Icon name="external" size={18} /><span>Voir la boutique</span>
        </a>
        <div className="arail__me">
          <span className="arail__avatar" aria-hidden="true">{(staff?.name || staff?.email || '?').slice(0, 1).toUpperCase()}</span>
          <span className="arail__who">
            <b>{staff?.name || 'Compte'}</b>
            <small>{staff?.role === 'admin' ? 'Administrateur' : 'Équipe'}</small>
          </span>
          <button type="button" className="arail__out" onClick={logout} aria-label="Se déconnecter" title="Se déconnecter">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </div>
    </nav>
  );
}

function Shell() {
  const { isAdmin } = useSession();
  const [open, setOpen] = useState(false);
  const { page } = useRoute();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [page]);
  useEffect(() => {
    document.documentElement.classList.toggle('adm-locked', open);
    return () => document.documentElement.classList.remove('adm-locked');
  }, [open]);
  const current = NAV.find((n) => n.to === page && (!n.admin || isAdmin));
  useEffect(() => { if (!current) go(''); }, [current]);
  const Page = current?.el || Dashboard;
  return (
    <div className="adm-shell">
      <aside className={`arail${open ? ' is-open' : ''}`}>
        <Rail page={current?.to ?? ''} onNavigate={() => setOpen(false)} />
      </aside>
      {open && <div className="arail-scrim" onClick={() => setOpen(false)} />}
      <header className="atop">
        <button type="button" className="atop__burger" onClick={() => setOpen(true)} aria-label="Ouvrir le menu" aria-expanded={open}>
          <Icon name="menu" size={22} />
        </button>
        <span className="atop__title">{current?.label || 'Admin'}</span>
        <img className="atop__logo" src={logoColor} alt="" width="600" height="253" />
      </header>
      <main className="amain" id="contenu">
        <Page />
      </main>
    </div>
  );
}

function Gate() {
  const s = useSession();
  if (s.loading) return <Boot />;
  if (!s.user || !s.staff) return <Login />;
  return <Shell />;
}

export default function AdminApp() {
  return (
    <div className="adm">
      <SessionProvider>
        <ToastProvider>
          <Gate />
        </ToastProvider>
      </SessionProvider>
    </div>
  );
}

/** Démarrage : si la base ne répond pas au bout de 12 s, on le dit au lieu de tourner sans fin. */
function Boot() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 12000); return () => clearTimeout(t); }, []);
  if (!slow) return <div className="adm-boot" aria-busy="true"><span className="adm-boot__mark" /></div>;
  return (
    <div className="adm-boot" role="alert">
      <div className="alogin__card">
        <h1 className="alogin__title">La base ne répond pas</h1>
        <p className="alogin__lead">Vérifiez la connexion internet, puis rechargez la page.</p>
        <button type="button" className="abtn abtn--ink" onClick={() => window.location.reload()}>Recharger</button>
      </div>
    </div>
  );
}
