import { useMemo, useState } from 'react';
import { deleteMessage, deleteSubscriber, millis, setMessageState, useCollection } from './data.js';
import { Btn, ConfirmBtn, Empty, fmtDate, PageHead, useToast } from './kit.jsx';
import { Icon } from './icons.jsx';
import { SkeletonRows } from './Dashboard.jsx';

const intl = (phone) => `213${String(phone).replace(/^0/, '')}`;

export default function Messages() {
  const toast = useToast();
  const messages = useCollection('messages');
  const news = useCollection('newsletter');
  const [tab, setTab] = useState('nouveau');
  const [busy, setBusy] = useState('');
  const sorted = useMemo(() => messages.items.map((m) => ({ ...m, ms: millis(m.createdAt) })).sort((a, b) => b.ms - a.ms), [messages.items]);
  const mails = useMemo(() => news.items.map((m) => ({ ...m, ms: millis(m.createdAt) })).sort((a, b) => b.ms - a.ms), [news.items]);
  const groups = { nouveau: sorted.filter((m) => m.state === 'nouveau'), traite: sorted.filter((m) => m.state !== 'nouveau') };
  const run = async (key, job, ok) => {
    setBusy(key);
    try { await job(); toast(ok); } catch { toast('Action impossible. Vérifiez la connexion et réessayez.', 'error'); } finally { setBusy(''); }
  };
  const copyAll = async () => {
    try { await navigator.clipboard.writeText(mails.map((m) => m.email).join(', ')); toast(`${mails.length} adresse${mails.length > 1 ? 's' : ''} copiée${mails.length > 1 ? 's' : ''}.`); } catch { toast('Copie refusée par le navigateur.', 'error'); }
  };
  const state = tab === 'newsletter' ? news : messages;
  const list = groups[tab] || [];

  return (
    <div className="apage">
      <PageHead title="Messages" sub="Le formulaire de contact du site et les inscriptions à la newsletter.">
        {tab === 'newsletter' && <Btn variant="line" icon="copy" onClick={copyAll} disabled={!mails.length}>Copier les adresses</Btn>}
      </PageHead>
      <div className="atabs" role="tablist" aria-label="Messages">
        {[['nouveau', 'À lire', groups.nouveau.length], ['traite', 'Traités', groups.traite.length], ['newsletter', 'Newsletter', mails.length]].map(([id, label, n]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`atab${tab === id ? ' is-on' : ''}`} onClick={() => setTab(id)}>{label}<span className="num">{n}</span></button>
        ))}
      </div>
      {state.error ? <Empty icon="alert" title="Impossible de lire les messages">Vérifiez la connexion internet, puis rechargez la page.</Empty>
        : state.loading ? <SkeletonRows n={4} /> : tab === 'newsletter' ? (mails.length === 0
          ? <Empty icon="message" title="Aucune inscription">Les adresses laissées en bas du site apparaissent ici.</Empty>
          : (
            <div className="apanel"><ul className="arows">
              {mails.map((m) => (
                <li key={m.id} className="arow">
                  <span className="arow__main"><b>{m.email}</b><small>{fmtDate(m.ms, false)}</small></span>
                  <ConfirmBtn size="sm" busy={busy === m.id} confirmLabel="Oui, retirer" onConfirm={() => run(m.id, () => deleteSubscriber(m.id), 'Adresse retirée.')}>Retirer</ConfirmBtn>
                </li>
              ))}
            </ul></div>
          )) : list.length === 0
          ? <Empty icon="message" title={tab === 'nouveau' ? 'Aucun message à lire' : 'Aucun message traité'}>Les messages envoyés depuis la page Contact arrivent ici en direct.</Empty>
          : (
            <ul className="acarts">
              {list.map((m) => (
                <li key={m.id} className="acart">
                  <div className="acart__head">
                    <div><p className="acart__name">{m.name || 'Sans nom'} <span className="num">{m.phone}</span></p><p className="acart__meta">{[m.email, m.wilaya].filter(Boolean).join(' · ')}</p></div>
                    <div className="acart__when"><small>{fmtDate(m.ms)}</small></div>
                  </div>
                  {m.text && <p className="amsg">{m.text}</p>}
                  <div className="aorder__acts">
                    {m.phone && <a className="abtn abtn--ink abtn--sm" href={`tel:${m.phone}`}><Icon name="phone" size={16} /> Appeler</a>}
                    {m.phone && <a className="abtn abtn--line abtn--sm" href={`https://wa.me/${intl(m.phone)}`} target="_blank" rel="noreferrer"><Icon name="message" size={16} /> WhatsApp</a>}
                    {m.email && <a className="abtn abtn--line abtn--sm" href={`mailto:${m.email}`}>Répondre par e-mail</a>}
                    {m.state === 'nouveau'
                      ? <Btn variant="ghost" size="sm" icon="check" busy={busy === m.id} onClick={() => run(m.id, () => setMessageState(m.id, 'traite'), 'Message marqué comme traité.')}>Traité</Btn>
                      : <Btn variant="ghost" size="sm" busy={busy === m.id} onClick={() => run(m.id, () => setMessageState(m.id, 'nouveau'), 'Message remis à lire.')}>Remettre à lire</Btn>}
                    <span className="asheet__spacer" />
                    <ConfirmBtn size="sm" busy={busy === `${m.id}x`} confirmLabel="Oui, supprimer" onConfirm={() => run(`${m.id}x`, () => deleteMessage(m.id), 'Message supprimé.')}>Supprimer</ConfirmBtn>
                  </div>
                </li>
              ))}
            </ul>
          )}
    </div>
  );
}
