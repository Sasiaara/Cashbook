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

function cloneObj(obj) {
  return JSON.parse(JSON.stringify(obj));
}

let state = loadState();
let currentType = 'expense';
let editingTxId = null;
let editingAccId = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneObj(defaultState);
    const parsed = JSON.parse(raw);
    return {
      accounts: (parsed.accounts && parsed.accounts.length) ? parsed.accounts : cloneObj(defaultState.accounts),
      activeAccountId: parsed.activeAccountId || 'acc_1',
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      categories: parsed.categories || cloneObj(defaultState.categories),
      darkMode: Boolean(parsed.darkMode)
    };
  } catch (e) {
    return cloneObj(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatRupees(num) {
  return '₹' + Number(num).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text || '';
  return div.innerHTML;
}

function setTodayDate() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  document.getElementById('date').value = yyyy + '-' + mm + '-' + dd;
}

function applyTheme() {
  document.body.classList.toggle('dark', state.darkMode);
  document.getElementById('themeBtn').textContent = state.darkMode ? '☀️ பகல்' : '🌙 இரவு';
}

function toggleTheme() {
  state.darkMode = !state.darkMode;
  saveState();
  applyTheme();
}

function populateAccountDropdowns() {
  const switcher = document.getElementById('accountSwitcher');
  const fromSelect = document.getElementById('txFromAccount');
  const toSelect = document.getElementById('txToAccount');

  switcher.innerHTML = '<option value="ALL">🌐 அனைத்து கணக்குகள் (All Accounts)</option>';
  fromSelect.innerHTML = '';
  toSelect.innerHTML = '';

  state.accounts.forEach(function (acc) {
    const opt1 = document.createElement('option');
    opt1.value = acc.id;
    opt1.textContent = '📁 ' + acc.name;
    switcher.appendChild(opt1);

    const opt2 = document.createElement('option');
    opt2.value = acc.id;
    opt2.textContent = acc.name;
    fromSelect.appendChild(opt2);

    const opt3 = document.createElement('option');
    opt3.value = acc.id;
    opt3.textContent = acc.name;
    toSelect.appendChild(opt3);
  });

  const exists = state.activeAccountId === 'ALL' || state.accounts.some(function (a) { return a.id === state.activeAccountId; });
  if (!exists) state.activeAccountId = state.accounts[0].id;
  switcher.value = state.activeAccountId;

  if (state.activeAccountId !== 'ALL') {
    fromSelect.value = state.activeAccountId;
  }
  if (state.accounts.length > 1) {
    const other = state.accounts.find(function (a) { return a.id !== fromSelect.value; });
    if (other) toSelect.value = other.id;
  }
  updateFormAccountVisibility();
}

function switchAccount(id) {
  state.activeAccountId = id;
  saveState();
  populateAccountDropdowns();
  render();
}

function updateFormAccountVisibility() {
  const showFrom = state.activeAccountId === 'ALL' || currentType === 'transfer';
  document.getElementById('accountSelectRow').style.display = showFrom ? 'grid' : 'none';
  document.getElementById('fromAccLabel').textContent =
    currentType === 'transfer' ? 'அனுப்பும் கணக்கு (From Account)' : 'எந்த கணக்கில் சேர்க்க?';
  document.getElementById('toAccountGroup').style.display = currentType === 'transfer' ? 'block' : 'none';
  document.getElementById('catModeRow').style.display = currentType === 'transfer' ? 'none' : 'grid';
}

function setType(type) {
  currentType = type;
  document.getElementById('btnExpense').className = 'type-btn' + (type === 'expense' ? ' active-expense' : '');
  document.getElementById('btnIncome').className = 'type-btn' + (type === 'income' ? ' active-income' : '');
  document.getElementById('btnTransfer').className = 'type-btn' + (type === 'transfer' ? ' active-transfer' : '');

  if (type !== 'transfer') {
    updateCategoryOptions();
  }
  updateFormAccountVisibility();
}

function updateCategoryOptions() {
  const select = document.getElementById('category');
  select.innerHTML = '';
  const list = state.categories[currentType] || [];
  list.forEach(function (cat) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    select.appendChild(opt);
  });
}

