// =============================
// USSD WSMART v5.8 - App System
// Single-page app: views, dashboard, wizard, contacts, history
// Storage keys unchanged from v3/v4 (receivers, history, theme,
// ussd_password, lastAmount, ios_install_dismissed) + wsmart_prefs (v5.8)
// =============================

const APP_VERSION = '5.8';

let currentUSSD = '';
let selectedService = 'jawwal';
let deferredPrompt = null;
let historyFilter = 'all';
let wizardStep = 1;

const SERVICE_NAMES = { jawwal: 'Jawwal Pay', 'jawwal-balance': 'تحويل رصيد جوال', palpay: 'Pal Pay', ooredoo: 'أوريدو – تحويل رصيد', wallet: 'محفظة' };

// ===== App Init =====
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

function initApp() {
    loadTheme();
    detectDevice();
    updateClock();
    setInterval(updateClock, 1000);
    setupNetworkListener();
    setupServiceButtons();
    renderAll();
    loadLastAmount();
    setupInstallPrompt();
    setupIOSDetection();
    setupServiceWorkerUpdate();
    setupSearch();
    setupImport();
    setupV58();

    // Deep links: manifest shortcuts (?service=jawwal|jawwal-balance|palpay|ooredoo) and ?view=
    const params = new URLSearchParams(location.search);
    const svc = params.get('service');
    if (svc === 'jawwal' || svc === 'jawwal-balance' || svc === 'palpay' || svc === 'ooredoo') {
        selectService(svc);
        showView('transfer');
    } else if (params.get('view')) {
        showView(params.get('view'));
    }

    // Hide splash after 1.2s
    setTimeout(() => {
        const splash = document.getElementById('splash');
        if (splash) splash.style.display = 'none';
    }, 1200);
}

function renderAll() {
    renderEstBalance();
    renderDashboard();
    loadFavorites();
    renderRecent();
    renderContacts();
    renderHistory();
    renderSettingsInfo();
}

// ===== Theme =====
function loadTheme() {
    const theme = localStorage.getItem('theme') || 'dark';
    if (theme === 'light') document.body.classList.add('light-theme');
    else document.body.classList.remove('light-theme');
    updateThemeIcon();
}

function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    updateThemeIcon();
    vibrate(15);
}

function updateThemeIcon() {
    const use = document.getElementById('themeUse');
    if (!use) return;
    use.setAttribute('href', document.body.classList.contains('light-theme') ? '#i-moon' : '#i-sun');
}

// ===== UI Helpers =====
function showToast(message, duration = 2000) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), duration);
}

function showLoader(show = true) {
    const loader = document.getElementById('loader');
    if (loader) loader.style.display = show ? 'flex' : 'none';
}

function vibrate(ms = 25) {
    if ('vibrate' in navigator) { try { navigator.vibrate(ms); } catch (e) {} }
}

