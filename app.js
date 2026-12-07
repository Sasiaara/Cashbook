const STORAGE_KEY = 'varavu_selavu_pro_v2';
const CHART_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b'];

const defaultState = {
  accounts: [
    { id: 'acc_1', name: 'தனிப்பட்ட கணக்கு (Personal)', openingBalance: 0, budget: 0 },
    { id: 'acc_2', name: 'வங்கி / UPI கணக்கு', openingBalance: 0, budget: 0 }
  ],
  activeAccountId: 'acc_1',
  transactions: [],
  categories: {
    expense: ['உணவு', 'மளிகை', 'பயணம் / பெட்ரோல்', 'வாடகை & பில்', 'மருத்துவம்', 'ஷாப்பிங்', 'கல்வி', 'இதர செலவு'],
    income: ['சம்பளம்', 'வியாபாரம்', 'வட்டி / முதலீடு', 'போனஸ் / பரிசு', 'இதர வரவு']
  },
  darkMode: false
};

function cloneObj(o) { return JSON.parse(JSON.stringify(o)); }

let state = loadState();
let currentType = 'expense';
let editingTxId = null;
let editingAccId = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneObj(defaultState);
    const p = JSON.parse(raw);
    return {
      accounts: (p.accounts && p.accounts.length) ? p.accounts : cloneObj(defaultState.accounts),
      activeAccountId: p.activeAccountId || 'acc_1',
      transactions: Array.isArray(p.transactions) ? p.transactions : [],
      categories: p.categories || cloneObj(defaultState.categories),
      darkMode: Boolean(p.darkMode)
    };
  } catch (e) { return cloneObj(defaultState); }
}

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function formatRupees(n) { return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
function escapeHtml(t) { const d = document.createElement('div'); d.textContent = t || ''; return d.innerHTML; }

function setTodayDate() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  document.getElementById('date').value = d.getFullYear() + '-' + m + '-' + day;
}

function applyTheme() {
  document.body.classList.toggle('dark', state.darkMode);
  document.getElementById('themeBtn').textContent = state.darkMode ? '☀️ பகல்' : '🌙 இரவு';
}

function toggleTheme() { state.darkMode = !state.darkMode; saveState(); applyTheme(); }

function populateAccountDropdowns() {
  const sw = document.getElementById('accountSwitcher');
  const fr = document.getElementById('txFromAccount');
  const to = document.getElementById('txToAccount');
  sw.innerHTML = '<option value="ALL">🌐 அனைத்து கணக்குகள் (All)</option>';
  fr.innerHTML = '';
  to.innerHTML = '';
  state.accounts.forEach(function (a) {
    sw.add(new Option('📁 ' + a.name, a.id));
    fr.add(new Option(a.name, a.id));
    to.add(new Option(a.name, a.id));
  });
  if (state.activeAccountId !== 'ALL' && !state.accounts.some(function (a) { return a.id === state.activeAccountId; })) {
    state.activeAccountId = state.accounts[0].id;
  }
  sw.value = state.activeAccountId;
  if (state.activeAccountId !== 'ALL') fr.value = state.activeAccountId;
  if (state.accounts.length > 1) {
    const other = state.accounts.find(function (a) { return a.id !== fr.value; });
    if (other) to.value = other.id;
  }
  updateFormAccountVisibility();
}

function switchAccount(id) { state.activeAccountId = id; saveState(); populateAccountDropdowns(); render(); }

function updateFormAccountVisibility() {
  const showFrom = state.activeAccountId === 'ALL' || currentType === 'transfer';
  document.getElementById('accountSelectRow').style.display = showFrom ? 'grid' : 'none';
  document.getElementById('fromAccLabel').textContent = currentType === 'transfer' ? 'அனுப்பும் கணக்கு (From)' : 'எந்த கணக்கில் சேர்க்க?';
  document.getElementById('toAccountGroup').style.display = currentType === 'transfer' ? 'block' : 'none';
  document.getElementById('catModeRow').style.display = currentType === 'transfer' ? 'none' : 'grid';
}

function setType(type) {
  currentType = type;
  document.getElementById('btnExpense').className = 'type-btn' + (type === 'expense' ? ' active-expense' : '');
  document.getElementById('btnIncome').className = 'type-btn' + (type === 'income' ? ' active-income' : '');
  document.getElementById('btnTransfer').className = 'type-btn' + (type === 'transfer' ? ' active-transfer' : '');
  if (type !== 'transfer') updateCategoryOptions();
  updateFormAccountVisibility();
}

