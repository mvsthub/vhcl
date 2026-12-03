/* Business Overview > Finance and Budget.
   Finance dashboard: tab "P&L Overview" (key fov). Ten pages with a live embed of the tabs P&L Overview, P&L - Project Type, P&L - Total Company by Service, P&L - WR1, WR2, WR3, HQ, Balance Sheet, Cashflow, Trade Receivable and Payable (each with an Edit link to Google Sheets).
   Budget dashboard: tab "Budget" (key bud), read from fixed cells (see below).
   The P&L is read as a table with one row per line item (revenue, cost of sales, gross profit, expenses, PBT ...) and one column per month, plus optional Total / YTD / Budget columns.
   Needs kpi.js, deduction.js (gat), marketing.js (n2), cfs.js and script.js. */
const FIN_PG = [['fov', 'bo-finov'], ['fpt', 'bo-finpt'], ['fsv', 'bo-finsv'], ['fw1', 'bo-finw1'], ['fw2', 'bo-finw2'], ['fw3', 'bo-finw3'], ['fhq', 'bo-finhq'], ['fbs', 'bo-finbs'], ['fcf', 'bo-fincf'], ['ftr', 'bo-fintr']];
/* The ten Finance pages show the live Google Sheet tab (published view) and the Edit button opens the same tab in Google Sheets.
   Change a sheet number here if a tab is ever replaced (the gid is the number after "gid=" in the sheet's address). */
const FIN_EDIT = 'https://docs.google.com/spreadsheets/d/1MdWEGwB8wx9_zfghU1DBhtDow7_oyx6YG12Eir3K0xc/edit?pli=1&gid=';
const FIN_EMBED = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRmpmlW4pm_HNZdHapb2sC3zJqW8WEOnYiM3E4QgcEE0lTL-gthyeTjNN7XLliRNltYLAdQ06pCopwA/pubhtml?gid=';
const FIN_GID = { fov: '1819352796', fpt: '1348841219', fsv: '405273376', fw1: '982697617', fw2: '1083725569', fw3: '821157382', fhq: '1028006475', fbs: '1939214308', fcf: '1815837560', ftr: '2092759729' };
function finOpen(t) {                                // load a page's embed the first time it is opened
  if (t === 'bo-budT') { const fb = $('#budFrame'); if (!fb.src) fb.src = BUD_EMBED; return; }
  const hit = FIN_PG.find(p => p[1] === t); if (!hit) return;
  const fr = $('#finFrame_' + hit[0]); if (!fr.src) fr.src = FIN_EMBED + FIN_GID[hit[0]] + '&single=true&widget=true&headers=false';
}
const fsel = { type: '', year: '', item: '' };       // Finance filters: Type, Year and Data ('' = All, the default)
const FIN_ITEMS = [['Net Revenue', 8], ['Cost of Sales', 9], ['Gross Profit', 17], ['EBITDA', 19], ['PBT', 23], ['PAT', 25]];                                   // sheet rows
const FIN_COS = [['Maintenance Contract', 10], ['Maintenance Cost', 11], ['Consumable Part', 12], ['Manpower', 13], ['Consultant Fee', 14], ['Rental Office/Equipment', 15], ['Others', 16]];
const BUD_EDIT = 'https://docs.google.com/spreadsheets/d/1MdWEGwB8wx9_zfghU1DBhtDow7_oyx6YG12Eir3K0xc/edit?pli=1&gid=497241425#gid=497241425';
const BUD_EMBED = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRmpmlW4pm_HNZdHapb2sC3zJqW8WEOnYiM3E4QgcEE0lTL-gthyeTjNN7XLliRNltYLAdQ06pCopwA/pubhtml?gid=497241425&single=true&widget=true&headers=false';
const byTypeYear = (a, b) => (a.type === b.type ? String(a.year).localeCompare(String(b.year)) : a.type === 'Actual' ? -1 : b.type === 'Actual' ? 1 : a.type.localeCompare(b.type));
const blank = type => ({ type, data: { labels: [], datasets: [] }, options: {} });        // an empty chart: a filter choice with no data shows nothing

function renderFin(keepBar) {
  renderFinance(keepBar);
  const a = $('#finAsof'); if (a) a.textContent = 'updated ' + new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' });
}
function renderBud(keepBar) {
  renderBudget(keepBar);
  const a = $('#budAsof'); if (a) a.textContent = 'updated ' + new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' });
}