function escapeHtml(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function fmtNum(n) {
    n = Number(n) || 0;
    return n % 1 === 0 ? String(n) : n.toFixed(2);
}

// ===== Device & Clock =====
function detectDevice() {
    const el = document.getElementById('deviceName');
    if (!el) return;
    const ua = navigator.userAgent;
    let name = 'جهازي';
    if (/android/i.test(ua)) name = 'Android';
    else if (/iphone/i.test(ua)) name = 'iPhone';
    else if (/ipad/i.test(ua)) name = 'iPad';
    else if (/windows/i.test(ua)) name = 'Windows';
    else if (/macintosh/i.test(ua)) name = 'Mac';
    el.textContent = name + ' • USSD WSMART v' + APP_VERSION;
}

function updateClock() {
    const now = new Date();
    const dateEl = document.getElementById('dateText');
    const timeEl = document.getElementById('timeText');
    if (dateEl) dateEl.textContent = now.toLocaleDateString('ar-PS', { weekday: 'long', day: 'numeric', month: 'long' });
    if (timeEl) timeEl.textContent = now.toLocaleTimeString('ar-PS', { hour: '2-digit', minute: '2-digit' });
}

// ===== Network Status =====
function setupNetworkListener() {
    const el = document.getElementById('networkStatus');
    const update = () => {
        if (!el) return;
        if (navigator.onLine) {
            el.classList.remove('status-offline'); el.classList.add('status-online');
            el.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-wifi"></use></svg> متصل';
        } else {
            el.classList.remove('status-online'); el.classList.add('status-offline');
            el.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-wifi-off"></use></svg> بدون اتصال';
        }
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
}

// ===== Views / Navigation =====
function showView(name) {
    const views = ['home', 'transfer', 'contacts', 'history', 'settings'];
    if (!views.includes(name)) name = 'home';
    views.forEach(v => {
        const el = document.getElementById('view-' + v);
        if (el) el.classList.toggle('active', v === name);
    });
    document.querySelectorAll('.nav-item').forEach(n => {
        n.classList.toggle('active', n.dataset.nav === name);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'home') { renderDashboard(); renderRecent(); loadFavorites(); }
    if (name === 'contacts') renderContacts();
    if (name === 'history') renderHistory();
    if (name === 'settings') renderSettingsInfo();
}

// ===== Services =====
function setupServiceButtons() {
    document.querySelectorAll('.service-btn').forEach(btn => {
        btn.addEventListener('click', () => selectService(btn.dataset.service));
    });
}

function selectService(service) {
    selectedService = service;
    document.querySelectorAll('.service-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.service === service);
    });
    const note = document.getElementById('ooredooNote');
    if (note) note.style.display = service === 'ooredoo' ? 'block' : 'none';
    const jbNote = document.getElementById('jawwalBalanceNote');
    if (jbNote) jbNote.style.display = service === 'jawwal-balance' ? 'block' : 'none';
    vibrate(20);
}

// ===== Transfer Wizard =====
function startTransfer() {
    showView('transfer');
    wizardGo(1);
}

function wizardGo(step) {
    wizardStep = step;
    [1, 2, 3].forEach(n => {
        const panel = document.getElementById('wpanel' + n);
        if (panel) panel.classList.toggle('active', n === step);
        const dot = document.getElementById('wstep' + n);
        if (dot) {
            dot.classList.toggle('active', n === step);
            dot.classList.toggle('done', n < step);
        }
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function wizardNext(step) {
    if (step === 3) {
        const phone = document.getElementById('phone').value.trim();
        const amount = document.getElementById('amount').value.trim();
        if (!phone || !amount || Number(amount) <= 0) {
            showToast('أدخل الرقم والمبلغ أولاً');
            return;
        }
        if (Number(amount) % 1 !== 0) showToast('تنبيه: الكسور غير آمنة عبر USSD — استخدم شيكل كامل', 3600);
        fillReview();
    }
    vibrate(20);
    wizardGo(step);
}

function fillReview() {
    const name = document.getElementById('receiverName').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const amount = document.getElementById('amount').value.trim();
    document.getElementById('reviewService').textContent = SERVICE_NAMES[selectedService] || selectedService;
    document.getElementById('reviewName').textContent = name || '—';
    document.getElementById('reviewPhone').textContent = phone || '—';
    document.getElementById('reviewAmount').textContent = amount ? fmtNum(amount) + ' ₪' : '—';
}

function loadLastAmount() {
    const amount = localStorage.getItem('lastAmount');
    const el = document.getElementById('amount');
    if (amount && el) el.value = amount;
    renderLastAmountChip();
    checkAmountFraction();
}

// ===== Receivers / Contacts =====
function getReceivers() {
    try { return JSON.parse(localStorage.getItem('receivers') || '[]'); } catch (e) { return []; }
}

function saveReceivers(data) {
    localStorage.setItem('receivers', JSON.stringify(data));
}

function saveReceiver() {
    vibrate(25);
    const name = document.getElementById('receiverName').value.trim();
    const phone = document.getElementById('phone').value.trim();
    if (!name || !phone) { showToast('أدخل الاسم والرقم'); return; }
    const receivers = getReceivers();
    if (receivers.some(r => r.phone === phone)) { showToast('الرقم محفوظ مسبقاً'); return; }
    receivers.push({ id: Date.now(), name, phone, favorite: false, added: new Date().toISOString() });
    saveReceivers(receivers);
    renderContacts(); loadFavorites(); renderDashboard(); renderSettingsInfo();
    showToast('✓ تم حفظ المستلم');
}

function addContact() {
    vibrate(25);
    const nameEl = document.getElementById('cName');
    const phoneEl = document.getElementById('cPhone');
    const name = nameEl.value.trim();
    const phone = phoneEl.value.trim();
    if (!name || !phone) { showToast('أدخل الاسم والرقم'); return; }
    const receivers = getReceivers();
    if (receivers.some(r => r.phone === phone)) { showToast('الرقم محفوظ مسبقاً'); return; }
    receivers.push({ id: Date.now(), name, phone, favorite: false, added: new Date().toISOString() });
    saveReceivers(receivers);
    nameEl.value = ''; phoneEl.value = '';
    renderContacts(); loadFavorites(); renderDashboard(); renderSettingsInfo();
    showToast('✓ تمت إضافة الجهة');
}

function renderContacts(filter) {
    const list = document.getElementById('contactsList');
    if (!list) return;
    const q = (filter != null ? filter : (document.getElementById('contactSearch') || {}).value || '').trim();
    let receivers = getReceivers().slice().sort((a, b) => (b.favorite - a.favorite) || a.name.localeCompare(b.name, 'ar'));
    if (q) receivers = receivers.filter(r => r.name.includes(q) || r.phone.includes(q));
    const countEl = document.getElementById('contactsCount');
    if (countEl) countEl.textContent = getReceivers().length + ' جهة';
    list.innerHTML = '';
    if (receivers.length === 0) {
        list.innerHTML = '<div class="list-empty">' + (q ? 'لا نتائج مطابقة لبحثك' : 'لا توجد جهات بعد — أضف أول جهة من تحت') + '</div>';
        return;
    }
    receivers.forEach(r => {
        const item = document.createElement('div');
        item.className = 'contact-item';
        item.innerHTML =
            '<div class="contact-avatar">' + escapeHtml(r.name.charAt(0)) + '</div>' +
            '<div class="contact-main"><div class="contact-name">' + escapeHtml(r.name) + '</div>' +
            '<div class="contact-phone">' + escapeHtml(r.phone) + '</div></div>' +
            '<div class="contact-actions">' +
            '<button class="icon-action xfer" title="تحويل"><svg class="ic" aria-hidden="true"><use href="#i-send"></use></svg></button>' +
            '<button class="icon-action fav' + (r.favorite ? ' fav-on' : '') + '" title="المفضلة"><svg class="ic fill" aria-hidden="true"><use href="#i-star"></use></svg></button>' +
            '<button class="icon-action danger del" title="حذف"><svg class="ic" aria-hidden="true"><use href="#i-trash"></use></svg></button>' +
            '</div>';
        item.querySelector('.xfer').onclick = () => transferToContact(r.id);
        item.querySelector('.fav').onclick = () => toggleFavorite(r.id);
        item.querySelector('.del').onclick = () => deleteContact(r.id);
        list.appendChild(item);
    });
}

function setupSearch() {
    const input = document.getElementById('contactSearch');
    if (input) input.addEventListener('input', () => renderContacts(input.value));
}

function toggleFavorite(id) {
    const receivers = getReceivers();
    const r = receivers.find(x => x.id === id);
    if (!r) return;
    r.favorite = !r.favorite;
    saveReceivers(receivers);
    renderContacts(); loadFavorites();
    vibrate(15);
}

function deleteContact(id) {
    const receivers = getReceivers();
    const r = receivers.find(x => x.id === id);
    if (!r) return;
    if (!confirm('حذف جهة «' + r.name + '»؟')) return;
    saveReceivers(receivers.filter(x => x.id !== id));
    renderContacts(); loadFavorites(); renderDashboard(); renderSettingsInfo();
    showToast('تم حذف الجهة');
}

function transferToContact(id) {
    const r = getReceivers().find(x => x.id === id);
    if (!r) return;
    selectReceiver(r);
    startTransfer();
    wizardGo(2);
}

function selectReceiver(receiver) {
    document.getElementById('receiverName').value = receiver.name;
    document.getElementById('phone').value = receiver.phone;
    vibrate(20);
}

// ===== Device Contacts (Contact Picker API) =====
// Works on Chrome/Android. On unsupported browsers (e.g. iPhone Safari)
// we explain and point the user to the in-app contacts instead.
function deviceContactsSupported() {
    return 'contacts' in navigator && typeof navigator.contacts.select === 'function';
}

function normalizePhone(raw) {
    let p = String(raw || '').replace(/[\s\-()]/g, '');
    if (p.startsWith('+970')) p = '0' + p.slice(4);
    else if (p.startsWith('+972')) p = '0' + p.slice(4);
    else if (p.startsWith('970') && p.length > 10) p = '0' + p.slice(3);
    else if (p.startsWith('972') && p.length > 10) p = '0' + p.slice(3);
    return p;
}

// Extract a phone number from arbitrary clipboard text and normalize it
function extractPhone(text) {
    const m = String(text || '').match(/\+?\d[\d\s\-()]{6,}\d/);
    if (!m) return '';
    const digits = m[0].replace(/[^\d+]/g, '');
    const phone = normalizePhone(digits);
    return phone.replace(/\D/g, '').length >= 9 ? phone : '';
}

// Safari/iOS path: copy the number in the Contacts app, then paste it here
async function pastePhone(target) {
    vibrate(20);
    const phoneField = document.getElementById(target === 'contact' ? 'cPhone' : 'phone');
    let text = '';
    try {
        text = await navigator.clipboard.readText();
    } catch (e) {
        text = '';
    }
    const phone = extractPhone(text);
    if (phone) {
        if (phoneField) phoneField.value = phone;
        showToast('✓ تم لصق الرقم: ' + phone);
    } else {
        if (phoneField) phoneField.focus();
        showToast('انسخ الرقم من تطبيق جهات الاتصال أولاً، بعدين اضغط هون — أو الصقه يدوياً بالضغط المطوّل على حقل الرقم', 4200);
    }
}

async function pickFromDeviceContacts(mode) {
    vibrate(20);
    if (!deviceContactsSupported()) {
        showToast('سفاري ما بيدعم اختيار جهات الاتصال مباشرة — انسخ الرقم من تطبيق جهات الاتصال واضغط «لصق رقم منسوخ»', 4200);
        return;
    }
    try {
        const picked = await navigator.contacts.select(['name', 'tel'], { multiple: mode === 'import' });
        if (!picked || picked.length === 0) return;

        if (mode === 'transfer') {
            const c = picked[0];
            const tel = c.tel && c.tel[0] ? normalizePhone(c.tel[0]) : '';
            const name = c.name && c.name[0] ? c.name[0] : '';
            if (!tel) { showToast('الجهة المختارة بدون رقم جوال'); return; }
            document.getElementById('phone').value = tel;
            if (name) document.getElementById('receiverName').value = name;
            showToast('✓ تم جلب الرقم من جهات الاتصال');
        } else {
            const receivers = getReceivers();
            let added = 0, skipped = 0;
            picked.forEach(c => {
                const tel = c.tel && c.tel[0] ? normalizePhone(c.tel[0]) : '';
                const name = c.name && c.name[0] ? c.name[0] : tel;
                if (!tel || receivers.some(r => r.phone === tel)) { skipped++; return; }
                receivers.push({ id: Date.now() + added, name, phone: tel, favorite: false, added: new Date().toISOString() });
                added++;
            });
            if (added) {
                saveReceivers(receivers);
                renderContacts(); loadFavorites(); renderDashboard(); renderSettingsInfo();
            }
            showToast(added ? ('✓ تم استيراد ' + added + ' جهة' + (skipped ? ' (تخطيت ' + skipped + ' مكررة/بدون رقم)' : '')) : 'ما تم استيراد أي جهة جديدة', 3200);
        }
    } catch (e) {
        // User cancelled the picker — stay silent
        if (e && e.name !== 'AbortError') showToast('تعذّر فتح جهات الاتصال');
    }
}

// Legacy hooks used by old pages
function loadReceivers() { loadFavorites(); renderContacts(); }

function loadFavorites() {
    const receivers = getReceivers();
    const section = document.getElementById('favoritesSection');
    const list = document.getElementById('favoritesList');
    if (!section || !list) return;
    const favs = receivers.filter(r => r.favorite);
    section.style.display = favs.length ? 'block' : 'none';
    list.innerHTML = '';
    favs.forEach(receiver => {
        const item = document.createElement('div');
        item.className = 'favorite-item';
        item.innerHTML =
            '<div class="favorite-avatar">' + escapeHtml(receiver.name.charAt(0)) + '</div>' +
            '<div class="favorite-name">' + escapeHtml(receiver.name) + '</div>' +
            '<div class="favorite-phone">' + escapeHtml(receiver.phone) + '</div>';
        item.onclick = () => { selectReceiver(receiver); startTransfer(); wizardGo(2); };
        list.appendChild(item);
    });
}

// ===== History =====
function getHistory() {
    try { return JSON.parse(localStorage.getItem('history') || '[]'); } catch (e) { return []; }
}

function saveHistory(data) {
    localStorage.setItem('history', JSON.stringify(data.slice(-50)));
}

const CURRENCY_SYMBOLS = { ILS: '₪', USD: '$', JOD: 'د.أ' };

function historyEntryHtml(item) {
    const isIn = item.direction === 'in';
    const dirTag = item.direction
        ? '<span class="service-tag ' + (isIn ? 'dir-tag-in' : 'dir-tag-out') + '">' + (isIn ? 'واردة' : 'صادرة') + '</span>'
        : '';
    const sign = item.direction ? (isIn ? '+ ' : '− ') : '';
    const symbol = CURRENCY_SYMBOLS[item.currency] || '₪';
    return '<div class="history-item-info">' +
        '<div class="history-item-name">' + escapeHtml(item.name) +
        '<span class="service-tag">' + escapeHtml(SERVICE_NAMES[item.service] || '') + '</span>' + dirTag + '</div>' +
        '<div class="history-item-phone">' + escapeHtml(item.phone) + '</div>' +
        '<div class="history-item-date">' + escapeHtml(item.date || '') + '</div></div>' +
        '<div class="history-item-amount' + (isIn ? ' amount-in' : '') + '">' + sign + fmtNum(item.amount) + ' ' + symbol + '</div>';
}

function renderRecent() {
    const container = document.getElementById('recentList');
    if (!container) return;
    const history = getHistory().slice().reverse().slice(0, 3);
    container.innerHTML = '';
    if (history.length === 0) {
        container.innerHTML = '<div class="history-empty">لا توجد تحويلات بعد</div>';
        return;
    }
    history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = historyEntryHtml(item);
        container.appendChild(div);
    });
}

function setHistoryFilter(f) {
    historyFilter = f;
    document.querySelectorAll('[data-filter]').forEach(c => c.classList.toggle('active', c.dataset.filter === f));
    renderHistory();
}

function renderHistory() {
    const container = document.getElementById('historyList');
    if (!container) return;
    let history = getHistory().slice().reverse();
    if (historyFilter !== 'all') history = history.filter(h => h.service === historyFilter);

    const total = history.filter(h => h.direction !== 'in').reduce((s, h) => s + (Number(h.amount) || 0), 0);
    const totalEl = document.getElementById('histTotal');
    const countEl = document.getElementById('histCount');
    const topEl = document.getElementById('histTop');
    if (totalEl) totalEl.textContent = fmtNum(total) + ' ₪';
    if (countEl) countEl.textContent = history.length;
    if (topEl) {
        const counts = {};
        history.forEach(h => { counts[h.name] = (counts[h.name] || 0) + 1; });
        const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
        topEl.textContent = top ? top[0] : '—';
    }

    container.innerHTML = '';
    if (history.length === 0) {
        container.innerHTML = '<div class="history-empty">لا توجد تحويلات' + (historyFilter !== 'all' ? ' بهذه الخدمة' : ' بعد') + '</div>';
        return;
    }
    history.forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item';
        div.innerHTML = historyEntryHtml(item);
        container.appendChild(div);
    });
}

// Legacy hook
function loadHistory() { renderHistory(); renderRecent(); }

function clearHistory() {
    if (getHistory().length === 0) { showToast('السجل فاضي أصلاً'); return; }
    if (!confirm('مسح سجل التحويلات كامل؟')) return;
    saveHistory([]);
    renderHistory(); renderRecent(); renderDashboard(); renderSettingsInfo();
    showToast('تم مسح السجل');
}

// ===== Dashboard =====
function entryTime(h) {
    if (h.ts) return new Date(h.ts).getTime();
    const t = Date.parse(h.date);
    return isNaN(t) ? null : t;
}

function renderDashboard() {
    const history = getHistory();
    const now = new Date();
    const monthItems = history.filter(h => {
        const t = entryTime(h);
        if (t == null) return false;
        const d = new Date(t);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const monthTotal = monthItems.filter(h => h.direction !== 'in').reduce((s, h) => s + (Number(h.amount) || 0), 0);
    const allTotal = history.filter(h => h.direction !== 'in').reduce((s, h) => s + (Number(h.amount) || 0), 0);

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('monthTotal', fmtNum(monthTotal));
    set('statMonthCount', monthItems.length);
    set('statContacts', getReceivers().length);
    set('statAllTotal', fmtNum(allTotal) + ' ₪');

    const last = history[history.length - 1];
    const lastEl = document.getElementById('lastTransferText');
    if (lastEl) {
        lastEl.textContent = last
            ? (last.direction === 'in'
                ? 'آخر حوالة واردة: ' + fmtNum(last.amount) + ' ₪ من ' + last.name + ' • ' + (last.date || '')
                : 'آخر تحويلة: ' + fmtNum(last.amount) + ' ₪ لـ ' + last.name + ' • ' + (last.date || ''))
            : 'لا توجد تحويلات بعد — ابدأ أول تحويلة';
    }
}

// ===== Settings info =====
function renderSettingsInfo() {
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('infoReceivers', getReceivers().length);
    set('infoHistory', getHistory().length);
    set('infoPassword', localStorage.getItem('ussd_password') ? 'محفوظة ✓' : 'غير محفوظة');
}

// ===== Password Management =====
function getPassword() {
    let password = localStorage.getItem('ussd_password');
    if (!password) {
        password = prompt('أدخل كلمة سر محفظة Jawwal Pay:');
        if (password) localStorage.setItem('ussd_password', password);
    }
    return password;
}

function clearPassword() {
    localStorage.removeItem('ussd_password');
    renderSettingsInfo();
    showToast('تم حذف كلمة السر');
}

// ===== USSD Generation =====
async function generateUSSD() {
    vibrate(30);
    const name = document.getElementById('receiverName').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const amount = document.getElementById('amount').value.trim();

    if (!phone || !amount) { showToast('أدخل الرقم والمبلغ'); wizardGo(2); return; }

    // بصمة قبل الدفع (تطبيق أندرويد فقط، إن فعّلها المستخدم بالإعدادات)
    if (getPrefs().biometricBeforePay && nativeCap('biometric')) {
        const ok = await requestNativeAuth();
        if (!ok) { showToast('تم إلغاء التحويل — البصمة غير مؤكدة', 3400); return; }
    }

    showLoader(true);
    setTimeout(() => {
        localStorage.setItem('lastAmount', amount);

        if (selectedService === 'jawwal') {
            const password = getPassword();
            if (!password) { showLoader(false); return; }
            currentUSSD = `*110*1*${phone}*${amount}*${password}#`;
        } else if (selectedService === 'jawwal-balance') {
            currentUSSD = `*111*8*1*${phone}*${amount}#`;
        } else if (selectedService === 'palpay') {
            currentUSSD = `*370*1*1*${phone}*${amount}#`;
        } else if (selectedService === 'ooredoo') {
            currentUSSD = `*110*1*${phone}*${amount}#`;
        }

        showLoader(false);
        openUSSDModal();

        const history = getHistory();
        history.push({
            name: name || phone,
            phone,
            amount,
            service: selectedService,
            date: new Date().toLocaleString('ar-PS'),
            ts: Date.now()
        });
        saveHistory(history);
        renderHistory(); renderRecent(); renderDashboard(); renderSettingsInfo();
        renderLastAmountChip();
    }, 500);
}

// ===== USSD Modal =====
function openUSSDModal() {
    vibrate(20);
    const modal = document.getElementById('ussdModal');
    const preview = document.getElementById('ussdPreview');
    if (modal && preview) {
        preview.value = currentUSSD;
        modal.classList.add('show');
    }
}

function closeUSSDModal() {
    const modal = document.getElementById('ussdModal');
    if (modal) modal.classList.remove('show');
}

function copyUSSD() {
    navigator.clipboard.writeText(currentUSSD).then(() => {
        showToast('✓ تم النسخ');
        vibrate(15);
        closeUSSDModal();
    });
}

function callUSSD() {
    vibrate(30);
    const encoded = encodeURIComponent(currentUSSD);
    closeUSSDModal();
    if (executeNativeUssd(currentUSSD)) return;
    window.location.href = `tel:${encoded}`;
}

// ===== Quick Services (one-tap dial codes, no wizard, no history) =====
function quickDial(code) {
    vibrate(20);
    if (executeNativeUssd(code)) return;
    window.location.href = `tel:${encodeURIComponent(code)}`;
}

// ===== Install Prompt =====
function setupInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        const banner = document.getElementById('installBanner');
        if (banner) banner.classList.add('show');
    });
    const btn = document.getElementById('installBtn');
    if (btn) {
        btn.addEventListener('click', async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            await deferredPrompt.userChoice;
            deferredPrompt = null;
            dismissInstall();
        });
    }
}