function updateCategoryOptions() {
  const sel = document.getElementById('category');
  sel.innerHTML = '';
  (state.categories[currentType] || []).forEach(function (c) { sel.add(new Option(c, c)); });
}

function addCustomCategory() {
  if (currentType === 'transfer') return;
  const name = prompt('புதிய பிரிவின் பெயர்:');
  if (!name || !name.trim()) return;
  const clean = name.trim();
  if (!state.categories[currentType].includes(clean)) {
    state.categories[currentType].push(clean);
    saveState();
    updateCategoryOptions();
  }
  document.getElementById('category').value = clean;
}

document.getElementById('txForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const amount = parseFloat(document.getElementById('amount').value);
  const date = document.getElementById('date').value;
  const note = document.getElementById('note').value.trim();
  const accountId = (state.activeAccountId === 'ALL' || currentType === 'transfer') ? document.getElementById('txFromAccount').value : state.activeAccountId;
  if (!amount || amount <= 0) return;

  if (currentType === 'transfer') {
    if (state.accounts.length < 2) { alert('குறைந்தது 2 கணக்குகள் வேண்டும்!'); return; }
    const toId = document.getElementById('txToAccount').value;
    if (accountId === toId) { alert('இரண்டு கணக்கும் ஒன்றாக இருக்கக் கூடாது!'); return; }
    const fName = (state.accounts.find(function (a) { return a.id === accountId; }) || {}).name || '';
    const tName = (state.accounts.find(function (a) { return a.id === toId; }) || {}).name || '';
    const gid = 'tr_' + Date.now();
    state.transactions.unshift(
      { id: Date.now(), accountId: accountId, type: 'transfer_out', amount: amount, date: date, category: 'மாற்றம் ➔ ' + tName, paymentMode: 'மாற்றம்', note: note, transferGroupId: gid },
      { id: Date.now() + 1, accountId: toId, type: 'transfer_in', amount: amount, date: date, category: 'மாற்றம் ⬅ ' + fName, paymentMode: 'மாற்றம்', note: note, transferGroupId: gid }
    );
  } else {
    const category = document.getElementById('category').value;
    const paymentMode = document.getElementById('paymentMode').value;
    if (editingTxId) {
      const idx = state.transactions.findIndex(function (t) { return t.id === editingTxId; });
      if (idx !== -1) {
        state.transactions[idx] = { id: editingTxId, accountId: accountId, type: currentType, amount: amount, date: date, category: category, paymentMode: paymentMode, note: note, transferGroupId: null };
      }
      cancelEdit();
    } else {
      state.transactions.unshift({ id: Date.now(), accountId: accountId, type: currentType, amount: amount, date: date, category: category, paymentMode: paymentMode, note: note, transferGroupId: null });
    }
  }
  saveState(); render();
  document.getElementById('amount').value = '';
  document.getElementById('note').value = '';
});

