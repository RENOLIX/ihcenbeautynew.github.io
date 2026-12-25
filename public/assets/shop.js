/* Boutique ihcen beauty : catalogue, panier, livraison par wilaya, commande, recherche, compte.
   Les données viennent de l’admin (Firebase). Si la base ne répond pas, le site garde les données de départ
   (shop-data.js) et la commande part par WhatsApp. */
(function () {
  'use strict';
  var S = window.IB_SHOP, BASE = window.IB_BASE, KEY = 'ihcen_panier', KEYW = 'ihcen_livraison', KEYD = 'ihcen_boutique', KEYU = 'ihcen_compte';
  if (!S || !BASE) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var TRASH = '<svg class="ct-icon" width="10px" height="10px" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6,0l0,1.2H1.2v2.4h21.6V1.2h-8.4l0-1.2H9.6z M2.8,6l1.8,15.9C4.8,23.1,5.9,24,7.1,24h9.9c1.2,0,2.2-0.9,2.4-2.1L21.2,6H2.8z"></path></svg>';
  var VIDE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { var p = (Math.round(n * 100) / 100).toFixed(2).split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1]; }
  function money(n) { return '<span class="woocommerce-Price-amount amount"><bdi><span class="woocommerce-Price-currencySymbol">د.ج</span>&nbsp;' + num(n) + '</bdi></span>'; }
  function plain(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function slugB(s) { return plain(s).replace(/[^a-z0-9]+/g, ''); }

  /* ---------- stockage ---------- */
  var mem = {};
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return mem[k] || null; } }
  function write(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navigation privée */ } }

  /* ---------- données : départ, puis admin ---------- */
  var P = [], byId = {}, TREE = [], RATES = {}, SITE = {}, CONTENT = {}, live = false;
  function load(d) {
    var items = d.items || S.base.items;
    P = Object.keys(items).map(function (id) {
      var x = items[id]; if (typeof x === 'string') { try { x = JSON.parse(x); } catch (e) { return null; } }
      return {
        id: id, name: x.n || '', brand: x.b || '', price: +x.p || 0, old: +x.o > +x.p ? +x.o : 0, vol: x.vol || '', cats: x.c || [], img: x.i || [], pack: x.pk || null,
        opts: (x.v || []).map(function (v) { return { label: v[0], price: +v[1] || 0, stock: v[2] == null ? null : +v[2] }; }),
        stock: x.st == null ? null : +x.st, nw: !!x.nw, best: !!x.bs, rank: +x.r || 0, date: +x.d || 0, edited: !!x.e, on: x.a !== 0
      };
    }).filter(function (p) { return p && p.on && p.name; }).sort(function (a, b) { return a.rank - b.rank; });
    byId = {}; P.forEach(function (p) { byId[p.id] = p; });
    TREE = d.tree || S.base.tree; RATES = d.rates || S.base.rates; SITE = Object.assign({}, S.base.site, d.site || {}); CONTENT = d.content || {};
  }
  function sig(p) { return p ? JSON.stringify([p.name, p.brand, p.price, p.old, p.vol, p.img, p.opts, p.stock, p.pack, p.edited]) : ''; }
  load(S.base); var DEPART = {}; P.forEach(function (p) { DEPART[p.id] = sig(p); });
  function same(p) { return DEPART[p.id] && DEPART[p.id] === sig(p); }
  var cache = read(KEYD); if (cache && cache.data) load(cache.data);

  function max(p, v) { var o = p.opts.length ? p.opts.filter(function (x) { return x.label === v; })[0] : p; return !o ? 0 : o.stock == null ? 99 : Math.max(0, Math.min(99, o.stock)); }
  function dispo(p) { return p.opts.length ? p.opts.some(function (o) { return o.stock == null || o.stock > 0; }) : p.stock == null || p.stock > 0; }
  function prix(p, v) { var o = p.opts.filter(function (x) { return x.label === v; })[0]; return o ? o.price : p.price; }
  function url(p) { return BASE + (S.pages[p.id] || 'produit/?id=' + encodeURIComponent(p.id)); }
  function catUrl(s) { return BASE + (S.pagesCategorie.indexOf(s) >= 0 ? 'product-category/' + s + '/' : 'boutique/?categorie=' + encodeURIComponent(s)); }
  function flat(t) { return (t || []).reduce(function (l, c) { return l.concat([c], flat(c.children)); }, []); }
  function catName(s) { var c = flat(TREE).filter(function (x) { return x.slug === s; })[0]; return c ? c.label : ''; }

  /* ---------- photos : fichiers du site, ou photos envoyées depuis l’admin (« m:… ») ---------- */
  var photos = {};
  function src(i, small) { return !i ? VIDE : i.indexOf('m:') === 0 ? VIDE : BASE + ((small && S.vignettes[i]) || i); }
  function img(i, alt, small, attrs) { return '<img src="' + esc(src(i, small)) + '"' + (i && i.indexOf('m:') === 0 ? ' data-ib-m="' + esc(i) + (small ? '|s' : '') + '"' : '') + ' alt="' + esc(alt) + '" ' + (attrs || 'width="300" height="300" loading="lazy" decoding="async" style="aspect-ratio:1/1"') + '>'; }
  function photo(id, small) {
    var k = id.slice(2) + (small ? '-s' : '');
    if (photos[k]) return photos[k];
    var u = BASE + '__photo/' + k;
    var stored = window.caches ? caches.open('ihcen-photos').then(function (c) { return c.match(u).then(function (r) { return r ? r.text() : null; }); }).catch(function () { return null; }) : Promise.resolve(null);
    photos[k] = stored.then(function (t) {
      if (t) return t;
      return cloud().then(function (c) { return c.getMedia(k).then(function (d) { return d || (small ? c.getMedia(id.slice(2)) : null); }); }).then(function (d) {
        if (d && window.caches) caches.open('ihcen-photos').then(function (c) { return c.put(u, new Response(d)); }).catch(function () { });
        return d;
      });
    }).catch(function () { delete photos[k]; return null; });
    return photos[k];
  }
  function hydrate(root) {
    $$('[data-ib-m]', root).forEach(function (e) {
      var a = e.getAttribute('data-ib-m').split('|'); e.removeAttribute('data-ib-m');
      photo(a[0], a[1] === 's').then(function (d) { if (!d) return; if (e.tagName === 'IMG') e.src = d; else e.style.backgroundImage = 'url("' + d + '")'; });
    });
  }
  function setPhoto(e, i, fond) {
    var m = i.indexOf('m:') === 0;
    if (fond) { if (m) { e.setAttribute('data-ib-m', i); } else e.style.backgroundImage = 'url("' + BASE + encodeURI(i) + '")'; }
    else { ['srcset', 'sizes', 'data-src', 'data-srcset'].forEach(function (a) { e.removeAttribute(a); }); if (m) { e.src = VIDE; e.setAttribute('data-ib-m', i); } else e.src = BASE + i; }
  }

  /* ---------- liaison Firebase (module chargé à la demande) ---------- */
  var mod, acc;
  function cloud() { return mod || (mod = import(BASE + 'assets/cloud.js').then(function (m) { if (!m.configured) throw new Error('non-relie'); return m; })); }
  function account() { return acc || (acc = cloud().then(function () { return import(BASE + 'assets/account.js'); })); }
  function hasAccount() { return !!read(KEYU); }
  function refresh(force) {
    var c = read(KEYD); if (!force && c && Date.now() - c.at < 30000) { live = true; return Promise.resolve(); }
    return cloud().then(function (m) { return m.fetchShop(); }).then(function (d) {
      if (!d.items) return; live = true;
      var before = JSON.stringify(c && c.data), now = JSON.stringify(d);
      write(KEYD, { at: Date.now(), data: d });
      if (before !== now) { load(d); all(); }
    }).catch(function () { /* base injoignable : on garde ce qui est affiché */ });
  }

  /* ---------- panier ---------- */
  function qtyOf(v) { var n = parseInt(v, 10); return n > 0 ? Math.min(n, 99) : 0; }
  function cart() {
    var c = read(KEY); if (!Array.isArray(c)) return [];
    return c.map(function (l) { return l && { id: String(l.id), v: l.v || '', q: qtyOf(l.q) }; }).filter(function (l) { return l && l.q && byId[l.id] && (!byId[l.id].opts.length || l.v) && max(byId[l.id], l.v); })
      .map(function (l) { l.q = Math.min(l.q, max(byId[l.id], l.v)); return l; });
  }
  function key(l) { return l.id + '|' + (l.v || ''); }
  function save(c) { write(KEY, c); render(); }
  function add(id, q, v) { id = String(id); v = v || ''; var c = cart(), l = c.filter(function (x) { return key(x) === id + '|' + v; })[0]; if (l) l.q = Math.min(max(byId[id], v), l.q + q); else c.push({ id: id, v: v, q: q }); save(c); }
  function setQty(k, q) { var n = qtyOf(q); save(cart().map(function (l) { return key(l) === k ? { id: l.id, v: l.v, q: Math.min(n, max(byId[l.id], l.v)) } : l; }).filter(function (l) { return l.q > 0; })); }
  function count(c) { return c.reduce(function (s, l) { return s + l.q; }, 0); }
  function unit(l) { return prix(byId[l.id], l.v); }
  function subtotal(c) { return c.reduce(function (s, l) { return s + l.q * unit(l); }, 0); }
  function title(l) { return byId[l.id].name + (l.v ? ' (' + l.v + ')' : ''); }
  var MODES = { domicile: 'Livraison à Domicile / التوصيل إلى المنزل', bureau: 'Livraison Bureau / المكتب' };
  function code(w) { return String(+String(w || '').replace(/\D/g, '') || ''); }
  function modesOf(w) { var r = RATES[code(w)] || {}; return ['domicile', 'bureau'].filter(function (m) { return r[m] != null && r[m] !== ''; }); }
  function ship() { var s = read(KEYW) || {}, w = S.wilayas[code(s.w)] ? code(s.w) : S.wilayaParDefaut, l = modesOf(w); return { w: w, m: l.indexOf(s.m) >= 0 ? s.m : l[0] || '' }; }
  function setShip(o) { var s = read(KEYW) || {}; write(KEYW, { w: code(o.w) || code(s.w) || S.wilayaParDefaut, m: o.m || s.m || 'domicile' }); render(); }
  function fee(w, m) { var r = RATES[code(w)]; return r && m ? +r[m] || 0 : 0; }
  function feeHtml(n) { return n ? money(n) : 'offerte'; }

  /* ---------- affichage du panier ---------- */
  function header(c) {
    var n = count(c), t = subtotal(c);
    $$('.ct-dynamic-count-cart').forEach(function (e) { e.setAttribute('data-count', n); e.textContent = n; });
    $$('.ct-header-cart .ct-label .ct-amount').forEach(function (e) { e.innerHTML = money(t); });
    $$('.ct-header-cart .ct-cart-content').forEach(function (e) {
      e.setAttribute('data-count', n);
      e.innerHTML = !n ? '' : '<ul class="woocommerce-mini-cart cart_list product_list_widget">' + c.map(function (l) {
        var p = byId[l.id], u = esc(url(p));
        return '<li class="woocommerce-mini-cart-item mini_cart_item"><a role="button" href="#" class="remove" data-ib-remove="' + esc(key(l)) + '" aria-label="Retirer ' + esc(title(l)) + ' du panier">' + TRASH + '</a><a class="ct-media-container" href="' + u + '">' + img(p.img[0], '', true) + '</a><div class="product-data"><a href="' + u + '" class="product-title">' + esc(title(l)) + '</a><span class="quantity">' + l.q + ' &times; ' + money(unit(l)) + '</span></div></li>';
      }).join('') + '</ul><p class="woocommerce-mini-cart__total total"><strong>Sous-total :</strong> ' + money(t) + '</p><p class="woocommerce-mini-cart__buttons buttons"><a href="' + BASE + 'panier/" class="button wc-forward">Voir le panier</a><a href="' + BASE + 'verifier/" class="button checkout wc-forward">Commander</a></p>';
      hydrate(e);
    });
  }
  function qtyBox(l) { return '<div class="quantity" data-type="type-2" data-ib-qty="' + esc(key(l)) + '"><span class="ct-increase"></span><span class="ct-decrease"></span><input type="number" class="input-text qty text" value="' + l.q + '" aria-label="Quantité de ' + esc(title(l)) + '" min="0" max="' + max(byId[l.id], l.v) + '" step="1" inputmode="numeric" autocomplete="off"></div>'; }
  function wilayaOptions(sel) { return Object.keys(S.wilayas).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(S.wilayas[k]) + '</option>'; }).join(''); }
  function methods(w, m) {
    if (!code(w)) return '<li>Choisissez votre wilaya pour voir les frais de livraison.</li>';
    var l = modesOf(w); if (!l.length) return '<li>Livraison indisponible dans cette wilaya pour le moment. Contactez-nous.</li>';
    var d = RATES[code(w)].delay;
    return l.map(function (k) { return '<li><input type="radio" name="shipping_method" id="ib_' + k + '" value="' + k + '" class="shipping_method"' + (k === m ? ' checked' : '') + '><label for="ib_' + k + '">' + MODES[k] + ': ' + feeHtml(fee(w, k)) + (d ? ' <small>(' + esc(d) + ')</small>' : '') + '</label></li>'; }).join('');
  }
  var EMPTY = '<div class="wc-empty-cart-message"><div class="cart-empty woocommerce-info" role="status">Votre panier est actuellement vide.</div></div><p class="return-to-shop"><a class="button wc-backward" href="' + BASE + 'boutique/">Retour à la boutique</a></p>';
  var cartRoot = $('#ib-cart'), cartHtml = cartRoot && cartRoot.innerHTML;
  function cartPage(c) {
    if (!cartRoot) return;
    cartRoot.removeAttribute('data-ib-loading');
    if (!c.length) { cartRoot.innerHTML = EMPTY; return; }
    if (!$('.woocommerce-cart-form', cartRoot)) cartRoot.innerHTML = cartHtml;
    var a = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-ib-qty]'), focus = a ? a.getAttribute('data-ib-qty') : null;
    var s = ship(), t = subtotal(c);
    $('.woocommerce-cart-form tbody', cartRoot).innerHTML = c.map(function (l) {
      var p = byId[l.id], u = esc(url(p)), rm = '<a role="button" href="#" class="remove" data-ib-remove="' + esc(key(l)) + '" aria-label="Retirer ' + esc(title(l)) + ' du panier">' + TRASH + '</a>';
      return '<tr class="woocommerce-cart-form__cart-item cart_item"><td class="product-thumbnail"><a class="ct-media-container" href="' + u + '">' + img(p.img[0], '', true) + '</a></td><td class="product-name" data-title="Produit"><a href="' + u + '">' + esc(title(l)) + '</a><p class="price ct-hidden-sm ct-hidden-md" data-title="Prix">' + money(unit(l)) + '</p><div class="product-mobile-actions ct-hidden-lg product-remove">' + qtyBox(l) + '<span class="ct-product-multiply-symbol">×</span> ' + money(unit(l)) + ' ' + rm + '</div></td><td class="product-quantity" data-title="Quantité">' + qtyBox(l) + '</td><td class="product-subtotal" data-title="Sous-total">' + money(unit(l) * l.q) + '</td><td class="product-remove" data-title="Supprimer cet article">' + rm + '</td></tr>';
    }).join('');
    hydrate(cartRoot);
    $('.cart-subtotal td', cartRoot).innerHTML = money(t);
    var ul = $('#shipping_method', cartRoot); ul.innerHTML = methods(s.w, s.m);
    if (!$('#ib_wilaya', cartRoot)) ul.insertAdjacentHTML('beforebegin', '<p class="ib-wilaya"><label for="ib_wilaya">Votre wilaya</label><select id="ib_wilaya">' + wilayaOptions(s.w) + '</select></p>');
    $('#ib_wilaya', cartRoot).value = s.w;
    $('.order-total td', cartRoot).innerHTML = '<strong>' + money(t + fee(s.w, s.m)) + '</strong>';
    if (focus) { var f = $$('[data-ib-qty] input', cartRoot).filter(function (e) { return e.offsetParent && e.parentNode.getAttribute('data-ib-qty') === focus; })[0]; if (f) f.focus(); }
  }

  /* ---------- commande ---------- */
  var form = $('#ib-checkout'), sent = false, sending = false, COMMUNES = null;
  var other = function () { var b = $('#ship-to-different-address-checkbox'); return !!(b && b.checked); };
  function side() { return other() ? 'shipping' : 'billing'; }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
  function checkoutState() { return code(val(side() + '_state')); }
  function communes(p, keep) {
    var sel = $('#' + p + '_city'), w = code(val(p + '_state')); if (!sel || sel.tagName !== 'SELECT') return;
    if (!w) { sel.disabled = true; sel.innerHTML = '<option value="">Choisissez d’abord votre wilaya</option>'; return; }
    if (!COMMUNES) return;
    var l = COMMUNES[w] || [], v = keep || sel.value;
    sel.innerHTML = '<option value="">Choisissez votre commune</option>' + l.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); sel.disabled = false;
  }
  function checkoutPage(c) {
    if (!form || sent) return;
    form.removeAttribute('data-ib-loading');
    var box = $('#ib-empty');
    if (!c.length) { form.hidden = true; if (!box) form.insertAdjacentHTML('beforebegin', '<div id="ib-empty">' + EMPTY + '</div>'); return; }
    form.hidden = false; if (box) box.remove();
    var w = checkoutState(), l = modesOf(w), s = ship(), m = l.indexOf(s.m) >= 0 ? s.m : l[0] || '', t = subtotal(c);
    $('.woocommerce-checkout-review-order-table tbody', form).innerHTML = c.map(function (x) { return '<tr class="cart_item"><td class="product-name">' + esc(title(x)) + '&nbsp; <strong class="product-quantity">&times;&nbsp;' + x.q + '</strong></td><td class="product-total">' + money(unit(x) * x.q) + '</td></tr>'; }).join('');
    $('.cart-subtotal td', form).innerHTML = money(t);
    $('#shipping_method', form).innerHTML = methods(w, m);
    $('.order-total td', form).innerHTML = '<strong>' + money(t + fee(w, m)) + '</strong>';
  }
  function notice(where, items) {
    var old = $('.ib-notice'); if (old) old.remove();
    where.insertAdjacentHTML('afterbegin', '<div class="ib-notice woocommerce-NoticeGroup"><ul class="woocommerce-error" role="alert" tabindex="-1">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>');
    var n = $('.ib-notice ul'); n.focus({ preventScroll: true }); window.scrollTo({ top: n.getBoundingClientRect().top + window.pageYOffset - 140, behavior: 'smooth' });
  }
  function tel(v) { var d = String(v || '').replace(/[^\d+]/g, '').replace(/^(\+|00)?213\(?0?\)?/, '0'); return /^0[5-7]\d{8}$/.test(d) ? d : ''; }
  function mailOk(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function validate(f) {
    var err = [], bureau = ship().m === 'bureau' && modesOf(checkoutState()).indexOf('bureau') >= 0;
    $$('.validate-required,.validate-email', f).forEach(function (row) {
      var i = $('input:not([type=hidden]),select,textarea', row); if (!i) return;
      if (row.closest('.shipping_address') && !other()) return;
      if (other() && /^billing_(state|city|address_1)$/.test(i.id)) { row.classList.remove('woocommerce-invalid'); return; }
      var v = i.value.trim(), lab = ($('label', row).textContent || '').replace(/\*|\(facultatif\)/g, '').trim(), sh = row.closest('.shipping_address') ? ' (livraison)' : '', bad = '';
      if (!v && !row.classList.contains('validate-required')) bad = '';
      else if (!v) { if (!(bureau && /_address_1$/.test(i.id))) bad = '<strong>' + esc(lab) + sh + '</strong> est un champ requis.'; }
      else if (row.classList.contains('validate-phone') && !tel(v)) bad = '<strong>' + esc(lab) + '</strong> : écrivez un numéro mobile algérien à 10 chiffres (05, 06 ou 07).';
      else if (row.classList.contains('validate-email') && !mailOk(v)) bad = '<strong>' + esc(lab) + '</strong> n’est pas valide.';
      row.classList.toggle('woocommerce-invalid', !!bad); i.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) err.push(bad);
    });
    if (checkoutState() && !modesOf(checkoutState()).length) err.push('La livraison n’est pas disponible dans cette wilaya pour le moment.');
    return err;
  }
  function wa(t) { return 'https://wa.me/' + String(SITE.whatsapp || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(t); }
  function mailLink(sub, t) { return 'mailto:' + SITE.email + '?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(t.replace(/\n/g, '\r\n')); }
  function telHref() { return 'tel:' + String(SITE.telephone || '').replace(/[^\d+]/g, '').replace(/^0/, '+213'); }
  function links(sub, text, label) { return '<p class="ib-sent-actions">' + (SITE.whatsapp ? '<a class="button ib-wa" target="_blank" rel="noopener" href="' + esc(wa(text)) + '">' + (label || 'Envoyer sur WhatsApp') + '</a>' : '') + (SITE.email && !label ? '<a class="button ib-mail" href="' + esc(mailLink(sub, text)) + '">Envoyer par e-mail</a>' : '') + (SITE.telephone ? '<a class="button ib-tel-b" href="' + telHref() + '">Appeler le ' + esc(SITE.telephone) + '</a>' : '') + '</p>'; }
  function sendPanel(t, intro, sub, text) { return '<div class="ib-sent" role="status" tabindex="-1"><h2>' + t + '</h2><p>' + intro + '</p>' + links(sub, text) + '<details><summary>Voir le message</summary><pre>' + esc(text) + '</pre></details></div>'; }
  function reveal(el) { el.focus({ preventScroll: true }); window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - 140, behavior: 'smooth' }); }
  function numero() { var d = new Date(), z = function (n) { return ('0' + n).slice(-2); }; return 'IHB-' + String(d.getFullYear()).slice(2) + z(d.getMonth() + 1) + z(d.getDate()) + '-' + Math.floor(1000 + Math.random() * 9000); }
  function lang() { var m = /googtrans=\/[^/]+\/([\w-]+)/.exec(document.cookie); return (m && m[1] === 'ar') || document.documentElement.lang === 'ar' ? 'ar' : 'fr'; }
  function order(c) {
    var w = checkoutState(), l = modesOf(w), s = ship(), m = l.indexOf(s.m) >= 0 ? s.m : l[0], f = fee(w, m), t = subtotal(c), p = side();
    var o = {
      number: numero(), status: 'nouvelle', stockApplied: false, uid: null, lang: lang(),
      customer: { fullName: (val('billing_first_name') + ' ' + val('billing_last_name')).trim().slice(0, 120), phone: tel(val('billing_phone')), email: val('billing_email').slice(0, 120) },
      shipping: { wilayaCode: +w, wilaya: S.wilayas[w].split(' - ')[0].trim(), commune: val(p + '_city'), address: val(p + '_address_1').slice(0, 200), mode: m, fee: f },
      items: c.map(function (x) {
        var b = byId[x.id], k = b.opts.map(function (q) { return q.label; }).indexOf(x.v);
        return { productId: b.id, name: b.name, brand: b.brand, volume: b.vol, option: x.v || null, optionIndex: k >= 0 ? k : null, qty: x.q, unitPrice: unit(x), lineTotal: unit(x) * x.q, image: b.img[0] || '' };
      }),
      subtotal: t, total: t + f, note: val('order_comments').slice(0, 1000) || null
    };
    if (other()) o.shipping.fullName = (val('shipping_first_name') + ' ' + val('shipping_last_name')).trim().slice(0, 120);
    return o;
  }
  function orderText(o) {
    var s = o.shipping;
    return ['*Commande ihcen beauty ' + o.number + '*', ''].concat(o.items.map(function (i) { return '• ' + i.name + (i.option ? ' (' + i.option + ')' : '') + ' × ' + i.qty + ' : ' + num(i.lineTotal) + ' DA'; }), ['',
      'Sous-total : ' + num(o.subtotal) + ' DA', (s.mode === 'bureau' ? 'Livraison Bureau' : 'Livraison à Domicile') + ' : ' + (s.fee ? num(s.fee) + ' DA' : 'offerte'), '*Total : ' + num(o.total) + ' DA*', 'Paiement à la livraison', '',
      'Nom : ' + o.customer.fullName, 'Téléphone : ' + o.customer.phone], o.customer.email ? ['E-mail : ' + o.customer.email] : [], s.fullName ? ['Livrer à : ' + s.fullName] : [],
      ['Adresse : ' + [s.address, s.commune, s.wilaya].filter(Boolean).join(', ')], o.note ? ['Note : ' + o.note] : []).join('\n');
  }
  function finish(html) {
    sent = true; var o = $('.ib-notice'); if (o) o.remove();
    form.insertAdjacentHTML('beforebegin', html); form.hidden = true; save([]); reveal($('.ib-sent'));
  }
  function timeout(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('delai')); }, ms); })]); }
  function placeOrder() {
    var c = cart(); if (!c.length) return render(); if (sending) return;
    var err = validate(form); if (err.length) return notice(form, err);
    var b = $('#place_order', form), old = b && b.textContent; sending = true; if (b) { b.disabled = true; b.textContent = 'Envoi de votre commande…'; }
    var o, done = function () { sending = false; if (b) { b.disabled = false; b.textContent = old; } };
    // prix, stock et tarifs relus juste avant l’envoi
    var avant = JSON.stringify([c, c.map(unit), fee(checkoutState(), ship().m)]);
    timeout(refresh(true), 8000).catch(function () { }).then(function () {
      var n = cart();
      if (JSON.stringify([n, n.map(unit), fee(checkoutState(), ship().m)]) !== avant) { done(); render(); if (!n.length) return; return notice(form, ['Un prix ou un stock vient de changer : vérifiez votre commande, puis validez à nouveau.']); }
      o = order(n);
      return timeout((hasAccount() ? account().then(function (a) { return a.currentUid(); }).catch(function () { return null; }) : Promise.resolve(null)).then(function (uid) { o.uid = uid || null; return cloud(); }).then(function (m) { return m.createOrder(o, numero); }), 20000).then(function (n) {
        done(); o.number = n; cartDone(n);
        finish('<div class="ib-sent" role="status" tabindex="-1"><h2>Merci, votre commande est enregistrée</h2><p>Commande <strong dir="ltr">' + esc(o.number) + '</strong> · ' + money(o.total) + ' à payer à la livraison.<br>Nous vous appelons au <strong dir="ltr">' + esc(o.customer.phone) + '</strong> pour la confirmer.</p>' + links('Commande ' + o.number, orderText(o), 'Poser une question sur WhatsApp') + (o.uid ? '<p><a href="' + BASE + 'compte/">Suivre ma commande dans mon compte</a></p>' : '') + '<details><summary>Voir le détail</summary><pre>' + esc(orderText(o).replace(/\*/g, '')) + '</pre></details></div>');
      }).catch(function () {
        done(); var text = orderText(o);
        finish(sendPanel('Dernière étape : envoyez votre commande', 'La connexion à la boutique n’a pas répondu. <strong>Votre commande nous arrive seulement si vous l’envoyez avec un des boutons ci-dessous.</strong>', 'Nouvelle commande ihcen beauty', text));
      });
    });
  }

  /* Panier abandonné : déposé dès qu’un numéro valide est saisi, marqué « commandé » ensuite. */
  var KEYC = 'ihcen_checkout', lastCart = '', queue = Promise.resolve(), timer;
  function cartDoc() { try { return JSON.parse(sessionStorage.getItem(KEYC)) || null; } catch (e) { return null; } }
  function saveAbandoned() {
    if (!form || sent) return; var c = cart(), t = tel(val('billing_phone')); if (!c.length || !t) return;
    var w = checkoutState(), l = modesOf(w), s = ship(), m = l.indexOf(s.m) >= 0 ? s.m : l[0] || 'domicile', p = side(), st = subtotal(c);
    var d = { name: (val('billing_first_name') + ' ' + val('billing_last_name')).trim().slice(0, 80), phone: t, wilaya: (w ? S.wilayas[w].split(' - ')[0].trim() : '').slice(0, 60), commune: val(p + '_city').slice(0, 80), mode: m, address: val(p + '_address_1').slice(0, 200), note: val('order_comments').slice(0, 300), lang: lang(), items: c.slice(0, 30).map(function (x) { return { name: title(x).slice(0, 120), brand: '', qty: x.q, price: unit(x), slug: x.id.slice(0, 160) }; }), subtotal: Math.round(st), total: Math.round(st + fee(w, m)) };
    var k = JSON.stringify(d); if (k === lastCart) return; lastCart = k;
    queue = queue.then(function () {
      var r = cartDoc(), neuf = !r; if (neuf) r = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36) };
      return cloud().then(function (m) { return m.saveCartDoc(r.id, d, neuf); }).then(function () { try { sessionStorage.setItem(KEYC, JSON.stringify(r)); } catch (e) { /* stockage bloqué */ } });
    }).catch(function () { lastCart = ''; });
  }
  function cartDone(n) { clearTimeout(timer); queue = queue.then(function () { var r = cartDoc(); if (!r) return; try { sessionStorage.removeItem(KEYC); } catch (e) { /* stockage bloqué */ } return cloud().then(function (m) { return m.saveCartDoc(r.id, { done: true, order: String(n).slice(0, 40) }, false); }); }).catch(function () { }); }

  /* ---------- contact et newsletter ---------- */
  function contactSend(f) {
    var err = [], out = ['*Message depuis le site ihcen beauty*', ''], d = { name: '', phone: '', email: '', wilaya: '', text: '' }, prenom = '';
    $$('.ff-el-group', f).forEach(function (g) {
      if ($('.ff-el-group', g)) return;
      var i = $('input:not([type=hidden]):not([type=submit]),select,textarea', g); if (!i || !i.name) return;
      var l = $('label', g), lab = ((l && l.textContent.trim()) || i.getAttribute('placeholder') || '').replace(/\s*\*$/, ''), v = i.tagName === 'SELECT' && i.value ? i.options[i.selectedIndex].text.trim() : i.value.trim();
      var req = i.getAttribute('aria-required') === 'true' || !!$('.ff-el-is-required', g), bad = '';
      if (req && !v) bad = '<strong>' + esc(lab) + '</strong> est un champ requis.';
      else if (v && i.type === 'email' && !mailOk(v)) bad = '<strong>' + esc(lab) + '</strong> n’est pas valide.';
      else if (v && /numeric/.test(i.name) && !tel(v)) bad = '<strong>' + esc(lab) + '</strong> : écrivez un numéro mobile à 10 chiffres (05, 06 ou 07).';
      g.classList.toggle('ff-el-is-error', !!bad); i.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) err.push(bad); if (v) out.push(lab + ' : ' + v);
      if (/last_name/.test(i.name)) prenom = v; else if (/first_name/.test(i.name)) d.name = v; else if (/numeric/.test(i.name)) d.phone = tel(v); else if (i.type === 'email') d.email = v; else if (i.tagName === 'SELECT') d.wilaya = v; else if (v) d.text += (d.text ? '\n' : '') + v;
    });
    if (err.length) return notice(f, err); if (f._busy) return;
    d.name = (prenom + ' ' + d.name).trim().slice(0, 120); d.email = d.email.slice(0, 120); d.wilaya = d.wilaya.slice(0, 60); d.text = d.text.slice(0, 3000);
    var text = out.join('\n'), o = $('.ib-notice'), old = $('.ib-sent'), b = $('button[type=submit]', f); if (o) o.remove(); if (old) old.remove();
    f._busy = true; if (b) b.disabled = true;
    timeout(cloud().then(function (m) { return m.sendMessage(d); }), 15000).then(function () {
      f.reset(); f.insertAdjacentHTML('afterend', '<div class="ib-sent" role="status" tabindex="-1"><h2>Message envoyé</h2><p>Merci ' + esc(prenom || d.name) + ', nous vous répondons dès que possible.</p></div>');
    }).catch(function () {
      f.insertAdjacentHTML('afterend', sendPanel('Dernière étape : envoyez votre message', 'Votre message est prêt : envoyez-le avec un des boutons ci-dessous pour nous le transmettre.', 'Message depuis le site ihcen beauty', text));
    }).then(function () { f._busy = false; if (b) b.disabled = false; reveal($('.ib-sent')); });
  }
  function subscribe(f) {
    var i = $('input[type=email]', f), m = i.value.trim().toLowerCase(), box = $('.ct-newsletter-subscribe-message', f), say = function (t, ko) { box.innerHTML = t; box.setAttribute('role', 'status'); box.style.display = 'block'; box.style.color = ko ? '#ff9c9c' : ''; };
    if (!mailOk(m)) return say('Écrivez une adresse e-mail valide.', true);
    say('Un instant…');
    timeout(cloud().then(function (c) { return c.subscribe(m); }), 12000).then(function () { i.value = ''; say('Merci, votre inscription est enregistrée.'); }).catch(function () { say(SITE.whatsapp ? '<a target="_blank" rel="noopener" href="' + esc(wa('Bonjour, je souhaite recevoir les nouveautés ihcen beauty. Mon e-mail : ' + m)) + '">Envoyez votre demande sur WhatsApp</a> pour finir votre inscription.' : 'Inscription impossible pour le moment. Réessayez plus tard.'); });
  }

  /* ---------- listes de produits ---------- */
  function onsale(p) { return p.old ? '<span class="onsale" data-shape="type-1">' + Math.round((1 - p.price / p.old) * 100) + '% OFF</span>' : ''; }
  function price(p) {
    var many = p.opts.length > 1 && p.opts.some(function (o) { return o.price !== p.price; });
    return p.old ? '<span class="sale-price"><del aria-hidden="true">' + money(p.old) + '</del> <span class="screen-reader-text">Le prix initial était : ' + num(p.old) + ' DA.</span><ins aria-hidden="true">' + money(p.price) + '</ins><span class="screen-reader-text">Le prix actuel est : ' + num(p.price) + ' DA.</span></span>' : (many ? 'Dès ' : '') + money(p.price);
  }
  function button(p) {
    var u = esc(url(p));
    if (!dispo(p)) return '<a href="' + u + '" class="button product_type_simple" aria-label="' + esc(p.name) + ' : en rupture de stock">Rupture de stock</a>';
    if (p.opts.length) return '<a href="' + u + '" class="button product_type_variable" aria-label="Choisir une option : ' + esc(p.name) + '">Choisir</a>';
    return '<a href="' + u + '" class="button product_type_simple add_to_cart_button ajax_add_to_cart" data-quantity="1" data-product_id="' + esc(p.id) + '" rel="nofollow" role="button" aria-label="Ajouter au panier : ' + esc(p.name) + '">Ajouter au panier</a>';
  }
  function card(p) {
    var u = esc(url(p));
    return '<li class="product type-product post-' + esc(p.id) + ' status-publish ' + (dispo(p) ? 'instock' : 'outofstock') + ' has-post-thumbnail' + (p.old ? ' sale' : '') + ' product-type-simple" data-ib-id="' + esc(p.id) + '"><figure>' + onsale(p) + '<a class="ct-media-container has-hover-effect" href="' + u + '" aria-label="' + esc(p.name) + '">' + img(p.img[0], p.name, true, 'width="300" height="300" loading="lazy" decoding="async" class="wp-post-image" style="aspect-ratio:1/1"') + '</a></figure><h2 class="woocommerce-loop-product__title"><a class="woocommerce-LoopProduct-link woocommerce-loop-product__link" href="' + u + '">' + esc(p.name) + '</a></h2><span class="price">' + price(p) + '</span><div class="ct-woo-card-actions" data-add-to-cart="auto-hide" data-alignment="equal">' + button(p) + '</div></li>';
  }
  function match(q) { var w = plain(q).split(/\s+/).filter(Boolean); return P.filter(function (p) { var n = plain(p.name + ' ' + p.brand + ' ' + p.cats.map(catName).join(' ')); return w.length && w.every(function (x) { return n.indexOf(x) >= 0; }); }); }
  function under(slug) { var c = flat(TREE).filter(function (x) { return x.slug === slug; })[0]; return c ? flat([c]).map(function (x) { return x.slug; }) : [slug]; }
  var recent = function (a, b) { return b.date - a.date || a.rank - b.rank; };
  var par = new URLSearchParams(location.search), sorter = $('.woocommerce-ordering select'), tri = par.get('orderby') || '';
  if (sorter && tri && $$('option', sorter).some(function (x) { return x.value === tri; })) sorter.value = tri; else if (sorter) tri = '';
  function lists() {
    $$('[data-ib-list]').forEach(function (ul) {
      var k = ul.getAttribute('data-ib-list'), l = P.slice(), head = '', q = (par.get('s') || '').trim(), cat = par.get('categorie'), br = par.get('marque'), main = k === 'boutique' || k.indexOf('categorie:') === 0;
      if (k === 'vedette') { l = P.filter(function (p) { return p.best; }); if (!l.length) l = P.slice().sort(recent); l = l.slice(0, 12); }
      else if (k === 'tendance') { l = P.filter(function (p) { return p.nw; }); if (!l.length) l = P.slice(); l = l.sort(recent).slice(0, 8); }
      else if (k.indexOf('categorie:') === 0) { var s = under(k.slice(10)); l = P.filter(function (p) { return p.cats.some(function (c) { return s.indexOf(c) >= 0; }); }); var nm = catName(k.slice(10)); if (nm) head = nm; }
      else if (q) { l = match(q); head = 'Résultats de recherche : « ' + q + ' »'; }
      else if (cat) { var u = under(cat); l = P.filter(function (p) { return p.cats.some(function (c) { return u.indexOf(c) >= 0; }); }); head = catName(cat) || 'Catégorie'; }
      else if (br) { l = P.filter(function (p) { return slugB(p.brand) === slugB(br); }); head = l.length ? l[0].brand : 'Marque'; }
      if (main) {
        if (tri === 'price' || tri === 'price-desc') l.sort(function (a, b) { return (a.price - b.price) * (tri === 'price' ? 1 : -1); });
        else if (tri === 'date') l.sort(recent); else if (tri === 'popularity') l.sort(function (a, b) { return b.best - a.best || a.rank - b.rank; });
      }
      if (head && main) { var h = $('.page-title'); if (h && h.textContent !== head) h.textContent = head; var bc = $('.ct-breadcrumbs .last-item span'); if (bc && bc.textContent !== head) bc.textContent = head; if (k === 'boutique') document.title = head + ' - ihcen beauty'; }
      // fiches du site gardées telles quelles si rien n’a changé dans l’admin
      if (!ul._li) { ul._li = {}; $$('li.product', ul).forEach(function (li) { var m = li.className.match(/post-(\S+)/); if (m) ul._li[m[1]] = li; }); ul._sig = $$('li.product', ul).map(function (li) { return (li.className.match(/post-(\S+)/) || [])[1] + '='; }).join(); }
      var now = l.map(function (p) { return p.id + '=' + (same(p) && ul._li[p.id] ? '' : sig(p)); }).join();
      if (now !== ul._sig) {
        ul._sig = now; ul.textContent = '';
        l.forEach(function (p) { if (same(p) && ul._li[p.id]) ul.appendChild(ul._li[p.id]); else ul.insertAdjacentHTML('beforeend', card(p)); });
        hydrate(ul);
      }
      ul.hidden = !l.length;
      if (main) {
        var rc = $('.woocommerce-result-count'); if (rc) rc.textContent = l.length + (l.length > 1 ? ' résultats affichés' : ' résultat affiché');
        var top = $('.woo-listing-top'); if (top) top.style.display = l.length ? '' : 'none';
        var none = $('[data-ib-vide]'); if (!none && !l.length) { ul.insertAdjacentHTML('beforebegin', '<div data-ib-vide><div class="woocommerce-info" role="status">' + (q ? 'Aucun produit ne correspond à votre recherche.' : 'Aucun produit dans cette sélection pour le moment.') + '</div><p class="return-to-shop"><a class="button" href="' + BASE + 'boutique/">Voir tous les produits</a></p></div>'); none = $('[data-ib-vide]'); }
        if (none) none.style.display = l.length ? 'none' : '';
      } else { var sec = ul.closest('.elementor-widget-shortcode'); if (sec) sec.style.display = l.length ? '' : 'none'; }
    });
  }
  function liveSearch(input) {
    var f = input.closest('form'), box = $('.ib-results', f), q = input.value.trim();
    if (!box) { box = document.createElement('div'); box.className = 'ib-results'; box.setAttribute('role', 'status'); f.appendChild(box); }
    if (q.length < 2) { box.innerHTML = ''; return; }
    var r = match(q).slice(0, 6);
    box.innerHTML = r.length ? r.map(function (p) { return '<a href="' + esc(url(p)) + '">' + img(p.img[0], '', true, 'width="56" height="56"') + '<span>' + esc(p.name) + '</span>' + money(p.price) + '</a>'; }).join('') : '<p>Aucun résultat</p>';
    hydrate(box);
  }

  /* ---------- catégories de l’accueil ---------- */
  function tiles() {
    var t = $$('[data-ib-cat]'); if (!t.length) return; var by = {}, box = t[0].parentNode, base = {}; S.base.tree.forEach(function (c) { base[c.slug] = c; });
    t.forEach(function (e) { by[e.getAttribute('data-ib-cat')] = e; });
    TREE.forEach(function (c) {
      var e = by[c.slug]; delete by[c.slug];
      if (!e) { e = t[0].cloneNode(true); e.setAttribute('data-ib-cat', c.slug); e.style.backgroundImage = 'none'; e.style.backgroundColor = '#7f715c'; e._img = ''; }
      var a = $('a', e); if (a.textContent !== c.label) a.textContent = c.label; if (a.href !== catUrl(c.slug)) a.href = catUrl(c.slug);
      var was = e._img !== undefined ? e._img : (base[c.slug] || {}).img; if (c.img && c.img !== was) setPhoto(e, c.img, true); e._img = c.img || was;
      box.appendChild(e);
    });
    Object.keys(by).forEach(function (s) { by[s].remove(); });
    hydrate(box.parentNode);
  }

  /* ---------- fiche produit ---------- */
  var prod = $('[data-ib-produit]'), choix = '';
  function rich(t) {
    return String(t || '').trim().split(/\n\s*\n/).map(function (b) {
      b = b.trim(); if (!b) return ''; if (/^#{1,3}\s/.test(b) && b.indexOf('\n') < 0) return '<h3>' + esc(b.replace(/^#+\s*/, '')) + '</h3>';
      var l = b.split('\n'); if (l.every(function (x) { return /^\s*[-•*]\s+/.test(x); })) return '<ul>' + l.map(function (x) { return '<li>' + esc(x.replace(/^\s*[-•*]\s+/, '')) + '</li>'; }).join('') + '</ul>';
      return '<p>' + l.map(esc).join('<br>') + '</p>';
    }).join('');
  }
  function gallery(p) {
    var g = $('.ct-product-gallery-container', prod); if (!g) return;
    g.innerHTML = onsale(p) + '<figure class="ct-media-container">' + img(p.img[0], p.name, false, 'width="600" height="600" decoding="async" class="wp-post-image" style="aspect-ratio:1/1;object-fit:contain;background:#fff"') + '</figure>' +
      (p.img.length > 1 ? '<div class="ib-thumbs">' + p.img.map(function (i, k) { return '<button type="button" data-ib-photo="' + k + '" aria-label="Photo ' + (k + 1) + '"' + (k ? '' : ' aria-current="true"') + '>' + img(i, '', true, 'width="90" height="90"') + '</button>'; }).join('') + '</div>' : '');
    hydrate(g);
  }
  function buy(p) {
    var f = $('form.cart', prod); if (!f) return; var ok = dispo(p), b = $('.single_add_to_cart_button', f), q = $('.quantity', f), st = $('.ib-stock', prod), v = $('.ib-choix', f);
    if (p.opts.length) {
      if (!p.opts.some(function (o) { return o.label === choix && max(p, o.label); })) choix = (p.opts.filter(function (o) { return max(p, o.label); })[0] || p.opts[0]).label;
      var h = '<label for="ib_choix">Option</label><select id="ib_choix">' + p.opts.map(function (o) { return '<option value="' + esc(o.label) + '"' + (o.label === choix ? ' selected' : '') + (max(p, o.label) ? '' : ' disabled') + '>' + esc(o.label) + ' · ' + num(o.price) + ' DA' + (max(p, o.label) ? '' : ' (épuisé)') + '</option>'; }).join('') + '</select>';
      if (!v) { f.insertAdjacentHTML('afterbegin', '<p class="ib-choix"></p>'); v = $('.ib-choix', f); } v.innerHTML = h;
    } else { choix = ''; if (v) v.remove(); }
    b.value = p.id; b.disabled = !ok; b.textContent = ok ? 'Ajouter au panier' : 'Rupture de stock'; if (q) q.style.display = ok ? '' : 'none';
    var n = max(p, choix), i = $('input.qty', f); if (i) { i.max = n; if (+i.value > n && n) i.value = n; }
    var msg = ok && n < 6 ? (n > 1 ? 'Plus que ' + n + ' en stock' : 'Dernier article en stock') : ''; if (!st && msg) { f.insertAdjacentHTML('beforebegin', '<p class="ib-stock" role="status"></p>'); st = $('.ib-stock', prod); } if (st) { st.textContent = msg; st.hidden = !msg; }
    var pr = $('.price', prod); if (pr && p.opts.length) pr.innerHTML = money(prix(p, choix));
  }
  var fiche = {};
  function product() {
    if (!prod) return; var gen = !prod.getAttribute('data-ib-produit'), id = prod.getAttribute('data-ib-produit') || par.get('id') || '', p = byId[id];
    if (gen && S.pages[id] && p) { location.replace(url(p)); return; }
    if (!p) {
      if (gen && !live && !prod._fin) return; // la fiche arrive avec le catalogue
      prod.removeAttribute('data-ib-loading'); prod.innerHTML = '<div class="is-width-constrained ib-absent"><div class="woocommerce-info" role="status">Ce produit n’est plus disponible.</div><p class="return-to-shop"><a class="button" href="' + BASE + 'boutique/">Voir tous les produits</a></p></div>'; prod = null; return;
    }
    var s = sig(p) + p.cats.join() + p.cats.map(catName).join(); if (prod._sig === s) return; var first = prod._sig === undefined; prod._sig = s;
    if (!(first && same(p) && !gen)) {
      $('.product_title', prod).textContent = p.name; document.title = p.name + ' - ihcen beauty'; var bc = $('.ct-breadcrumbs .last-item span'); if (bc) bc.textContent = p.name;
      var pr = $('p.price', prod); if (!pr) { $('.product_title', prod).insertAdjacentHTML('afterend', '<p class="price"></p>'); pr = $('p.price', prod); } pr.innerHTML = price(p);
      gallery(p);
    }
    var meta = $('.product_meta', prod), nm = p.cats.filter(catName);
    if (meta) meta.innerHTML = (nm.length ? '<span class="posted_in">' + (nm.length > 1 ? 'Catégories : ' : 'Catégorie : ') + nm.map(function (c) { return '<a href="' + esc(catUrl(c)) + '" rel="tag">' + esc(catName(c)) + '</a>'; }).join(', ') + '</span>' : '') + (p.brand ? '<span class="posted_in">Marque : <a href="' + BASE + 'boutique/?marque=' + encodeURIComponent(slugB(p.brand)) + '">' + esc(p.brand) + '</a></span>' : '') + (p.vol ? '<span class="posted_in">Format : ' + esc(p.vol) + '</span>' : '');
    buy(p); prod.removeAttribute('data-ib-loading');
    if (gen || p.edited) {
      var put = function (d) {
        var sh = $('.woocommerce-product-details__short-description', prod); if (!sh) { $('p.price', prod).insertAdjacentHTML('afterend', '<div class="woocommerce-product-details__short-description"></div>'); sh = $('.woocommerce-product-details__short-description', prod); }
        sh.innerHTML = rich(d.short) + (p.pack ? '<ul>' + p.pack.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '');
        var t = $('#tab-description'); if (t) t.innerHTML = rich(d.desc); var w = $('.woocommerce-tabs'); if (w) w.style.display = d.desc ? '' : 'none';
      };
      if (fiche[id] && fiche[id].s === s) put(fiche[id].d); else cloud().then(function (m) { return m.getProductDoc(id); }).then(function (d) { if (d) { fiche[id] = { s: s, d: d }; put(d); } }).catch(function () { });
    }
  }

  /* ---------- textes, photos et coordonnées modifiés dans l’admin ---------- */
  function contents() {
    $$('[data-ib-c]').forEach(function (e) {
      var v = CONTENT[e.getAttribute('data-ib-c')]; if (v == null) { if (e._txt !== undefined) { e.innerHTML = e._txt; e._v = undefined; } return; } if (e._v === v) return; e._v = v;
      if (e.tagName === 'IMG') return setPhoto(e, v); if (e.matches('.e-con')) return setPhoto(e, v, true);
      if (e._txt === undefined) e._txt = e.innerHTML;
      e.innerHTML = e.matches('.elementor-widget-container,.elementor-widget-text-editor') ? rich(v) : esc(v).replace(/\n/g, '<br>');
    });
    $$('[data-ib-tel]').forEach(function (e) { if (SITE.telephone && SITE.telephone !== S.base.site.telephone) { e.textContent = SITE.telephone; e.href = telHref(); } });
    $$('[data-ib-mail]').forEach(function (e) { if (SITE.email && SITE.email !== S.base.site.email) { e.textContent = ' ' + SITE.email; e.href = 'mailto:' + SITE.email; } });
    $$('[data-ib-social]').forEach(function (e) { var l = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok']].filter(function (x) { return /^https:\/\//.test(SITE[x[0]] || ''); }); e.hidden = !l.length; e.innerHTML = l.map(function (x) { return '<a href="' + esc(SITE[x[0]]) + '" target="_blank" rel="noopener">' + x[1] + '</a>'; }).join(' · '); });
    hydrate(document);
  }

  /* ---------- évènements ---------- */
  function stop(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  function toast(h) { var t = $('#ib-toast'); if (!t) { t = document.createElement('div'); t.id = 'ib-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.innerHTML = h; t.className = 'on'; clearTimeout(t._t); t._t = setTimeout(function () { t.className = ''; }, 4000); }
  function added(btn) {
    btn.classList.add('added');
    if (!btn.parentNode.querySelector('.added_to_cart')) btn.insertAdjacentHTML('afterend', '<a href="' + BASE + 'panier/" class="added_to_cart wc-forward">Voir le panier</a>');
    toast('Produit ajouté au panier. <a href="' + BASE + 'panier/">Voir le panier</a>');
  }
  window.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return; var b;
    if ((b = t.closest('.add_to_cart_button[data-product_id]'))) { if (e.ctrlKey || e.metaKey) return; stop(e); var id = b.getAttribute('data-product_id'); if (byId[id] && dispo(byId[id]) && !byId[id].opts.length) { add(id, 1); added(b); } else toast('Ce produit est en rupture de stock.'); }
    else if ((b = t.closest('[data-ib-remove]'))) { stop(e); setQty(b.getAttribute('data-ib-remove'), 0); }
    else if ((b = t.closest('[data-ib-qty] .ct-increase, [data-ib-qty] .ct-decrease'))) { stop(e); var q = b.closest('[data-ib-qty]'); setQty(q.getAttribute('data-ib-qty'), (parseInt($('input', q).value, 10) || 0) + (b.classList.contains('ct-increase') ? 1 : -1)); }
    else if ((b = t.closest('form.cart .ct-increase, form.cart .ct-decrease'))) { stop(e); var i = $('input.qty', b.parentNode); i.value = Math.max(1, Math.min(+i.max || 99, (parseInt(i.value, 10) || 1) + (b.classList.contains('ct-increase') ? 1 : -1))); }
    else if ((b = t.closest('[data-ib-photo]'))) { stop(e); var p = byId[prod.getAttribute('data-ib-produit') || par.get('id')], fig = $('.ct-product-gallery-container figure', prod); fig.innerHTML = img(p.img[+b.getAttribute('data-ib-photo')], p.name, false, 'width="600" height="600" class="wp-post-image" style="aspect-ratio:1/1;object-fit:contain;background:#fff"'); $$('[data-ib-photo]', prod).forEach(function (x) { if (x === b) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); }); hydrate(fig); }
  }, true);
  window.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('form.cart')) { stop(e); var b = $('.single_add_to_cart_button', f), n = qtyOf(($('input.qty', f) || { value: 1 }).value); if (b && n && byId[b.value] && max(byId[b.value], choix)) { add(b.value, n, choix); added(b); } }
    else if (f.id === 'ib-checkout') { stop(e); placeOrder(); }
    else if (f.matches('[data-ib=search],form[role=search]')) { stop(e); var q = $('input[type=search],input[name=s]', f).value.trim(); location.href = BASE + 'boutique/' + (q ? '?s=' + encodeURIComponent(q) : ''); }
    else if (f.matches('[data-ib=newsletter]')) { stop(e); subscribe(f); }
    else if (f.matches('[data-ib=contact]')) { stop(e); contactSend(f); }
    else if (f.matches('.woocommerce-ordering,.woocommerce-cart-form')) stop(e);
  }, true);
  window.addEventListener('change', function (e) {
    var t = e.target, q;
    if ((q = t.closest && t.closest('[data-ib-qty]'))) setQty(q.getAttribute('data-ib-qty'), t.value === '' ? 1 : t.value);
    else if (t.name === 'shipping_method') setShip({ m: t.value });
    else if (t.id === 'ib_wilaya') setShip({ w: t.value });
    else if (t.id === 'ib_choix') { choix = t.value; buy(byId[$('.single_add_to_cart_button', prod).value]); }
    else if (t === sorter) { e.stopImmediatePropagation(); tri = t.value; lists(); }
    else if (t.id === 'billing_state' || t.id === 'shipping_state' || t.id === 'ship-to-different-address-checkbox') {
      if (t.tagName === 'SELECT') communes(t.id.split('_')[0]);
      swap(); var w = checkoutState(); if (w) setShip({ w: w }); else render();
    }
    if (form && form.contains(t)) { clearTimeout(timer); timer = setTimeout(saveAbandoned, 1200); }
  }, true);
  window.addEventListener('input', function (e) {
    var t = e.target; if (!t.closest) return;
    if (t.closest('[data-ib=search]')) { e.stopImmediatePropagation(); liveSearch(t); }
    else if (form && form.contains(t)) { clearTimeout(timer); timer = setTimeout(saveAbandoned, 1800); }
  }, true);
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === KEYW) render(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { render(); refresh(); } });
  // autre adresse de livraison : l’adresse de facturation n’est plus demandée
  function swap() { var a = $('.shipping_address'); if (a) a.style.display = other() ? 'block' : 'none'; ['state', 'city', 'address_1'].forEach(function (k) { var r = $('#billing_' + k + '_field'); if (r) r.style.display = other() ? 'none' : ''; }); }

  function render() { var c = cart(); header(c); cartPage(c); checkoutPage(c); }
  function all() { contents(); tiles(); lists(); product(); render(); }

  if (form) {
    swap(); var st = $('#billing_state'); if (st && !st.value && read(KEYW)) st.value = 'DZ-' + ('0' + ship().w).slice(-2);
    fetch(BASE + 'assets/communes.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { COMMUNES = d; communes('billing'); communes('shipping'); prefill(); }).catch(function () {
      ['billing', 'shipping'].forEach(function (p) { var s = $('#' + p + '_city'); if (s) { var i = document.createElement('input'); i.type = 'text'; i.id = i.name = p + '_city'; i.className = 'input-text'; s.replaceWith(i); } });
    });
  }
  function prefill() {
    if (!hasAccount()) return;
    account().then(function (a) { return a.profile(); }).then(function (u) {
      if (!u) return; var put = function (id, v) { var e = document.getElementById(id); if (e && !e.value && v) e.value = v; }, n = String(u.name || '').split(' ');
      put('billing_first_name', n[0]); put('billing_last_name', n.slice(1).join(' ')); put('billing_phone', u.phone); put('billing_email', u.email); put('billing_address_1', u.address);
      if (u.wilaya) { $('#billing_state').value = 'DZ-' + ('0' + u.wilaya).slice(-2); communes('billing', u.commune); setShip({ w: u.wilaya }); }
    }).catch(function () { });
  }
  document.body.classList.remove('woocommerce-no-js'); document.body.classList.add('woocommerce-js');
  all();
  refresh().then(function () { if (prod && !prod._sig) { prod._fin = true; product(); } });
  if ($('#ib-compte')) account().then(function (a) { a.mount($('#ib-compte'), { base: BASE, wilayas: S.wilayas, key: KEYU, tel: tel, money: money, esc: esc, wa: wa }); }).catch(function () { $('#ib-compte').innerHTML = '<div class="woocommerce-info" role="status">Les comptes clientes ouvrent bientôt. Vous pouvez déjà commander sans compte.</div><p class="return-to-shop"><a class="button" href="' + BASE + 'boutique/">Voir la boutique</a></p>'; });
})();