function dismissInstall() {
    const banner = document.getElementById('installBanner');
    if (banner) banner.classList.remove('show');
}

// ===== iOS Detection =====
function setupIOSDetection() {
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    // شريط سفاري الزجاجي الشفاف على الآيفون بيغطي أعلى الصفحة بوضع المتصفح —
    // هاد الكلاس بينزّل شريط التطبيق لتحته (شوف body.ios-browser في style.css)
    if (isIOS && !isStandalone) document.body.classList.add('ios-browser');
    if (isIOS && !isStandalone && !localStorage.getItem('ios_install_dismissed')) {
        setTimeout(() => {
            const modal = document.getElementById('iosModal');
            if (modal) modal.classList.add('show');
        }, 2500);
    }
}

function closeIOSGuide() {
    const modal = document.getElementById('iosModal');
    if (modal) modal.classList.remove('show');
    localStorage.setItem('ios_install_dismissed', 'true');
}

// ===== Service Worker Update =====
function setupServiceWorkerUpdate() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            showToast('✓ تم تحديث التطبيق');
        });
    }
}

// ===== Backup/Restore =====
function exportBackup() {
    const data = {
        version: APP_VERSION,
        receivers: getReceivers(),
        history: getHistory(),
        theme: localStorage.getItem('theme'),
        exported: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ussd-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('✓ تم تصدير النسخة');
}

function importBackup(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (data.receivers) saveReceivers(data.receivers);
            if (data.history) saveHistory(data.history);
            if (data.theme) {
                localStorage.setItem('theme', data.theme);
                loadTheme();
            }
            renderAll();
            showToast('✓ تم الاستيراد بنجاح');
        } catch (err) {
            showToast('✗ ملف غير صالح');
        }
    };
    reader.readAsText(file);
}