function editTx(id) {
  const tx = state.transactions.find(function (t) { return t.id === id; });
  if (!tx || tx.transferGroupId) return;
  editingTxId = id;
  setType(tx.type);
  if (state.activeAccountId === 'ALL') document.getElementById('txFromAccount').value = tx.accountId;
  document.getElementById('amount').value = tx.amount;
  document.getElementById('date').value = tx.date;
  if (!state.categories[tx.type].includes(tx.category)) { state.categories[tx.type].push(tx.category); updateCategoryOptions(); }
  document.getElementById('category').value = tx.category;
  document.getElementById('paymentMode').value = tx.paymentMode || 'பணம்';
  document.getElementById('note').value = tx.note || '';
  document.getElementById('formHeading').textContent = '✏️ பதிவைத் திருத்தவும்';
  document.getElementById('submitBtn').textContent = 'மாற்றத்தைச் சேமிக்கவும்';
  document.getElementById('cancelEditBtn').style.display = 'inline-block';
  document.getElementById('btnTransfer').disabled = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdit() {
  editingTxId = null;
  document.getElementById('formHeading').textContent = 'புதிய கணக்கு சேர்க்க';
  document.getElementById('submitBtn').textContent = 'சேமிக்கவும் (Save)';
  document.getElementById('cancelEditBtn').style.display = 'none';
  document.getElementById('btnTransfer').disabled = false;
  document.getElementById('amount').value = '';
  document.getElementById('note').value = '';
  setTodayDate();
}

function deleteTx(id) {
  const tx = state.transactions.find(function (t) { return t.id === id; });
  if (!tx) return;
  if (tx.transferGroupId) {
    if (confirm('இரண்டு கணக்குகளிலிருந்தும் மாற்றத்தை நீக்கவா?')) {
      state.transactions = state.transactions.filter(function (t) { return t.transferGroupId !== tx.transferGroupId; });
      saveState(); render();
    }
  } else if (confirm('இந்தப் பதிவை நீக்க வேண்டுமா?')) {
    if (editingTxId === id) cancelEdit();
    state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
    saveState(); render();
  }
}

function render() {
  const fType = document.getElementById('filterType').value;
  const fMonth = document.getElementById('filterMonth').value;
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const isAll = state.activeAccountId === 'ALL';
  const accTxs = isAll ? state.transactions : state.transactions.filter(function (t) { return t.accountId === state.activeAccountId; });
  const activeAcc = state.accounts.find(function (a) { return a.id === state.activeAccountId; });
  const openSum = isAll ? state.accounts.reduce(function (s, a) { return s + Number(a.openingBalance || 0); }, 0) : Number((activeAcc && activeAcc.openingBalance) || 0);

  let bal = openSum;
  accTxs.forEach(function (t) {
    if (t.type === 'income' || t.type === 'transfer_in') bal += t.amount;
    if (t.type === 'expense' || t.type === 'transfer_out') bal -= t.amount;
  });

  const base = fMonth ? accTxs.filter(function (t) { return t.date.startsWith(fMonth); }) : accTxs;
  const inc = base.filter(function (t) { return t.type === 'income'; }).reduce(function (s, t) { return s + t.amount; }, 0);
  const exp = base.filter(function (t) { return t.type === 'expense'; }).reduce(function (s, t) { return s + t.amount; }, 0);

  document.getElementById('totalBalance').textContent = formatRupees(bal);
  document.getElementById('totalIncome').textContent = formatRupees(inc);
  document.getElementById('totalExpense').textContent = formatRupees(exp);
  document.getElementById('openingInfo').textContent = openSum ? ('தொடக்க இருப்பு: ' + formatRupees(openSum)) : '';
  const pTxt = fMonth ? ('(' + fMonth + ')') : '(மொத்தம்)';
  document.getElementById('incomeLabel').textContent = 'வரவு ' + pTxt;
  document.getElementById('expenseLabel').textContent = 'செலவு ' + pTxt;

  const tMonth = fMonth || new Date().toISOString().slice(0, 7);
  const bLimit = isAll ? state.accounts.reduce(function (s, a) { return s + Number(a.budget || 0); }, 0) : Number((activeAcc && activeAcc.budget) || 0);
  const bBox = document.getElementById('budgetBox');
  if (bLimit > 0) {
    const mExp = accTxs.filter(function (t) { return t.type === 'expense' && t.date.startsWith(tMonth); }).reduce(function (s, t) { return s + t.amount; }, 0);
    const pct = Math.min(100, Math.round((mExp / bLimit) * 100));
    bBox.style.display = 'block';
    document.getElementById('budgetLabel').textContent = 'பட்ஜெட் (' + tMonth + ') - ' + pct + '%';
    document.getElementById('budgetNumbers').textContent = formatRupees(mExp) + ' / ' + formatRupees(bLimit);
    const fill = document.getElementById('budgetProgress');
    fill.style.width = pct + '%';
    fill.style.background = mExp > bLimit ? '#ef4444' : pct >= 80 ? '#f59e0b' : '#4ade80';
  } else { bBox.style.display = 'none'; }

  renderChart(base.filter(function (t) { return t.type === 'expense'; }));

  const filtered = base.filter(function (t) {
    const mt = fType === 'all' || t.type === fType || (fType === 'transfer' && (t.type === 'transfer_in' || t.type === 'transfer_out'));
    const mq = !q || (t.category || '').toLowerCase().includes(q) || (t.note || '').toLowerCase().includes(q) || (t.paymentMode || '').toLowerCase().includes(q);
    return mt && mq;
  }).sort(function (a, b) { return new Date(b.date) - new Date(a.date) || b.id - a.id; });

  const list = document.getElementById('txList');
  list.innerHTML = '';
  if (filtered.length === 0) { list.innerHTML = '<li class="empty-msg">கணக்குப் பதிவுகள் எதுவும் இல்லை.</li>'; return; }

  filtered.forEach(function (t) {
    const accName = (state.accounts.find(function (a) { return a.id === t.accountId; }) || {}).name || '';
    const isInc = t.type === 'income' || t.type === 'transfer_in';
    const isTr = t.type === 'transfer_in' || t.type === 'transfer_out';
    const li = document.createElement('li');
    li.className = 'tx-item';
    li.innerHTML = '<div class="tx-left"><div class="tx-title-row"><span class="tx-category">' + escapeHtml(t.category) + '</span>' +
      (isAll ? '<span class="badge">' + escapeHtml(accName) + '</span>' : '') + '</div>' +
      (t.note ? '<span class="tx-note">' + escapeHtml(t.note) + '</span>' : '') +
      '<span class="tx-meta">' + t.date + ' • ' + escapeHtml(t.paymentMode || '') + '</span></div>' +
      '<div class="tx-right"><span class="tx-amount ' + (isTr ? 'text-transfer' : (isInc ? 'text-income' : 'text-expense')) + '">' +
      (isInc ? '+' : '-') + formatRupees(t.amount) + '</span>' +
      (!isTr ? '<button class="mini-btn edit-btn" onclick="editTx(' + t.id + ')">✏️</button>' : '') +
      '<button class="mini-btn delete-btn" onclick="deleteTx(' + t.id + ')">✕</button></div>';
    list.appendChild(li);
  });
}

function renderChart(expenses) {
  const box = document.getElementById('chartContainer');
  if (expenses.length === 0) { box.innerHTML = '<div class="empty-msg" style="padding:10px 0;">செலவுப் பதிவுகள் இல்லை.</div>'; return; }
  const totals = {}; let grand = 0;
  expenses.forEach(function (e) { totals[e.category] = (totals[e.category] || 0) + e.amount; grand += e.amount; });
  const sorted = Object.entries(totals).sort(function (a, b) { return b[1] - a[1]; });
  const r = 50, circ = 2 * Math.PI * r; let off = 0, svg = '', leg = '';
  sorted.forEach(function (item, i) {
    const col = CHART_COLORS[i % CHART_COLORS.length], pct = (item[1] / grand) * 100, dash = (pct / 100) * circ;
    svg += '<circle cx="70" cy="70" r="' + r + '" fill="transparent" stroke="' + col + '" stroke-width="22" stroke-dasharray="' + dash + ' ' + (circ - dash) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"/>';
    off += dash;
    leg += '<div class="legend-item"><div class="legend-top"><span><strong style="color:' + col + '">●</strong> ' + escapeHtml(item[0]) + '</span><span><strong>' + formatRupees(item[1]) + '</strong> (' + pct.toFixed(1) + '%)</span></div><div class="legend-bar-bg"><div class="legend-bar-fill" style="width:' + pct + '%;background:' + col + '"></div></div></div>';
  });
  box.innerHTML = '<div class="chart-wrapper"><div class="chart-svg-box"><svg width="140" height="140" viewBox="0 0 140 140">' + svg + '<text x="70" y="66" text-anchor="middle" fill="currentColor" font-size="11" opacity="0.7">மொத்த செலவு</text><text x="70" y="83" text-anchor="middle" fill="currentColor" font-size="13" font-weight="bold">' + formatRupees(grand) + '</text></svg></div><div class="chart-legend">' + leg + '</div></div>';
}

function openAccountModal() { renderAccountModalList(); resetAccForm(); document.getElementById('accountModal').classList.add('open'); }
function closeAccountModal() { document.getElementById('accountModal').classList.remove('open'); }

function renderAccountModalList() {
  const list = document.getElementById('accountList'); list.innerHTML = '';
  state.accounts.forEach(function (a) {
    const li = document.createElement('li'); li.className = 'acc-item';
    li.innerHTML = '<div class="acc-info"><div><strong>' + escapeHtml(a.name) + '</strong></div><div class="acc-sub">தொடக்கம்: ' + formatRupees(a.openingBalance) + ' • பட்ஜெட்: ' + (a.budget ? formatRupees(a.budget) : 'இல்லை') + '</div></div>' +
      '<div style="display:flex;gap:6px;"><button class="mini-btn edit-btn" onclick="editAccount(\'' + a.id + '\')">✏️</button>' +
      (state.accounts.length > 1 ? '<button class="mini-btn delete-btn" onclick="deleteAccount(\'' + a.id + '\')">✕</button>' : '') + '</div>';
    list.appendChild(li);
  });
}

document.getElementById('accountForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const name = document.getElementById('accName').value.trim();
  const openBal = parseFloat(document.getElementById('accOpening').value) || 0;
  const budget = parseFloat(document.getElementById('accBudget').value) || 0;
  if (!name) return;
  if (editingAccId) {
    const a = state.accounts.find(function (x) { return x.id === editingAccId; });
    if (a) { a.name = name; a.openingBalance = openBal; a.budget = budget; }
  } else {
    const nid = 'acc_' + Date.now();
    state.accounts.push({ id: nid, name: name, openingBalance: openBal, budget: budget });
    state.activeAccountId = nid;
  }
  saveState(); populateAccountDropdowns(); renderAccountModalList(); resetAccForm(); render();
});

