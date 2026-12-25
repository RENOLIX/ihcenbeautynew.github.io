import { useMemo, useState } from 'react';
import { deleteCustomer, fmtDA, millis, statusLabel, useCollection } from './data.js';
import { ConfirmBtn, Empty, fmtDate, PageHead, SearchBox, Sheet, StatusPill, useToast } from './kit.jsx';
import { Icon } from './icons.jsx';
import { useSession } from './session.jsx';
import { setParam, useRoute } from './route.js';
import { SkeletonRows } from './Dashboard.jsx';
import { WILAYAS } from './site.js';

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const intl = (phone) => `213${String(phone).replace(/^0/, '')}`;
const wilayaName = (code) => WILAYAS.find((w) => w.code === Number(code))?.name || '';

/** Une cliente = un numéro de téléphone : ses commandes (avec ou sans compte) et son compte s'il existe. */
function merge(accounts, orders) {
  const byPhone = new Map();
  const get = (phone) => {
    if (!byPhone.has(phone)) byPhone.set(phone, { key: phone, phone, name: '', email: '', place: '', accounts: [], orders: [], last: 0 });
    return byPhone.get(phone);
  };
  const uidPhone = new Map(accounts.map((a) => [a.id, a.phone]));
  orders.forEach((o) => {
    const phone = (o.uid && uidPhone.get(o.uid)) || o.customer?.phone;
    if (!phone) return;
    const c = get(phone);
    c.orders.push(o);
    if (o.ms >= c.last) {
      c.last = o.ms;
      c.name = o.customer.fullName;
      c.email = o.customer.email || c.email;
      c.place = [o.shipping?.commune, o.shipping?.wilaya].filter(Boolean).join(', ');
    }
  });
  accounts.forEach((a) => {
    const c = get(a.phone);
    c.accounts.push(a);
    c.name = a.name || c.name;
    c.email = a.email || c.email;
    if (a.wilaya) c.place = [a.commune, wilayaName(a.wilaya)].filter(Boolean).join(', ');
    c.last = Math.max(c.last, millis(a.createdAt));
  });
  return [...byPhone.values()].map((c) => ({
    ...c, spent: c.orders.filter((o) => o.status === 'livrée').reduce((s, o) => s + (o.total || 0), 0),
  })).sort((a, b) => b.last - a.last);
}

export default function Customers() {
  const accounts = useCollection('customers');
  const orders = useCollection('orders');
  const { params } = useRoute();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('all');
  const loading = accounts.loading || orders.loading;
  const all = useMemo(() => merge(accounts.items, orders.items.map((o) => ({ ...o, ms: millis(o.createdAt) }))), [accounts.items, orders.items]);
  const withAccount = all.filter((c) => c.accounts.length);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = (tab === 'account' ? withAccount : all).filter((c) => words.every((w) => norm(`${c.name} ${c.phone} ${c.email} ${c.place}`).includes(w)));
  const open = all.find((c) => c.key === params.get('c'));

  return (
    <div className="apage">
      <PageHead title="Clientes" sub={loading ? 'Chargement…' : `${all.length} cliente${all.length > 1 ? 's' : ''} · ${withAccount.length} avec un compte sur le site`} />
      <div className="atabs" role="tablist" aria-label="Clientes">
        {[['all', 'Toutes', all.length], ['account', 'Avec un compte', withAccount.length]].map(([id, label, n]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`atab${tab === id ? ' is-on' : ''}`} onClick={() => setTab(id)}>{label}<span className="num">{n}</span></button>
        ))}
      </div>
      <div className="afilters"><SearchBox value={q} onChange={setQ} placeholder="Nom, téléphone, e-mail, commune…" /></div>
      {accounts.error || orders.error ? <Empty icon="alert" title="Impossible de lire les clientes">Vérifiez la connexion internet, puis rechargez la page.</Empty>
        : loading ? <SkeletonRows n={6} /> : list.length === 0 ? (
          <Empty icon="user" title={q ? 'Aucune cliente trouvée' : 'Pas encore de cliente'}>{q ? 'Vérifiez l’orthographe ou cherchez par téléphone.' : 'Les clientes apparaissent ici dès leur inscription ou leur première commande.'}</Empty>
        ) : (
          <div className="apanel">
            <ul className="arows">
              {list.map((c) => (
                <li key={c.key}>
                  <button type="button" className="arow arow--btn" onClick={() => setParam('c', c.key)}>
                    <span className="arow__main">
                      <b>{c.name || 'Sans nom'}</b>
                      <small><span className="num">{c.phone}</span>{c.place ? ` · ${c.place}` : ''}</small>
                    </span>
                    <span className="arow__side">
                      {c.accounts.length > 0 && <span className="apill apill--slate">Compte</span>}
                      <span className="num">{c.orders.length} commande{c.orders.length > 1 ? 's' : ''}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      {open && <CustomerSheet c={open} onClose={() => setParam('c', null)} />}
    </div>
  );
}

function CustomerSheet({ c, onClose }) {
  const { isAdmin } = useSession();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const account = c.accounts[0];
  const remove = async () => {
    setBusy(true);
    try { await Promise.all(c.accounts.map((a) => deleteCustomer(a.id))); toast('Fiche supprimée.'); onClose(); } catch { toast('Suppression impossible. Réessayez.', 'error'); setBusy(false); }
  };
  return (
    <Sheet open onClose={onClose} title={c.name || 'Sans nom'} sub={account ? `Compte créé le ${fmtDate(millis(account.createdAt), false)}` : 'Commande sans compte'}
      footer={isAdmin && account ? <ConfirmBtn onConfirm={remove} busy={busy} confirmLabel="Oui, supprimer la fiche">Supprimer la fiche</ConfirmBtn> : null}>
      <div className="aorder">
        <section className="aorder__block">
          <h3>Contact</h3>
          <p className="num">{c.phone}</p>
          {c.email && <p>{c.email}</p>}
          {(account?.address || c.place) && <p>{[account?.address, c.place].filter(Boolean).join(', ')}</p>}
          <div className="aorder__acts">
            <a className="abtn abtn--ink abtn--sm" href={`tel:${c.phone}`}><Icon name="phone" size={16} /> Appeler</a>
            <a className="abtn abtn--line abtn--sm" href={`https://wa.me/${intl(c.phone)}`} target="_blank" rel="noreferrer"><Icon name="message" size={16} /> WhatsApp</a>
          </div>
        </section>
        <section className="aorder__block">
          <h3>Commandes</h3>
          {c.orders.length === 0 ? <p className="afield__hint">Aucune commande pour le moment.</p> : (
            <>
              <p>{c.orders.length} commande{c.orders.length > 1 ? 's' : ''} · {fmtDA(c.spent)} encaissés</p>
              <ul className="arows arows--in">
                {[...c.orders].sort((a, b) => b.ms - a.ms).map((o) => (
                  <li key={o.id}>
                    <a className="arow" href={`#/commandes?o=${encodeURIComponent(o.id)}`}>
                      <span className="arow__main"><b className="num">{o.number}</b><small>{fmtDate(o.ms)}</small></span>
                      <span className="arow__side"><span className="num">{fmtDA(o.total)}</span><StatusPill status={o.status}>{statusLabel(o.status)}</StatusPill></span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        {isAdmin && account && <p className="afield__hint">Supprimer la fiche retire ses coordonnées ; ses commandes restent. Pour bloquer aussi sa connexion, supprimez son e-mail dans Firebase › Authentication.</p>}
      </div>
    </Sheet>
  );
}