function setupImport() {
    const input = document.getElementById('importFile');
    if (input) {
        input.addEventListener('change', () => {
            if (input.files && input.files[0]) importBackup(input.files[0]);
            input.value = '';
        });
    }
}

function resetApp() {
    if (confirm('سيتم حذف جميع البيانات. هل أنت متأكد؟')) {
        localStorage.clear();
        location.reload();
    }
}

// ===== Settings Navigation (legacy) =====
function openSettings() { showView('settings'); }


// ===== v5.8: prefs, native bridge, wallet-message parser, encrypted backup =====
// مفتاح تخزين جديد واحد فقط: wsmart_prefs — المفاتيح القديمة كما هي حرفياً.

function getPrefs() {
    try { return JSON.parse(localStorage.getItem('wsmart_prefs') || '{}') || {}; } catch (e) { return {}; }
}

function savePrefs(patch) {
    const prefs = Object.assign({}, getPrefs(), patch || {});
    localStorage.setItem('wsmart_prefs', JSON.stringify(prefs));
    return prefs;
}

// ----- Native bridge (Android wrapper) — كل شيء اختياري ويُكشف عنه بهدوء -----
function getNative() {
    const n = window.WSmartNative;
    return (n && n.isNative) ? n : null;
}

function nativeCap(name) {
    const n = getNative();
    return !!(n && n.capabilities && n.capabilities[name]);
}