function editAccount(id) {
  const a = state.accounts.find(function (x) { return x.id === id; }); if (!a) return;
  editingAccId = id;
  document.getElementById('accName').value = a.name;
  document.getElementById('accOpening').value = a.openingBalance;
  document.getElementById('accBudget').value = a.budget || 0;
  document.getElementById('accFormTitle').textContent = 'கணக்கைத் திருத்தவும்';
  document.getElementById('accSubmitBtn').textContent = 'சேமிக்கவும்';
  document.getElementById('accCancelBtn').style.display = 'inline-block';
}

function resetAccForm() {
  editingAccId = null;
  document.getElementById('accName').value = '';
  document.getElementById('accOpening').value = '0';
  document.getElementById('accBudget').value = '0';
  document.getElementById('accFormTitle').textContent = 'புதிய கணக்கு தொடங்க';
  document.getElementById('accSubmitBtn').textContent = 'கணக்கு உருவாக்கவும்';
  document.getElementById('accCancelBtn').style.display = 'none';
}

function deleteAccount(id) {
  if (state.accounts.length <= 1) return;
  if (confirm('இந்தக் கணக்கையும் பதிவுகளையும் நீக்கவா?')) {
    state.accounts = state.accounts.filter(function (a) { return a.id !== id; });
    state.transactions = state.transactions.filter(function (t) { return t.accountId !== id; });
    if (state.activeAccountId === id) state.activeAccountId = state.accounts[0].id;
    saveState(); populateAccountDropdowns(); renderAccountModalList(); render();
  }
}

