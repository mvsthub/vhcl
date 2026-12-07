/* Business Overview > KPI Overview, KPI Table and KPI Revenue.
   Reads the Google Sheet tabs "KPI Overview - KPI Table" and "KPI Overview - Revenue Stream".
   The charts and filters are built from the columns found in each tab (text, number, date), so they follow the sheet.
   Needs script.js ($, $$, api, esc, toast, mk, charts, can, canKpiEdit, showTab, isoD, dmy, pct, tok, role). */
const KPI = { table: null, revenue: null, dsum: null, dded: null, drev: null, lic: null, csum: null, cresp: null, mcamp: null, mplan: null, hstat: null, hturn: null, htrain: null, fov: null, fpt: null, fsv: null, fw1: null, fw2: null, fw3: null, fhq: null, fbs: null, fcf: null, ftr: null, bud: null };
const KEYS = ['table', 'revenue', 'dsum', 'dded', 'drev', 'lic', 'csum', 'cresp', 'mcamp', 'mplan', 'hstat', 'hturn', 'htrain'];          // every tab that has a table page
const KTITLE = { table: 'KPI Table', revenue: 'Revenue Stream', dsum: 'Deduction Summary', dded: 'Deduction (by hospital)', drev: 'Revenue (by hospital)', lic: 'License and Certificate', csum: 'CFS Summary', cresp: 'Respondent List', mcamp: 'Marketing Campaign', mplan: 'Marketing Planner', hstat: 'Manpower Status', hturn: 'Manpower Turnover', htrain: 'Training', fov: 'P&L Overview', fpt: 'P&L - Project Type', fsv: 'P&L - Total Company by Service', fw1: 'P&L - WR1', fw2: 'P&L - WR2', fw3: 'P&L - WR3', fhq: 'HQ', fbs: 'Balance Sheet', fcf: 'Cashflow', ftr: 'Trade Receivable and Payable', bud: 'Budget' };
const ksel = { table: {}, revenue: {}, dsum: {} };    // chosen filter values
const ksort = Object.fromEntries(KEYS.map(k => [k, { i: -1, d: 1 }]));
const PAL = ['#3b82f6', '#f28c28', '#2fb67c', '#8b5cf6', '#e5484d', '#06b6d4', '#f5c542', '#a855f7', '#64748b', '#14b8a6'];
const PCT_HDR = /%|rate|ratio|percent|achiev|score|conversion|margin|target|goal/i;      // these are averaged, not summed
let kEdit = null;

const nm = v => { if (typeof v === 'number') return v; const t = String(v ?? '').replace(/[,\s]|RM/gi, ''); return t !== '' && !isNaN(Number(t)) ? Number(t) : null; };
const cmpV = (a, b) => { const x = nm(a), y = nm(b); return x !== null && y !== null ? x - y : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }); };
const optLabel = (c, v) => /target/i.test(c.h) && /^0?\.\d+$/.test(String(v)) ? `${+(Number(v) * 100).toFixed(4)}%` : kdisp(v);   // 0.005 -> 0.5%, 0.85 -> 85% in the Target filters
const kdisp = v => isoD(v) ? dmy(v) : String(v ?? '');

const canEditKey = k => k === 'lic' ? canLicEdit() : k === 'csum' || k === 'cresp' ? canCfsEdit() : k === 'mcamp' || k === 'mplan' ? canMktEdit() : k === 'hstat' || k === 'hturn' || k === 'htrain' ? canHrEdit() : canKpiEdit();   // who sees Edit / Submit New on each table
const kpiWant = new Set();                          // tabs of the pages opened so far; only these are loaded and refreshed
const PAGE_KEYS = [[/^bo-kpi/, ['table', 'revenue']], [/^bo-ded/, ['dsum', 'dded', 'drev']], [/^(lic|licT)$/, ['lic']], [/^bo-cfs/, ['csum', 'cresp']], [/^bo-mkt/, ['mcamp', 'mplan']], [/^bo-hr/, ['hstat', 'hturn', 'htrain']], [/^bo-bud/, ['bud']],
  [/^bo-fin$/, ['fov']]];
function kpiNeed(t) {                                // called whenever a page opens
  const hit = PAGE_KEYS.find(p => p[0].test(t)); if (!hit) return;
  const add = hit[1].filter(x => !kpiWant.has(x)); add.forEach(x => kpiWant.add(x));
  if (add.length) loadKpi(true);
}
async function loadKpi(quiet) {
  if (!kpiWant.size) return;
  try {
    const j = await api('kpiData', { keys: [...kpiWant] }); lastVer = j.ver;
    Object.keys(j.tabs).forEach(x => { KPI[x] = j.tabs[x]; const t = KPI[x]; if (t && t.rows) t.rows.forEach((r, i) => { r.d = t.disp[i]; }); });   // each row remembers how the sheet displays its cells (so a % cell can be told apart from an RM cell)
    $('#kpiAsof').textContent = 'updated ' + new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' });
    renderKpiAll();
  } catch (e) { if (!quiet) toast(e.message); }
}
function renderKpiAll() { KEYS.forEach(k => { if (k === 'table' || k === 'revenue') renderKpi(k); renderKpiTable(k); }); renderLic(); if (typeof renderDed === 'function') renderDed(); if (typeof renderCfs === 'function') renderCfs(); if (typeof renderMkt === 'function') renderMkt(); if (typeof renderHr === 'function') renderHr(); if (typeof renderFin === 'function') renderFin(); if (typeof renderBud === 'function') renderBud(); }