function executeNativeUssd(code) {
    if (!nativeCap('ussd')) return false;
    try {
        getNative().executeUssd(code);
        showToast('جارٍ تنفيذ الكود…');
        return true;
    } catch (e) {
        return false;
    }
}

let pendingAuthResolve = null;

function requestNativeAuth() {
    if (!nativeCap('biometric')) return Promise.resolve(true);
    return new Promise(resolve => {
        pendingAuthResolve = resolve;
        try {
            getNative().authenticate();
        } catch (e) {
            pendingAuthResolve = null;
            resolve(false);
            return;
        }
        setTimeout(() => {
            if (pendingAuthResolve === resolve) { pendingAuthResolve = null; resolve(false); }
        }, 60000);
    });
}

function showResultModal(title, text) {
    const modal = document.getElementById('resultModal');
    const titleEl = document.getElementById('resultTitle');
    const bodyEl = document.getElementById('resultBody');
    if (!modal || !titleEl || !bodyEl) { showToast(text, 4000); return; }
    titleEl.textContent = title;
    bodyEl.textContent = text;
    modal.classList.add('show');
}

function closeResultModal() {
    const modal = document.getElementById('resultModal');
    if (modal) modal.classList.remove('show');
}

// Callbacks يستدعيها الـNative — معرّفة دائماً حتى لو ما في جسر
window.onNativeUssdResult = function (jsonString) {
    let data = {};
    try { data = typeof jsonString === 'string' ? JSON.parse(jsonString) : (jsonString || {}); } catch (e) { data = {}; }
    if (data.ok) {
        showResultModal('رد الخدمة', data.response || 'تم تنفيذ الكود بنجاح');
    } else {
        showResultModal('تعذّر التنفيذ', data.error || data.response || 'حدث خطأ أثناء تنفيذ الكود');
    }
    vibrate(25);
};

window.onNativeQrResult = function (text) {
    handleQrText(text);
};

window.onNativeAuthResult = function (okBool) {
    if (pendingAuthResolve) {
        const resolve = pendingAuthResolve;
        pendingAuthResolve = null;
        resolve(!!okBool);
    }
};

window.onNativeTransaction = function (jsonString) {
    let tx = {};
    try { tx = typeof jsonString === 'string' ? JSON.parse(jsonString) : (jsonString || {}); } catch (e) { return; }
    const amount = Number(tx.amount);
    if (!amount || amount <= 0) return;
    const direction = tx.direction === 'in' ? 'in' : 'out';
    const fingerprint = tx.fingerprint || walletFingerprint(String(tx.raw || '') + '|' + amount + '|' + (tx.ts || ''));
    const history = getHistory();
    if (history.some(h => h.fingerprint && h.fingerprint === fingerprint)) return; // مكررة — تجاهل
    const ts = Number(tx.ts) || Date.now();
    const phone = tx.phone ? normalizePhone(tx.phone) : '';
    history.push({
        name: tx.counterparty || phone || (direction === 'in' ? 'حوالة واردة' : 'حوالة صادرة'),
        phone: phone,
        amount: String(amount),
        service: detectWalletService(tx.raw || tx.source || ''),
        date: new Date(ts).toLocaleString('ar-PS'),
        ts: ts,
        direction: direction,
        currency: tx.currency || 'ILS',
        fingerprint: fingerprint,
        source: tx.source || 'native'
    });
    saveHistory(history);
    renderAll();
    showToast(direction === 'in' ? 'سُجّلت حوالة واردة تلقائياً' : 'سُجّلت حوالة صادرة تلقائياً', 3200);
    vibrate(25);
};

// ----- محلل رسائل المحفظة (دالة نقية قابلة للاختبار) -----
function normalizeDigits(text) {
    return String(text || '')
        .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
        .replace(/٫/g, '.')
        .replace(/٬/g, ',');
}

function walletFingerprint(text) {
    // hash بسيط (FNV-1a) لمنع تسجيل نفس الرسالة مرتين
    let hash = 0x811c9dc5;
    const s = String(text || '').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < s.length; i++) {
        hash ^= s.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return 'fp-' + hash.toString(16).padStart(8, '0');
}

function detectWalletService(text) {
    const t = String(text || '').toLowerCase();
    if (/pal\s?pay|بال\s?باي/.test(t)) return 'palpay';
    if (/jawwal|جوال\s?باي/.test(t)) return 'jawwal';
    return 'wallet';
}

function detectCurrencyAround(text, start, end) {
    const around = text.slice(Math.max(0, start - 14), Math.min(text.length, end + 14));
    const pick = s => {
        if (/₪|شيكل|شيقل|\bILS\b|\bNIS\b/i.test(s)) return 'ILS';
        if (/\$|دولار|\bUSD\b/i.test(s)) return 'USD';
        if (/دينار|\bJOD\b|\bJD\b/i.test(s)) return 'JOD';
        return null;
    };
    return pick(around) || pick(text) || 'ILS';
}