function exportCSV() {
  const list = state.activeAccountId === 'ALL' ? state.transactions : state.transactions.filter(function (t) { return t.accountId === state.activeAccountId; });
  if (!list.length) { alert('பதிவுகள் இல்லை!'); return; }
  let csv = '\uFEFFதேதி,கணக்கு,வகை,பிரிவு,முறை,தொகை,குறிப்பு\n';
  const map = { income: 'வரவு', expense: 'செலவு', transfer_in: 'மாற்றம் (வரவு)', transfer_out: 'மாற்றம் (செலவு)' };
  const safe = function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; };
  list.forEach(function (t) {
    const an = (state.accounts.find(function (a) { return a.id === t.accountId; }) || {}).name || '';
    csv += t.date + ',' + safe(an) + ',' + (map[t.type] || t.type) + ',' + safe(t.category) + ',' + safe(t.paymentMode) + ',' + t.amount + ',' + safe(t.note) + '\n';
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = 'varavu-selavu-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
}

function exportBackup() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  a.download = 'varavu-selavu-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
}

function importBackup(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = function (ev) {
    try {
      const imp = JSON.parse(ev.target.result);
      if (!imp.accounts || !Array.isArray(imp.transactions)) throw new Error();
      if (confirm('பழைய தரவுகளுக்குப் பதிலாக Backup-ஐ ஏற்றவா?')) {
        state = imp; saveState(); applyTheme(); populateAccountDropdowns(); setType('expense'); render();
        alert('Backup Restore செய்யப்பட்டது!');
      }
    } catch (err) { alert('தவறான Backup கோப்பு!'); }
    e.target.value = '';
  };
  r.readAsText(f);
}

applyTheme();
setTodayDate();
populateAccountDropdowns();
setType('expense');
render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  });
}
// END_OF_APP_JS
