// Árfolyam – valutaváltó
// Adatforrások (ingyenes, kulcs nélkül):
//  - Aktuális árfolyamok: fawazahmed0/currency-api (jsDelivr, tartalék: pages.dev, majd open.er-api.com)
//  - Történeti adatok: Frankfurter (EKB) a ~30 fő pénznemre, a többire currency-api napi pillanatképek (2024-03-tól)
'use strict';
{
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('arf.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('arf.' + k, JSON.stringify(v)); } catch (e) {} }
};

const T = {
  hu: {
    title: 'Valutaváltó', amount: 'Összeg', result: 'Eredmény', install: 'Telepítés',
    bsTitle: 'Vételi és eladási ár (becslés)', spread: 'Árrés', buy: 'Bank vesz tőled', mid: 'Középárfolyam', sell: 'Bank elad neked',
    bsNote: 'A középárfolyam valós piaci adat. A vételi és eladási ár a választott árréssel számolt becslés: bankoknál jellemzően 1–3%, készpénzes váltóknál akár 5% is lehet.',
    low: 'Legalacsonyabb', high: 'Legmagasabb', avg: 'Átlag', favs: 'Kedvencek', addFav: '+ Hozzáadás',
    foot: 'Adatok: Európai Központi Bank (Frankfurter) és a nyílt currency-api. Napi frissítésű középárfolyamok, tájékoztató jellegűek.',
    pick: 'Pénznem választása', search: 'Keresés: euró, USD, jen…', favSec: 'Kedvencek', allSec: 'Összes pénznem',
    updated: 'Frissítve', source: 'forrás', loading: 'Betöltés…', noData: 'Ehhez a pénznempárhoz ebben az időszakban nincs ingyenes történeti adat.',
    chartErr: 'A grafikon most nem tölthető be. Ellenőrizd a kapcsolatot.', offline: 'Offline vagy. Az utolsó elmentett árfolyamokat látod', noRates: 'Nem sikerült árfolyamot letölteni. Ellenőrizd az internetkapcsolatot.',
    noFav: 'Még nincs kedvenc. Jelöld csillaggal a pénznemeket a listában.', favHint: 'Koppints egy kedvencre, hogy azt váltsd át.',
    ranges: ['1H', '1M', '1É', '5É'], since: 'adat csak eddig visszamenőleg érhető el:', remove: 'Eltávolítás', swap: 'Csere', chartOf: 'árfolyam', close: 'Bezárás', star: 'Kedvenc'
  },
  en: {
    title: 'Currency converter', amount: 'Amount', result: 'Result', install: 'Install',
    bsTitle: 'Buy and sell price (estimate)', spread: 'Spread', buy: 'Bank buys from you', mid: 'Mid-market rate', sell: 'Bank sells to you',
    bsNote: 'The mid-market rate is real market data. Buy and sell prices are estimates using the chosen spread: banks typically charge 1–3%, cash exchange offices up to 5%.',
    low: 'Low', high: 'High', avg: 'Average', favs: 'Favourites', addFav: '+ Add',
    foot: 'Data: European Central Bank (Frankfurter) and the open currency-api. Daily mid-market rates, for information only.',
    pick: 'Choose currency', search: 'Search: euro, USD, yen…', favSec: 'Favourites', allSec: 'All currencies',
    updated: 'Updated', source: 'source', loading: 'Loading…', noData: 'No free historical data for this pair in this period.',
    chartErr: 'The chart could not be loaded. Check your connection.', offline: 'You are offline. Showing the last saved rates', noRates: 'Could not download rates. Check your internet connection.',
    noFav: 'No favourites yet. Star currencies in the list.', favHint: 'Tap a favourite to convert to it.',
    ranges: ['1W', '1M', '1Y', '5Y'], since: 'data only available back to', remove: 'Remove', swap: 'Swap', chartOf: 'rate', close: 'Close', star: 'Favourite'
  }
};

// Pénznemek, amelyekre az EKB (Frankfurter) hosszú történeti adatot ad
const ECB = new Set('AUD BGN BRL CAD CHF CNY CZK DKK EUR GBP HKD HUF IDR ILS INR ISK JPY KRW MXN MYR NOK NZD PHP PLN RON SEK SGD THB TRY USD ZAR'.split(' '));
const CAPI_START = '2024-03-02';
const POPULAR = ['EUR', 'USD', 'HUF', 'GBP', 'CHF', 'JPY', 'PLN', 'CZK', 'RON', 'CNY'];

const st = {
  lang: store.get('lang', (navigator.language || 'hu').toLowerCase().startsWith('hu') ? 'hu' : 'en'),
  from: store.get('from', 'EUR'),
  to: store.get('to', 'HUF'),
  amount: store.get('amount', '100'),
  favs: store.get('favs', ['USD', 'GBP', 'CHF', 'PLN', 'CZK', 'RON']),
  spread: store.get('spread', '0.02'),
  range: store.get('range', 30),
  latest: store.get('latest', null), // {date, src, rates:{EUR:1,...}, fetched}
  stale: false,
  hist: null,
  picking: null
};
const hashPair = location.hash.match(/^#([a-z]{3})-([a-z]{3})$/i);
if (hashPair) { st.from = hashPair[1].toUpperCase(); st.to = hashPair[2].toUpperCase(); }

const t = k => T[st.lang][k] ?? T.hu[k] ?? k;
const loc = () => st.lang === 'hu' ? 'hu-HU' : 'en-GB';
let names = {};
function curName(c, lang = st.lang) {
  const key = lang + c;
  if (names[key]) return names[key];
  let n = c;
  try { n = new Intl.DisplayNames([lang], { type: 'currency' }).of(c) || c; } catch (e) {}
  return names[key] = n;
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

function fmt(v, opts = {}) {
  if (v == null || !isFinite(v)) return '–';
  const a = Math.abs(v);
  let o;
  if (a === 0) o = { maximumFractionDigits: 2 };
  else if (a >= 1000) o = { maximumFractionDigits: 2 };
  else if (a >= 1) o = { minimumFractionDigits: 2, maximumFractionDigits: 4 };
  else o = { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat(loc(), { ...o, ...opts }).format(v);
}
function money(v) {
  if (v == null || !isFinite(v)) return '–';
  const a = Math.abs(v);
  const o = a >= 1 || a === 0 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat(loc(), o).format(v);
}
const sig = (v, n = 5) => new Intl.NumberFormat(loc(), { maximumSignificantDigits: n }).format(v);
function parseAmount(s) {
  s = String(s).replace(/\s|\u00a0/g, '');
  if (/,\d{1,}$/.test(s) && !/\.\d+,/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : NaN;
}

// ---------- Adatletöltés ----------
async function getJSON(url, ms = 9000) {
  const c = new AbortController();
  const tm = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(tm); }
}
async function firstOk(urls) {
  let err;
  for (const u of urls) { try { return await getJSON(u); } catch (e) { err = e; } }
  throw err;
}
function capiUrls(tag) {
  const sub = tag === 'latest' ? 'latest' : tag;
  return [
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${tag}/v1/currencies/eur.min.json`,
    `https://${sub}.currency-api.pages.dev/v1/currencies/eur.min.json`
  ];
}
function normCapi(j) {
  const rates = {};
  for (const [k, v] of Object.entries(j.eur || {})) if (/^[a-z]{3}$/.test(k) && v > 0) rates[k.toUpperCase()] = v;
  rates.EUR = 1;
  return { date: j.date, rates };
}

async function loadLatest() {
  let data = null;
  try {
    const j = await firstOk(capiUrls('latest'));
    data = { ...normCapi(j), src: 'currency-api' };
  } catch (e) {
    try {
      const j = await getJSON('https://open.er-api.com/v6/latest/EUR');
      if (j.result === 'success') data = { date: new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10), rates: j.rates, src: 'ExchangeRate-API' };
    } catch (e2) {}
  }
  if (data) {
    // Az EKB pénznemeinél a hivatalos EKB referencia-árfolyamot használjuk, ha elérhető
    try {
      const f = await firstOk(['https://api.frankfurter.dev/v1/latest?base=EUR', 'https://api.frankfurter.app/latest?from=EUR']);
      if (f && f.rates) { for (const [k, v] of Object.entries(f.rates)) if (data.rates[k]) data.rates[k] = v; data.ecbDate = f.date; }
    } catch (e) {}
    data.fetched = Date.now();
    st.latest = data; st.stale = false;
    store.set('latest', data);
  } else {
    st.stale = true;
  }
}

const capiCache = new Map(Object.entries(store.get('capiHist', {})));
function saveCapiCache() {
  const keep = [...capiCache.entries()].slice(-80);
  store.set('capiHist', Object.fromEntries(keep));
}
async function capiOn(date) {
  if (capiCache.has(date)) return capiCache.get(date);
  const j = await firstOk(capiUrls(date));
  const r = normCapi(j).rates;
  const slim = {};
  for (const [k, v] of Object.entries(r)) if (currencyOk(k)) slim[k] = v;
  capiCache.set(date, slim);
  return slim;
}

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const histCache = new Map();

async function loadHistory(from, to, days) {
  const key = `${from}-${to}-${days}`;
  if (histCache.has(key)) return histCache.get(key);
  const end = new Date();
  const start = new Date(); start.setDate(start.getDate() - days);
  let pts = [], note = '';
  if (from === to) {
    pts = [[start.getTime(), 1], [end.getTime(), 1]];
  } else if (ECB.has(from) && ECB.has(to)) {
    const q = `${ymd(start)}..${ymd(end)}`;
    const j = await firstOk([
      `https://api.frankfurter.dev/v1/${q}?base=${from}&symbols=${to}`,
      `https://api.frankfurter.app/${q}?from=${from}&to=${to}`
    ]);
    pts = Object.entries(j.rates).map(([d, r]) => [new Date(d + 'T12:00:00').getTime(), r[to]]).filter(p => p[1] > 0);
  } else {
    let s = start;
    const min = new Date(CAPI_START + 'T12:00:00');
    if (s < min) { s = min; note = `${t('since')} ${min.toLocaleDateString(loc())}`; }
    const n = days <= 7 ? 8 : days <= 31 ? 16 : days <= 366 ? 26 : 34;
    const span = end - s;
    const dates = [];
    for (let i = 0; i < n; i++) dates.push(ymd(new Date(s.getTime() + span * i / (n - 1))));
    dates[dates.length - 1] = ymd(new Date(end.getTime() - 864e5)); // a mai fájl még készülhet
    const uniq = [...new Set(dates)];
    const res = await Promise.allSettled(uniq.map(capiOn));
    saveCapiCache();
    res.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value[from] && r.value[to]) pts.push([new Date(uniq[i] + 'T12:00:00').getTime(), r.value[to] / r.value[from]]);
    });
    if (st.latest && rate() && pts.length) pts.push([Date.now(), rate()]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  const out = { pts, note };
  if (pts.length) histCache.set(key, out);
  return out;
}

// ---------- Számolás ----------
function currencyOk(c) {
  if (!/^[A-Z]{3}$/.test(c)) return false;
  if (/^X(AU|AG|PT|PD|DR|BT|SU|UA|TS|BA|BB|BC|BD|XX)$/.test(c)) return false;
  return supported.has(c);
}
let supported = new Set();
try { supported = new Set(Intl.supportedValuesOf('currency')); } catch (e) {}
if (!supported.size) supported = { has: c => true };

function currencies() {
  if (!st.latest) return [];
  return Object.keys(st.latest.rates).filter(currencyOk).sort((a, b) => curName(a).localeCompare(curName(b), loc()));
}
function rate(from = st.from, to = st.to) {
  const r = st.latest?.rates;
  if (!r || !r[from] || !r[to]) return null;
  return r[to] / r[from];
}

// ---------- Megjelenítés ----------
function applyLang() {
  document.documentElement.lang = st.lang;
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
  document.querySelectorAll('[data-tp]').forEach(el => el.placeholder = t(el.dataset.tp));
  $('lang').textContent = st.lang === 'hu' ? 'EN' : 'HU';
  $('swap').setAttribute('aria-label', t('swap'));
  document.querySelectorAll('.ranges button').forEach((b, i) => b.textContent = t('ranges')[i]);
  document.querySelector('.close').setAttribute('aria-label', t('close'));
}

function curBtn(el, c) {
  el.innerHTML = '';
  const b = document.createElement('span');
  const code = document.createElement('span'); code.textContent = c;
  const nm = document.createElement('small'); nm.textContent = cap(curName(c));
  b.append(code, nm);
  el.append(b);
  el.setAttribute('aria-label', `${c} – ${curName(c)}`);
}

function renderConv() {
  curBtn($('fromBtn'), st.from);
  curBtn($('toBtn'), st.to);
  const r = rate();
  const amt = parseAmount($('amount').value);
  $('result').textContent = r && isFinite(amt) ? money(amt * r) : '–';
  if (!r) {
    $('rateLine').textContent = st.latest ? '–' : (st.stale ? t('noRates') : t('loading'));
    $('meta').textContent = '';
  } else {
    $('rateLine').textContent = `1 ${st.from} = ${fmt(r)} ${st.to}`;
    const isEcb = ECB.has(st.from) && ECB.has(st.to) && st.latest.ecbDate;
    const d = new Date((isEcb ? st.latest.ecbDate : st.latest.date) + 'T12:00:00');
    const ecb = isEcb ? (st.lang === 'hu' ? 'EKB' : 'ECB') : st.latest.src;
    $('meta').textContent = `1 ${st.to} = ${fmt(1 / r)} ${st.from} · ${t('updated')}: ${d.toLocaleDateString(loc())} · ${t('source')}: ${ecb}`;
  }
  const s = parseFloat($('spread').value);
  const base = isFinite(amt) && amt ? amt : 1;
  const lbl = v => r ? `${money(v)} ${st.to}` : '–';
  $('mid').textContent = lbl(base * r);
  $('buy').textContent = lbl(base * r * (1 - s));
  $('sell').textContent = lbl(base * r * (1 + s));
  const off = $('offline');
  if (st.stale && st.latest) { off.hidden = false; off.textContent = `${t('offline')} (${new Date(st.latest.date + 'T12:00:00').toLocaleDateString(loc())}).`; }
  else if (st.stale) { off.hidden = false; off.textContent = t('noRates'); }
  else off.hidden = true;
  history.replaceState(null, '', `#${st.from.toLowerCase()}-${st.to.toLowerCase()}`);
  document.title = `${st.from} → ${st.to} | ${st.lang === 'hu' ? 'Árfolyam' : 'Exchange rates'}`;
  renderFavs();
}

function renderFavs() {
  const ul = $('favList');
  ul.innerHTML = '';
  const amt = parseAmount($('amount').value);
  const list = st.favs.filter(c => c !== st.from);
  if (!list.length) {
    const li = document.createElement('li'); li.className = 'empty'; li.textContent = t('noFav'); ul.append(li); return;
  }
  for (const c of list) {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.className = 'fb'; b.type = 'button';
    const r = rate(st.from, c);
    const v = document.createElement('b'); v.textContent = r && isFinite(amt) ? `${money(amt * r)} ${c}` : `– ${c}`;
    const n = document.createElement('span'); n.textContent = `${cap(curName(c))} · 1 ${st.from} = ${fmt(r)}`;
    b.append(v, n);
    b.title = t('favHint');
    b.onclick = () => { st.to = c; store.set('to', c); renderConv(); refreshChart(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    const x = document.createElement('button'); x.className = 'rm'; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', `${t('remove')}: ${c}`);
    x.onclick = () => { st.favs = st.favs.filter(f => f !== c); store.set('favs', st.favs); renderFavs(); };
    li.append(b, x);
    ul.append(li);
  }
}

// ---------- Választó ----------
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function openPicker(which) {
  st.picking = which;
  $('search').value = '';
  renderPicker();
  $('picker').showModal();
  if (matchMedia('(pointer:fine)').matches) $('search').focus();
}
function renderPicker() {
  const q = norm($('search').value.trim());
  const all = currencies();
  const cur = st.picking === 'from' ? st.from : st.picking === 'to' ? st.to : null;
  const match = c => !q || norm(c).includes(q) || norm(curName(c, 'hu')).includes(q) || norm(curName(c, 'en')).includes(q);
  const ul = $('curList');
  ul.innerHTML = '';
  const section = (title, items) => {
    if (!items.length) return;
    const h = document.createElement('h3'); h.textContent = title; ul.append(h);
    for (const c of items) {
      const li = document.createElement('li');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'c' + (c === cur ? ' sel' : '');
      const code = document.createElement('b'); code.textContent = c;
      const nm = document.createElement('span'); nm.textContent = cap(curName(c));
      b.append(code, nm);
      b.onclick = () => choose(c);
      const s = document.createElement('button'); s.type = 'button';
      const on = st.favs.includes(c);
      s.className = 'star' + (on ? ' on' : ''); s.textContent = on ? '★' : '☆';
      s.setAttribute('aria-label', `${t('star')}: ${c}`); s.setAttribute('aria-pressed', on);
      s.onclick = () => { toggleFav(c); renderPicker(); };
      li.append(b, s);
      ul.append(li);
    }
  };
  if (!q) {
    const top = [...new Set([...st.favs, ...POPULAR])].filter(c => all.includes(c));
    section(t('favSec'), top);
    section(t('allSec'), all.filter(c => !top.includes(c)));
  } else {
    const hits = all.filter(match);
    hits.sort((a, b) => (norm(b) === q) - (norm(a) === q));
    section(t('allSec'), hits);
  }
}
function toggleFav(c) {
  st.favs = st.favs.includes(c) ? st.favs.filter(f => f !== c) : [...st.favs, c];
  store.set('favs', st.favs);
  renderFavs();
}
function choose(c) {
  if (st.picking === 'from') { if (c === st.to) st.to = st.from; st.from = c; }
  else if (st.picking === 'to') { if (c === st.from) st.from = st.to; st.to = c; }
  else if (st.picking === 'fav') { if (!st.favs.includes(c)) toggleFav(c); }
  store.set('from', st.from); store.set('to', st.to);
  $('picker').close();
  renderConv();
  if (st.picking !== 'fav') refreshChart();
}

// ---------- Grafikon ----------
let chartReq = 0;
async function refreshChart() {
  const my = ++chartReq;
  $('chartTitle').textContent = `${st.from}/${st.to} ${t('chartOf')}`;
  const msg = $('chartMsg');
  msg.hidden = false; msg.textContent = t('loading');
  st.hist = null; draw();
  try {
    const h = await loadHistory(st.from, st.to, st.range);
    if (my !== chartReq) return;
    st.hist = h;
    msg.hidden = h.pts.length > 1;
    if (h.pts.length < 2) msg.textContent = t('noData');
  } catch (e) {
    if (my !== chartReq) return;
    msg.hidden = false; msg.textContent = t('chartErr');
  }
  draw();
}

const NS = 'http://www.w3.org/2000/svg';
const svg = $('svg');
function el(name, attrs, parent) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.append(e);
  return e;
}
let geo = null;
function draw() {
  svg.innerHTML = '';
  const pts = st.hist?.pts || [];
  const W = svg.clientWidth, H = svg.clientHeight;
  const vals = pts.map(p => p[1]);
  const set = (id, v) => $(id).textContent = v;
  const chg = $('chg');
  if (pts.length < 2 || !W) {
    set('sLow', '–'); set('sHigh', '–'); set('sAvg', '–'); chg.textContent = st.hist?.note || ''; chg.className = 'chg'; geo = null; return;
  }
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  set('sLow', sig(lo, 6)); set('sHigh', sig(hi, 6)); set('sAvg', sig(avg, 6));
  const first = vals[0], last = vals[vals.length - 1];
  const pct = (last - first) / first * 100;
  chg.textContent = `${pct >= 0 ? '▲' : '▼'} ${new Intl.NumberFormat(loc(), { maximumSignificantDigits: 4, signDisplay: 'always' }).format(last - first)} (${new Intl.NumberFormat(loc(), { maximumFractionDigits: 2, signDisplay: 'always' }).format(pct)}%)` + (st.hist.note ? ` · ${st.hist.note}` : '');
  chg.className = 'chg ' + (pct >= 0 ? 'up' : 'down');

  const padL = 8, padR = 64, padT = 12, padB = 26;
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const span = hi - lo || hi * 0.01 || 1;
  const yLo = lo - span * 0.08, yHi = hi + span * 0.08;
  const x = tm => padL + (tm - t0) / (t1 - t0) * (W - padL - padR);
  const y = v => padT + (yHi - v) / (yHi - yLo) * (H - padT - padB);
  geo = { pts, x, y, W, H, padT, padB };

  const defs = el('defs', {}, svg);
  const g = el('linearGradient', { id: 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#ff4f00', 'stop-opacity': .28 }, g);
  el('stop', { offset: 1, 'stop-color': '#ff4f00', 'stop-opacity': 0 }, g);

  for (let i = 0; i <= 4; i++) {
    const v = yLo + (yHi - yLo) * (i + 0.5) / 5;
    const yy = y(v);
    el('line', { x1: padL, x2: W - padR + 4, y1: yy, y2: yy, class: 'grid' }, svg);
    const tx = el('text', { x: W - padR + 8, y: yy + 4, class: 'lab' }, svg); tx.textContent = sig(v);
  }
  const nT = W < 480 ? 3 : W < 900 ? 4 : 5;
  for (let i = 0; i < nT; i++) {
    const tm = t0 + (t1 - t0) * i / (nT - 1);
    const d = new Date(tm);
    const o = st.range > 400 ? { year: 'numeric' } : st.range > 40 ? { month: 'short' } : { month: 'short', day: 'numeric' };
    const tx = el('text', { x: x(tm), y: H - 6, class: 'lab', 'text-anchor': i === 0 ? 'start' : i === nT - 1 ? 'end' : 'middle' }, svg);
    tx.textContent = d.toLocaleDateString(loc(), o);
  }
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
  el('path', { d: `${line}L${x(t1).toFixed(1)},${H - padB}L${x(t0).toFixed(1)},${H - padB}Z`, class: 'area' }, svg);
  el('path', { d: line, class: 'ln' }, svg);
  el('circle', { cx: x(t1), cy: y(last), r: 4.5, class: 'dot' }, svg);
  geo.cross = el('line', { y1: padT, y2: H - padB, class: 'cross', visibility: 'hidden' }, svg);
  geo.dot = el('circle', { r: 5, class: 'dot', visibility: 'hidden' }, svg);
}
function hover(ev) {
  if (!geo) return;
  const r = svg.getBoundingClientRect();
  const px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
  let best = geo.pts[0], bd = Infinity;
  for (const p of geo.pts) { const d = Math.abs(geo.x(p[0]) - px); if (d < bd) { bd = d; best = p; } }
  const cx = geo.x(best[0]), cy = geo.y(best[1]);
  geo.cross.setAttribute('x1', cx); geo.cross.setAttribute('x2', cx); geo.cross.setAttribute('visibility', 'visible');
  geo.dot.setAttribute('cx', cx); geo.dot.setAttribute('cy', cy); geo.dot.setAttribute('visibility', 'visible');
  const tip = $('tip');
  tip.hidden = false;
  tip.textContent = `${new Date(best[0]).toLocaleDateString(loc())}  ${fmt(best[1])}`;
  const w = tip.offsetWidth;
  tip.style.left = Math.max(w / 2, Math.min(r.width - w / 2, cx)) + 'px';
}
function unhover() {
  $('tip').hidden = true;
  if (geo?.cross) { geo.cross.setAttribute('visibility', 'hidden'); geo.dot.setAttribute('visibility', 'hidden'); }
}
svg.addEventListener('pointermove', hover);
svg.addEventListener('pointerdown', hover);
svg.addEventListener('pointerleave', unhover);
const chartRO = new ResizeObserver(() => draw());
chartRO.observe(svg);

// ---------- Események ----------
$('amount').value = st.amount;
$('spread').value = st.spread;
document.querySelectorAll('.ranges button').forEach(b => b.classList.toggle('on', +b.dataset.r === st.range));
$('amount').addEventListener('input', () => { store.set('amount', $('amount').value); renderConv(); });
$('spread').addEventListener('change', () => { store.set('spread', $('spread').value); renderConv(); });
$('fromBtn').onclick = () => openPicker('from');
$('toBtn').onclick = () => openPicker('to');
$('addFav').onclick = () => openPicker('fav');
$('search').addEventListener('input', renderPicker);
$('search').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); const f = $('curList').querySelector('.c'); if (f) f.click(); }
});
$('picker').addEventListener('click', e => { if (e.target === $('picker')) $('picker').close(); });
$('swap').onclick = () => {
  [st.from, st.to] = [st.to, st.from];
  store.set('from', st.from); store.set('to', st.to);
  renderConv(); refreshChart();
};
document.querySelectorAll('.ranges button').forEach(b => b.onclick = () => {
  st.range = +b.dataset.r; store.set('range', st.range);
  document.querySelectorAll('.ranges button').forEach(x => x.classList.toggle('on', x === b));
  refreshChart();
});
$('lang').onclick = () => {
  st.lang = st.lang === 'hu' ? 'en' : 'hu'; store.set('lang', st.lang);
  applyLang(); renderConv(); histCache.clear(); refreshChart();
};
$('theme').onclick = () => {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('arf.theme', root.dataset.theme); } catch (e) {}
};
window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#([a-z]{3})-([a-z]{3})$/i);
  if (m && (m[1].toUpperCase() !== st.from || m[2].toUpperCase() !== st.to)) { st.from = m[1].toUpperCase(); st.to = m[2].toUpperCase(); renderConv(); refreshChart(); }
});
window.addEventListener('online', () => boot());

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('install').hidden = false; });
$('install').onclick = async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('install').hidden = true; };
window.addEventListener('appinstalled', () => { $('install').hidden = true; });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

async function boot() {
  applyLang();
  renderConv();
  await loadLatest();
  if (st.latest && (!st.latest.rates[st.from] || !st.latest.rates[st.to])) { st.from = 'EUR'; st.to = 'HUF'; }
  renderConv();
  refreshChart();
}
boot();
}