function parseWalletMessage(rawText) {
    const text = normalizeDigits(rawText).replace(/\s+/g, ' ').trim();
    if (!text) return { ok: false, amount: null, direction: null, counterparty: '', phone: '', currency: 'ILS', service: 'wallet', fingerprint: walletFingerprint('') };

    // الرقم: 059/056 أو بصيغة دولية
    let phone = '';
    const phoneMatch = text.match(/(?:\+?97[02][\s\-]?)?(05[69]\d{7})\b/) || text.match(/\b(05[69]\d{7})\b/);
    if (phoneMatch) phone = phoneMatch[1];

    // الاتجاه: نقاط للكلمات الواردة/الصادرة
    const inWords = ['استلام', 'استلمت', 'استلم', 'واردة', 'وارد', 'إيداع', 'ايداع', 'أضيف', 'اضيف', 'تمت إضافة', 'تم إضافة', 'received', 'credited', 'deposit', 'incoming'];
    const outWords = ['تم تحويل', 'حوّلت', 'حولت', 'أرسلت', 'ارسلت', 'صادرة', 'صادر', 'دفع', 'خصم', 'سحب', 'شراء', 'sent', 'paid', 'payment', 'debited', 'purchase', 'withdraw'];
    const lower = text.toLowerCase();
    let inScore = 0, outScore = 0;
    inWords.forEach(w => { if (lower.includes(w)) inScore++; });
    outWords.forEach(w => { if (lower.includes(w)) outScore++; });
    const direction = inScore > outScore ? 'in' : (outScore > 0 ? 'out' : (inScore > 0 ? 'in' : null));

    // المبلغ: كل رقم مرشح ياخد نقاط حسب السياق (عملة/كلمة مبلغ) ويخسر عند الرصيد/الرسوم
    const amountKeywords = /(مبلغ|قيمة|بقيمة|حوالة|تحويل|استلام|استلمت|دفع|خصم|إيداع|ايداع|سحب|amount|received|sent|paid|payment|deposit)/i;
    const balanceKeywords = /(رصيد|balance)/i;
    const feeKeywords = /(رسوم|عمولة|fee|commission)/i;
    const currencyRe = /(₪|شيكل|شيقل|\bILS\b|\bNIS\b|\$|دولار|\bUSD\b|دينار|\bJOD\b)/i;
    let best = null;
    const numRe = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;
    let m;
    while ((m = numRe.exec(text)) !== null) {
        const rawNum = m[0];
        const value = Number(rawNum.replace(/,/g, ''));
        if (!value || value <= 0) continue;
        const digitsOnly = rawNum.replace(/[^\d]/g, '');
        if (digitsOnly.length >= 9) continue; // رقم هاتف أو مرجع طويل
        const before = text.slice(Math.max(0, m.index - 28), m.index);
        const after = text.slice(m.index + rawNum.length, m.index + rawNum.length + 16);
        if (/[/\-]\s*$/.test(before) || /^\s*[/\-]/.test(after)) continue; // جزء من تاريخ
        if (/^(19|20)\d\d$/.test(rawNum) && /(تاريخ|date|\/)/i.test(before + after)) continue; // سنة
        let score = 0;
        if (currencyRe.test(after) || currencyRe.test(before.slice(-14))) score += 5;
        if (amountKeywords.test(before)) score += 4;
        if (balanceKeywords.test(before)) score -= 8;
        if (feeKeywords.test(before)) score -= 6;
        if (rawNum.includes('.')) score += 1;
        if (!best || score > best.score) best = { value, score, index: m.index, end: m.index + rawNum.length };
    }
    if (!best || best.score <= 0) {
        return { ok: false, amount: null, direction, counterparty: '', phone, currency: 'ILS', service: detectWalletService(text), fingerprint: walletFingerprint(text) };
    }

    // الطرف الآخر: «من X» للوارد و«إلى/لصالح X» للصادر
    const cleanName = s => String(s || '')
        .replace(/\s+(بنجاح|رقم|على|في|بتاريخ|via|on)(\s.*)?$/i, '')
        .replace(/\s+(was|is)?\s*(successful|successfully).*$/i, '')
        .replace(/[.,،:;()]+$/g, '')
        .trim().split(/\s+/).slice(0, 4).join(' ');
    let counterparty = '';
    const fromMatch = text.match(/(?:من|from)\s+([^\d.,،:;()]{2,40}?)(?=\s+(?:رقم|على|في|بتاريخ|via|on)\b|\s*\(|\s+\d|$)/i);
    const toMatch = text.match(/(?:إلى|الى|لصالح|to)\s+([^\d.,،:;()]{2,40}?)(?=\s+(?:رقم|على|في|بتاريخ|via|on)\b|\s*\(|\s+\d|$)/i);
    const ordered = direction === 'in' ? [fromMatch, toMatch] : [toMatch, fromMatch];
    for (const match of ordered) {
        if (!match) continue;
        const name = cleanName(match[1]);
        if (name && !/^(محفظت|حساب|رقم|your|the)(\s|$)/i.test(name) && !/شيكل|دولار|دينار/.test(name)) { counterparty = name; break; }
    }

    return {
        ok: true,
        amount: best.value,
        direction: direction || 'out',
        counterparty,
        phone,
        currency: detectCurrencyAround(text, best.index, best.end),
        service: detectWalletService(text),
        fingerprint: walletFingerprint(text + '|' + best.value)
    };
}
window.parseWalletMessage = parseWalletMessage;

// ----- لصق رسالة المحفظة: تحليل + معاينة قابلة للتعديل + حفظ -----
let lastParsedWallet = null;

async function pasteWalletFromClipboard() {
    vibrate(20);
    const area = document.getElementById('walletPasteText');
    try {
        const text = await navigator.clipboard.readText();
        if (text && area) { area.value = text; analyzeWalletMessage(); return; }
    } catch (e) { /* سفاري قد يمنع القراءة — اللصق اليدوي يشتغل دائماً */ }
    if (area) area.focus();
    showToast('الصق نص الرسالة بالضغط المطوّل داخل المربع، بعدين اضغط «تحليل»', 3600);
}

function analyzeWalletMessage() {
    vibrate(20);
    const area = document.getElementById('walletPasteText');
    const preview = document.getElementById('walletPreview');
    const parsed = parseWalletMessage(area ? area.value : '');
    if (!parsed.ok) {
        lastParsedWallet = null;
        if (preview) preview.style.display = 'none';
        showToast('ما قدرت أستخرج مبلغ من هادا النص — تأكد إنه رسالة محفظة كاملة', 3600);
        return;
    }
    lastParsedWallet = parsed;
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    set('wpAmount', parsed.amount);
    set('wpDirection', parsed.direction);
    set('wpName', parsed.counterparty);
    set('wpPhone', parsed.phone);
    set('wpCurrency', parsed.currency);
    if (preview) preview.style.display = 'block';
}

function saveWalletMessage() {
    vibrate(25);
    const amount = Number((document.getElementById('wpAmount') || {}).value);
    if (!amount || amount <= 0) { showToast('أدخل مبلغاً صحيحاً'); return; }
    const direction = (document.getElementById('wpDirection') || {}).value === 'in' ? 'in' : 'out';
    const name = ((document.getElementById('wpName') || {}).value || '').trim();
    const phone = normalizePhone(((document.getElementById('wpPhone') || {}).value || '').trim());
    const currency = (document.getElementById('wpCurrency') || {}).value || 'ILS';
    const rawText = (document.getElementById('walletPasteText') || {}).value || '';
    const fingerprint = walletFingerprint(normalizeDigits(rawText).replace(/\s+/g, ' ').trim() + '|' + amount);
    const history = getHistory();
    if (history.some(h => h.fingerprint && h.fingerprint === fingerprint)) {
        showToast('هاي الرسالة مسجلة من قبل — ما انحفظت مرتين', 3400);
        return;
    }
    history.push({
        name: name || phone || (direction === 'in' ? 'حوالة واردة' : 'حوالة صادرة'),
        phone: phone,
        amount: String(amount),
        service: lastParsedWallet ? lastParsedWallet.service : 'wallet',
        date: new Date().toLocaleString('ar-PS'),
        ts: Date.now(),
        direction: direction,
        currency: currency,
        fingerprint: fingerprint,
        source: 'paste'
    });
    saveHistory(history);
    renderAll();
    const preview = document.getElementById('walletPreview');
    if (preview) preview.style.display = 'none';
    const area = document.getElementById('walletPasteText');
    if (area) area.value = '';
    lastParsedWallet = null;
    showToast(direction === 'in' ? '✓ سُجّلت حوالة واردة' : '✓ سُجّلت حوالة صادرة');
}

// ----- رصيد تقديري من السجل (وارد − صادر) -----
function estimatedBalance() {
    return getHistory().reduce((sum, h) => {
        const amt = Number(h.amount) || 0;
        return sum + (h.direction === 'in' ? amt : -amt);
    }, 0);
}

function renderEstBalance() {
    const el = document.getElementById('estBalanceValue');
    if (!el) return;
    const hidden = !!getPrefs().hideBalance;
    const bal = estimatedBalance();
    el.textContent = hidden ? '••••' : fmtNum(bal) + ' ₪';
    el.classList.toggle('balance-negative', !hidden && bal < 0);
    const eyeUse = document.getElementById('estBalanceEyeUse');
    if (eyeUse) eyeUse.setAttribute('href', hidden ? '#i-eye-off' : '#i-eye');
}

function toggleEstBalance() {
    savePrefs({ hideBalance: !getPrefs().hideBalance });
    renderEstBalance();
    vibrate(15);
}

// ----- تنبيه الكسور + اقتراح المبلغ السابق -----
function checkAmountFraction() {
    const input = document.getElementById('amount');
    const warn = document.getElementById('amountWarn');
    if (!input || !warn) return;
    const val = Number(input.value);
    warn.style.display = (input.value && val > 0 && val % 1 !== 0) ? 'flex' : 'none';
}

function renderLastAmountChip() {
    const chip = document.getElementById('lastAmountChip');
    if (!chip) return;
    const last = localStorage.getItem('lastAmount');
    if (last && Number(last) > 0) {
        chip.textContent = 'الأخير: ' + fmtNum(last) + ' ₪';
        chip.style.display = '';
    } else {
        chip.style.display = 'none';
    }
}

function useLastAmount() {
    const last = localStorage.getItem('lastAmount');
    const input = document.getElementById('amount');
    if (last && input) {
        input.value = last;
        checkAmountFraction();
        vibrate(15);
    }
}

// ----- مسح QR: Native أولاً، وإلا كاميرا المتصفح إن دعمها -----
function webQrSupported() {
    return 'BarcodeDetector' in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

function handleQrText(text) {
    const normalized = normalizeDigits(text);
    const m = normalized.match(/(?:\+?97[02][\s\-]?)?(05[69]\d{7})\b/);
    const phone = m ? m[1] : extractPhone(normalized);
    if (!phone) { showToast('ما لقيت رقم جوال (059/056) في الكود الممسوح', 3400); return; }
    const field = document.getElementById('phone');
    if (field) field.value = phone;
    showToast('✓ تم جلب الرقم من QR: ' + phone);
    vibrate(25);
}

let qrStream = null;
let qrTimer = null;

function stopWebQr() {
    if (qrTimer) { clearInterval(qrTimer); qrTimer = null; }
    if (qrStream) { qrStream.getTracks().forEach(t => t.stop()); qrStream = null; }
    const modal = document.getElementById('qrModal');
    if (modal) modal.classList.remove('show');
}

async function startWebQr() {
    const modal = document.getElementById('qrModal');
    const video = document.getElementById('qrVideo');
    if (!modal || !video) return;
    try {
        qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    } catch (e) {
        showToast('تعذّر فتح الكاميرا — تأكد من إذن الكاميرا', 3400);
        return;
    }
    video.srcObject = qrStream;
    modal.classList.add('show');
    try { await video.play(); } catch (e) { /* يشتغل غالباً تلقائياً */ }
    let detector = null;
    try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = new window.BarcodeDetector(); }
    qrTimer = setInterval(async () => {
        try {
            const codes = await detector.detect(video);
            if (codes && codes.length && codes[0].rawValue) {
                const value = codes[0].rawValue;
                stopWebQr();
                handleQrText(value);
            }
        } catch (e) { /* إطار غير جاهز — نكمل المحاولة */ }
    }, 350);
}

function scanQrForPhone() {
    vibrate(20);
    if (nativeCap('qr')) {
        try { getNative().scanQr(); return; } catch (e) { /* نكمل لطريقة الويب */ }
    }
    if (webQrSupported()) startWebQr();
}

// ----- إعدادات الـNative في صفحة الإعدادات (تظهر فقط عند وجود الجسر) -----
function setupNativeUI() {
    const card = document.getElementById('nativeCard');
    const native = getNative();
    if (card) card.style.display = native ? 'block' : 'none';
    if (!native) return;

    const bioRow = document.getElementById('biometricRow');
    if (bioRow) bioRow.style.display = nativeCap('biometric') ? 'flex' : 'none';
    const bioToggle = document.getElementById('biometricToggle');
    if (bioToggle) {
        bioToggle.checked = !!getPrefs().biometricBeforePay;
        bioToggle.onchange = () => {
            savePrefs({ biometricBeforePay: bioToggle.checked });
            showToast(bioToggle.checked ? '✓ البصمة قبل الدفع مفعّلة' : 'تم إيقاف البصمة قبل الدفع');
        };
    }

    const notifRow = document.getElementById('notifRow');
    if (notifRow) notifRow.style.display = nativeCap('notifications') ? 'block' : 'none';

    const subsEl = document.getElementById('nativeSubs');
    if (subsEl && typeof native.getSubscriptions === 'function') {
        try {
            const subs = JSON.parse(native.getSubscriptions() || '[]');
            if (Array.isArray(subs) && subs.length) {
                subsEl.textContent = 'الشرائح: ' + subs.map(s => s.label || s.carrier || s.id).join('، ');
                subsEl.style.display = 'block';
            }
        } catch (e) { /* تجاهل بهدوء */ }
    }
}

function openNativeNotificationSettings() {
    vibrate(20);
    if (nativeCap('notifications')) {
        try { getNative().openNotificationSettings(); } catch (e) { showToast('تعذّر فتح إعدادات الإشعارات'); }
    }
}

// ----- نسخ احتياطي مشفر AES-GCM + PBKDF2 (WebCrypto) -----
function webCryptoSupported() {
    return !!(window.crypto && window.crypto.subtle && window.isSecureContext);
}

function bytesToB64(bytes) {
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin);
}

function b64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
}

