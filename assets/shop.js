/* Boutique ihcen beauty sans serveur : panier, livraison par wilaya, commande WhatsApp, recherche et tri. */
(function () {
  'use strict';
  var S = window.IB_SHOP, BASE = window.IB_BASE, KEY = 'ihcen_panier', KEYW = 'ihcen_livraison';
  if (!S || !BASE) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var byId = {}; S.produits.forEach(function (p) { byId[p.id] = p; });
  var TRASH = '<svg class="ct-icon" width="10px" height="10px" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.6,0l0,1.2H1.2v2.4h21.6V1.2h-8.4l0-1.2H9.6z M2.8,6l1.8,15.9C4.8,23.1,5.9,24,7.1,24h9.9c1.2,0,2.2-0.9,2.4-2.1L21.2,6H2.8z"></path></svg>';

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { var p = (Math.round(n * 100) / 100).toFixed(2).split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1]; }
  function money(n) { return '<span class="woocommerce-Price-amount amount"><bdi><span class="woocommerce-Price-currencySymbol">د.ج</span>&nbsp;' + num(n) + '</bdi></span>'; }
  function plain(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  /* ---------- stockage ---------- */
  var mem = {};
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return mem[k] || null; } }
  function write(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navigation privée */ } }
  function qtyOf(v) { var n = parseInt(v, 10); return n > 0 ? Math.min(n, 99) : 0; }
  function cart() {
    var c = read(KEY); if (!Array.isArray(c)) return [];
    return c.filter(function (l) { return l && byId[l.id] && byId[l.id].stock && qtyOf(l.q); }).map(function (l) { return { id: +l.id, q: qtyOf(l.q) }; });
  }
  function save(c) { write(KEY, c); render(); }
  function add(id, q) { var c = cart(), l = c.filter(function (x) { return x.id === +id; })[0]; if (l) l.q = Math.min(99, l.q + q); else c.push({ id: +id, q: q }); save(c); }
  function setQty(id, q) { var n = qtyOf(q); save(cart().map(function (l) { return l.id === +id ? { id: l.id, q: n } : l; }).filter(function (l) { return l.q > 0; })); }
  function count(c) { return c.reduce(function (s, l) { return s + l.q; }, 0); }
  function subtotal(c) { return c.reduce(function (s, l) { return s + l.q * byId[l.id].price; }, 0); }
  function ship() { var s = read(KEYW) || {}; return { w: S.livraison[s.w] ? s.w : S.wilayaParDefaut, m: s.m === 'bureau' ? 'bureau' : 'domicile' }; }
  function setShip(o) { var s = ship(); write(KEYW, { w: o.w || s.w, m: o.m || s.m }); render(); }
  var MODES = { domicile: 'Livraison à Domicile / التوصيل إلى المنزل', bureau: 'Livraison Bureau / المكتب' };

  /* ---------- affichage ---------- */
  function header(c) {
    var n = count(c), t = subtotal(c);
    $$('.ct-dynamic-count-cart').forEach(function (e) { e.setAttribute('data-count', n); e.textContent = n; });
    $$('.ct-header-cart .ct-label .ct-amount').forEach(function (e) { e.innerHTML = money(t); });
    $$('.ct-header-cart .ct-cart-content').forEach(function (e) {
      e.setAttribute('data-count', n);
      e.innerHTML = !n ? '' : '<ul class="woocommerce-mini-cart cart_list product_list_widget">' + c.map(function (l) {
        var p = byId[l.id], u = BASE + p.url;
        return '<li class="woocommerce-mini-cart-item mini_cart_item"><a role="button" href="#" class="remove" data-ib-remove="' + p.id + '" aria-label="Retirer ' + esc(p.name) + ' du panier">' + TRASH + '</a><a class="ct-media-container" href="' + u + '"><img width="300" height="300" src="' + BASE + p.img + '" alt="" style="aspect-ratio:1/1"></a><div class="product-data"><a href="' + u + '" class="product-title">' + esc(p.name) + '</a><span class="quantity">' + l.q + ' &times; ' + money(p.price) + '</span></div></li>';
      }).join('') + '</ul><p class="woocommerce-mini-cart__total total"><strong>Sous-total :</strong> ' + money(t) + '</p><p class="woocommerce-mini-cart__buttons buttons"><a href="' + BASE + 'panier/" class="button wc-forward">Voir le panier</a><a href="' + BASE + 'verifier/" class="button checkout wc-forward">Commander</a></p>';
    });
  }
  function qtyBox(p, q) { return '<div class="quantity" data-type="type-2" data-ib-qty="' + p.id + '"><span class="ct-increase"></span><span class="ct-decrease"></span><input type="number" class="input-text qty text" value="' + q + '" aria-label="Quantité de ' + esc(p.name) + '" min="0" max="99" step="1" inputmode="numeric" autocomplete="off"></div>'; }
  function wilayaOptions(sel) { return Object.keys(S.livraison).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(S.livraison[k].nom) + '</option>'; }).join(''); }
  function methods(w, m) {
    var t = S.livraison[w]; if (!t) return '<li>Choisissez votre wilaya pour voir les frais de livraison.</li>';
    return ['domicile', 'bureau'].map(function (k) { return '<li><input type="radio" name="shipping_method" id="ib_' + k + '" value="' + k + '" class="shipping_method"' + (k === m ? ' checked' : '') + '><label for="ib_' + k + '">' + MODES[k] + ': ' + money(t[k]) + '</label></li>'; }).join('');
  }
  var EMPTY = '<div class="wc-empty-cart-message"><div class="cart-empty woocommerce-info" role="status">Votre panier est actuellement vide.</div></div><p class="return-to-shop"><a class="button wc-backward" href="' + BASE + 'boutique/">Retour à la boutique</a></p>';
  var cartRoot = $('#ib-cart'), cartHtml = cartRoot && cartRoot.innerHTML;
  function cartPage(c) {
    if (!cartRoot) return;
    cartRoot.removeAttribute('data-ib-loading');
    if (!c.length) { cartRoot.innerHTML = EMPTY; return; }
    if (!$('.woocommerce-cart-form', cartRoot)) cartRoot.innerHTML = cartHtml;
    var focus = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-ib-qty]') ? document.activeElement.closest('[data-ib-qty]').getAttribute('data-ib-qty') : null;
    var s = ship(), t = subtotal(c);
    $('.woocommerce-cart-form tbody', cartRoot).innerHTML = c.map(function (l) {
      var p = byId[l.id], u = BASE + p.url, rm = '<a role="button" href="#" class="remove" data-ib-remove="' + p.id + '" aria-label="Retirer ' + esc(p.name) + ' du panier">' + TRASH + '</a>';
      return '<tr class="woocommerce-cart-form__cart-item cart_item"><td class="product-thumbnail"><a class="ct-media-container" href="' + u + '"><img width="300" height="300" src="' + BASE + p.img + '" alt="" style="aspect-ratio:1/1"></a></td><td class="product-name" data-title="Produit"><a href="' + u + '">' + esc(p.name) + '</a><p class="price ct-hidden-sm ct-hidden-md" data-title="Prix">' + money(p.price) + '</p><div class="product-mobile-actions ct-hidden-lg product-remove">' + qtyBox(p, l.q) + '<span class="ct-product-multiply-symbol">×</span> ' + money(p.price) + ' ' + rm + '</div></td><td class="product-quantity" data-title="Quantité">' + qtyBox(p, l.q) + '</td><td class="product-subtotal" data-title="Sous-total">' + money(p.price * l.q) + '</td><td class="product-remove" data-title="Supprimer cet article">' + rm + '</td></tr>';
    }).join('');
    $('.cart-subtotal td', cartRoot).innerHTML = money(t);
    var ul = $('#shipping_method', cartRoot); ul.innerHTML = methods(s.w, s.m);
    if (!$('#ib_wilaya', cartRoot)) ul.insertAdjacentHTML('beforebegin', '<p class="ib-wilaya"><label for="ib_wilaya">Votre wilaya</label><select id="ib_wilaya">' + wilayaOptions(s.w) + '</select></p>');
    $('#ib_wilaya', cartRoot).value = s.w;
    $('.order-total td', cartRoot).innerHTML = '<strong>' + money(t + S.livraison[s.w][s.m]) + '</strong>';
    if (focus) { var f = $$('[data-ib-qty="' + focus + '"] input', cartRoot).filter(function (e) { return e.offsetParent; })[0]; if (f) f.focus(); }
  }

  /* ---------- commande ---------- */
  var form = $('#ib-checkout'), sent = false;
  var other = function () { var b = $('#ship-to-different-address-checkbox'); return !!(b && b.checked); };
  function checkoutState() { var e = $(other() ? '#shipping_state' : '#billing_state', form); return e ? e.value : ''; }
  function checkoutPage(c) {
    if (!form || sent) return;
    form.removeAttribute('data-ib-loading');
    var box = $('#ib-empty');
    if (!c.length) { form.hidden = true; if (!box) form.insertAdjacentHTML('beforebegin', '<div id="ib-empty">' + EMPTY + '</div>'); return; }
    form.hidden = false; if (box) box.remove();
    var s = ship(), w = checkoutState(), t = subtotal(c), fee = S.livraison[w] ? S.livraison[w][s.m] : 0;
    $('.woocommerce-checkout-review-order-table tbody', form).innerHTML = c.map(function (l) { var p = byId[l.id]; return '<tr class="cart_item"><td class="product-name">' + esc(p.name) + '&nbsp; <strong class="product-quantity">&times;&nbsp;' + l.q + '</strong></td><td class="product-total">' + money(p.price * l.q) + '</td></tr>'; }).join('');
    $('.cart-subtotal td', form).innerHTML = money(t);
    $('#shipping_method', form).innerHTML = methods(w, s.m);
    $('.order-total td', form).innerHTML = '<strong>' + money(t + fee) + '</strong>';
  }
  function notice(where, items) {
    var old = $('.ib-notice'); if (old) old.remove();
    where.insertAdjacentHTML('afterbegin', '<div class="ib-notice woocommerce-NoticeGroup"><ul class="woocommerce-error" role="alert" tabindex="-1">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul></div>');
    var n = $('.ib-notice ul'); n.focus({ preventScroll: true }); window.scrollTo({ top: n.getBoundingClientRect().top + window.pageYOffset - 140, behavior: 'smooth' });
  }
  function phoneOk(v) { var d = v.replace(/[^\d]/g, ''); return /^[\d\s().+-]+$/.test(v) && d.length >= 9 && d.length <= 14; }
  function mailOk(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function validate(f) {
    var err = [];
    $$('.validate-required', f).forEach(function (row) {
      var i = $('input:not([type=hidden]),select,textarea', row); if (!i) return;
      if (row.closest('.shipping_address') && !other()) return;
      var v = i.value.trim(), lab = ($('label', row).textContent || '').replace('*', '').trim(), sh = row.closest('.shipping_address') ? ' (livraison)' : '', bad = '';
      if (!v) bad = '<strong>' + esc(lab) + sh + '</strong> est un champ requis.';
      else if (row.classList.contains('validate-phone') && !phoneOk(v)) bad = '<strong>' + esc(lab) + '</strong> n’est pas un numéro valide.';
      else if (row.classList.contains('validate-email') && !mailOk(v)) bad = '<strong>' + esc(lab) + '</strong> n’est pas valide.';
      row.classList.toggle('woocommerce-invalid', !!bad); i.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) err.push(bad);
    });
    return err;
  }
  function waLink(t) { return 'https://wa.me/' + S.whatsapp + '?text=' + encodeURIComponent(t); }
  function mailLink(sub, t) { return 'mailto:' + S.email + '?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(t.replace(/\n/g, '\r\n')); }
  function sendPanel(title, intro, sub, text) {
    return '<div class="ib-sent" role="status" tabindex="-1"><h2>' + title + '</h2><p>' + intro + '</p><p class="ib-sent-actions"><a class="button ib-wa" target="_blank" rel="noopener" href="' + esc(waLink(text)) + '">Envoyer sur WhatsApp</a><a class="button ib-mail" href="' + esc(mailLink(sub, text)) + '">Envoyer par e-mail</a><a class="button ib-tel" href="tel:+' + S.whatsapp + '">Appeler le ' + esc(S.telephone) + '</a></p><details><summary>Voir le message</summary><pre>' + esc(text) + '</pre></details></div>';
  }
  function reveal(el) { el.focus({ preventScroll: true }); window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - 140, behavior: 'smooth' }); }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
  function address(p) { return [val(p + '_address_1'), [val(p + '_postcode'), val(p + '_city')].filter(Boolean).join(' '), S.livraison[val(p + '_state')].nom].filter(Boolean).join(', '); }
  function order() {
    var c = cart(), s = ship(), w = checkoutState(), fee = S.livraison[w][s.m], t = subtotal(c);
    return ['*Nouvelle commande ihcen beauty*', ''].concat(c.map(function (l) { var p = byId[l.id]; return '• ' + p.name + ' × ' + l.q + ' : ' + num(p.price * l.q) + ' DA'; }), ['',
      'Sous-total : ' + num(t) + ' DA', (s.m === 'bureau' ? 'Livraison Bureau' : 'Livraison à Domicile') + ' : ' + num(fee) + ' DA', '*Total : ' + num(t + fee) + ' DA*', 'Paiement à la livraison', '',
      'Nom : ' + val('billing_first_name') + ' ' + val('billing_last_name'), 'Téléphone : ' + val('billing_phone'), 'E-mail : ' + val('billing_email'), 'Adresse : ' + address('billing')],
      other() ? ['Livrer à : ' + val('shipping_first_name') + ' ' + val('shipping_last_name') + ', ' + address('shipping')] : [], val('order_comments') ? ['Note : ' + val('order_comments')] : []).join('\n');
  }
  function placeOrder() {
    var c = cart(); if (!c.length) return render();
    var err = validate(form); if (err.length) return notice(form, err);
    var text = order(); window.open(waLink(text), '_blank', 'noopener');
    sent = true; var o = $('.ib-notice'); if (o) o.remove();
    form.insertAdjacentHTML('beforebegin', sendPanel('Dernière étape : envoyez votre commande', 'WhatsApp s’ouvre avec votre commande déjà écrite. <strong>Votre commande est transmise seulement quand vous appuyez sur « Envoyer ».</strong> Si rien ne s’est ouvert, utilisez un des boutons ci-dessous.', 'Nouvelle commande ihcen beauty', text));
    form.hidden = true; save([]); reveal($('.ib-sent'));
  }
  function contactSend(f) {
    var err = [], out = ['*Message depuis le site ihcen beauty*', ''];
    $$('.ff-el-group', f).forEach(function (g) {
      if ($('.ff-el-group', g)) return;
      var i = $('input:not([type=hidden]):not([type=submit]),select,textarea', g); if (!i || !i.name) return;
      var l = $('label', g), lab = ((l && l.textContent.trim()) || i.getAttribute('placeholder') || '').replace(/\s*\*$/, ''), v = i.tagName === 'SELECT' && i.value ? i.options[i.selectedIndex].text.trim() : i.value.trim();
      var req = i.getAttribute('aria-required') === 'true' || !!$('.ff-el-is-required', g), bad = '';
      if (req && !v) bad = '<strong>' + esc(lab) + '</strong> est un champ requis.';
      else if (v && i.type === 'email' && !mailOk(v)) bad = '<strong>' + esc(lab) + '</strong> n’est pas valide.';
      else if (v && /numeric/.test(i.name) && !phoneOk(v)) bad = '<strong>' + esc(lab) + '</strong> n’est pas un numéro valide.';
      g.classList.toggle('ff-el-is-error', !!bad); i.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (bad) err.push(bad); if (v) out.push(lab + ' : ' + v);
    });
    if (err.length) return notice(f, err);
    var text = out.join('\n'); window.open(waLink(text), '_blank', 'noopener');
    var o = $('.ib-notice'); if (o) o.remove();
    var old = $('.ib-sent'); if (old) old.remove();
    f.insertAdjacentHTML('afterend', sendPanel('Dernière étape : envoyez votre message', 'WhatsApp s’ouvre avec votre message déjà écrit. Appuyez sur « Envoyer » pour nous le transmettre, ou utilisez un des boutons ci-dessous.', 'Message depuis le site ihcen beauty', text));
    reveal($('.ib-sent'));
  }

  /* ---------- recherche et tri ---------- */
  function match(q) { var w = plain(q).split(/\s+/).filter(Boolean); return S.produits.filter(function (p) { var n = plain(p.name); return w.length && w.every(function (x) { return n.indexOf(x) >= 0; }); }); }
  function liveSearch(input) {
    var f = input.closest('form'), box = $('.ib-results', f), q = input.value.trim();
    if (!box) { box = document.createElement('div'); box.className = 'ib-results'; box.setAttribute('role', 'status'); f.appendChild(box); }
    if (q.length < 2) { box.innerHTML = ''; return; }
    var r = match(q);
    box.innerHTML = r.length ? r.map(function (p) { return '<a href="' + BASE + p.url + '"><img src="' + BASE + p.img + '" alt="" width="56" height="56"><span>' + esc(p.name) + '</span>' + money(p.price) + '</a>'; }).join('') : '<p>Aucun résultat</p>';
  }
  function listing() {
    var ul = $('main ul.products'); if (!ul || !/\/(boutique|product-category\/[^/]+)\/(index\.html)?$/.test(location.pathname)) return;
    var items = $$('li.product', ul), sel = $('.woocommerce-ordering select'), par = new URLSearchParams(location.search), idOf = function (li) { return +(li.className.match(/post-(\d+)/) || [])[1]; };
    function sort(o) {
      var l = items.slice();
      if (S.tri[o]) l.sort(function (a, b) { return S.tri[o].indexOf(idOf(a)) - S.tri[o].indexOf(idOf(b)); });
      if (o === 'price' || o === 'price-desc') l.sort(function (a, b) { return (byId[idOf(a)].price - byId[idOf(b)].price) * (o === 'price' ? 1 : -1); });
      l.forEach(function (x) { ul.appendChild(x); });
    }
    if (sel) {
      var o = par.get('orderby'); if (o && $$('option', sel).some(function (x) { return x.value === o; })) { sel.value = o; sort(o); }
      sel.addEventListener('change', function () { sort(sel.value); });
    }
    var q = (par.get('s') || '').trim();
    if (q) {
      var ok = match(q).map(function (p) { return p.id; }), n = 0; items = items.filter(function (li) { var k = ok.indexOf(idOf(li)) >= 0; if (k) n++; else li.remove(); return k; });
      var h = $('.page-title'); if (h) h.textContent = 'Résultats de recherche : « ' + q + ' »';
      var rc = $('.woocommerce-result-count'); if (rc) rc.textContent = n + (n > 1 ? ' résultats affichés' : ' résultat affiché');
      if (!n) { ul.insertAdjacentHTML('beforebegin', '<div class="woocommerce-info" role="status">Aucun produit ne correspond à votre recherche.</div><p class="return-to-shop"><a class="button" href="' + BASE + 'boutique/">Voir tous les produits</a></p>'); ul.remove(); var top = $('.woo-listing-top'); if (top) top.remove(); }
    }
  }

  /* ---------- évènements ---------- */
  function stop(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  function added(btn) {
    btn.classList.add('added');
    if (!btn.parentNode.querySelector('.added_to_cart')) btn.insertAdjacentHTML('afterend', '<a href="' + BASE + 'panier/" class="added_to_cart wc-forward">Voir le panier</a>');
    var t = $('#ib-toast'); if (!t) { t = document.createElement('div'); t.id = 'ib-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = 'Produit ajouté au panier. <a href="' + BASE + 'panier/">Voir le panier</a>'; t.className = 'on'; clearTimeout(t._t); t._t = setTimeout(function () { t.className = ''; }, 4000);
  }
  window.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return; var b;
    if ((b = t.closest('.add_to_cart_button[data-product_id]'))) { if (e.ctrlKey || e.metaKey) return; stop(e); add(b.getAttribute('data-product_id'), 1); added(b); }
    else if ((b = t.closest('[data-ib-remove]'))) { stop(e); setQty(b.getAttribute('data-ib-remove'), 0); }
    else if ((b = t.closest('[data-ib-qty] .ct-increase, [data-ib-qty] .ct-decrease'))) { stop(e); var q = b.closest('[data-ib-qty]'); setQty(q.getAttribute('data-ib-qty'), (parseInt($('input', q).value, 10) || 0) + (b.classList.contains('ct-increase') ? 1 : -1)); }
    else if ((b = t.closest('form.cart .ct-increase, form.cart .ct-decrease'))) { stop(e); var i = $('input.qty', b.parentNode); i.value = Math.max(1, Math.min(99, (parseInt(i.value, 10) || 1) + (b.classList.contains('ct-increase') ? 1 : -1))); }
  }, true);
  window.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('form.cart')) { stop(e); var b = $('.single_add_to_cart_button', f), n = qtyOf(($('input.qty', f) || { value: 1 }).value); if (b && n) { add(b.value, n); added(b); } }
    else if (f.id === 'ib-checkout') { stop(e); placeOrder(); }
    else if (f.matches('[data-ib=search],form[role=search]')) { stop(e); var q = $('input[type=search],input[name=s]', f).value.trim(); location.href = BASE + 'boutique/' + (q ? '?s=' + encodeURIComponent(q) : ''); }
    else if (f.matches('[data-ib=newsletter]')) { stop(e); var m = $('input[type=email]', f).value.trim(), text = 'Bonjour, je souhaite recevoir les nouveautés ihcen beauty. Mon e-mail : ' + m; window.open(waLink(text), '_blank', 'noopener'); $('.ct-newsletter-subscribe-message', f).innerHTML = '<a target="_blank" rel="noopener" href="' + esc(waLink(text)) + '">Envoyez le message WhatsApp</a> pour confirmer votre inscription.'; }
    else if (f.matches('[data-ib=contact]')) { stop(e); contactSend(f); }
    else if (f.matches('.woocommerce-ordering,.woocommerce-cart-form')) stop(e);
  }, true);
  window.addEventListener('change', function (e) {
    var t = e.target, q;
    if ((q = t.closest && t.closest('[data-ib-qty]'))) setQty(q.getAttribute('data-ib-qty'), t.value === '' ? 1 : t.value);
    else if (t.name === 'shipping_method') setShip({ m: t.value });
    else if (t.id === 'ib_wilaya') setShip({ w: t.value });
    else if (t.id === 'billing_state' || t.id === 'shipping_state' || t.id === 'ship-to-different-address-checkbox') { var a = $('.shipping_address'); if (a) a.style.display = other() ? 'block' : 'none'; var w = checkoutState(); if (w) setShip({ w: w }); else render(); }
  }, true);
  window.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('[data-ib=search]')) { e.stopImmediatePropagation(); liveSearch(e.target); } }, true);
  window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === KEYW) render(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) render(); });

  function render() { var c = cart(); header(c); cartPage(c); checkoutPage(c); }
  if (form) { var a = $('.shipping_address'); if (a) a.style.display = 'none'; var st = $('#billing_state'); if (st && !st.value && read(KEYW)) st.value = ship().w; }
  document.body.classList.remove('woocommerce-no-js'); document.body.classList.add('woocommerce-js');
  listing(); render();
})();
