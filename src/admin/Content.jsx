import { useEffect, useRef, useState } from 'react';
import { deletePhotos, saveContent, uploadPhoto, useDocument } from './data.js';
import { Btn, Field, PageHead, useToast } from './kit.jsx';
import { Icon } from './icons.jsx';
import { Photo } from './media.jsx';
import { useSession } from './session.jsx';
import { SkeletonRows } from './Dashboard.jsx';
import seed from '../seed.json';

/* Tous les textes et photos des pages du site. Seules les valeurs changées sont enregistrées (settings/content) ;
   le reste garde le texte d’origine. */
const PAGES = [['Accueil', ''], ['À propos', 'a-propos-2/'], ['Contact', 'contact-2/']];
const FIELDS = Object.entries(seed.content).map(([key, f]) => ({ key, ...f }));
const isPhoto = (f) => f.type === 'photo' || f.type === 'fond';

export default function Content() {
  const { data, loading } = useDocument('settings/content');
  const { me } = useSession();
  const toast = useToast();
  const [page, setPage] = useState('Accueil');
  const [values, setValues] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const input = useRef(null);
  const target = useRef('');
  const fresh = useRef([]);
  useEffect(() => { if (!loading && !dirty) setValues(data?.values || {}); }, [loading, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key, v) => { setValues((x) => ({ ...x, [key]: v })); setDirty(true); };
  const reset = (key) => { setValues((x) => { const n = { ...x }; delete n[key]; return n; }); setDirty(true); };
  const pick = async (file) => {
    const key = target.current;
    if (!file || !key) return;
    setUploading(key);
    try {
      const id = await uploadPhoto(file, me?.uid, { square: false, max: 1600 });
      fresh.current.push(id);
      set(key, id);
    } catch { toast('Photo non envoyée. Essayez une autre image.', 'error'); } finally { setUploading(''); }
  };
  const save = async () => {
    setSaving(true);
    const out = {};
    FIELDS.forEach((f) => { const v = values[f.key]; if (typeof v === 'string' && v.trim() !== f.def.trim() && (v.trim() || !isPhoto(f))) out[f.key] = v.trim(); });
    try {
      const before = Object.values(data?.values || {});
      await saveContent(out);
      const used = new Set(Object.values(out));
      deletePhotos([...before, ...fresh.current].filter((v) => String(v).startsWith('m:') && !used.has(v)));
      fresh.current = [];
      setValues(out);
      setDirty(false);
      toast('Enregistré : le site est à jour.');
    } catch { toast('Non enregistré. Vérifiez la connexion et réessayez.', 'error'); } finally { setSaving(false); }
  };

  const list = FIELDS.filter((f) => f.page === page);
  return (
    <div className="apage">
      <PageHead title="Textes et photos" sub="Le contenu des pages du site, dans l’ordre où il s’affiche.">
        <Btn icon="check" onClick={save} busy={saving} disabled={!dirty || Boolean(uploading)}>{dirty ? 'Enregistrer' : 'Enregistré'}</Btn>
      </PageHead>
      <div className="atabs" role="tablist" aria-label="Page">
        {PAGES.map(([p]) => <button key={p} type="button" role="tab" aria-selected={page === p} className={`atab${page === p ? ' is-on' : ''}`} onClick={() => setPage(p)}>{p}</button>)}
      </div>
      {!values ? <SkeletonRows n={6} /> : (
        <div className="apanel apanel--form acontent">
          {list.map((f) => {
            const v = values[f.key] ?? f.def;
            const changed = values[f.key] !== undefined && values[f.key] !== f.def;
            return (
              <div key={f.key} className="acontent__row">
                {isPhoto(f) ? (
                  <div className="afield">
                    <span className="afield__label">{f.label}</span>
                    <div className="acontent__photo">
                      <Photo src={v} alt="" />
                      <Btn variant="line" size="sm" icon="image" busy={uploading === f.key} disabled={Boolean(uploading)} onClick={() => { target.current = f.key; input.current?.click(); }}>Changer la photo</Btn>
                    </div>
                  </div>
                ) : (
                  <Field label={f.label}>
                    {(id) => (f.type === 'texte' || f.def.includes('\n')
                      ? <textarea id={id} className="ainput" rows={Math.min(12, Math.max(2, Math.ceil(f.def.length / 90) + (f.def.match(/\n/g) || []).length))} value={v} onChange={(e) => set(f.key, e.target.value)} />
                      : <input id={id} className="ainput" value={v} onChange={(e) => set(f.key, e.target.value)} />)}
                  </Field>
                )}
                {changed && <button type="button" className="alink" onClick={() => reset(f.key)}>Remettre {isPhoto(f) ? 'la photo' : 'le texte'} d’origine</button>}
              </div>
            );
          })}
        </div>
      )}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} />
      <p className="afield__hint acontent__hint"><Icon name="layers" size={15} /> Les photos des catégories de l’accueil se changent dans « Catégories », celles des produits dans « Produits ».</p>
      {dirty && <div className="asavebar"><span>Modifications non enregistrées</span><Btn icon="check" onClick={save} busy={saving} disabled={Boolean(uploading)}>Enregistrer</Btn></div>}
    </div>
  );
}