async function deriveBackupKey(password, salt, iterations) {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
        material,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
}

async function exportEncryptedBackup() {
    vibrate(20);
    if (!webCryptoSupported()) return;
    const passEl = document.getElementById('backupPassword');
    const password = passEl ? passEl.value : '';
    if (!password || password.length < 4) { showToast('أدخل كلمة سر للنسخة (4 أحرف على الأقل) — بدونها ما بتقدر تسترجعها', 3800); return; }
    try {
        const payload = {
            version: APP_VERSION,
            history: getHistory(),
            receivers: getReceivers(),
            prefs: getPrefs(),
            theme: localStorage.getItem('theme'),
            exported: new Date().toISOString()
        };
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const iterations = 150000;
        const key = await deriveBackupKey(password, salt, iterations);
        const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(JSON.stringify(payload)));
        const fileData = {
            format: 'wsmart-backup',
            version: 1,
            kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: iterations, salt: bytesToB64(salt) },
            cipher: { name: 'AES-GCM', iv: bytesToB64(iv) },
            data: bytesToB64(new Uint8Array(cipher))
        };
        const blob = new Blob([JSON.stringify(fileData, null, 2)], { type: 'application/octet-stream' });
        const fileName = 'ussd-wsmart-' + Date.now() + '.wsmart-backup';
        const file = new File([blob], fileName, { type: 'application/octet-stream' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({ files: [file], title: 'نسخة USSD WSMART المشفرة' });
                showToast('✓ تمت مشاركة النسخة المشفرة');
                return;
            } catch (e) {
                if (e && e.name === 'AbortError') return;
                /* نكمل للتنزيل */
            }
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
        showToast('✓ تم تصدير النسخة المشفرة — احفظ كلمة السر بمكان آمن', 3600);
    } catch (e) {
        showToast('✗ تعذّر إنشاء النسخة المشفرة');
    }
}

