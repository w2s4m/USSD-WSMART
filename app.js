// =============================
// USSD WSMART v5.7 - App System
// Single-page app: views, dashboard, wizard, contacts, history
// Storage keys unchanged from v3/v4 (receivers, history, theme,
// ussd_password, lastAmount, ios_install_dismissed)
// =============================

const APP_VERSION = '5.7';

let currentUSSD = '';
let selectedService = 'jawwal';
let deferredPrompt = null;
let historyFilter = 'all';
let wizardStep = 1;

const SERVICE_NAMES = { jawwal: 'Jawwal Pay', 'jawwal-balance': 'تحويل رصيد جوال', palpay: 'Pal Pay', ooredoo: 'أوريدو – تحويل رصيد' };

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

function historyEntryHtml(item) {
    return '<div class="history-item-info">' +
        '<div class="history-item-name">' + escapeHtml(item.name) +
        '<span class="service-tag">' + escapeHtml(SERVICE_NAMES[item.service] || '') + '</span></div>' +
        '<div class="history-item-phone">' + escapeHtml(item.phone) + '</div>' +
        '<div class="history-item-date">' + escapeHtml(item.date || '') + '</div></div>' +
        '<div class="history-item-amount">' + fmtNum(item.amount) + ' ₪</div>';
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

    const total = history.reduce((s, h) => s + (Number(h.amount) || 0), 0);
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
    const monthTotal = monthItems.reduce((s, h) => s + (Number(h.amount) || 0), 0);
    const allTotal = history.reduce((s, h) => s + (Number(h.amount) || 0), 0);

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('monthTotal', fmtNum(monthTotal));
    set('statMonthCount', monthItems.length);
    set('statContacts', getReceivers().length);
    set('statAllTotal', fmtNum(allTotal) + ' ₪');

    const last = history[history.length - 1];
    const lastEl = document.getElementById('lastTransferText');
    if (lastEl) {
        lastEl.textContent = last
            ? 'آخر تحويلة: ' + fmtNum(last.amount) + ' ₪ لـ ' + last.name + ' • ' + (last.date || '')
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
function generateUSSD() {
    vibrate(30);
    const name = document.getElementById('receiverName').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const amount = document.getElementById('amount').value.trim();

    if (!phone || !amount) { showToast('أدخل الرقم والمبلغ'); wizardGo(2); return; }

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
    window.location.href = `tel:${encoded}`;
}

// ===== Quick Services (one-tap dial codes, no wizard, no history) =====
function quickDial(code) {
    vibrate(20);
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