/* ---------- reading the columns ---------- */
function analyse(ds) {
  return ds.headers.map((h, i) => {
    const vals = ds.rows.map(r => r[i]).filter(v => v !== '' && v != null), n = vals.length;
    const date = n > 0 && vals.every(isoD);
    const numeric = n > 0 && vals.filter(v => nm(v) !== null).length / n >= 0.8;
    const idLike = /^(no\.?|id|bil|#|sn|s\/n)$/i.test(h);
    const isPct = numeric && vals.every(v => typeof v === 'number') && ds.rows.every((r, ri) => r[i] === '' || r[i] == null || /%\s*$/.test(String(ds.disp[ri][i])));   // a column is a % column only if every filled cell shows %
    return { i, h, type: date ? 'date' : idLike ? 'id' : numeric ? 'num' : 'text', pct: isPct, distinct: new Set(vals.map(String)).size, n };
  });
}
function plan(ds) {
  const cols = analyse(ds), nums = cols.filter(c => c.type === 'num'), texts = cols.filter(c => c.type === 'text');
  const label = texts.find(c => c.distinct >= 3) || texts[0];
  const cats = texts.filter(c => c !== label && c.distinct >= 2 && c.distinct <= 12 && c.distinct < c.n && !/^(respondent|name|nama|full name|email|phone|tel|contact)|comment|remark|address/i.test(c.h)).slice(0, 3);
  const period = cols.find(c => c.type === 'date') || texts.find(c => c !== label && /month|period|quarter|year|date|week/i.test(c.h) && c.distinct <= 36);
  const tgt = nums.find(c => /target|budget|plan|forecast|approved|establish/i.test(c.h));
  const act = nums.find(c => c !== tgt && /actual|ytd|achieved|result|current|revenue|amount|spend|cost/i.test(c.h));
  return { cols, nums, label, cats, period, tgt, act };
}
const isAvg = c => c.pct || PCT_HDR.test(c.h);
const numv = (r, c) => { const v = nm(r[c.i]); if (v === null) return null; return typeof r[c.i] === 'number' && r.d && /%\s*$/.test(String(r.d[c.i])) ? v * 100 : v; };   // a cell shown as 0.89% is 89, an RM cell stays as it is
function agg(rs, c) {
  const v = rs.map(r => numv(r, c)).filter(x => x !== null); if (!v.length) return null;
  const s = v.reduce((a, b) => a + b, 0); return +(isAvg(c) ? s / v.length : s).toFixed(2);
}
const fmtN = (v, c) => v === null ? '-' : v.toLocaleString('en-MY', { maximumFractionDigits: 2 }) + (c.pct ? '%' : '');
/* legend that draws dashed target lines as dashed lines (and bars as small squares) */
const dashLegend = { position: 'bottom', labels: { usePointStyle: true, boxWidth: 30, generateLabels: ch => Chart.defaults.plugins.legend.labels.generateLabels(ch).map(it => {
  const d = ch.data.datasets[it.datasetIndex], isLine = (d.type || ch.config.type) === 'line';
  it.pointStyle = isLine ? 'line' : 'rect'; if (isLine) { it.pointStyleWidth = 30; if (d.borderDash) it.lineDash = [5, 3]; }
  return it; }) } };
const nk = v => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();     // same text with different spacing or capitals counts as one value
const groups = (rs, c, order) => {                    // rows grouped by the values of column c
  const m = new Map(); rs.forEach(r => { const key = nk(r[c.i]); if (!m.has(key)) m.set(key, { label: String(r[c.i] ?? '').trim().replace(/\s+/g, ' '), rows: [] }); m.get(key).rows.push(r); });
  const g = [...m.values()].map(x => [x.label, x.rows]); if (order === 'sort') g.sort((a, b) => cmpV(a[0], b[0]));
  return g;
};

/* ---------- KPI Overview dashboard ---------- */
let kview = 'val';                                    // KPI table bar chart: actual values or % of target
const rsel = { col: null, sub: {} };                   // revenue: chosen value column and the clicked slice of each pie
const MAINS = ['Workshop', 'Mobile Service', 'Fleet Service', 'Reimbursable Work', 'Dealership'];
const col = i => String.fromCharCode(65 + i);
const fmtM = v => v == null ? '-' : v.toLocaleString('en-MY', { maximumFractionDigits: 2 });
const cellNum = (raw, disp) => {                      // number from a cell: 0.9 shown as 90% -> 90, "RM2.63m" -> 2630000, "(1.0m)" -> -1000000
  if (typeof raw === 'number') return /%\s*$/.test(String(disp)) ? raw * 100 : raw;
  const t = String(disp || raw || '').replace(/,/g, ''), m = t.match(/\d+(\.\d+)?/); if (!m) return null;
  let v = parseFloat(m[0]); if (/\d\s*m\b/i.test(t)) v *= 1e6; else if (/\d\s*k\b/i.test(t)) v *= 1e3;
  return /^\s*\(.*\)\s*$/.test(t) || /-\s*(RM)?\s*\d/i.test(t) ? -v : v;
};
const kcard = (t, v, s, c) => `<div class="kpi${t.length > 17 ? ' kw' : ''}" style="--c:${c}"><small>${esc(t)}</small><b>${v}</b><span>${esc(s)}</span></div>`;
const kpanel = (title, id, tall) => `<div class="panel"><h2>${title}</h2><div class="cv${tall ? ' tall' : ''}"><canvas id="${id}"></canvas></div></div>`;
const kclear = key => Object.keys(charts).filter(id => id.startsWith('kcv_' + key)).forEach(id => { charts[id].destroy(); delete charts[id]; });

function renderKpi(key, keepBar) {
  const ds = KPI[key], bar = $('#kf-' + key);
  if (!ds || ds.error || !ds.headers.length) {
    bar.innerHTML = `<span class="sub">${esc(ds && ds.error ? ds.error : ds ? 'No data found in this tab yet.' : 'Loading...')}</span>`;
    $('#kk-' + key).innerHTML = $('#kg-' + key).innerHTML = ''; return;
  }
  kclear(key);
  try { (key === 'revenue' ? renderRevenue : renderKpiCharts)(ds, key, keepBar); }
  catch (e) { $('#kg-' + key).innerHTML = `<div class="panel" style="grid-column:1/-1">Could not draw the charts: ${esc(e.message)}</div>`; }
}

/* KPI Table: weightage pie + Target (column D) vs Status June 2026 (column F) double bars */
function renderKpiCharts(ds, key, keepBar) {
  const H = ds.headers, f = re => H.findIndex(h => re.test(h));
  let ki = f(/key performance indicator|^kpi/i);
  if (ki < 0) ki = H.findIndex((h, i) => ds.rows.some(r => typeof r[i] === 'string' && r[i].trim() && nm(r[i]) === null));
  const wi = f(/weight/i), ti = 3, si = 5, tName = H[ti] || 'Target', sName = H[si] || 'Status', pl = plan(ds);
  if (!keepBar) {
    const fc = [pl.label && pl.label.distinct <= 40 ? pl.label : null, ...pl.cats, pl.period && pl.period.distinct <= 36 ? pl.period : null].filter((c, i, a) => c && a.indexOf(c) === i);
    $('#kf-' + key).innerHTML = fc.map(c => {
      const vals = [...new Set(ds.rows.map(r => r[c.i]).filter(v => v !== '' && v != null).map(String))].sort(cmpV);
      if (ksel[key][c.i] && !vals.includes(ksel[key][c.i])) ksel[key][c.i] = '';
      return `<label>${esc(c.h)} <select data-k="${key}" data-kc="${c.i}"><option value="">All</option>${vals.map(v => `<option value="${esc(v)}"${ksel[key][c.i] === v ? ' selected' : ''}>${esc(optLabel(c, v))}</option>`).join('')}</select></label>`;
    }).join('') + `<label>Bar values <select data-kview="1"><option value="val"${kview === 'val' ? ' selected' : ''}>Actual values</option><option value="pct"${kview === 'pct' ? ' selected' : ''}>% of target</option></select></label><button class="btn" data-kreset="${key}">Reset</button>`;
  }
  const idx = ds.rows.map((_, i) => i).filter(i => Object.entries(ksel[key]).every(([c, v]) => !v || String(ds.rows[i][c]) === v));
  const items = idx.map(i => { const r = ds.rows[i], d = ds.disp[i]; return { name: String(r[ki] ?? '').trim(), w: wi >= 0 ? cellNum(r[wi], d[wi]) : null, t: cellNum(r[ti], d[ti]), s: cellNum(r[si], d[si]) }; })
    .filter(x => x.name && !/^total/i.test(x.name) && (x.w !== null || x.t !== null || x.s !== null));
  const wsum = items.reduce((a, x) => a + (x.w || 0), 0), wPct = wi >= 0 && ds.disp.some(r => /%\s*$/.test(String(r[wi])));
  $('#kk-' + key).innerHTML = kcard('KPIs', items.length, idx.length === ds.rows.length ? 'all rows' : 'filtered', PAL[0]) + (wi >= 0 ? kcard('Total weightage', fmtM(+wsum.toFixed(2)) + (wPct ? '%' : ''), 'sum of ' + H[wi], PAL[2]) : '');
  const out = [], leg = { position: 'bottom' };
  const wl = items.filter(x => x.w > 0);
  out.push(wl.length ? kpanel('Weightage by Key Performance Indicator', 'kcv_table_0', 1) : `<div class="panel"><h2>Weightage by Key Performance Indicator</h2><p class="sub">No "Weightage" column found in the tab.</p></div>`);
  const bl = items.filter(x => x.t !== null || x.s !== null), pctMode = kview === 'pct';
  out.push(kpanel(`${esc(tName)} vs ${esc(sName)} by Key Performance Indicator`, 'kcv_table_1', 1));
  $('#kg-' + key).innerHTML = out.join('');
  if (wl.length) mk('kcv_table_0', { type: 'pie', data: { labels: wl.map(x => x.name), datasets: [{ data: wl.map(x => x.w), backgroundColor: wl.map((_, n) => PAL[n % PAL.length]), borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'right', labels: { boxWidth: 12 } }, tooltip: { callbacks: { label: c => ` ${c.label}: ${c.raw}${wPct ? '%' : ''}` } } } } });
  mk('kcv_table_1', { type: 'bar', data: { labels: bl.map(x => x.name), datasets: [
      { label: pctMode ? tName + ' (100%)' : tName, backgroundColor: PAL[0], data: bl.map(x => pctMode ? (x.t ? 100 : null) : x.t) },
      { label: pctMode ? sName + ' (% of target)' : sName, backgroundColor: PAL[1], data: bl.map(x => pctMode ? (x.t ? +(x.s / x.t * 100).toFixed(1) : null) : x.s) }] },
    options: { indexAxis: 'y', plugins: { legend: leg, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmtM(c.raw)}` } } } } });
}

/* Revenue Stream: pies by stream with a sub-pie on click. Column C = Secured (CA), column D = Unsecured (NCA) */
function renderRevenue(ds, key, keepBar) {
  const H = ds.headers, R = ds.rows, D = ds.disp;
  const lab = r => { for (let c = 0; c < Math.min(3, H.length); c++) { const v = R[r][c]; if (typeof v === 'string' && v.trim() && nm(v) === null && !isoD(v)) return v.trim(); } return ''; };
  const nk = t => String(t).toLowerCase().replace(/^\s*[\da-z]{1,2}[.)]\s+/, '').replace(/[^a-z0-9]/g, '').replace(/s$/, '');
  const labels = R.map((_, i) => lab(i)), keys = labels.map(nk);
  const found = MAINS.map(m => ({ name: m, r: keys.indexOf(nk(m)) })).filter(x => x.r >= 0).sort((a, b) => a.r - b.r);
  if (!found.length) {
    $('#kf-' + key).innerHTML = ''; $('#kk-' + key).innerHTML = '';
    $('#kg-' + key).innerHTML = `<div class="panel" style="grid-column:1/-1">Could not find the rows ${MAINS.join(', ')} in the tab. First labels found: ${esc(labels.filter(Boolean).slice(0, 8).join(', '))}</div>`; return;
  }
  const totalRow = keys.findIndex(k => k.startsWith('total'));
  const caVal = ds.top && ds.top.raw[2] ? cellNum(ds.top.raw[2][2], ds.top.disp[2][2]) : null;   // cell C3: the single Secured (CA) value
  const kidsOf = (x, cc) => {                         // sub-rows under a stream, up to the next stream, a "Total" row or a blank label
    const next = found.find(y => y.r > x.r), end = Math.min(next ? next.r : R.length, totalRow > x.r ? totalRow : R.length), out = [];
    for (let j = x.r + 1; j < end && labels[j]; j++) { const v = cellNum(R[j][cc], D[j][cc]); if (v !== null) out.push({ name: labels[j], v }); }
    return out;
  };
  const valsFor = cc => found.map(x => { const ch = kidsOf(x, cc), own = cellNum(R[x.r][cc], D[x.r][cc]); return { name: x.name, v: own !== null && own > 0 ? own : ch.reduce((a, y) => a + y.v, 0), kids: ch }; });
  const textCol = c => { const v = R.map(r => r[c]).filter(x => x !== '' && x != null); return v.length > 0 && v.filter(x => typeof x === 'string' && /[a-z]{3}/i.test(x)).length / v.length > 0.5; };
  const numCols = H.map((_, i) => i).filter(i => i > 0 && !textCol(i) && (valsFor(i).some(s => s.v > 0) || (totalRow >= 0 && cellNum(R[totalRow][i], D[totalRow][i]) !== null)));
  if (caVal !== null && !numCols.includes(2)) { numCols.push(2); numCols.sort((a, b) => a - b); }
  const secIdx = numCols.includes(2) ? 2 : numCols.find(i => /^secured/i.test(H[i]));       // Secured (CA)   = column C
  const unsIdx = numCols.includes(3) ? 3 : numCols.find(i => /unsecured/i.test(H[i]));     // Unsecured (NCA) = column D
  const isSec = i => i === secIdx || (/secured/i.test(H[i]) && !/unsecured/i.test(H[i]));
  const cname = i => i === secIdx ? 'Secured (CA)' : i === unsIdx ? 'Unsecured (NCA)' : H[i];
  if (rsel.col === null || !numCols.includes(rsel.col)) rsel.col = unsIdx ?? numCols[0];   // default: Unsecured (NCA)
  const pc = rsel.col;
  if (!keepBar) $('#kf-' + key).innerHTML = `<label>Show <select data-krc="1">${numCols.map(i => `<option value="${i}"${i === pc ? ' selected' : ''}>${esc(cname(i))}</option>`).join('')}</select></label><button class="btn" data-kreset="${key}">Reset</button>`;
  // cards: Secured (CA) first, then Unsecured (NCA), then the rest. Uses the sheet's own Total row when there is one, otherwise the sum of the streams.
  const order = [secIdx, unsIdx, ...numCols].filter((v, n, a) => v !== undefined && a.indexOf(v) === n).slice(0, 4);
  $('#kk-' + key).innerHTML = order.map((i, n) => {
    let tv = totalRow >= 0 ? cellNum(R[totalRow][i], D[totalRow][i]) : null, v = tv !== null ? tv : valsFor(i).reduce((a, x) => a + x.v, 0), note = tv !== null ? `from the "${labels[totalRow]}" row` : 'sum of the streams';
    if (!v && isSec(i) && caVal !== null) { v = caVal; note = 'from cell C3'; }
    return kcard((/^total/i.test(cname(i)) ? '' : 'Total ') + cname(i), fmtM(v), note, PAL[n % PAL.length]);
  }).join('') + `<div class="sub" style="grid-column:1/-1;flex:0 0 100%">Data check: ${[secIdx, unsIdx].filter(v => v !== undefined).map(i => `column ${col(i)} = ${cname(i)}`).join(', ')}. Rows found: ${found.map(x => `${esc(x.name)} (sheet row ${ds.rowNums[x.r]})`).join(', ')}${found.length < MAINS.length ? '. Not found: ' + esc(MAINS.filter(m => !found.some(x => x.name === m)).join(', ')) : ''}.</div>`;
  // the pie for the column chosen in "Show" (default Unsecured (NCA)); choosing a Secured column shows the single "CA" slice from cell C3
  const sets = [{ id: 'p', c: pc, title: isSec(pc) ? 'Secured by revenue stream' : `${cname(pc)} by revenue stream` }];   // one pie (plus its sub-pie) for the column chosen in "Show"
  sets.forEach(b => {
    b.streams = valsFor(b.c).filter(x => x.v > 0);
    if (b.streams.length < 2 && (b.id === 's' || isSec(b.c)) && caVal !== null && caVal > 0) { b.streams = [{ name: 'CA', v: caVal, kids: [] }]; b.single = true; }   // only one value (cell C3): one slice named CA
    b.tot = b.streams.reduce((a, x) => a + x.v, 0);
  });
  $('#kg-' + key).innerHTML = sets.map(b => b.streams.length
    ? `<div class="panel"><h2>${esc(b.title)}${b.single ? ' <span style="font-weight:400;color:var(--mute)">(cell C3)</span>' : ' <span style="font-weight:400;color:var(--mute)">(click a slice)</span>'}</h2><div class="cv"><canvas id="kcv_revenue_${b.id}"></canvas></div></div>` +
      (b.single ? '' : `<div class="panel"><h2 id="rsubt_${b.id}"></h2><div class="cv"><canvas id="kcv_revenue_${b.id}_sub"></canvas></div></div>`)
    : `<div class="panel" style="grid-column:1/-1">${esc(b.title)}: no values found in column ${col(b.c)} (and cell C3 is empty).</div>`).join('');
  const share = (v, t) => `${fmtM(v)} (${t ? pct(v, t) : 0}%)`;
  sets.filter(b => b.streams.length).forEach(b => {
    const drawSub = () => {
      const s = b.streams.find(x => x.name === rsel.sub[b.id]) || b.streams[0]; rsel.sub[b.id] = s.name;
      const kids = s.kids.filter(y => y.v > 0), parts = kids.length ? kids : [{ name: s.name, v: s.v }], t = parts.reduce((a, y) => a + y.v, 0);
      $('#rsubt_' + b.id).textContent = `${s.name} breakdown`;
      mk(`kcv_revenue_${b.id}_sub`, { type: 'pie', data: { labels: parts.map(y => y.name), datasets: [{ data: parts.map(y => y.v), backgroundColor: parts.map((_, n) => PAL[(n + 2) % PAL.length]), borderWidth: 0 }] },
        options: { plugins: { legend: { position: 'right', labels: { boxWidth: 12 } }, tooltip: { callbacks: { label: x => ` ${x.label}: ${share(x.raw, t)}` } } } } });
    };
    mk(`kcv_revenue_${b.id}`, { type: 'pie', data: { labels: b.streams.map(x => x.name), datasets: [{ data: b.streams.map(x => x.v), backgroundColor: b.streams.map((_, n) => PAL[n % PAL.length]), borderWidth: 0 }] },
      options: { onClick: (e, els) => { if (els.length && !b.single) { rsel.sub[b.id] = b.streams[els[0].index].name; drawSub(); } }, onHover: (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
        plugins: { legend: { position: 'right', labels: { boxWidth: 12 } }, tooltip: { callbacks: { label: x => ` ${x.label}: ${share(x.raw, b.tot)}` } } } } });
    if (!b.single) drawSub();
  });
}

/* ---------- KPI Table and KPI Revenue pages ---------- */
/* special table layouts: columns to hide and merged (grouped) headers. Column numbers start at 0 (A = 0). */
const TABLE_VIEW = {
  htrain: { hide: [0], hideForm: true, formNames: { 2: 'Budget > HRDC (RM)', 3: 'Budget > MVSB (RM)', 4: 'Actual > HRDC (RM)', 5: 'Actual > MVSB (RM)', 6: 'Balance > HRDC (RM)', 7: 'Balance > MVSB (RM)' }, groups: [[2, 3, 'BUDGET'], [4, 5, 'UTILIZED'], [6, 7, 'BALANCE']], sub: { 2: 'HRDC', 3: 'MVSB', 4: 'HRDC', 5: 'MVSB', 6: 'HRDC', 7: 'MVSB' } },     // used only if the exact sheet view is not available
  mplan: { hide: [0] }, hturn: { hide: [0] },                                                                                                  // "Column 1" is not shown in these tables
  dsum: { hide: [0], rename: { 2: 'DEDUCTION PERCENTAGE 2025', 3: 'DEDUCTION PERCENTAGE 2026', 4: 'DEDUCTION PERCENTAGE 2027' },                // Column 1 hidden, headers renamed, the row holding the years is not shown
    skipRow: r => [2, 3, 4].every(i => /^\s*20\d\d\s*$/.test(String(r[i] ?? ''))) }
};
const tvName = (key, i, dflt) => TABLE_VIEW[key] && TABLE_VIEW[key].rename && TABLE_VIEW[key].rename[i] || dflt;
function renderSheetView(key, ds) {                  // the tab drawn like the sheet: same text, merged cells, bold and alignment, with grid lines
  const v = ds.view, tbl = $('#kd-' + key), ed = canEditKey(key), skip = new Set(), tops = new Map();
  v.merges.forEach(([r, c, nr, nc]) => { tops.set(r + ',' + c, [nr, nc]); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (i || j) skip.add((r + i) + ',' + (c + j)); });
  const rowIdx = new Map(ds.rowNums.map((n, i) => [n, i]));                    // sheet row -> data row index (so a row can be clicked to edit it)
  tbl.className = 'sheetview';
  tbl.innerHTML = v.disp.map((row, r) => {
    const idx = rowIdx.get(v.r0 + r);
    return `<tr${ed && idx !== undefined ? ` class="ed" data-ki="${idx}" title="Click to edit this row"` : ''}>` + row.map((t, c) => {
      if (skip.has(r + ',' + c)) return ''; const m = tops.get(r + ',' + c), al = v.align[r][c], numeric = /^[\s(]*[-+]?(RM|\$)?\s*[\d,.]+%?\)?\s*$/i.test(t);
      return `<td${m ? ` rowspan="${m[0]}" colspan="${m[1]}"` : ''} style="text-align:${!al || al === 'general' ? (numeric ? 'right' : 'left') : al}${v.bold[r][c] ? ';font-weight:700' : ''}">${esc(t)}</td>`;
    }).join('') + '</tr>';
  }).join('');
  const q = $('#kq-' + key); if (q) q.closest('.panel').style.display = 'none';   // searching a drawn sheet makes no sense
}
function renderKpiTable(key) {
  const ds = KPI[key], tbl = $('#kd-' + key);
  if (!ds || ds.error) { tbl.innerHTML = `<tr><td>${esc(ds ? ds.error : 'Loading...')}</td></tr>`; return; }
  if (ds.view) return renderSheetView(key, ds);
  const q = $('#kq-' + key).value.toLowerCase(), ed = canEditKey(key), so = ksort[key], tv = TABLE_VIEW[key];
  const vis = ds.headers.map((_, i) => i).filter(i => !(tv && tv.hide.includes(i)));
  const idx = ds.rows.map((_, i) => i).filter(i => (!q || ds.disp[i].join(' ').toLowerCase().includes(q)) && !(tv && tv.skipRow && tv.skipRow(ds.rows[i])));
  if (so.i >= 0) idx.sort((a, b) => cmpV(ds.rows[a][so.i], ds.rows[b][so.i]) * so.d || a - b);
  $('#kn-' + key).textContent = idx.length + ' rows';
  const label = i => tvName(key, i, tv && tv.sub && tv.sub[i] && /^Column \d+$/.test(ds.headers[i]) ? tv.sub[i] : ds.headers[i]);
  const sb = i => `<button class="sortbtn" data-ks="${key}" data-ci="${i}">${esc(label(i))}<span>${so.i === i ? (so.d > 0 ? '\u25B2' : '\u25BC') : ''}</span></button>`;
  const grouped = !!(tv && tv.groups), rs = grouped ? ' rowspan="2"' : '';
  let r1 = '', r2 = '';
  vis.forEach(i => {
    const g = grouped && tv.groups.find(x => x[0] === i || x[1] === i);
    if (!g) r1 += `<th${rs}>${sb(i)}</th>`;
    else { if (g[0] === i) r1 += `<th colspan="2" class="gc">${esc(g[2])}</th>`; r2 += `<th>${sb(i)}</th>`; }          // merged group header, centred
  });
  if (ed) r1 += `<th${rs}></th>`;
  tbl.innerHTML = '<tr>' + r1 + '</tr>' + (grouped ? '<tr>' + r2 + '</tr>' : '') +
    idx.map(i => '<tr>' + vis.map(c => `<td>${esc(isoD(ds.rows[i][c]) ? dmy(ds.rows[i][c]) : ds.disp[i][c])}</td>`).join('') + (ed ? `<td><button class="btn sm" data-ke="${key}" data-ki="${i}">Edit</button></td>` : '') + '</tr>').join('');
}

/* ---------- Edit a row, or add a new one (Webmaster and Manager; License and Certificate also Mechanic) ---------- */
const kNumShown = (c, v) => v === '' || v == null ? '' : String(c.pct ? +(nm(v) * 100).toFixed(4) : nm(v) ?? v);
function openKpiEdit(key, i) {                        // i = index of the row to edit, or -1 for a new row
  if (!KPI[key] || KPI[key].error) { toast(KPI[key] ? KPI[key].error : 'The tab is still loading. Try again in a moment.'); return; }
  const ds = KPI[key], tv = TABLE_VIEW[key], cols = analyse(ds).filter(c => !(tv && tv.hideForm && tv.hide.includes(c.i))), isNew = i < 0, r = isNew ? [] : ds.rows[i];
  kEdit = { key, i, cols, isNew, pcts: {} };
  $('#kpiDlgTitle').textContent = isNew ? 'Add to ' + KTITLE[key] : 'Edit ' + KTITLE[key] + ' row';
  $('#kpiForm').innerHTML = cols.map(c => {
    const v = r[c.i] ?? '', pc = kEdit.pcts[c.i] = isNew ? c.pct : (typeof v === 'number' && /%\s*$/.test(String(ds.disp[i][c.i]))), calc = isNew ? ds.f.some(row => row[c.i]) : ds.f[i][c.i], ro = calc ? ' disabled' : '', long = c.type === 'text' && (String(v).length > 60 || /\n/.test(v));
    const inp = c.type === 'date' ? `<input type="date" name="c${c.i}" value="${isoD(v) ? v : ''}"${ro}>`
      : c.type === 'num' ? `<input type="number" step="any" name="c${c.i}" value="${esc(kNumShown({ pct: pc }, v))}"${ro}>`
      : long ? `<textarea name="c${c.i}" rows="3"${ro}>${esc(v)}</textarea>` : `<input name="c${c.i}" value="${esc(v)}"${ro}>`;
    const fnm = tv && tv.formNames && tv.formNames[c.i];                                     // fixed field names for this form (the Training form)
    return `<label${long ? ' class="full"' : ''}${fnm && calc ? ' title="Calculated in the sheet"' : ''}>${fnm ? esc(fnm) : esc(tvName(key, c.i, c.h)) + (pc ? ' (%)' : '') + (calc ? (isNew ? ' (calculated automatically)' : ' (calculated in the sheet)') : '')}${inp}</label>`;
  }).join('') + `<div class="full"><button class="btn primary">${isNew ? 'Add row' : 'Save changes'}</button> <button type="button" class="btn" id="kpiCancel">Cancel</button></div>`;
  $('#kpiCancel').onclick = () => $('#kpiDlg').close();
  $('#kpiDlg').showModal();
}
$('#kpiForm').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, ds = KPI[kEdit.key], orig = kEdit.isNew ? [] : ds.rows[kEdit.i], changes = [];
  kEdit.cols.forEach(c => {
    const el = f.elements['c' + c.i]; if (!el || el.disabled) return;
    const before = kEdit.isNew ? '' : c.type === 'date' ? (isoD(orig[c.i]) ? orig[c.i] : '') : c.type === 'num' ? kNumShown({ pct: kEdit.pcts[c.i] }, orig[c.i]) : String(orig[c.i] ?? '');
    if (el.value !== before) changes.push({ c: c.i, v: el.value, t: c.type === 'num' ? (kEdit.pcts[c.i] ? 'pct' : 'number') : c.type });
  });
  if (!changes.length) { $('#kpiDlg').close(); return; }
  try {
    if (kEdit.isNew) await api('kpiAdd', { tab: kEdit.key, changes }); else await api('kpiUpdate', { tab: kEdit.key, row: ds.rowNums[kEdit.i], changes });
    toast(kEdit.isNew ? 'Row added to the Google Sheet' : 'Saved to the Google Sheet'); $('#kpiDlg').close(); await loadKpi(true);
  } catch (err) { toast('Could not save: ' + err.message); }
};

/* ---------- License and Certificate: cards and charts (they appear once there are enough records) ---------- */
const LIC_MIN_ROWS = 5;
function renderLic() {
  const ds = KPI.lic, cards = $('#licCards'), box = $('#licCharts');
  Object.keys(charts).filter(id => id.startsWith('kcv_lic')).forEach(id => { charts[id].destroy(); delete charts[id]; });
  if (!ds || ds.error || !ds.headers.length) { cards.innerHTML = ''; box.innerHTML = `<div class="panel hold" style="grid-column:1/-1">${esc(ds && ds.error ? ds.error : ds ? 'No data found in the "License and Certificate" tab yet.' : 'Loading...')}</div>`; return; }
  const n = ds.rows.length;
  if (n < LIC_MIN_ROWS) { cards.innerHTML = kcard('Records', n, 'in the tab', PAL[0]); box.innerHTML = `<div class="panel hold" style="grid-column:1/-1">Charts are on hold: only ${n} record(s) so far. They appear automatically from ${LIC_MIN_ROWS} records. Use <b>Table Info</b> to see or add data.</div>`; return; }
  try {
    const an = analyse(ds), dates = an.filter(c => c.type === 'date'), exp = dates.find(c => /expir|valid|due|end|luput|tamat/i.test(c.h)) || dates[dates.length - 1];
    const cats = an.filter(c => c.type === 'text' && c.distinct >= 2 && c.distinct <= 10).slice(0, 2), t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const left = exp ? ds.rows.map(r => isoD(r[exp.i]) ? Math.round((new Date(r[exp.i] + 'T00:00:00') - t0) / 864e5) : null) : [];
    const cnt = f => left.filter(d => d !== null && f(d)).length, out = [];
    cards.innerHTML = kcard('Records', n, 'in the tab', PAL[0]) + (exp ? kcard('Expired', cnt(d => d < 0), exp.h + ' before today', '#e5484d') + kcard('Due within 30 days', cnt(d => d >= 0 && d <= 30), exp.h, '#f28c28') + kcard('Due within 90 days', cnt(d => d >= 0 && d <= 90), exp.h, '#f5c542') : '');
    if (exp) {
      const labels = ['Expired'], counts = [cnt(d => d < 0)];
      for (let m = 0; m < 12; m++) { const a = new Date(t0.getFullYear(), t0.getMonth() + m, 1), b = new Date(t0.getFullYear(), t0.getMonth() + m + 1, 1); labels.push(a.toLocaleString('en-GB', { month: 'short', year: '2-digit' })); counts.push(ds.rows.filter(r => { if (!isoD(r[exp.i])) return false; const d = new Date(r[exp.i] + 'T00:00:00'); return d >= a && d < b && d >= t0; }).length); }
      out.push({ t: `${exp.h} by month (next 12 months)`, cfg: { type: 'bar', data: { labels, datasets: [{ label: 'Records', data: counts, backgroundColor: counts.map((_, x) => x === 0 ? '#e5484d' : PAL[0]) }] }, options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { display: false } } } } });
    }
    cats.forEach(cc => { const g = groups(ds.rows, cc).map(x => [x[0], x[1].length]).sort((a, b) => b[1] - a[1]); out.push({ t: `Count by ${cc.h}`, cfg: { type: 'doughnut', data: { labels: g.map(x => x[0]), datasets: [{ data: g.map(x => x[1]), backgroundColor: g.map((_, x) => PAL[x % PAL.length]), borderWidth: 0 }] }, options: { cutout: '55%', plugins: { legend: { position: 'right', labels: { boxWidth: 12 } } } } } }); });
    box.innerHTML = out.length ? out.map((x, i) => kpanel(esc(x.t), 'kcv_lic_' + i)).join('') : `<div class="panel hold" style="grid-column:1/-1">No date or category columns found to chart yet.</div>`;
    out.forEach((x, i) => mk('kcv_lic_' + i, x.cfg));
  } catch (e) { box.innerHTML = `<div class="panel" style="grid-column:1/-1">Could not draw the charts: ${esc(e.message)}</div>`; }
}

/* ---------- wiring ---------- */
$('#tab-bo-kpi').onchange = e => {
  const s = e.target.closest('[data-kc]'), v = e.target.closest('[data-kview]'), r = e.target.closest('[data-krc]');
  if (s) { ksel[s.dataset.k][s.dataset.kc] = s.value; renderKpi(s.dataset.k, true); }
  else if (v) { kview = v.value; renderKpi('table', true); }
  else if (r) { rsel.col = +r.value; renderKpi('revenue', true); }
};
$('#tab-bo-kpi').onclick = e => { const b = e.target.closest('[data-kreset]'); if (b) { ksel[b.dataset.kreset] = {}; if (b.dataset.kreset === 'table') kview = 'val'; else { rsel.col = null; rsel.sub = {}; } renderKpi(b.dataset.kreset); } };
KEYS.forEach(k => {
  $('#kq-' + k).oninput = () => renderKpiTable(k);
  $('#kd-' + k).onclick = e => {
    const h = e.target.closest('[data-ks]'), b = e.target.closest('[data-ke]');
    if (h) { const i = +h.dataset.ci, so = ksort[k]; ksort[k] = { i, d: so.i === i ? -so.d : 1 }; renderKpiTable(k); }
    else if (b) openKpiEdit(b.dataset.ke, +b.dataset.ki);
    else { const tr = e.target.closest('tr.ed'); if (tr) openKpiEdit(k, +tr.dataset.ki); }               // a row of the drawn sheet view
  };
});
$('#licNew').onclick = () => openKpiEdit('lic', -1);
$('#kpiTNew').onclick = () => openKpiEdit('table', -1); $('#kpiRNew').onclick = () => openKpiEdit('revenue', -1);
$('#kpiTblBtn').onclick = () => showTab('bo-kpit'); $('#kpiRevBtn').onclick = () => showTab('bo-kpir');
$('#kpitBack').onclick = () => showTab('bo-kpi'); $('#kpirBack').onclick = () => showTab('bo-kpi');
if (tok && role && typeof curTab !== 'undefined' && curTab) kpiNeed(curTab);       // page reload while signed in