function addCustomCategory() {
  if (currentType === 'transfer') return;
  const name = prompt('புதிய பிரிவின் பெயரை உள்ளிடவும்:');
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
  const accountId = (state.activeAccountId === 'ALL' || currentType === 'transfer')
    ? document.getElementById('txFromAccount').value
    : state.activeAccountId;

  if (!amount || amount <= 0) return;

  if (currentType === 'transfer') {
    if (state.accounts.length < 2) {
      alert('கணக்கு மாற்றம் செய்யக் குறைந்தது 2 கணக்குகள் இருக்க வேண்டும்!');
      return;
    }
    const toAccId = document.getElementById('txToAccount').value;
    if (accountId === toAccId) {
      alert('அனுப்பும் கணக்கும் பெறும் கணக்கும் ஒன்றாக இருக்கக் கூடாது!');
      return;
    }
    const fromAcc = state.accounts.find(function (a) { return a.id === accountId; });
    const toAcc = state.accounts.find(function (a) { return a.id === toAccId; });
    const fromName = fromAcc ? fromAcc.name : '';
    const toName = toAcc ? toAcc.name : '';
    const groupId = 'tr_' + Date.now();

    state.transactions.unshift(
      {
        id: Date.now(),
        accountId: accountId,
        type: 'transfer_out',
        amount: amount,
        date: date,
        category: 'மாற்றம் ➔ ' + toName,
        paymentMode: 'மாற்றம்',
        note: note,
        transferGroupId: groupId
      },
      {
        id: Date.now() + 1,
        accountId: toAccId,
        type: 'transfer_in',
        amount: amount,
        date: date,
        category: 'மாற்றம் ⬅ ' + fromName,
        paymentMode: 'மாற்றம்',
        note: note,
        transferGroupId: groupId
      }
    );
  } else {
    const category = document.getElementById('category').value;
    const paymentMode = document.getElementById('paymentMode').value;

    if (editingTxId) {
      const idx = state.transactions.findIndex(function (t) { return t.id === editingTxId; });
      if (idx !== -1) {
        state.transactions[idx].accountId = accountId;
        state.transactions[idx].type = currentType;
        state.transactions[idx].amount = amount;
        state.transactions[idx].date = date;
        state.transactions[idx].category = category;
        state.transactions[idx].paymentMode = paymentMode;
        state.transactions[idx].note = note;
      }
      cancelEdit();
    } else {
      state.transactions.unshift({
        id: Date.now(),
        accountId: accountId,
        type: currentType,
        amount: amount,
        date: date,
        category: category,
        paymentMode: paymentMode,
        note: note,
        transferGroupId: null
      });
    }
  }

  saveState();
  render();
  document.getElementById('amount').value = '';
  document.getElementById('note').value = '';
});

function editTx(id) {
  const tx = state.transactions.find(function (t) { return t.id === id; });
  if (!tx || tx.transferGroupId) return;

  editingTxId = id;
  setType(tx.type);
  if (state.activeAccountId === 'ALL') {
    document.getElementById('txFromAccount').value = tx.accountId;
  }
  document.getElementById('amount').value = tx.amount;
  document.getElementById('date').value = tx.date;
  if (!state.categories[tx.type].includes(tx.category)) {
    state.categories[tx.type].push(tx.category);
    updateCategoryOptions();
  }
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
    if (confirm('இது கணக்கு மாற்றப் பதிவு. இரண்டு கணக்குகளிலிருந்தும் நீக்க வேண்டுமா?')) {
      state.transactions = state.transactions.filter(function (t) { return t.transferGroupId !== tx.transferGroupId; });
      saveState();
      render();
    }
  } else if (confirm('இந்தப் பதிவை நீக்க வேண்டுமா?')) {
    if (editingTxId === id) cancelEdit();
    state.transactions = state.transactions.filter(function (t) { return t.id !== id; });
    saveState();
    render();
  }
}

