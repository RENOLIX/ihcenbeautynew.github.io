import { useEffect, useState } from 'react';
import { saveSite, useDocument } from './data.js';
import { Btn, Field, PageHead, useToast } from './kit.jsx';
import { SkeletonRows } from './Dashboard.jsx';
import seed from '../seed.json';

const SOCIAL = [['instagram', 'Instagram', 'https://www.instagram.com/…'], ['facebook', 'Facebook', 'https://www.facebook.com/…'], ['tiktok', 'TikTok', 'https://www.tiktok.com/@…']];
/** 213542… → 0542… : c'est le format que l'on tape */
const local = (info) => ({ ...info, whatsapp: String(info.whatsapp || '').replace(/^213/, '0') });
/** 0542… ou +213542… → 213542… (format des liens WhatsApp) ; '' si le numéro n'est pas un mobile algérien */
const waNumber = (v) => { const d = String(v).replace(/\D/g, '').replace(/^00/, '').replace(/^213/, '').replace(/^0/, ''); return /^[5-7]\d{8}$/.test(d) ? `213${d}` : ''; };

export default function Settings() {
  const { data, loading } = useDocument('settings/site');
  const toast = useToast();
  const [f, setF] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  useEffect(() => { if (!loading && !dirty) setF(local({ ...seed.site, ...(data?.info || {}) })); }, [loading, data]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v })); setDirty(true); setErrors((x) => ({ ...x, [k]: '' })); };

  const save = async () => {
    const e = {};
    const out = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v || '').trim()]));
    if (out.whatsapp) { const n = waNumber(out.whatsapp); if (n) out.whatsapp = n; else e.whatsapp = 'Écrivez un numéro mobile algérien, par exemple 0542 85 73 33.'; }
    if (out.telephone.replace(/\D/g, '').length < 9) e.telephone = 'Écrivez le numéro affiché sur le site.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) e.email = 'Cette adresse e-mail n’est pas valide.';
    SOCIAL.forEach(([k]) => {
      if (out[k] && !/^https?:\/\//i.test(out[k])) out[k] = `https://${out[k]}`;
      out[k] = out[k].replace(/^http:/i, 'https:');
      if (out[k] && !/^https:\/\/[^\s/]+\.[^\s/]+(\/\S*)?$/.test(out[k])) e[k] = 'Collez le lien complet de la page.';
    });
    setErrors(e);
    if (Object.keys(e).length) { toast('Un champ est à corriger.', 'error'); return; }
    setSaving(true);
    try { await saveSite(out); setF(local(out)); setDirty(false); toast('Coordonnées enregistrées : le site est à jour.'); } catch { toast('Non enregistré. Vérifiez la connexion et réessayez.', 'error'); } finally { setSaving(false); }
  };

  return (
    <div className="apage">
      <PageHead title="Coordonnées" sub="Le téléphone, l’e-mail et les réseaux affichés sur toutes les pages du site.">
        <Btn icon="check" onClick={save} busy={saving} disabled={!dirty}>{dirty ? 'Enregistrer' : 'Enregistré'}</Btn>
      </PageHead>
      {!f ? <SkeletonRows n={5} /> : (
        <div className="aform aform--page">
          <section className="aform__block">
            <header className="aform__head"><h3>Contact</h3></header>
            <div className="agrid2">
              <Field label="Téléphone affiché" error={errors.telephone}>{(id) => <input id={id} className="ainput" type="tel" value={f.telephone} onChange={set('telephone')} />}</Field>
              <Field label="Numéro WhatsApp" optional error={errors.whatsapp} hint="Il doit avoir un compte WhatsApp. Vide = bouton WhatsApp masqué.">{(id) => <input id={id} className="ainput" type="tel" value={f.whatsapp} onChange={set('whatsapp')} />}</Field>
              <Field label="E-mail" error={errors.email} className="span2">{(id) => <input id={id} className="ainput" type="email" value={f.email} onChange={set('email')} />}</Field>
            </div>
          </section>
          <section className="aform__block">
            <header className="aform__head"><h3>Réseaux sociaux</h3><p>Un réseau sans lien n’apparaît pas sur le site.</p></header>
            <div className="agrid2">
              {SOCIAL.map(([k, label, ph]) => <Field key={k} label={label} optional error={errors[k]} className="span2">{(id) => <input id={id} className="ainput" type="url" value={f[k]} onChange={set(k)} placeholder={ph} />}</Field>)}
            </div>
          </section>
        </div>
      )}
      {dirty && <div className="asavebar"><span>Modifications non enregistrées</span><Btn icon="check" onClick={save} busy={saving}>Enregistrer</Btn></div>}
    </div>
  );
}