async function importEncryptedBackup(file) {
    if (!webCryptoSupported()) return;
    const passEl = document.getElementById('backupPassword');
    let password = passEl ? passEl.value : '';
    if (!password) password = prompt('أدخل كلمة سر النسخة المشفرة:') || '';
    if (!password) return;
    try {
        const fileData = JSON.parse(await file.text());
        if (fileData.format !== 'wsmart-backup' || !fileData.data) { showToast('✗ هادا مش ملف نسخة مشفرة صالح'); return; }
        const key = await deriveBackupKey(password, b64ToBytes(fileData.kdf.salt), fileData.kdf.iterations || 150000);
        const plain = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: b64ToBytes(fileData.cipher.iv) },
            key,
            b64ToBytes(fileData.data)
        );
        const data = JSON.parse(new TextDecoder().decode(plain));
        const merge = confirm('تم فك تشفير النسخة بنجاح.\nموافق = دمج مع بياناتك الحالية\nإلغاء = استبدال بياناتك الحالية بالكامل');
        if (!merge && !confirm('متأكد؟ الاستبدال بيحذف سجلّك وجهاتك الحالية ويحط اللي بالنسخة.')) return;
        applyBackupData(data, merge);
        renderAll();
        loadTheme();
        showToast(merge ? '✓ تم دمج النسخة المشفرة' : '✓ تم استبدال البيانات من النسخة المشفرة');
    } catch (e) {
        showToast('✗ كلمة السر غلط أو الملف تالف', 3400);
    }
}

function applyBackupData(data, merge) {
    const inHistory = Array.isArray(data.history) ? data.history : [];
    const inReceivers = Array.isArray(data.receivers) ? data.receivers : [];
    if (merge) {
        const history = getHistory();
        const seen = new Set(history.map(h => h.fingerprint || (h.ts + '|' + h.phone + '|' + h.amount)));
        inHistory.forEach(h => {
            const key = h.fingerprint || (h.ts + '|' + h.phone + '|' + h.amount);
            if (!seen.has(key)) { history.push(h); seen.add(key); }
        });
        history.sort((a, b) => (entryTime(a) || 0) - (entryTime(b) || 0));
        saveHistory(history);
        const receivers = getReceivers();
        inReceivers.forEach(r => {
            if (r && r.phone && !receivers.some(x => x.phone === r.phone)) receivers.push(r);
        });
        saveReceivers(receivers);
        if (data.prefs) savePrefs(data.prefs);
    } else {
        saveHistory(inHistory);
        saveReceivers(inReceivers);
        if (data.prefs) localStorage.setItem('wsmart_prefs', JSON.stringify(data.prefs));
    }
    if (data.theme) localStorage.setItem('theme', data.theme);
}

// ----- تهيئة ميزات v5.8 (كشف قدرات — اللي مش مدعوم بيختفي بهدوء) -----
function setupV58() {
    const qrBtn = document.getElementById('qrScanBtn');
    if (qrBtn) qrBtn.style.display = (nativeCap('qr') || webQrSupported()) ? '' : 'none';

    const encBlock = document.getElementById('encBackupBlock');
    if (encBlock) encBlock.style.display = webCryptoSupported() ? 'block' : 'none';
    const encInput = document.getElementById('importEncFile');
    if (encInput) {
        encInput.addEventListener('change', () => {
            if (encInput.files && encInput.files[0]) importEncryptedBackup(encInput.files[0]);
            encInput.value = '';
        });
    }

    const amountInput = document.getElementById('amount');
    if (amountInput) amountInput.addEventListener('input', checkAmountFraction);
    checkAmountFraction();
    renderLastAmountChip();
    renderEstBalance();
    setupNativeUI();
}


// Export for any legacy page still referencing window.APP
window.APP = {
    exportBackup,
    importBackup,
    resetApp,
    clearPassword,
    getReceivers,
    saveReceivers,
    getHistory,
    saveHistory,
    showToast,
    vibrate
};