function render() {
  const filterType = document.getElementById('filterType').value;
  const filterMonth = document.getElementById('filterMonth').value;
  const searchQuery = document.getElementById('searchInput').value.trim().toLowerCase();
  const isAll = state.activeAccountId === 'ALL';

  const accTxs = isAll
    ? state.transactions
    : state.transactions.filter(function (t) { return t.accountId === state.activeAccountId; });

  const activeAcc = state.accounts.find(function (a) { return a.id === state.activeAccountId; });
  const openingSum = isAll
    ? state.accounts.reduce(function (s, a) { return s + Number(a.openingBalance || 0); }, 0)
    : Number((activeAcc && activeAcc.openingBalance) || 0);

  let balance = openingSum;
  accTxs.forEach(function (t) {
    if (t.type === 'income' || t.type === 'transfer_in') balance += t.amount;
    if (t.type === 'expense' || t.type === 'transfer_out') balance -= t.amount;
  });

  const statBase = filterMonth
    ? accTxs.filter(function (t) { return t.date.startsWith(filterMonth); })
    : accTxs;

  const totalIncome = statBase.filter(function (t) { return t.type === 'income'; }).reduce(function (s, t) { return s + t.amount; }, 0);
  const totalExpense = statBase.filter(function (t) { return t.type === 'expense'; }).reduce(function (s, t) { return s + t.amount; }, 0);

  document.getElementById('totalBalance').textContent = formatRupees(balance);
  document.getElementById('totalIncome').textContent = formatRupees(totalIncome);
  document.getElementById('totalExpense').textContent = formatRupees(totalExpense);
  document.getElementById('openingInfo').textContent = openingSum ? ('தொடக்க இருப்பு: ' + formatRupees(openingSum)) : '';

  const periodText = filterMonth ? ('(' + filterMonth + ')') : '(மொத்தம்)';
  document.getElementById('incomeLabel').textContent = 'வரவு ' + periodText;
  document.getElementById('expenseLabel').textContent = 'செலவு ' + periodText;

  const targetMonth = filterMonth || new Date().toISOString().slice(0, 7);
  const budgetLimit = isAll
    ? state.accounts.reduce(function (s, a) { return s + Number(a.budget || 0); }, 0)
    : Number((activeAcc && activeAcc.budget) || 0);

  const budgetBox = document.getElementById('budgetBox');
  if (budgetLimit > 0) {
    const monthExpense = accTxs
      .filter(function (t) { return t.type === 'expense' && t.date.startsWith(targetMonth); })
      .reduce(function (s, t) { return s + t.amount; }, 0);
    const pct = Math.min(100, Math.round((monthExpense / budgetLimit) * 100));
    const fill = document.getElementById('budgetProgress');

    budgetBox.style.display = 'block';
    document.getElementById('budgetLabel').textContent = 'பட்ஜெட் (' + targetMonth + ') - ' + pct + '%';
    document.getElementById('budgetNumbers').textContent = formatRupees(monthExpense) + ' / ' + formatRupees(budgetLimit);
    fill.style.width = pct + '%';
    fill.style.background = monthExpense > budgetLimit ? '#ef4444' : pct >= 80 ? '#f59e0b' : '#4ade80';
  } else {
    budgetBox.style.display = 'none';
  }

  renderChart(statBase.filter(function (t) { return t.type === 'expense'; }));

  const filtered = statBase.filter(function (t) {
    const matchType =
      filterType === 'all' ||
      t.type === filterType ||
      (filterType === 'transfer' && (t.type === 'transfer_in' || t.type === 'transfer_out'));

    const matchSearch =
      !searchQuery ||
      (t.category || '').toLowerCase().includes(searchQuery) ||
      (t.note || '').toLowerCase().includes(searchQuery) ||
      (t.paymentMode || '').toLowerCase().includes(searchQuery);

    return matchType && matchSearch;
  });

  filtered.sort(function (a, b) { return new Date(b.date) - new Date(a.date) || b.id - a.id; });

  const txList = document.getElementById('txList');
  txList.innerHTML = '';

  if (filtered.length === 0) {
    txList.innerHTML = '<li class="empty-msg">கணக்குப் பதிவுகள் எதுவும் இல்லை.</li>';
    return;
  }

  filtered.forEach(function (t) {
    const foundAcc = state.accounts.find(function (a) { return a.id === t.accountId; });
    const accName = foundAcc ? foundAcc.name : '';
    const isInc = t.type === 'income' || t.type === 'transfer_in';
    const isTr = t.type === 'transfer_in' || t.type === 'transfer_out';
    const sign = isInc ? '+' : '-';
    const colorClass = isTr ? 'text-transfer' : (isInc ? 'text-income' : 'text-expense');

    const li = document.createElement('li');
    li.className = 'tx-item';
    li.innerHTML =
      '<div class="tx-left">' +
        '<div class="tx-title-row">' +
          '<span class="tx-category">' + escapeHtml(t.category) + '</span>' +
          (isAll ? '<span class="badge">' + escapeHtml(accName) + '</span>' : '') +
        '</div>' +
        (t.note ? '<span class="tx-note">' + escapeHtml(t.note) + '</span>' : '') +
        '<span class="tx-meta">' + t.date + ' • ' + escapeHtml(t.paymentMode || '') + '</span>' +
      '</div>' +
      '<div class="tx-right">' +
        '<span class="tx-amount ' + colorClass + '">' + sign + formatRupees(t.amount) + '</span>' +
        (!isTr ? '<button class="mini-btn edit-btn" onclick="editTx(' + t.id + ')" title="திருத்து">✏️</button>' : '') +
        '<button class="mini-btn delete-btn" onclick="deleteTx(' + t.id + ')" title="நீக்கு">✕</button>' +
      '</div>';
    txList.appendChild(li);
  });
}