/* ---------- Finance: "P&L Overview" tab ----------
   Column A = line, B = Actual 2026, C = Budget 2026, D = Actual 2025, E = variance 2026 vs budget, F = variance 2026 vs 2025.
   Rows: 8 Net Revenue, 9 Cost of Sales (10-16 its parts), 17 Gross Profit, 19 EBITDA, 23 PBT, 25 PAT.
   Columns headed "Actual <year>" or "Budget <year>" are found automatically, so a new year shows up in the Type / Year filters. */
function finColumns(g) {
  const found = [];
  for (let c = 1; c < 24; c++) {
    const txt = [1, 2, 3, 4, 5, 6, 7].map(r => { const x = gat(g, r); return x ? String(x[1][c] || x[0][c] || '') : ''; }).join(' ');
    const type = /actual/i.test(txt) ? 'Actual' : /budget/i.test(txt) ? 'Budget' : null, year = (txt.match(/20\d\d/) || [])[0];
    if (type && year && !/varian/i.test(txt)) found.push({ c, type, year });
  }
  [{ c: 1, type: 'Actual', year: '2026' }, { c: 2, type: 'Budget', year: '2026' }, { c: 3, type: 'Actual', year: '2025' }].forEach(d => { if (!found.some(x => x.c === d.c)) found.push(d); });   // B, C, D as described
  return found.sort((a, b) => a.c - b.c);
}
function renderFinance(keepBar) {
  const key = 'fov', ds = KPI[key], bar = $('#kf-' + key); kclear(key);
  const msg = t => { bar.innerHTML = `<span class="sub">${esc(t)}</span>`; $('#kk-' + key).innerHTML = $('#kg-' + key).innerHTML = ''; };
  if (!ds) return msg('Loading...'); if (ds.error) return msg(ds.error);
  const g = ds.grid; if (!g) return msg('No data found in the "P&L Overview" tab yet.');
  try {
    const cols = finColumns(g), cell = (r, c) => { const x = gat(g, r); return x ? [x[0][c], x[1][c]] : [null, null]; };
    const num = (r, c) => { const [a, b] = cell(r, c); return cellNum(a, b); }, shown = (r, c) => { const [a, b] = cell(r, c); return String(b || a || '-'); };
    const label = (r, d) => { const v = String(cell(r, 0)[0] ?? '').trim(); return v && nm(v) === null ? v : d; };
    const rm = [8, 9, 17, 19, 23, 25].some(r => cols.some(k => /^\s*RM/i.test(String(cell(r, k.c)[1])))), money = v => v === null ? '-' : (rm ? 'RM ' : '') + n2(v);
    const types = ['Actual', 'Budget'].filter(t => cols.some(k => k.type === t)), years = [...new Set(cols.map(k => k.year))].sort();
    if (fsel.type && !types.includes(fsel.type)) fsel.type = '';
    if (fsel.year && !years.includes(fsel.year)) fsel.year = '';
    const items = FIN_ITEMS.map(([d, r]) => ({ name: label(r, d), row: r }));
    if (fsel.item && !items.some(x => x.name === fsel.item)) fsel.item = '';
    if (!keepBar) bar.innerHTML = `<label>Type <select data-ft="1"><option value="">All</option>${types.map(t => `<option${t === fsel.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` +
      `<label>Year <select data-fy="1"><option value="">All</option>${years.map(y => `<option${y === fsel.year ? ' selected' : ''}>${y}</option>`).join('')}</select></label>` +
      `<label>Data <select data-fd="1"><option value="">All (Net Revenue ... PAT)</option>${items.map(x => `<option${x.name === fsel.item ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><button class="btn" data-freset="1">Reset</button>`;
    const sel = cols.filter(k => (!fsel.type || k.type === fsel.type) && (!fsel.year || k.year === fsel.year)).sort(byTypeYear), pick = fsel.item ? items.filter(x => x.name === fsel.item) : items;
    const cl = k => `${k.type} ${k.year}`, find = (type, year) => cols.find(k => k.type === type && k.year === year);

    // cards: PBT (row 23) and its variances (columns E and F as the sheet shows them)
    const a26 = find('Actual', '2026') || cols.find(k => k.type === 'Actual'), b26 = find('Budget', '2026') || cols.find(k => k.type === 'Budget');
    const yA = a26 ? a26.year : '2026', yB = b26 ? b26.year : yA, yP = String(+yA - 1), sign = (r, c) => { const v = num(r, c); return v === null ? PAL[0] : v < 0 ? '#e5484d' : '#2fb67c'; };
    $('#kk-' + key).innerHTML = kcard(`PBT ${yA}`, shown(23, a26 ? a26.c : 1), 'actual (cell B23)', PAL[0]) + kcard(`PBT Budget ${yB}`, shown(23, b26 ? b26.c : 2), 'budget (cell C23)', PAL[1]) +
      kcard(`PBT Variance ${yA} Vs Budget`, shown(23, 4), 'cell E23', sign(23, 4)) + kcard(`PBT Variance ${yA} Vs ${yP}`, shown(23, 5), 'cell F23', sign(23, 5));

    const leg = { position: 'bottom' }, tip = { callbacks: { label: c => ` ${c.dataset.label}: ${c.raw === null ? '-' : money(c.raw)}` } }, axis = { ticks: { callback: v => (rm ? 'RM ' : '') + Number(v).toLocaleString('en-MY') } };
    const out = [];
    // 1. Actual and Budget side by side (one set of bars per chosen column)
    out.push({ t: sel.length ? sel.map(cl).join(' Vs ') : 'Actual Vs Budget', cfg: sel.length ? { type: 'bar', data: { labels: pick.map(x => x.name), datasets: sel.map((k, n) => ({ label: cl(k), backgroundColor: PAL[n % PAL.length], data: pick.map(x => num(x.row, k.c)) })) }, options: { scales: { y: axis }, plugins: { legend: leg, tooltip: tip } } } : blank('bar') });
    // 2. by year (one line per item): Actual columns, or Budget columns when Type is Budget
    const lt = fsel.type === 'Budget' ? 'Budget' : 'Actual', lc = sel.filter(k => k.type === lt).sort((a, b) => a.year - b.year);
    out.push({ t: lc.length ? `${lt} ${lc.map(k => k.year).join(' Vs ')}` : `${lt} by year`, cfg: lc.length ? { type: 'line', data: { labels: lc.map(k => k.year), datasets: pick.map((x, n) => ({ label: x.name, data: lc.map(k => num(x.row, k.c)), borderColor: PAL[n % PAL.length], backgroundColor: PAL[n % PAL.length], tension: .25, pointRadius: 4 })) }, options: { scales: { y: axis }, plugins: { legend: leg, tooltip: tip } } } : blank('line') });
    // 3. Cost of Sales parts: one ring per chosen column
    const rings = sel.map(k => ({ k, parts: FIN_COS.map(([d, r]) => ({ n: label(r, d), v: Math.abs(num(r, k.c) ?? 0) })) })).filter(x => x.parts.some(p => p.v > 0));
    out.push({ t: 'Cost of Sales', sub: [fsel.type || 'All types', fsel.year || 'all years'].join(', '), cfg: rings.length ? { type: 'pie', data: { labels: FIN_COS.map(([d, r]) => label(r, d)), datasets: rings.map(x => ({ label: cl(x.k), data: x.parts.map(p => p.v), backgroundColor: x.parts.map((_, n) => PAL[n % PAL.length]), borderWidth: 1 })) },
      options: { plugins: { legend: { position: 'right', labels: { boxWidth: 12 } }, tooltip: { callbacks: { label: c => { const t = c.dataset.data.reduce((a, b) => a + b, 0); return ` ${c.dataset.label} - ${c.label}: ${money(c.raw)} (${pct(c.raw, t)}%)`; } } } } } } : blank('pie') });
    $('#kg-' + key).innerHTML = out.map((x, n) => `<div class="panel"><h2>${esc(x.t)}${x.sub ? ` <span style="font-weight:400;color:var(--mute)">${esc(x.sub)}</span>` : ''}</h2><div class="cv"><canvas id="kcv_${key}_${n}"></canvas></div></div>`).join('');
    out.forEach((x, n) => mk(`kcv_${key}_${n}`, x.cfg));
  } catch (e) { $('#kg-' + key).innerHTML = `<div class="panel" style="grid-column:1/-1">Could not draw the finance charts: ${esc(e.message)}</div>`; }
}

/* ---------- Budget: "Budget" tab ----------
   Column I = Actual, E = Budget, M = Balance (non-utilized PBT). F, G, H = utilized PBT of CA, NCA, HQ (names in F4, G4, H4); J, K, L = non-utilized PBT of CA, NCA, HQ.
   Rows: 6 Revenue, 8 Net Revenue, 9 Cost of Sales (10-16 its parts), 17 Gross Profit, 19 EBITDA, 23 PBT, 25 PAT. */
const bsel = { type: '', year: '', item: '' }, bsub = { slice: 'Utilized PBT' };      // '' = All, the default
const BUD_TYPES = [['Actual', 8], ['Budget', 4], ['Balance', 12]];
const BUD_ITEMS = [['Revenue', 6], ['Net Revenue', 8], ['Cost of Sales', 9], ['Gross Profit', 17], ['EBITDA', 19], ['PBT', 23], ['PAT', 25]];
const BUD_FILTER = ['Net Revenue', 'Cost of Sales', 'Gross Profit', 'EBITDA', 'PBT', 'PAT'];
const BUD_COS = [['Maintenance Contract', 10], ['Maintenance Cost', 11], ['Consumable Part', 12], ['Manpower', 13], ['Consultant Fee', 14], ['Rental Office/Equipment', 15], ['Others', 16]];
const BUD_BIZ = [['CA', 5, 9], ['NCA', 6, 10], ['HQ', 7, 11]];                       // default name, utilized column (F, G, H), non-utilized column (J, K, L)

function renderBudget(keepBar) {
  const key = 'bud', ds = KPI[key], bar = $('#kf-' + key); kclear(key);
  const msg = t => { bar.innerHTML = `<span class="sub">${esc(t)}</span>`; $('#kk-' + key).innerHTML = $('#kg-' + key).innerHTML = ''; };
  if (!ds) return msg('Loading...'); if (ds.error) return msg(ds.error);
  const g = ds.grid; if (!g) return msg('No data found in the "Budget" tab yet.');
  try {
    const cell = (r, c) => { const x = gat(g, r); return x ? [x[0][c], x[1][c]] : [null, null]; };
    const num = (r, c) => { const [a, b] = cell(r, c); return cellNum(a, b); }, shown = (r, c) => { const [a, b] = cell(r, c); return String(b || a || '-'); };
    const text = (r, c, d = '') => { const v = String(cell(r, c)[0] ?? '').trim(); return v && nm(v) === null ? v : d; };
    const label = (r, d) => text(r, 0, d);
    const rm = [6, 8, 9, 17, 19, 23, 25].some(r => [4, 8, 12].some(c => /^\s*RM/i.test(String(cell(r, c)[1])))), money = v => v === null ? '-' : (rm ? 'RM ' : '') + n2(v);
    const yearOf = c => { const m = [1, 2, 3, 4, 5].map(r => String(cell(r, c)[1] || cell(r, c)[0] || '')).join(' ').match(/20\d\d/); return m ? m[0] : null; };
    let anyYear = null; for (let r = 1; r <= 5 && !anyYear; r++) for (let c = 0; c < 20 && !anyYear; c++) { const m = String(cell(r, c)[1] || cell(r, c)[0] || '').match(/20\d\d/); if (m) anyYear = m[0]; }
    const tcols = BUD_TYPES.map(([type, c]) => ({ type, c, year: yearOf(c) || anyYear || '' })), years = [...new Set(tcols.map(k => k.year).filter(Boolean))].sort();
    if (bsel.type && !BUD_TYPES.some(t => t[0] === bsel.type)) bsel.type = '';
    if (bsel.year && !years.includes(bsel.year)) bsel.year = '';
    if (bsel.item && !BUD_FILTER.includes(bsel.item)) bsel.item = '';
    if (!keepBar) bar.innerHTML = `<label>Type <select data-bt="1"><option value="">All</option>${BUD_TYPES.map(([t]) => `<option${t === bsel.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` +
      `<label>Year <select data-by="1"><option value="">All</option>${years.map(y => `<option${y === bsel.year ? ' selected' : ''}>${y}</option>`).join('')}</select></label>` +
      `<label>Data <select data-bd="1"><option value="">All</option>${BUD_FILTER.map(x => `<option${x === bsel.item ? ' selected' : ''}>${x}</option>`).join('')}</select></label><button class="btn" data-breset="1">Reset</button>`;
    const sel = tcols.filter(k => (!bsel.type || k.type === bsel.type) && (!bsel.year || k.year === bsel.year)), A = 8, B = 4, M = 12, yA = tcols[0].year, yB = tcols[1].year;

    // cards
    const cos = BUD_COS.map(([d, r]) => ({ n: label(r, d), v: num(r, A) ?? 0 })), cosTot = cos.reduce((a, x) => a + Math.abs(x.v), 0), topCos = [...cos].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
    const biz = BUD_BIZ.map(([d, cu]) => ({ n: text(4, cu, d), v: num(23, cu) ?? 0 })), topBiz = [...biz].sort((a, b) => b.v - a.v)[0];
    $('#kk-' + key).innerHTML = kcard(`PBT Actual ${yA}`, shown(23, A), 'cell I23', PAL[0]) + kcard(`PBT Budget ${yB}`, shown(23, B), 'cell E23', PAL[1]) + kcard('PBT Balance', shown(23, M), 'cell M23', (num(23, M) ?? 0) < 0 ? '#e5484d' : PAL[2]) +
      kcard('Highest Cost Contribution', topCos && topCos.v ? topCos.n : '-', topCos && topCos.v ? `${money(Math.abs(topCos.v))} (${pct(Math.abs(topCos.v), cosTot)}% of cost of sales)` : 'rows 10 to 16', PAL[4]) +
      kcard('Highest Business Utilization', topBiz && topBiz.v ? topBiz.n : '-', topBiz && topBiz.v ? money(topBiz.v) : 'cells F23 to H23', PAL[3]);

    const leg = { position: 'bottom' }, tip = { callbacks: { label: c => ` ${c.dataset.label}: ${c.raw === null ? '-' : money(c.raw)}` } }, axis = { ticks: { callback: v => (rm ? 'RM ' : '') + Number(v).toLocaleString('en-MY') } };
    const pick = bsel.item ? BUD_ITEMS.filter(x => x[0] === bsel.item) : BUD_ITEMS, out = [];
    // 1. Actual Vs Budget
    const ab = sel.filter(k => k.type !== 'Balance'), cl = k => years.length > 1 ? `${k.type} ${k.year}` : k.type;
    out.push({ t: 'Actual Vs Budget', wide: 1, cfg: ab.length ? { type: 'bar', data: { labels: pick.map(([d, r]) => label(r, d)), datasets: ab.map((k, n) => ({ label: cl(k), backgroundColor: k.type === 'Actual' ? PAL[0] : PAL[1], data: pick.map(([, r]) => num(r, k.c)) })) }, options: { scales: { y: axis }, plugins: { legend: leg, tooltip: tip } } } : blank('bar') });
    // 2. Cost of Sales parts: one ring per chosen column that has amounts
    const rings = sel.map(k => ({ k, parts: BUD_COS.map(([d, r]) => ({ n: label(r, d), v: Math.abs(num(r, k.c) ?? 0) })) })).filter(x => x.parts.some(p => p.v > 0));
    out.push({ t: 'Cost of Sales', sub: [bsel.type || 'All types', bsel.year || 'all years'].join(', '), cfg: rings.length ? { type: 'pie', data: { labels: BUD_COS.map(([d, r]) => label(r, d)), datasets: rings.map(x => ({ label: cl(x.k), data: x.parts.map(p => p.v), backgroundColor: x.parts.map((_, n) => PAL[n % PAL.length]), borderWidth: 1 })) },
      options: { plugins: { legend: { position: 'right', labels: { boxWidth: 12 } }, tooltip: { callbacks: { label: c => { const t = c.dataset.data.reduce((a, b) => a + b, 0); return ` ${c.dataset.label} - ${c.label}: ${money(c.raw)} (${pct(c.raw, t)}%)`; } } } } } } : blank('pie') });
    // 3. PBT Utilization (click a slice for the CA / NCA / HQ bars)
    const used = Math.max(num(23, A) ?? 0, 0), idle = Math.max(num(23, M) ?? 0, 0), slices = [{ n: 'Utilized PBT', v: used, cols: BUD_BIZ.map(b => b[1]) }, { n: 'Non-utilized PBT', v: idle, cols: BUD_BIZ.map(b => b[2]) }].filter(x => x.v > 0);
    out.push({ t: 'PBT Utilization', sub: '(click a slice)', cfg: slices.length ? { type: 'pie', data: { labels: slices.map(x => x.n), datasets: [{ data: slices.map(x => x.v), backgroundColor: [PAL[2], PAL[1]], borderWidth: 0 }] },
      options: { onClick: (e, els) => { if (els.length) { bsub.slice = slices[els[0].index].n; drawSub(); } }, onHover: (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
        plugins: { legend: { position: 'right', labels: { boxWidth: 12 } }, tooltip: { callbacks: { label: c => ` ${c.label}: ${money(c.raw)} (${pct(c.raw, used + idle)}%)` } } } } } : blank('pie') });
    $('#kg-' + key).innerHTML = out.map((x, n) => `<div class="panel${x.wide ? ' wide' : ''}"><h2>${esc(x.t)}${x.sub ? ` <span style="font-weight:400;color:var(--mute)">${esc(x.sub)}</span>` : ''}</h2><div class="cv"><canvas id="kcv_${key}_${n}"></canvas></div></div>`).join('') +
      `<div class="panel wide"><h2 id="budsubt"></h2><div class="cv"><canvas id="kcv_${key}_sub"></canvas></div></div>`;
    out.forEach((x, n) => mk(`kcv_${key}_${n}`, x.cfg));
    function drawSub() {                                           // bars for the clicked slice: CA, NCA, HQ
      const s = slices.find(x => x.n === bsub.slice) || slices[0];
      if (!s) { $('#budsubt').textContent = 'Utilized PBT by business'; mk(`kcv_${key}_sub`, blank('bar')); return; }
      bsub.slice = s.n; const parts2 = s.cols.map((c, i) => ({ n: text(4, c, BUD_BIZ[i][0]), v: num(23, c) }));
      $('#budsubt').textContent = `${s.n} by business`;
      mk(`kcv_${key}_sub`, { type: 'bar', data: { labels: parts2.map(x => x.n), datasets: [{ label: s.n, backgroundColor: s.n.startsWith('Utilized') ? PAL[2] : PAL[4], data: parts2.map(x => x.v) }] }, options: { scales: { y: axis }, plugins: { legend: { display: false }, tooltip: tip } } });
    }
    drawSub();
  } catch (e) { $('#kg-' + key).innerHTML = `<div class="panel" style="grid-column:1/-1">Could not draw the budget charts: ${esc(e.message)}</div>`; }
}

/* ---------- wiring ---------- */
$('#tab-bo-fin').onchange = e => {
  const t = e.target.closest('[data-ft]'), y = e.target.closest('[data-fy]'), d = e.target.closest('[data-fd]');
  if (t) { fsel.type = t.value; fsel.year = ''; renderFinance(); }                  // the Year list depends on the Type
  else if (y) { fsel.year = y.value; renderFinance(true); }
  else if (d) { fsel.item = d.value; renderFinance(true); }
};
$('#tab-bo-fin').onclick = e => { if (e.target.closest('[data-freset]')) { Object.assign(fsel, { type: '', year: '', item: '' }); renderFinance(); } };
FIN_PG.forEach(([k, pg]) => { $('#finBtn_' + k).onclick = () => showTab(pg); $('#finBack_' + k).onclick = () => showTab('bo-fin'); $('#finEdit_' + k).href = FIN_EDIT + FIN_GID[k] + '#gid=' + FIN_GID[k]; });

$('#tab-bo-bud').onchange = e => {
  const t = e.target.closest('[data-bt]'), y = e.target.closest('[data-by]'), d = e.target.closest('[data-bd]');
  if (t) { bsel.type = t.value; renderBudget(true); } else if (y) { bsel.year = y.value; renderBudget(true); } else if (d) { bsel.item = d.value; renderBudget(true); }
};
$('#tab-bo-bud').onclick = e => { if (e.target.closest('[data-breset]')) { Object.assign(bsel, { type: '', year: '', item: '' }); bsub.slice = 'Utilized PBT'; renderBudget(); } };
$('#budInfoBtn').onclick = () => showTab('bo-budT'); $('#budBack').onclick = () => showTab('bo-bud');
$('#budEdit').href = $('#budEditT').href = BUD_EDIT;                         // Edit opens the Budget tab in Google Sheets