function renderChart(expenses) {
  const container = document.getElementById('chartContainer');
  if (expenses.length === 0) {
    container.innerHTML = '<div class="empty-msg" style="padding:10px 0;">வரைபடம் காட்டச் செலவுப் பதிவுகள் இல்லை.</div>';
    return;
  }

  const totals = {};
  let grandTotal = 0;
  expenses.forEach(function (e) {
    totals[e.category] = (totals[e.category] || 0) + e.amount;
    grandTotal += e.amount;
  });

  const sorted = Object.entries(totals).sort(function (a, b) { return b[1] - a[1]; });
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  let circlesSvg = '';
  let legendHtml = '';

  sorted.forEach(function (entry, i) {
    const cat = entry[0];
    const val = entry[1];
    const color = CHART_COLORS[i % CHART_COLORS.length];
    const pct = (val / grandTotal) * 100;
    const dash = (pct / 100) * circumference;

    circlesSvg += '<circle cx="70" cy="70" r="' + radius + '" fill="transparent" stroke="' + color + '" stroke-width="22" stroke-dasharray="' + dash + ' ' + (circumference - dash) + '" stroke-dashoffset="' + (-offset) + '" transform="rotate(-90 70 70)" />';
    offset += dash;

    legendHtml +=
      '<div class="legend-item">' +
        '<div class="legend-top">' +
          '<span><strong style="color:' + color + '">●</strong> ' + escapeHtml(cat) + '</span>' +
          '<span><strong>' + formatRupees(val) + '</strong> (' + pct.toFixed(1) + '%)</span>' +
        '</div>' +
        '<div class="legend-bar-bg"><div class="legend-bar-fill" style="width:' + pct + '%; background:' + color + ';"></div></div>' +
      '</div>';
  });

  container.innerHTML =
    '<div class="chart-wrapper">' +
      '<div class="chart-svg-box">' +
        '<svg width="140" height="140" viewBox="0 0 140 140">' +
          circlesSvg +
          '<text x="70" y="66" text-anchor="middle" fill="currentColor" font-size="11" opacity="0.7">மொத்த செலவு</text>' +
          '<text x="70" y="83" text-anchor="middle" fill="currentColor" font-size="13" font-weight="bold">' + formatRupees(grandTotal) + '</text>' +
        '</svg>' +
      '</div>' +
      '<div class="chart-legend">' + legendHtml + '</div>' +
    '</div>';
}

function openAccountModal() {
  renderAccountModalList();
  resetAccForm();
  document.getElementById('accountModal').classList.add('open');
}

function closeAccountModal() {
  document.getElementById('accountModal').classList.remove('open');
}

function renderAccountModalList() {
  const list = document.getElementById('accountList');
  list.innerHTML = '';
  state.accounts.forEach(function (acc) {
    const li = document.createElement('li');
    li.className = 'acc-item';
    li.innerHTML =
      '<div class="acc-info">' +
        '<div><strong>' + escapeHtml(acc.name) + '</strong></div>' +
        '<div class="acc-sub">தொடக்கம்: ' + formatRupees(acc.openingBalance) + ' • பட்ஜெட்: ' + (acc.budget ? formatRupees(acc.budget) : 'இல்லை') + '</div>' +
      '</div>' +
      '<div style="display:flex; gap:6px;">' +
        '<button class="mini-btn edit-btn" onclick="editAccount(\'' + acc.id + '\')" title="திருத்து">✏️</button>' +
        (state.accounts.length > 1 ? '<button class="mini-btn delete-btn" onclick="deleteAccount(\'' + acc.id + '\')" title="நீக்கு">✕</button>' : '') +
      '</div>';
    list.appendChild(li);
  });
}

document.getElementById('accountForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const name = document.getElementById('accName').value.trim();
  const openingBalance = parseFloat(document.getElementById('accOpening').value) || 0;
  const budget = parseFloat(document.getElementById('accBudget').value) || 0;
  if (!name) return;

  if (editingAccId) {
    const acc = state.accounts.find(function (a) { return a.id === editingAccId; });
    if (acc) {
      acc.name = name;
      acc.openingBalance = openingBalance;
      acc.budget = budget;
    }
  } else {
    const newId = 'acc_' + Date.now();
    state.accounts.push({ id: newId, name: name,
