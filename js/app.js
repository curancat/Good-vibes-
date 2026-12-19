/* =====================================================================
   GOOD VIBES 🌊 — O Refúgio · v2.0
   Lógica do aplicativo (ES Module)
   ===================================================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, onIdTokenChanged, deleteUser, updatePassword, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, getDoc, doc, setDoc, query, orderBy, onSnapshot, serverTimestamp, updateDoc, increment, where, runTransaction, limit, startAfter, deleteDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { criarControleVisibilidadeAdmin } from "./loja-admin-visibilidade.mjs";

/* ================= FIREBASE ================= */
const firebaseConfig = {
    apiKey: "AIzaSyBXrIshTVFOD30XPKku_Trk6VKbXv_7Gkg",
    authDomain: "good-vibes-8a13d.firebaseapp.com",
    databaseURL: "https://good-vibes-8a13d-default-rtdb.firebaseio.com",
    projectId: "good-vibes-8a13d",
    messagingSenderId: "310185051492",
    appId: "1:310185051492:web:c47435ce7842af9386e671",
    measurementId: "G-215VPTXGN8"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------- 1h (Impostor): o diário das escritas enquanto a marca está aberta ----------
   Com a marca aberta, o app inteiro — de qualquer conta — anota, antes de cada
   escrita, o estado em que o documento estava: oblivion_impostor_log/current/
   {coleção}/{id}, e a qual marca ela pertence. As regras do banco conferem a
   anotação com o documento vivo, então o diário só guarda estados que
   existiram de verdade. Ao consumir a marca, o portador devolve cada documento
   ao que era. Ficam de fora o registro do Relógio, a própria marca e a idade e
   a energia do portador. As conversas (salas dm_*) ficam em current/dm/{sala}/
   messages/{id}, com um marcador em current/dm/{sala} para o portador achá-las. */
const obvSegs = (ref) => (ref.path ? ref.path.split('/') : [...String(ref.col).split('/'), ref.id]);
const obvJournalOff = (segs) => segs[0] === 'oblivion_impostor' || segs[0] === 'oblivion_impostor_log' || segs[0] === 'oblivion_impostor_keys' || segs[0] === 'oblivion_weapons' || segs[0] === 'oblivion_trails';
const obvJournalOn = () => !!obvUI.impostor && obvUI.impostor.status === 'open';
const obvNoteSegs = (segs) => (segs.length === 2 && segs[0].startsWith('dm_') ? ['dm', segs[0], 'messages', segs[1]] : segs);
async function obvNote(segs, before) {
    const m = obvUI.impostor;
    if (!m || m.status !== 'open' || obvJournalOff(segs) || obvUI.impostorSeen.has(segs.join('/'))) return false;
    const dm = segs.length === 2 && segs[0].startsWith('dm_');   // conversa privada: a anotação vai para current/dm/{sala}/messages/{id}
    try {
        if (dm) {   // a sala precisa aparecer no diário para o portador achá-la
            try { await setDoc(doc(db, 'oblivion_impostor_log', 'current', 'dm', segs[0]), { before: null, at: Date.now(), markId: m.id }); } catch { /* a sala já está marcada */ }
        }
        await setDoc(doc(db, 'oblivion_impostor_log', 'current', ...obvNoteSegs(segs)), { before, at: Date.now(), markId: m.id });
        obvUI.impostorSeen.add(segs.join('/'));
        return true;
    } catch { return false; }   // já anotado por outro aparelho, ou a marca não está mais aberta
}
async function obvJournal(ref, segs, before) {
    const key = segs.join('/');
    if (obvUI.impostorSeen.has(key)) return;
    if (await obvNote(segs, before)) return;
    let now = null;
    try { const snap = await getDoc(ref); now = snap.exists() ? snap.data() : null; } catch { /* documento novo ou sem leitura */ }
    if (await obvNote(segs, now)) return;   // alguém mudou o documento entre a leitura e a anotação
    try {   // já estava anotado nesta marca (outro aparelho, ou a lista foi zerada ao trocar de conta): o estado original está guardado
        const snap = await getDoc(doc(db, 'oblivion_impostor_log', 'current', ...obvNoteSegs(segs)));
        if (snap.exists() && snap.data()?.markId === obvUI.impostor?.id) { obvUI.impostorSeen.add(key); return; }
    } catch { /* só o portador lê o diário */ }
    // A marca não está mais aberta no banco (o portador começou a consumir, ou já acabou): o que muda a
    // partir daqui não entra no diário e não volta atrás — então esta mudança não acontece.
    let live = null;
    try { const s = await getDoc(obvImpostorRef()); live = s.exists() ? (s.data() || {}) : null; } catch { /* sem leitura: segue */ }
    if (!live || live.status !== 'open' || live.id !== obvUI.impostor?.id) throw new Error('A marca temporal mudou: essa alteração não entrou. Tente de novo.');
    obvUI.impostorSeen.add(key);
    console.warn('Relógio: mudança não anotada', key);
}
async function obvBefore(ref, segs) {
    if (obvUI.impostorSeen.has(segs.join('/'))) return;
    let before = null;
    try { const snap = await getDoc(ref); before = snap.exists() ? snap.data() : null; } catch { /* documento novo ou sem leitura: o diário confere */ }
    await obvJournal(ref, segs, before);
}
async function obvSetDoc(ref, data, opts) {
    const segs = obvSegs(ref);
    if (obvJournalOn() && !obvJournalOff(segs)) await obvBefore(ref, segs);
    return setDoc(ref, data, opts);
}
async function obvUpdateDoc(ref, patch) {
    const segs = obvSegs(ref);
    if (obvJournalOn() && !obvJournalOff(segs)) await obvBefore(ref, segs);
    return updateDoc(ref, patch);
}
async function obvDeleteDoc(ref) {
    const segs = obvSegs(ref);
    if (obvJournalOn() && !obvJournalOff(segs)) await obvBefore(ref, segs);
    return deleteDoc(ref);
}
async function obvAddDoc(colRef, data) {
    if (!obvJournalOn()) return addDoc(colRef, data);
    const ref = doc(colRef);   // o id nasce aqui para o diário saber o caminho
    await obvJournal(ref, obvSegs(ref), null);
    await setDoc(ref, data);
    return ref;
}
function obvRunTransaction(dbArg, fn) {
    if (!obvJournalOn()) return runTransaction(dbArg, fn);
    return runTransaction(dbArg, async (tx) => {
        const reads = new Map();   // caminho → estado anterior (a primeira leitura vale)
        const notes = [];
        const touch = (ref) => {
            const segs = obvSegs(ref);
            if (obvJournalOff(segs) || obvUI.impostorSeen.has(segs.join('/'))) return;
            const r = reads.get(segs.join('/'));
            notes.push(obvJournal(ref, segs, r ? r.before : null));   // sem leitura = documento novo (as regras conferem)
        };
        const out = await fn({
            get: async (ref) => { const snap = await tx.get(ref); const key = obvSegs(ref).join('/'); if (!reads.has(key)) reads.set(key, { before: snap.exists() ? snap.data() : null }); return snap; },
            set: (ref, data, opts) => { touch(ref); return tx.set(ref, data, opts); },
            update: (ref, patch) => { touch(ref); return tx.update(ref, patch); },
            delete: (ref) => { touch(ref); return tx.delete(ref); }
        });
        await Promise.all(notes);   // as anotações entram antes de a transação ser confirmada
        return out;
    });
}

/* ================= CHAVES DE API PÚBLICAS ================= */
const GIPHY_API_KEY = "5Eir9BLVUppJQLNQTNH9K2KHzcblnVJl";
const IMGBB_API_KEY = "1fd4d8fc1d8b3f9bb172de4e42dabe37";
const CLOUDINARY_CLOUD = "ddeahu7n2";
const CLOUDINARY_PRESET = "vqa17svu";
const SECRET_KEY = "B9-0.12p´-09p3en3rjec9";

/* ================= HELPERS ================= */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

const escapeHtml = (str = '') => String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/* Cor vinda de fora (ex.: cosmético no doc do post) NUNCA entra no style sem passar aqui */
const safeCssColor = (v, fb = '#fbbf24') => (/^#[0-9a-fA-F]{3,8}$/.test(String(v || '')) ? String(v) : fb);

/* Firestore RECUSA qualquer valor undefined (até aninhado). Varre o objeto
   antes do commit: chaves undefined viram AUSENTES e avisa no console (pra
   achar a origem). Sentinelas do Firebase (serverTimestamp etc.) passam intactas. */
const pruneUndefinedDeep = (value, path = '$') => {
    if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
            if (value[i] === undefined) { console.warn(`pruneUndefined: ${path}[${i}] era undefined → null`); value[i] = null; }
            else value[i] = pruneUndefinedDeep(value[i], `${path}[${i}]`);
        }
        return value;
    }
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
        for (const key of Object.keys(value)) {
            if (value[key] === undefined) { console.warn(`pruneUndefined: ${path}.${key} era undefined → chave removida`); delete value[key]; }
            else value[key] = pruneUndefinedDeep(value[key], `${path}.${key}`);
        }
    }
    return value;
};
const safeCssSlug = (v) => (/^[a-z0-9_-]{1,32}$/.test(String(v || '')) ? String(v) : 'comum');

/** Aceita apenas URLs http/https; caso contrário retorna null. */
const sanitizeUrl = (url = '') => {
    try {
        const raw = String(url).trim();
        if (!raw) return null;
        const u = new URL(raw, window.location.href);
        return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : null;
    } catch { return null; }
};

const timeAgo = (ts) => {
    if (!ts) return '';
    const diff = Date.now() - ts;
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'agora mesmo';
    if (min === 1) return 'há 1 min';
    if (min < 60) return `há ${min} min`;
    const h = Math.floor(min / 60);
    if (h === 1) return 'há 1 hora';
    if (h < 24) return `há ${h} horas`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'ontem' : `há ${d} dias`;
};

const toastTime = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const vibrate = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* sem suporte */ } };

const clipboardCopy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
        try {
            const ta = document.createElement('textarea');
            ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0;';
            document.body.appendChild(ta); ta.focus(); ta.select();
            const ok = document.execCommand('copy');
            ta.remove(); return ok;
        } catch { return false; }
    }
};

/** Mensagem amigável para "Missing or insufficient permissions" do Firestore */
const firestorePermissionMsg = (err) => {
    const msg = String(err?.message || err?.code || '');
    if (/permission|PERMISSION_DENIED|insufficient/i.test(msg)) {
        return '🚫 O Firebase recusou o acesso (regras de segurança do Firestore). O administrador precisa publicar as regras do arquivo firestore.rules no Console → Firestore → Regras.';
    }
    return msg || 'Erro desconhecido do Firestore.';
};

const debounce = (fn, wait = 250) => {
    let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
};

/* Criptografia simétrica (ofuscação cliente-a-cliente — não substitui E2E real) */
const encrypt = (text) => { try { return CryptoJS.AES.encrypt(text, SECRET_KEY).toString(); } catch { return text; } };
const decrypt = (cipherText) => {
    try {
        const bytes = CryptoJS.AES.decrypt(cipherText, SECRET_KEY);
        const out = bytes.toString(CryptoJS.enc.Utf8);
        return out || '🔒 Mensagem protegida.';
    } catch { return '🔒 Mensagem protegida.'; }
};

/* ================= TOASTS ================= */
const TOAST_ICONS = { success: '✅', error: '⚠️', info: '🌊', warn: '⚠️', like: '💜' };
function showToast(message, type = 'info', duration = 3600) {
    const container = $('#toast-container');
    if (!container) return;
    while (container.children.length >= 3) container.firstElementChild.remove();
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span class="toast-icon">${TOAST_ICONS[type] || '🌊'}</span><span class="toast-text">${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('leaving');
        toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, duration);
}

/* ================= MODAL DE CONFIRMAÇÃO ================= */
let confirmResolver = null;
function gvConfirm({ emoji = '⚠️', title = 'Tem certeza?', message = '', okLabel = 'Confirmar' } = {}) {
    $('#confirm-emoji').textContent = emoji;
    $('#confirm-title').textContent = title;
    $('#confirm-message').textContent = message;
    $('#confirm-ok-btn').textContent = okLabel;
    openModal('confirm-modal');
    return new Promise((resolve) => { confirmResolver = resolve; });
}
function resolveConfirm(value) {
    closeModal('confirm-modal');
    if (confirmResolver) { confirmResolver(value); confirmResolver = null; }
}

function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) { modal.classList.add('active'); vibrate(6); }
}
function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('active');
}

/* ================= BADGES (contador nos ícones) ================= */
let badges = { feed: 0, chat: 0, notifications: 0 };
try { badges = { ...badges, ...(JSON.parse(localStorage.getItem('gv_badges') || '{}')) }; } catch { /* ignora */ }

function saveBadges() { try { localStorage.setItem('gv_badges', JSON.stringify(badges)); } catch { /* ignora */ } }

function renderBadges() {
    $$('[data-badge]').forEach((el) => {
        const key = el.dataset.badge;
        const count = badges[key] || 0;
        el.classList.toggle('show', count > 0);
        el.textContent = count > 99 ? '99+' : String(count);
    });
}
function setBadge(key, count) { badges[key] = Math.max(0, count); saveBadges(); renderBadges(); }
function bumpBadge(key, delta = 1) { setBadge(key, (badges[key] || 0) + delta); }

/* ================= SISTEMA DE NOTIFICAÇÕES ================= */
const NOTIF_ICONS = { post: '📝', chat: '💬', comment: '💭', system: '🔔' };
let notificationsHistory = [];
try { notificationsHistory = JSON.parse(localStorage.getItem('gv_notifications') || '[]'); } catch { notificationsHistory = []; }
let notifFilter = 'all';

function saveNotifHistory() {
    try { localStorage.setItem('gv_notifications', JSON.stringify(notificationsHistory.slice(0, 100))); } catch { /* cheio */ }
}

const sysNotifEnabled = () => {
    try { return localStorage.getItem('gv_sys_notif') !== '0'; } catch { return true; }
};
const soundEnabled = () => {
    try { return localStorage.getItem('gv_sound_notif') !== '0'; } catch { return true; }
};

/* Chime suave via WebAudio */
let audioCtx = null;
function playChime() {
    if (!soundEnabled()) return;
    try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const notes = [659.25, 987.77]; // E5 → B5
        notes.forEach((freq, i) => {
            const t = audioCtx.currentTime + i * 0.14;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine'; osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(t); osc.stop(t + 0.55);
        });
    } catch { /* sem áudio */ }
}

function sendSystemNotification(title, body, tag = 'good-vibes') {
    if (!('Notification' in window)) return;
    if (!sysNotifEnabled() || Notification.permission !== 'granted') return;
    if (!document.hidden) return; // só quando o usuário está fora do app
    try { new Notification(title, { body, icon: 'icons/icon-192.png', tag, renotify: true }); } catch { /* iOS antigo */ }
}

/**
 * Ponto único de entrada para qualquer notificação do app.
 * - Salva no histórico (localStorage, até 100 itens)
 * - Atualiza os badges dos ícones (Feed/Chat/Avisos)
 * - Mostra toast in-app, chime e (se permitido e fora do app) notificação do sistema
 */
function pushNotification({ type = 'system', title, body, section = 'notifications', action = null }) {
    const notif = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type, title, body, section, action,
        time: Date.now(),
        read: false
    };
    notificationsHistory.unshift(notif);
    if (notificationsHistory.length > 100) notificationsHistory.pop();
    saveNotifHistory();

    bumpBadge('notifications', 1);
    if (section === 'feed') bumpBadge('feed', 1);
    if (section === 'chat') bumpBadge('chat', 1);

    playChime();
    showToast(`${title} — ${body}`, 'info', 4200);
    sendSystemNotification(title, body, section);
    renderNotificationsList();
}

const markAllNotificationsRead = () => {
    notificationsHistory.forEach((n) => { n.read = true; });
    saveNotifHistory();
    setBadge('notifications', 0);
    renderNotificationsList();
};

const clearAllNotifications = () => {
    notificationsHistory = [];
    saveNotifHistory();
    setBadge('notifications', 0);
    renderNotificationsList();
};

const unreadCount = () => notificationsHistory.filter((n) => !n.read).length;

function notifGroupLabel(ts) {
    const d = new Date(ts); const now = new Date();
    const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const dayDiff = Math.round((startOf(now) - startOf(d)) / 86400000);
    if (dayDiff <= 0) return 'Hoje';
    if (dayDiff === 1) return 'Ontem';
    return 'Anteriores';
}

function renderNotificationsList() {
    const list = $('#notifications-list');
    if (!list) return;

    const items = notificationsHistory.filter((n) => notifFilter === 'all' || !n.read);
    list.innerHTML = '';

    if (items.length === 0) {
        list.innerHTML = `<div class="notif-empty"><span>${notifFilter === 'unread' ? '🎉' : '🔕'}</span><strong>${notifFilter === 'unread' ? 'Nenhuma não lida!' : 'Nenhuma notificação por enquanto.'}</strong><p>Quando algo acontecer por aqui, aparece nesta lista.</p></div>`;
        return;
    }

    const groups = {};
    items.forEach((n) => { (groups[notifGroupLabel(n.time)] ||= []).push(n); });

    for (const group of ['Hoje', 'Ontem', 'Anteriores']) {
        if (!groups[group]?.length) continue;
        const heading = document.createElement('div');
        heading.className = 'contacts-heading';
        heading.textContent = group;
        list.appendChild(heading);

        for (const n of groups[group]) {
            const el = document.createElement('div');
            el.className = `notif-item ${n.read ? 'read' : ''}`;
            el.setAttribute('role', 'button');
            el.tabIndex = 0;
            el.innerHTML = `
                <div class="notif-icon">${NOTIF_ICONS[n.type] || '🔔'}</div>
                <div class="notif-body">
                    <div class="notif-top">
                        <span class="notif-title">${escapeHtml(n.title)}</span>
                        <span class="notif-time">${timeAgo(n.time)}</span>
                    </div>
                    <div class="notif-text">${escapeHtml(n.body)}</div>
                </div>
                ${n.read ? '' : '<span class="notif-unread-dot" aria-label="Não lida"></span>'}`;
            const activate = () => {
                const item = notificationsHistory.find((x) => x.id === n.id);
                if (item) { item.read = true; saveNotifHistory(); }
                renderNotificationsList();
                // Aviso de PV → abre o Chat e entra na conversa direto
                if (n.action?.kind === 'dm' && n.action.uid) {
                    openApp('chat');
                    setTimeout(() => window.startPrivateChat(n.action.uid, n.action.name || 'Amigo'), 250);
                    return;
                }
                if (n.section && document.getElementById(`app-${n.section}`)) openApp(n.section);
            };
            el.addEventListener('click', activate);
            el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
            list.appendChild(el);
        }
    }
}

/* ================= LINKS + PRÉ-VISUALIZAÇÕES ================= */
function buildRichContent(rawText) {
    const text = String(rawText || '');
    // 1) Extrai enquetes do texto ORIGINAL e as remove do texto exibido
    const polls = [];
    const withoutPolls = text.replace(/\(option:(\w+)\{([^}]+)\}\)/g, (m, id, label) => { polls.push({ id, label: label.trim() }); return ''; });
    // 2) Escapa tudo (anti-XSS) e então transforma URLs em links
    const escaped = escapeHtml(withoutPolls);
    const urlRegex = /(https?:\/\/[^\s<]+)/g;
    const links = escaped.match(urlRegex) || [];

    let html = escaped;
    let previews = '';

    for (const link of links) {
        const safeLink = link.replace(/"/g, '&quot;');
        html = html.replace(link, `<a href="${safeLink}" target="_blank" rel="noopener noreferrer nofollow">[Link]</a>`);

        const yt = link.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (yt) {
            previews += `<div style="margin-top:10px;border-radius:14px;overflow:hidden;border:1px solid var(--border-color);background:#000"><iframe width="100%" height="200" src="https://www.youtube.com/embed/${encodeURIComponent(yt[1])}" title="Vídeo do YouTube" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
            continue;
        }
        const unescaped = link.replace(/&amp;/g, '&');
        if (/\.(jpeg|jpg|gif|png|webp|avif)(\?.*)?$/i.test(unescaped) || unescaped.includes('giphy.com/media') || unescaped.includes('images.unsplash.com') || unescaped.includes('i.ibb.co')) {
            previews += `<img src="${safeLink}" alt="Pré-visualização" loading="lazy" style="max-width:100%;max-height:280px;margin-top:8px;border-radius:12px;object-fit:contain;display:block">`;
            continue;
        }
        if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(unescaped) || unescaped.includes('res.cloudinary.com')) {
            previews += `<video controls src="${safeLink}" preload="metadata" style="max-width:100%;margin-top:8px;border-radius:12px;display:block"></video>`;
            continue;
        }
        previews += `<div style="margin-top:8px;padding:10px 12px;background:var(--chip-bg);border-radius:12px;border-left:3px solid var(--primary-color)"><div style="font-size:9.5px;opacity:.65;text-transform:uppercase;font-weight:800;letter-spacing:.06em">Site externo</div><div style="font-size:12px;word-break:break-all;color:var(--primary-color)">${escapeHtml(unescaped.slice(0, 70))}</div></div>`;
    }
    return { html, previews, polls };
}

const renderPollBlock = (polls, postId, enquete = {}, voted = false) => {
    if (!polls.length) return '';
    const buttons = polls.map(({ id, label }) => {
        const votes = Number(enquete?.[`votos_${id}`] || 0);
        return `<button class="caixa-voto${voted ? ' voted' : ''}" data-vote-post="${escapeHtml(postId)}" data-vote-option="${escapeHtml(id)}" ${voted ? 'disabled' : ''}><span>${escapeHtml(label)}</span><span class="voto-count">${votes}</span></button>`;
    }).join('');
    return `<div class="enquete-block">${buttons}</div>`;
};

/* ================= ESTADO GLOBAL ================= */
let currentUser = null;
// Apenas controla a exibição de uma demonstração. Não é autorização de servidor.
let adminPreviewPermitido = false;
let currentUserProfile = {};
let currentPostIdForComment = null;
let currentPostAuthorForComment = null;
let currentChatRoom = 'global';
let chatUnsubscribe = null;
let commentsUnsubscribe = null;
let inboxUnsubscribe = null;
let dmUnsubscribe = null;
let dmInitialLoad = true;
let feedInitialLoad = true;
/* Cache dos posts visíveis no feed — usado pela "Energia da casa" (ver seção abaixo) */
let feedPostsCache = [];
let feedDocsCache = [];   // os documentos do feed (para redesenhar quando uma ilusão muda)
let feedLoaded = false;   // o primeiro retrato do feed já chegou?
let inboxInitialLoad = true;
const revealedPosts = new Set();

/* ================= RELÓGIO / SAUDAÇÃO / QUOTES ================= */
const QUOTES = [
    'espalhe boas vibrações ✨',
    'seja a energia que você quer ver no mundo 🌊',
    'gratidão muda o clima de qualquer lugar 💜',
    'hoje é um ótimo dia para ser gentil 🤝',
    'pequenas atitudes, grandes ondas 🌊',
    'respire fundo — tudo vai dar certo 🍃',
    'você é mais luz do que tempestade ☀️',
    'faça alguém sorrir hoje 😄',
    'boas vibes são contagiosas 🦠',
    'o universo conspira a favor de quem transborda 🌈',
    'mantenha o coração leve e a mente aberta 🎈',
    'gente boa atrai gente boa 💫'
];

function greetingForHour(h) {
    if (h >= 5 && h < 12) return { text: 'Bom dia', emoji: '☀️' };
    if (h >= 12 && h < 18) return { text: 'Boa tarde', emoji: '🌤️' };
    return { text: 'Boa noite', emoji: '🌙' };
}

function tickClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dateLong = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    const dateLongCap = dateLong.charAt(0).toUpperCase() + dateLong.slice(1);

    const sb = $('#sb-time'); if (sb) sb.textContent = timeStr;
    const hwTime = $('#hw-time'); if (hwTime) hwTime.textContent = timeStr;
    const hwDate = $('#hw-date'); if (hwDate) hwDate.textContent = dateLongCap;
    const lockTime = $('#lock-time'); if (lockTime) lockTime.textContent = timeStr;
    const lockDate = $('#lock-date'); if (lockDate) lockDate.textContent = dateLongCap;

    const { text, emoji } = greetingForHour(now.getHours());
    const gt = $('#hw-greeting-text'); if (gt) gt.textContent = text;
    const ge = $('#hw-greeting-emoji'); if (ge) ge.textContent = emoji;

    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    const quote = QUOTES[dayOfYear % QUOTES.length];
    const hwQuote = $('#hw-quote'); if (hwQuote) hwQuote.textContent = quote;
    const lockQuote = $('#lock-quote'); if (lockQuote) lockQuote.textContent = quote;
}

/* ================= HOME: GRADE DE APPS ================= */
const APPS = [
    { id: 'feed', label: 'Feed', icon: '🌊', tile: 'tile-feed', badge: 'feed' },
    { id: 'chat', label: 'Chat', icon: '💬', tile: 'tile-chat', badge: 'chat' },
    { id: 'notifications', label: 'Avisos', icon: '🔔', tile: 'tile-notifications', badge: 'notifications' },
    { id: 'media', label: 'Mídia', icon: '🖼️', tile: 'tile-media' },
    { id: 'people', label: 'Pessoas', icon: '🔍', tile: 'tile-people' },
    { id: 'profile', label: 'Perfil', icon: '👤', tile: 'tile-profile' },
    { id: 'rules', label: 'Regras', icon: '📜', tile: 'tile-rules' },
    { id: 'bank', label: 'Banco', icon: '🏦', tile: 'tile-bank' },
    { id: 'shop', label: 'Loja', icon: '🪙', tile: 'tile-shop' },
    { id: 'inventory', label: 'Inventário', icon: '🎒', tile: 'tile-inventory' },
    { id: 'refinery', label: 'Mesa de Trabalho', icon: '🛠️', tile: 'tile-refinery' },
    { id: 'recipes', label: 'Livro do Artesão', icon: '📖', tile: 'tile-recipes' },
    { id: 'construction', label: 'Obras', icon: '🏗️', tile: 'tile-construction' },
    { id: 'work', label: 'Trabalho', icon: '💼', tile: 'tile-work' },
    { id: 'farm', label: 'Fazenda', icon: '🌱', tile: 'tile-farm' },
    { id: 'kitchen', label: 'Cozinha', icon: '🍳', tile: 'tile-kitchen' },
    { id: 'market', label: 'Mercado', icon: '🛒', tile: 'tile-market' },
    { id: 'arena', label: 'Arena', icon: '', iconSvg: 'arena-swords', tile: 'tile-arena' },
    { id: 'oblivion', label: 'Relógio', icon: '⏱️', tile: 'tile-oblivion', weapon: true },   // só aparece para quem está no registro como portador
    { id: 'clip', label: 'Presilha', icon: '🧷', tile: 'tile-clip', weapon: true },   // a segunda arma do Oblívio: só para quem está com ela
    { id: 'zodiac', label: 'Zodíaco', icon: '✨', tile: 'tile-zodiac' },
    { id: 'admin-preview', label: 'Admin · prévia', icon: '🛡️', tile: 'tile-admin-preview' },
    { id: 'settings', label: 'Ajustes', icon: '⚙️', tile: 'tile-settings' },
];
const DOCK_IDS = ['feed', 'chat', 'notifications', 'profile'];
const HOME_PAGE_SIZE = 12;
let homePage = 0;

function appIconHTML(appDef) {
    const badge = appDef.badge ? `<span class="app-badge" data-badge="${appDef.badge}"></span>` : '';
    const glyph = appDef.iconSvg
        ? `<svg class="app-icon-svg" viewBox="0 0 24 24" aria-hidden="true"><use href="#${appDef.iconSvg}"></use></svg>`
        : appDef.icon;
    return `<button class="app-icon" data-open-app="${appDef.id}" aria-label="Abrir ${escapeHtml(appDef.label)}">
        <span class="app-icon-tile ${appDef.tile}">${badge}${glyph}</span>
        <span class="app-icon-label">${escapeHtml(appDef.label)}</span>
    </button>`;
}

function renderHomeIcons() {
    const grid = $('#app-grid');
    const dock = $('#dock');
    const apps = APPS.filter((a) => (a.id !== 'admin-preview' || (adminPreviewPermitido && currentUser && auth.currentUser === currentUser)) && (!a.weapon || (a.id === 'clip' ? clipIsHolder() : obvIsHolder())));
    if (grid) {
        grid.innerHTML = apps.map((app, index) => appIconHTML(app).replace('<button class="app-icon"', `<button data-home-page="${Math.floor(index / HOME_PAGE_SIZE)}" class="app-icon"`)).join('');
        grid.dataset.pageCount = String(Math.max(1, Math.ceil(apps.length / HOME_PAGE_SIZE)));
        setHomePage(homePage);
    }
    if (dock) dock.innerHTML = DOCK_IDS.map((id) => appIconHTML(APPS.find((a) => a.id === id))).join('');
    renderBadges();
}

function setHomePage(page) {
    const grid = $('#app-grid');
    if (!grid) return;
    const count = Number(grid.dataset.pageCount) || 1;
    homePage = Math.max(0, Math.min(count - 1, page));
    grid.querySelectorAll('[data-home-page]').forEach(icon => { icon.hidden = Number(icon.dataset.homePage) !== homePage; });
    const prev = $('#home-page-prev'), next = $('#home-page-next'), label = $('#home-page-label');
    if (prev) prev.disabled = homePage === 0;
    if (next) next.disabled = homePage === count - 1;
    if (label) label.textContent = `Página ${homePage + 1} de ${count}`;
}
$('#home-page-prev')?.addEventListener('click', () => setHomePage(homePage - 1));
$('#home-page-next')?.addEventListener('click', () => setHomePage(homePage + 1));
// Deslizar na grade é opcional: os botões funcionam também com teclado e leitor de tela.
let homeSwipe = null;
$('#app-grid')?.addEventListener('touchstart', (event) => { const t = event.touches[0]; homeSwipe = t ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
$('#app-grid')?.addEventListener('touchend', (event) => {
    const t = event.changedTouches[0];
    if (homeSwipe && t) { const dx = t.clientX - homeSwipe.x, dy = t.clientY - homeSwipe.y; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setHomePage(homePage + (dx < 0 ? 1 : -1)); }
    homeSwipe = null;
}, { passive: true });

/* ================= NAVEGAÇÃO (abrir/fechar apps) ================= */
function closeAllAppWindows() {
    $$('.app-window.active').forEach((w) => w.classList.remove('active', 'closing'));
}

function openApp(appId, pushHistory = true) {
    const target = document.getElementById(`app-${appId}`);
    if (!target) return;
    if (appId === 'admin-preview' && (!adminPreviewPermitido || !currentUser || auth.currentUser !== currentUser)) return;
    if (appId === 'oblivion' && !obvIsHolder()) { showToast('O Relógio de Bolso não está com você.', 'warn'); return; }
    if (appId === 'clip' && !clipIsHolder()) { showToast('A Presilha não está com você.', 'warn'); return; }

    const replacing = Boolean($('.app-window.active'));
    closeAllAppWindows();
    // Força reflow para reiniciar a animação de abertura
    void target.offsetWidth;
    target.classList.add('active');
    vibrate(10);

    if (pushHistory) {
        try {
            if (replacing) history.replaceState({ app: appId }, '');
            else history.pushState({ app: appId }, '');
        } catch { /* file:// */ }
    }

    // Cada app, ao abrir, zera seu badge
    if (appId === 'feed') setBadge('feed', 0);
    if (appId === 'chat') { setBadge('chat', 0); window.lastReadChatTimestamp = Date.now(); try { localStorage.setItem('gv_last_chat_read', String(window.lastReadChatTimestamp)); } catch { /* ignora */ } }
    if (appId === 'notifications') { setBadge('notifications', 0); renderNotificationsList(); }

    if (['shop', 'inventory', 'refinery', 'construction', 'work', 'market', 'farm', 'kitchen'].includes(appId)) refreshEconomyUI();
    if (appId === 'farm') renderFarm();
    if (appId === 'kitchen') renderKitchen();
    if (appId === 'shop') { void fetchMarket().then(renderShopItems); }
    if (appId === 'arena') { refreshArenaUI(); startArenaPolling(); }
    if (appId === 'market') refreshMarket();
    if (appId === 'recipes') renderRecipeBook();
    if (appId === 'oblivion') renderOblivion();
    if (appId === 'clip') renderClip();
    if (appId === 'work') renderBoard();
    if (appId === 'bank') refreshBank();
    const body = target.querySelector('.app-body');
    if (body) body.scrollTop = 0;
}

function closeApp(fromHistory = false) {
    const active = $('.app-window.active');
    if (!active) return;
    active.classList.add('closing');
    setTimeout(() => { active.classList.remove('active', 'closing'); obvUI.illusionDismissed = false; obvIllusionShow(); }, 240);   // 6h: de volta à tela inicial, o app falso reaparece
    vibrate(6);
    if (!fromHistory) { try { history.back(); } catch { /* ignora */ } }
}

window.addEventListener('popstate', () => {
    // Voltar do Android/navegador fecha o app aberto; na raiz, sai do app
    if ($('.app-window.active')) closeApp(true);
});

window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openModalEl = $('.modal.active');
    if (openModalEl) { openModalEl.classList.remove('active'); return; }
    closeApp();
});

/* Clique em backdrop de modal fecha */
$$('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });
});
$$('[data-close-modal]').forEach((btn) => btn.addEventListener('click', () => closeModal(btn.dataset.closeModal)));
$('#confirm-cancel-btn')?.addEventListener('click', () => resolveConfirm(false));
$('#confirm-ok-btn')?.addEventListener('click', () => resolveConfirm(true));

/* Delegação global para abrir/fechar apps */
document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open-app]');
    if (opener) { openApp(opener.dataset.openApp); return; }
    const closer = e.target.closest('[data-close-app]');
    if (closer) { closeApp(); }
});

/* ================= TELA DE BLOQUEIO ================= */
let unlocked = false;
function unlock() {
    if (unlocked) return;
    unlocked = true;
    $('#lockscreen')?.classList.add('unlocking');
    vibrate([12, 40, 12]);
    showUnlockedScreen();
}
function showUnlockedScreen() {
    if (currentUser) {
        $('#auth-screen')?.classList.remove('active');
        $('#home-screen')?.classList.add('active');
    } else {
        $('#home-screen')?.classList.remove('active');
        $('#auth-screen')?.classList.add('active');
    }
}
function relock() {
    unlocked = false;
    $('#home-screen')?.classList.remove('active');
    $('#auth-screen')?.classList.remove('active');
    closeAllAppWindows();
    $('#lockscreen')?.classList.remove('unlocking');
}

$('#unlock-btn')?.addEventListener('click', unlock);
$('#flashlight-btn')?.addEventListener('click', () => {
    const overlay = $('#flashlight-overlay');
    const btn = $('#flashlight-btn');
    overlay?.classList.toggle('active');
    btn?.classList.toggle('active');
    vibrate(8);
});
$('#lock-camera-btn')?.addEventListener('click', () => {
    unlock();
    setTimeout(() => { if (currentUser) openApp('media'); }, 350);
});

/* Deslizar para cima desbloqueia (touch) */
(() => {
    const lock = $('#lockscreen');
    if (!lock) return;
    let startY = null;
    lock.addEventListener('touchstart', (e) => { startY = e.touches[0].clientY; }, { passive: true });
    lock.addEventListener('touchmove', (e) => {
        if (startY === null) return;
        const delta = e.touches[0].clientY - startY;
        if (delta < 0) lock.style.transform = `translateY(${Math.max(delta, -140)}px)`;
    }, { passive: true });
    lock.addEventListener('touchend', (e) => {
        if (startY === null) return;
        const delta = e.changedTouches[0].clientY - startY;
        lock.style.transform = '';
        if (delta < -60) unlock();
        startY = null;
    });
})();

/* ================= AUTENTICAÇÃO ================= */
const friendlyAuthError = (err) => {
    const code = err?.code || '';
    const map = {
        'auth/invalid-email': 'E-mail inválido. Confere o endereço?',
        'auth/user-not-found': 'Não encontramos esse e-mail.',
        'auth/wrong-password': 'Senha incorreta. Tente de novo.',
        'auth/invalid-credential': 'E-mail ou senha incorretos.',
        'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco e tente de novo.',
        'auth/network-request-failed': 'Sem conexão com a internet.',
        'auth/user-disabled': 'Essa conta foi desativada.',
        'auth/email-already-in-use': 'Esse e-mail já tem conta. Faça login!',
        'auth/weak-password': 'Senha muito fraca — use pelo menos 6 caracteres.',
        'auth/operation-not-allowed': 'Cadastro por e-mail/senha desativado no Firebase.',
        'auth/invalid-password': 'Senha inválida.',
    };
    return map[code] || `Erro ao entrar: ${err?.message || 'desconhecido'}`;
};

/* ---------- Abas Entrar / Criar conta ---------- */
let authMode = 'login';
function setAuthMode(mode) {
    authMode = mode === 'signup' ? 'signup' : 'login';
    const form = $('#auth-form');
    const signup = authMode === 'signup';

    form.dataset.mode = authMode;
    $('#tab-login')?.classList.toggle('active', !signup);
    $('#tab-signup')?.classList.toggle('active', signup);
    $('#tab-login')?.setAttribute('aria-selected', String(!signup));
    $('#tab-signup')?.setAttribute('aria-selected', String(signup));

    $('#login-btn .btn-label').textContent = signup ? 'Criar conta 🌊' : 'Entrar';
    $('#password').setAttribute('autocomplete', signup ? 'new-password' : 'current-password');
    $('#password').placeholder = signup ? 'Crie uma senha (mín. 6 caracteres)' : 'Sua senha';
    $('#auth-tagline').textContent = signup ? 'venha espalhar boas vibrações 🌊' : 'eu te conheço? 🌊';
    $('#auth-note').textContent = signup
        ? 'Ao criar sua conta você aceita as 📜 Regras e Diretrizes do Refúgio.'
        : 'Bem-vindo de volta ao Refúgio 🌊';
    $('#auth-error').textContent = '';
    if (signup) $('#auth-name')?.focus();
}
$('#tab-login')?.addEventListener('click', () => setAuthMode('login'));
$('#tab-signup')?.addEventListener('click', () => setAuthMode('signup'));

$('#auth-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    const password = $('#password').value;
    const errorEl = $('#auth-error');
    const btn = $('#login-btn');
    errorEl.textContent = '';

    if (!email || !password) { errorEl.textContent = 'Preencha e-mail e senha.'; return; }

    const card = $('.auth-card');
    const fail = (msg) => {
        errorEl.textContent = msg;
        card?.classList.remove('shake'); void card?.offsetWidth; card?.classList.add('shake');
        vibrate([30, 60, 30]);
    };

    btn.classList.add('loading');
    try {
        if (authMode === 'signup') {
            const name = $('#auth-name').value.trim();
            if (name.length < 2) { btn.classList.remove('loading'); fail('Diga seu nome — pode ser um apelido! 🙂'); return; }
            if (password.length < 6) { btn.classList.remove('loading'); fail('A senha precisa de pelo menos 6 caracteres.'); return; }

            const cred = await createUserWithEmailAndPassword(auth, email, password);
            try {
                await obvSetDoc(doc(db, 'users', cred.user.uid), {
                    name,
                    blurNsfw: true,
                    createdAt: serverTimestamp()
                }, { merge: true });
                currentUserProfile = { name, blurNsfw: true };
            } catch (profileErr) {
                console.warn('Conta criada, mas o perfil não salvou:', profileErr?.message);
            }
            showToast('Conta criada! Bem-vindo ao Refúgio! 🎉', 'success', 5000);
            await loadUserProfile();
        } else {
            await signInWithEmailAndPassword(auth, email, password);
            showToast('Bem-vindo de volta! 🌊', 'success');
        }
    } catch (err) {
        fail(friendlyAuthError(err));
    } finally {
        btn.classList.remove('loading');
    }
});

$('#toggle-pass')?.addEventListener('click', () => {
    const input = $('#password');
    input.type = input.type === 'password' ? 'text' : 'password';
});

$('#forgot-pass-btn')?.addEventListener('click', async () => {
    const email = $('#email').value.trim();
    const errorEl = $('#auth-error');
    if (!email) { errorEl.textContent = 'Digite seu e-mail acima para recuperar a senha.'; return; }
    try {
        await sendPasswordResetEmail(auth, email);
        errorEl.textContent = '';
        showToast('Link de recuperação enviado! Confira seu e-mail 📬', 'success', 5000);
    } catch (err) {
        errorEl.textContent = friendlyAuthError(err);
    }
});

$('#logout-btn')?.addEventListener('click', async () => {
    const ok = await gvConfirm({ emoji: '👋', title: 'Sair da conta?', message: 'Você precisará entrar novamente para voltar ao Refúgio.', okLabel: 'Sair' });
    if (ok) { await signOut(auth); showToast('Até logo! 🌊', 'info'); }
});

$('#delete-account-btn')?.addEventListener('click', async () => {
    const ok = await gvConfirm({ emoji: '🗑️', title: 'Deletar sua conta?', message: 'Isso apaga seu acesso definitivamente. Posts e mensagens antigos permanecem no refúgio. NÃO pode ser desfeito.', okLabel: 'Deletar tudo' });
    if (!ok) return;
    try {
        await deleteUser(auth.currentUser);
        showToast('Conta deletada. Sentiremos sua falta! 💜', 'info', 5000);
    } catch (err) {
        if (err?.code === 'auth/requires-recent-login') showToast('Por segurança, entre de novo antes de deletar.', 'error', 5000);
        else showToast('Erro ao deletar: ' + (err?.message || 'desconhecido'), 'error');
    }
});

$('#change-pass-btn')?.addEventListener('click', async () => {
    const user = auth.currentUser;
    const input = $('#new-password-input');
    const btn = $('#change-pass-btn');
    const newPassword = input.value;
    if (!newPassword || newPassword.length < 6) { showToast('A senha deve ter pelo menos 6 caracteres.', 'warn'); return; }
    btn.disabled = true;
    const original = btn.textContent;
    btn.textContent = '⏳ Atualizando…';
    try {
        await updatePassword(user, newPassword);
        input.value = '';
        showToast('Senha alterada com sucesso! 🔐', 'success');
    } catch (err) {
        if (err?.code === 'auth/requires-recent-login') showToast('Sessão antiga: saia e entre de novo antes de trocar a senha.', 'error', 5000);
        else showToast('Erro ao trocar senha: ' + (err?.message || 'desconhecido'), 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = original;
    }
});

/* ================= PERFIL ================= */
async function loadUserProfile() {
    if (!currentUser) return;
    try {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        currentUserProfile = userDoc.exists() ? userDoc.data() : {};
    } catch (err) {
        console.error('Erro ao carregar perfil:', err);
        currentUserProfile = {};
    }

    const p = currentUserProfile;
    $('#setting-blur-nsfw').checked = p.blurNsfw !== false;
    $('#set-name').value = p.name || '';
    $('#set-pix').value = p.pixKey || '';
    $('#set-avatar-url').value = p.avatarUrl || '';

    const name = p.name || 'Usuário';
    $('#my-name-display').textContent = name;
    $('#hw-name').textContent = name;

    renderAvatar($('#my-avatar-display'), p.avatarUrl, name);

    // Stats do perfil
    try {
        const created = currentUser.metadata?.creationTime ? new Date(currentUser.metadata.creationTime).getFullYear() : new Date().getFullYear();
        $('#stat-member').textContent = created;
    } catch { $('#stat-member').textContent = '—'; }
    try {
        const postsSnap = await getDocs(query(collection(db, 'posts'), where('userId', '==', currentUser.uid)));
        $('#stat-posts').textContent = postsSnap.size;
    } catch { $('#stat-posts').textContent = '–'; }

    // Sincroniza toggles de notificação
    const sysToggle = $('#setting-browser-notif');
    const soundToggle = $('#setting-sound-notif');
    if (sysToggle) sysToggle.checked = sysNotifEnabled() && ('Notification' in window ? Notification.permission === 'granted' : true);
    if (soundToggle) soundToggle.checked = soundEnabled();
}

function renderAvatar(container, url, name) {
    if (!container) return;
    const safe = sanitizeUrl(url || '');
    const initials = escapeHtml((name || 'GV').trim().substring(0, 2).toUpperCase() || 'GV');
    container.dataset.raw = `<span class="avatar-initials" aria-hidden="true">${initials}</span>` +
        (safe ? `<img src="${escapeHtml(safe)}" alt="Foto de ${escapeHtml(name || 'perfil')}" onerror="this.remove()">` : '');
    applyAvatarCosmetics(container);
}
/* Moldura/Aura no avatar: wrapper circular com o gradiente do tema (mesmo efeito do feed) */
function applyAvatarCosmetics(container) {
    if (!container) return;
    const raw = container.dataset.raw || container.innerHTML || '';
    const moldura = equippedCosmetic('moldura');
    const aura = equippedCosmetic('aura');
    container.classList.toggle('cos-framed', !!(moldura || aura));
    container.innerHTML = (moldura || aura) ? cosAvatarHTML(moldura, aura, raw) : raw;
}

$('#save-profile-btn')?.addEventListener('click', async () => {
    if (!currentUser) return;
    const btn = $('#save-profile-btn');
    btn.classList.add('loading');
    const payload = {
        name: $('#set-name').value.trim(),
        pixKey: $('#set-pix').value.trim(),
        avatarUrl: $('#set-avatar-url').value.trim(),
        blurNsfw: $('#setting-blur-nsfw').checked
    };
    try {
        await obvSetDoc(doc(db, 'users', currentUser.uid), payload, { merge: true });
        showToast('Perfil atualizado! ✨', 'success');
        await loadUserProfile();
    } catch (err) {
        showToast('Erro ao salvar: ' + (err?.message || 'desconhecido'), 'error');
    } finally {
        btn.classList.remove('loading');
    }
});

/* ================= UPLOAD (ImgBB) ================= */
async function uploadToImgbb(file) {
    if (!file) throw new Error('Nenhum arquivo selecionado.');
    if (!file.type.startsWith('image/')) throw new Error('Apenas imagens são suportadas aqui. Para vídeos, use a Central de Mídia.');
    if (file.size > 32 * 1024 * 1024) throw new Error('Imagem muito grande (máx. 32 MB).');

    const formData = new FormData();
    formData.append('image', file);
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, { method: 'POST', body: formData });
    const result = await response.json();
    if (result?.success && result?.data?.url) return result.data.url;
    throw new Error(result?.error?.message || 'Falha no servidor de imagens.');
}

const isVideoUrl = (url) => /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url) || url.includes('res.cloudinary.com');

/** Mostra/oculta a prévia do anexo no compositor de post (imagem OU vídeo) */
function showPostMediaPreview(url) {
    const preview = $('#post-media-preview');
    const img = $('#post-media-preview-img');
    const video = $('#post-media-preview-video');
    if (!preview || !img || !video) return;
    const safe = sanitizeUrl(url);
    if (!safe) { preview.hidden = true; return; }
    if (isVideoUrl(safe)) {
        video.src = safe;
        video.hidden = false;
        img.hidden = true;
        img.removeAttribute('src');
    } else {
        img.src = safe;
        img.hidden = false;
        video.hidden = true;
        video.removeAttribute('src');
        video.load?.();
    }
    preview.hidden = false;
}
function hidePostMediaPreview() {
    const preview = $('#post-media-preview');
    if (preview) preview.hidden = true;
    const img = $('#post-media-preview-img');
    if (img) { img.removeAttribute('src'); img.hidden = false; }
    const video = $('#post-media-preview-video');
    if (video) { video.removeAttribute('src'); video.hidden = true; video.load?.(); }
}

/** Fluxo principal pedido: escolher foto da galeria → link colado DIRETO no input do post */
async function attachGalleryFileToPost(file) {
    const urlInput = $('#post-media-url');
    const btn = $('#gallery-post-btn');
    if (!file || !urlInput) return;

    btn?.classList.add('loading');
    showToast('Enviando foto para a nuvem… ☁️', 'info', 2500);
    try {
        const url = await uploadToImgbb(file);
        urlInput.value = url;
        showPostMediaPreview(url);
        vibrate([10, 40, 10]);
        showToast('Prontinho! O link da foto foi colado no post. 📷', 'success');
    } catch (err) {
        showToast(err?.message || 'Não foi possível enviar a foto.', 'error', 4500);
    } finally {
        btn?.classList.remove('loading');
    }
}

async function attachVideoFileToPost(file) {
    const urlInput = $('#post-media-url');
    const btn = $('#video-post-btn');
    if (!file || !urlInput) return;
    if (file.size > 100 * 1024 * 1024) { showToast('Vídeo muito grande (máx. 100 MB). Tente um trecho mais curto 🙂', 'warn'); return; }

    btn?.classList.add('loading');
    showToast('Enviando vídeo para a nuvem… pode demorar um pouquinho ☁️', 'info', 4000);
    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', CLOUDINARY_PRESET);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/video/upload`, { method: 'POST', body: formData });
        const data = await res.json();
        if (!data?.secure_url) throw new Error(data?.error?.message || 'Falha no upload do vídeo');
        urlInput.value = data.secure_url;
        showPostMediaPreview(data.secure_url);
        vibrate([10, 40, 10]);
        showToast('Prontinho! O link do vídeo foi colado no post. 🎬', 'success');
    } catch (err) {
        console.error(err);
        showToast(err?.message || 'Não foi possível enviar o vídeo.', 'error', 4500);
    } finally {
        btn?.classList.remove('loading');
    }
}

$('#video-post-btn')?.addEventListener('click', () => $('#file-gallery-post-video')?.click());
$('#file-gallery-post-video')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    attachVideoFileToPost(file);
    e.target.value = ''; // permite reenviar o mesmo arquivo
});

$('#gallery-post-btn')?.addEventListener('click', () => $('#file-gallery-post')?.click());
$('#file-gallery-post')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    attachGalleryFileToPost(file);
    e.target.value = ''; // permite reenviar o mesmo arquivo
});
$('#post-media-preview-remove')?.addEventListener('click', () => {
    $('#post-media-url').value = '';
    hidePostMediaPreview();
});
/* Prévia automática quando o usuário cola um link manualmente */
$('#post-media-url')?.addEventListener('input', debounce((e) => {
    const safe = sanitizeUrl(e.target.value);
    if (safe) showPostMediaPreview(safe); else hidePostMediaPreview();
}, 450));

/* Contador de caracteres */
const postText = $('#post-text');
const charCounter = $('#post-char-counter');
postText?.addEventListener('input', () => {
    const len = postText.value.length;
    if (charCounter) {
        charCounter.textContent = `${len}/500`;
        charCounter.classList.toggle('limit', len >= 470);
    }
});

/* ================= FEED ================= */
function renderFeedSkeleton() {
    const feed = $('#feed-container');
    if (!feed) return;
    feed.innerHTML = Array(3).fill(`
        <div class="skeleton" aria-hidden="true">
            <div style="display:flex;gap:11px;align-items:center"><div class="skeleton-line skeleton-avatar"></div><div style="flex:1"><div class="skeleton-line w40"></div><div class="skeleton-line w70"></div></div></div>
            <div class="skeleton-line w100"></div><div class="skeleton-line w90"></div>
        </div>`).join('');
}

function postCardHTML(docSnap, opts = {}) {
    const data = docSnap.data();
    const postId = docSnap.id;
    const { html, previews, polls } = buildRichContent(data.text || '');
    const isNsfw = data.isNsfw === true;
    const userWantsBlur = currentUserProfile.blurNsfw !== false;
    const revealed = revealedPosts.has(postId);

    let mediaHtml = '';
    const mediaUrl = sanitizeUrl(data.mediaUrl || '');
    if (mediaUrl) {
        if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(mediaUrl) || mediaUrl.includes('res.cloudinary.com')) {
            mediaHtml = `<video controls playsinline preload="metadata" src="${escapeHtml(mediaUrl)}"></video>`;
        } else {
            mediaHtml = `<img src="${escapeHtml(mediaUrl)}" alt="Mídia do post" loading="lazy" onerror="this.style.display='none'">`;
        }
    }

    const shouldBlur = isNsfw && userWantsBlur && !revealed;
    const nsfwBadge = isNsfw ? '<span class="nsfw-badge">🔞 SENSÍVEL</span>' : '';
    const blurClass = shouldBlur ? 'nsfw-blur' : '';
    const warning = shouldBlur ? '<div class="nsfw-warning"><span>🔞 Conteúdo Sensível</span><small>Toque para revelar</small></div>' : '';

    const cosMap = cosmicMapOf(data);
    const cosEfx = cosMap.fundo || cosMap.efeito || cosMap.selo || null;
    const avatarUrl = sanitizeUrl(data.authorAvatar || '');
    const initials = data.userId === OBV?.LEAK_FEED_UID ? '⏱️' : escapeHtml((data.authorName || 'GV').trim().substring(0, 2).toUpperCase() || 'GV');   // 4h: quem assina os vazamentos
    const cosFramed = !!(cosMap.moldura || cosMap.aura);
    const avatarHtml = cosFramed
        ? cosAvatarHTML(cosMap.moldura, cosMap.aura, `<span class="avatar-initials" aria-hidden="true">${initials}</span>` + (avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="" onerror="this.remove()">` : ''))
        : `<span class="avatar-initials" aria-hidden="true">${initials}</span>` + (avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="" onerror="this.remove()">` : '');
    const authorNameHTML = nameHtmlFor(data.authorName || 'Usuário', cosMap.nome);
    const cosEfxC1 = cosEfx ? safeCssColor(cosEfx.c1) : '';
    const cosEfxC2 = cosEfx ? safeCssColor(cosEfx.c2, '#8b5cf6') : '';
    const articleStyle = cosEfx ? ` style="--f1:${cosEfxC1};--f2:${cosEfxC2};--c1:${cosEfxC1};--c2:${cosEfxC2}"` : '';
    const articleClasses = ['post'];
    if (cosMap.fundo) articleClasses.push('post-fundo');
    if (cosMap.efeito) articleClasses.push('fx', `fx-${CSS_FX_IDS.has(cosMap.efeito.fx) ? cosMap.efeito.fx : 'shimmer'}`);
    const sealHtml = cosMap.selo ? `<span class="post-seal" style="--c1:${safeCssColor(cosMap.selo.c1)};--c2:${safeCssColor(cosMap.selo.c2, '#f59e0b')}" title="${escapeHtml(cosMap.selo.name || 'Selo')}">${escapeHtml(cosMap.selo.emoji || '🏷️')}</span>` : '';
    const myReaction = myEquippedCat('reacao');
    const myReactionCount = myReaction ? Number(data.reactions?.[myReaction.emoji] || 0) : 0;

    const ts = data.timestamp?.toMillis ? data.timestamp.toMillis() : null;
    const voted = sessionStorage.getItem(`gv_vote_${postId}`) === '1';

    return `
    <article class="${articleClasses.join(' ')}" data-post-id="${escapeHtml(postId)}" data-author-id="${escapeHtml(data.userId || '')}" data-author-name="${escapeHtml(data.authorName || 'Usuário')}"${articleStyle}${opts.readonly ? ` data-obv-fake-post="${escapeHtml(data.userId || '')}"` : ''}>
        <div class="post-header">
            <button class="post-author-btn" data-open-user="${escapeHtml(data.userId || '')}" aria-label="Ver o perfil de ${escapeHtml(data.authorName || 'usuário')}">
                <span class="post-avatar${cosFramed ? ' cos-framed' : ''}">${avatarHtml}</span>
                <span class="post-author-wrap">
                    <span class="post-author">${authorNameHTML} ${renderAuthorFlair(cosMap.emblema)}${renderAuthorFlair(cosMap.titulo)} ${nsfwBadge}</span>
                    ${sealHtml}
                    <span class="post-time">${ts ? timeAgo(ts) : 'agora mesmo'}</span>
                </span>
            </button>
        </div>
        <div class="nsfw-container${shouldBlur ? ' clickable' : ''}" data-nsfw-toggle="${shouldBlur ? '1' : '0'}">
            ${warning}
            <div class="post-blur-wrap ${blurClass}">
                ${html.trim() ? `<div class="post-content">${html}</div>` : ''}
                <div class="post-media">${previews}${mediaHtml}</div>
                ${renderPollBlock(polls, postId, data.enquete, voted)}
            </div>
        </div>
${opts.readonly ? '' : `        <div class="post-actions">
            <button class="action-btn like-btn" data-action="like" aria-label="Curtir">👍 <span class="like-count">${data.likes || 0}</span></button>
            <button class="action-btn dislike" data-action="dislike" aria-label="Descurtir">👎 <span class="dislike-count">${data.dislikes || 0}</span></button>
            <button class="action-btn super-like" data-action="superlike" aria-label="Super Like via PIX">💸 Super Like</button>
            <button class="action-btn" data-action="comment" aria-label="Comentar">💬 Comentar</button>
            <button class="action-btn" data-action="share" aria-label="Compartilhar">↗️ Enviar</button>
            ${myReaction ? `<button class="action-btn reaction-btn" data-action="react" data-emoji="${escapeHtml(myReaction.emoji)}" aria-label="Reagir com ${escapeHtml(myReaction.name)}" title="${escapeHtml(myReaction.name)}">${myReaction.emoji} <span class="reaction-count">${myReactionCount}</span></button>` : ''}
        </div>`}
    </article>`;
}

function loadFeed() {
    renderFeedSkeleton();
    const q = query(collection(db, 'posts'), orderBy('timestamp', 'desc'));
    onSnapshot(q, (snapshot) => {
        // Notifica SOMENTE posts que chegam DEPOIS da carga inicial
        snapshot.docChanges().forEach((change) => {
            if (change.type !== 'added' || !currentUser) return;
            const data = change.doc.data();
            const isMine = data.userId === currentUser.uid;
            if (feedInitialLoad || isMine || !data.timestamp) return;
            pushNotification({
                type: 'post',
                title: 'Novo post no refúgio',
                body: `${data.authorName || 'Alguém'} publicou algo novo 🌊`,
                section: 'feed'
            });
        });
        feedInitialLoad = false;
        feedPostsCache = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        feedDocsCache = snapshot.docs;

        const feed = $('#feed-container');
        if (!feed) return;
        feedLoaded = true;
        renderFeedNow();   // com as ilusões (6h) que estiverem valendo
    }, (err) => {
        console.error('Erro no feed:', err);
        const feed = $('#feed-container');
        if (feed) feed.innerHTML = `<div class="empty-state"><span class="empty-emoji">😕</span><strong>Não consegui carregar o feed.</strong><p>${escapeHtml(firestorePermissionMsg(err))}</p></div>`;
        showToast(firestorePermissionMsg(err), 'error', 6000);
    });
}

$('#post-btn')?.addEventListener('click', async () => {
    if (!currentUser) { showToast('Entre para publicar!', 'warn'); return; }
    const text = $('#post-text').value;
    const mediaUrl = $('#post-media-url').value.trim();
    const isNsfw = $('#post-nsfw').checked;

    if (!text.trim() && !mediaUrl) { showToast('Escreva algo ou anexe uma mídia! 🙂', 'warn'); return; }
    if (mediaUrl && !sanitizeUrl(mediaUrl)) { showToast('Esse link de mídia parece inválido.', 'warn'); return; }

    const btn = $('#post-btn');
    btn.classList.add('loading');
    try {
        // Cria o mapa de votos da enquete (uma vez, no servidor)
        const polls = [...text.matchAll(/\(option:(\w+)\{([^}]+)\}\)/g)];
        const enquete = polls.length
            ? Object.fromEntries(polls.map((m) => [`votos_${m[1]}`, 0]))
            : null;

        const docData = {
            userId: currentUser.uid,
            authorName: obvImpostorAs()?.name || currentUserProfile.name || 'Usuário',   // 1h: a marca deixa a pessoa se passar por outra
            authorAvatar: obvImpostorAs()?.avatarUrl || currentUserProfile.avatarUrl || '',
            authorCosmetics: equippedCosmeticsSummary(),
            authorCosmetic: cosWritePrimary(),
            text: text.trim(),
            isNsfw,
            mediaUrl: mediaUrl || '',
            timestamp: serverTimestamp(),
            likes: 0,
            dislikes: 0
        };
        if (enquete) docData.enquete = enquete;

        await obvAddDoc(collection(db, 'posts'), docData);
        $('#post-text').value = '';
        $('#post-media-url').value = '';
        $('#post-nsfw').checked = false;
        hidePostMediaPreview();
        charCounter && (charCounter.textContent = '0/500');
        vibrate([10, 30, 10]);
        showToast('Post publicado! Boas vibrações enviadas 🌊', 'success');
    } catch (err) {
        showToast('Erro ao publicar: ' + (err?.message || 'desconhecido'), 'error');
    } finally {
        btn.classList.remove('loading');
    }
});

/* Ações de post via delegação (like / dislike / superlike / share / nsfw / enquete / comentário) */
const feedActionClickHandler = async (e) => {
    const actionBtn = e.target.closest('[data-action]');
    const voteBtn = e.target.closest('[data-vote-post]');
    const nsfwToggle = e.target.closest('[data-nsfw-toggle="1"]');

    if (nsfwToggle) {
        const post = nsfwToggle.closest('.post');
        if (post) revealedPosts.add(post.dataset.postId);
        nsfwToggle.querySelector('.post-blur-wrap')?.classList.remove('nsfw-blur');
        nsfwToggle.querySelector('.nsfw-warning')?.remove();
        nsfwToggle.classList.remove('clickable');
        nsfwToggle.setAttribute('data-nsfw-toggle', '0');
        return;
    }

    if (voteBtn) {
        const postId = voteBtn.dataset.votePost;
        const optId = voteBtn.dataset.voteOption;
        if (sessionStorage.getItem(`gv_vote_${postId}`) === '1') { showToast('Você já votou nesta enquete!', 'warn'); return; }
        try {
            await obvUpdateDoc(doc(db, 'posts', postId), { [`enquete.votos_${optId}`]: increment(1) });
            sessionStorage.setItem(`gv_vote_${postId}`, '1');
            vibrate(10);
            showToast('Voto computado! 🗳️', 'success');
        } catch (err) {
            showToast('Erro ao votar: ' + (err?.message || ''), 'error');
        }
        return;
    }

    if (!actionBtn) return;
    const post = actionBtn.closest('.post');
    const postId = post?.dataset.postId;
    const action = actionBtn.dataset.action;
    if (!postId) return;

    if (action === 'react') {
        const emoji = actionBtn.dataset.emoji;
        if (!emoji) return;
        try {
            await obvSetDoc(doc(db, 'posts', postId), { reactions: { [emoji]: increment(1) } }, { merge: true });
            const counter = actionBtn.querySelector('.reaction-count');
            if (counter) counter.textContent = Number(counter.textContent || 0) + 1;
            vibrate(8);
            actionBtn.classList.add('reacted');
        } catch (err) {
            showToast('Não consegui reagir: ' + (err?.message || ''), 'error');
        }
        return;
    }

    if (action === 'like' || action === 'dislike') {
        const field = action === 'like' ? 'likes' : 'dislikes';
        try {
            await obvUpdateDoc(doc(db, 'posts', postId), { [field]: increment(1) });
            const counter = actionBtn.querySelector(action === 'like' ? '.like-count' : '.dislike-count');
            if (counter) counter.textContent = Number(counter.textContent || 0) + 1;
            vibrate(12);
            if (action === 'like') {
                const burst = document.createElement('span');
                burst.className = 'like-burst';
                burst.textContent = '+1 💜';
                actionBtn.appendChild(burst);
                setTimeout(() => burst.remove(), 850);
            }
        } catch (err) { showToast('Erro ao reagir: ' + (err?.message || ''), 'error'); }
    }

    if (action === 'superlike') openPixModal(post.dataset.authorId);
    if (action === 'comment') openComments(postId, post.dataset.authorId);
    if (action === 'share') {
        const url = `${window.location.origin}${window.location.pathname}?post=${postId}`;
        if (navigator.share) { try { await navigator.share({ title: 'Good Vibes 🌊', url }); } catch { /* cancelado */ } }
        else { const ok = await clipboardCopy(url); showToast(ok ? 'Link copiado! Cole onde quiser 📋' : 'Não consegui copiar o link.', ok ? 'success' : 'error'); }
    }
};
['#feed-container', '#user-profile-posts'].forEach((sel) => { document.querySelector(sel)?.addEventListener('click', feedActionClickHandler); });

/* ================= COMENTÁRIOS ================= */
window.openComments = (postId, authorId) => {
    currentPostIdForComment = postId;
    currentPostAuthorForComment = authorId || null;
    openModal('comments-modal');

    const list = $('#comments-list');
    list.innerHTML = '<p class="muted">Carregando comentários…</p>';

    if (commentsUnsubscribe) commentsUnsubscribe();
    const q = query(collection(db, `posts/${postId}/comments`), orderBy('timestamp', 'asc'));
    commentsUnsubscribe = onSnapshot(q, (snapshot) => {
        if (snapshot.empty) {
            list.innerHTML = '<p class="muted">Nenhum comentário ainda. Inicie o debate! 💬</p>';
            return;
        }
        list.innerHTML = snapshot.docs.map((d) => {
            const data = d.data();
            const cosMap = cosmicMapOf(data);
            return `<div class="comment-item"><button class="comment-author-btn" data-open-user="${escapeHtml(data.userId || '')}"><strong>${nameHtmlFor(data.authorName || 'Usuário', cosMap.nome)}</strong>${renderAuthorFlair(cosMap.emblema)}${renderAuthorFlair(cosMap.titulo)}</button>${escapeHtml(data.text || '')}</div>`;
        }).join('');
        list.scrollTop = list.scrollHeight;
    }, (err) => {
        console.error('Erro nos comentários:', err);
        list.innerHTML = '<p class="muted">Não consegui carregar os comentários.</p>';
    });
};

const openComments = window.openComments;

$('#submit-comment-btn')?.addEventListener('click', async () => {
    const input = $('#new-comment');
    const text = input.value.trim();
    if (!text || !currentPostIdForComment || !currentUser) return;

    const btn = $('#submit-comment-btn');
    btn.disabled = true;
    try {
        await obvAddDoc(collection(db, `posts/${currentPostIdForComment}/comments`), {
            userId: currentUser.uid,
            authorName: obvImpostorAs()?.name || currentUserProfile.name || 'Usuário',   // 1h: a marca deixa a pessoa se passar por outra
            authorAvatar: obvImpostorAs()?.avatarUrl || currentUserProfile.avatarUrl || '',
            authorCosmetics: equippedCosmeticsSummary(),
            authorCosmetic: cosWritePrimary(),
            text,
            timestamp: serverTimestamp()
        });
        // Notifica o autor do post (via coleção "inbox"), se não for você mesmo
        if (currentPostAuthorForComment && currentPostAuthorForComment !== currentUser.uid) {
            try {
                await obvAddDoc(collection(db, 'inbox'), {
                    to: currentPostAuthorForComment,
                    type: 'comment',
                    from: currentUserProfile.name || 'Alguém',
                    fromId: currentUser.uid,
                    text: text.slice(0, 140),
                    postId: currentPostIdForComment,
                    timestamp: serverTimestamp()
                });
            } catch (inboxErr) { console.warn('Inbox indisponível:', inboxErr?.message); }
        }
        input.value = '';
        vibrate(8);
    } catch (err) {
        showToast('Erro ao comentar: ' + (err?.message || ''), 'error');
    } finally {
        btn.disabled = false;
    }
});
$('#new-comment')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#submit-comment-btn')?.click(); }
});

/* ================= SUPER LIKE (PIX) ================= */
window.openPixModal = async (authorId) => {
    openModal('pix-modal');
    const display = $('#pix-key-display');
    display.textContent = 'Buscando chave PIX…';
    try {
        const userDoc = await getDoc(doc(db, 'users', authorId));
        const pix = userDoc.exists() ? userDoc.data().pixKey : null;
        display.textContent = pix ? pix : 'Este criador ainda não cadastrou uma chave PIX. 🙈';
    } catch {
        display.textContent = 'Erro ao carregar a chave PIX.';
    }
};
const openPixModal = window.openPixModal;

$('#copy-pix-btn')?.addEventListener('click', async () => {
    const ok = await clipboardCopy($('#pix-key-display').textContent.trim());
    showToast(ok ? 'Chave PIX copiada! 💸' : 'Não consegui copiar — copie manualmente.', ok ? 'success' : 'warn');
});

/* ================= CHAT ================= */
window.lastReadChatTimestamp = parseInt(localStorage.getItem('gv_last_chat_read') || '0', 10) || Date.now();
try { localStorage.setItem('gv_last_chat_read', String(window.lastReadChatTimestamp)); } catch { /* ignora */ }

function chatBubbleHTML(data) {
    const isMe = data.userId === currentUser?.uid;
    const decrypted = decrypt(data.text || '');
    const { html, previews } = buildRichContent(decrypted);
    const ts = data.timestamp?.toMillis ? data.timestamp.toMillis() : null;
    return `<div class="chat-bubble ${isMe ? 'me' : 'them'}">
        ${isMe ? '' : `<button class="chat-bubble-name" data-open-user="${escapeHtml(data.userId || '')}">${(c => `${nameHtmlFor(data.authorName || 'Usuário', c.nome)} ${renderAuthorFlair(c.emblema)}${renderAuthorFlair(c.titulo)}`)(cosmicMapOf(data))}</button>`}
        <div>${html}</div>${previews}
        ${ts ? `<div class="chat-time">${toastTime(ts)}</div>` : ''}
    </div>`;
}

function renderPrivateContacts(chatBox) {
    chatBox.innerHTML = '<p class="chat-placeholder">Carregando contatos…</p>';
    $('#chat-input-area').style.display = 'none';

    getDocs(collection(db, 'users')).then((snap) => {
        let html = '<div class="contacts-heading">Escolha com quem conversar</div>';
        let found = 0;
        snap.forEach((d) => {
            if (d.id === currentUser.uid) return;
            const data = d.data();
            const name = data.name || 'Usuário';
            const avatar = sanitizeUrl(data.avatarUrl || '');
            const initials = escapeHtml(name.slice(0, 2).toUpperCase() || 'U');
            const avatarHtml = `<span class="contact-avatar"><span class="avatar-initials" aria-hidden="true">${initials}</span>${avatar ? `<img src="${escapeHtml(avatar)}" alt="" onerror="this.remove()">` : ''}</span>`;
            html += `<div class="contact-item"><button class="contact-item-main" data-dm-uid="${escapeHtml(d.id)}" data-dm-name="${escapeHtml(name)}">${avatarHtml}<strong>${escapeHtml(name)}</strong></button><button class="contact-profile-btn" data-open-user="${escapeHtml(d.id)}" aria-label="Ver perfil de ${escapeHtml(name)}" title="Ver perfil">👤</button></div>`;
            found++;
        });
        if (!found) html += '<p class="muted">Nenhum outro membro por aqui ainda.</p>';
        chatBox.innerHTML = html;
    }).catch(() => {
        chatBox.innerHTML = '<p class="muted">Erro ao carregar contatos.</p>';
    });
}

window.openChat = (type) => {
    currentChatRoom = type;
    window.lastReadChatTimestamp = Date.now();
    try { localStorage.setItem('gv_last_chat_read', String(window.lastReadChatTimestamp)); } catch { /* ignora */ }
    setBadge('chat', 0);

    $$('.chat-tab').forEach((t) => t.classList.remove('active'));
    $(`#tab-${type}`)?.classList.add('active');

    const chatBox = $('#chat-messages');
    if (chatUnsubscribe) { chatUnsubscribe(); chatUnsubscribe = null; }

    if (type === 'private') { renderPrivateContacts(chatBox); return; }

    $('#chat-input-area').style.display = 'flex';
    chatBox.innerHTML = '<p class="chat-placeholder">Conectando ao canal…</p>';

    const q = query(collection(db, `chats_${type}`), orderBy('timestamp', 'asc'));
    chatUnsubscribe = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type !== 'added' || !currentUser) return;
            const data = change.doc.data();
            const msgTime = data.timestamp?.toMillis?.() || Date.now();
            const isMine = data.userId === currentUser.uid;
            const viewingThisRoom = $('#app-chat')?.classList.contains('active') && currentChatRoom === type;
            if (isMine || msgTime <= window.lastReadChatTimestamp || viewingThisRoom) return;
            pushNotification({
                type: 'chat',
                title: type === 'global' ? '💬 Chat Global' : '💬 Chat de Grupos',
                body: `${data.authorName || 'Alguém'}: ${decrypt(data.text || '').slice(0, 80)}`,
                section: 'chat'
            });
        });

        const nearBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 140;
        chatBox.innerHTML = snapshot.empty
            ? '<p class="chat-placeholder">Nenhuma mensagem ainda. Quebre o silêncio! 😄</p>'
            : snapshot.docs.map((d) => chatBubbleHTML(d.data())).join('');
        if (nearBottom) chatBox.scrollTop = chatBox.scrollHeight;
    }, (err) => {
        console.error('Erro no chat:', err);
        chatBox.innerHTML = `<p class="muted">${escapeHtml(firestorePermissionMsg(err))}</p>`;
        showToast('Sem permissão no chat (Firestore).', 'error', 6000);
    });
};

window.startPrivateChat = (otherUid, otherName) => {
    currentChatRoom = 'dm_' + [currentUser.uid, otherUid].sort().join('_');
    $('#chat-input-area').style.display = 'flex';
    $$('.chat-tab').forEach((t) => t.classList.remove('active'));

    const chatBox = $('#chat-messages');
    chatBox.innerHTML = '<p class="chat-placeholder">Abrindo conversa segura…</p>';

    if (chatUnsubscribe) { chatUnsubscribe(); chatUnsubscribe = null; }
    const q = query(collection(db, currentChatRoom), orderBy('timestamp', 'asc'));
    chatUnsubscribe = onSnapshot(q, (snapshot) => {
        const nearBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 140;
        const backBtn = `<button class="dm-back-btn" id="dm-back-btn">⬅️ Voltar aos contatos</button><p class="dm-secure-note">🔒 Conversa criptografada com <strong>${escapeHtml(otherName)}</strong></p>`;
        const bubbles = snapshot.empty
            ? '<p class="chat-placeholder">Diga olá! 👋</p>'
            : snapshot.docs.map((d) => chatBubbleHTML(d.data())).join('');
        chatBox.innerHTML = backBtn + bubbles;
        $('#dm-back-btn')?.addEventListener('click', () => window.openChat('private'));
        if (nearBottom) chatBox.scrollTop = chatBox.scrollHeight;
    }, (err) => {
        console.error('Erro na DM:', err);
        chatBox.innerHTML = '<p class="muted">Não consegui abrir a conversa.</p>';
    });
};

/* Clique em contato (delegação — sem nomes em atributos inline) */
$('#chat-messages')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dm-uid]');
    if (btn) window.startPrivateChat(btn.dataset.dmUid, btn.dataset.dmName);
});

/** Atualiza o índice dms/{room} com o resumo da última mensagem (alimenta as notificações de PV) */
async function recordDmActivity(roomHash, encryptedText, senderName) {
    const rest = roomHash.replace(/^dm_/, '');
    const members = rest.split('_').slice(0, 2);
    if (members.length !== 2) return;
    await obvSetDoc(doc(db, 'dms', roomHash), {
        members,
        lastText: encryptedText,
        lastSenderId: currentUser.uid,
        lastSenderName: senderName,
        updatedAt: serverTimestamp()
    }, { merge: true });
}

async function sendChatMessageText(messageText, room = currentChatRoom) {
    // O texto vai encriptado pro Firestore; ciphertext passa de 4000 chars fácil,
    // então a mensagem em si precisa caber bem antes disso (máx. 800).
    let text = messageText.trim().slice(0, 800);
    if (!text || !currentUser) return false;
    const collectionName = room.startsWith('dm_') ? room : `chats_${room}`;
    const encrypted = encrypt(text);
    await obvAddDoc(collection(db, collectionName), {
        userId: currentUser.uid,
        authorName: obvImpostorAs()?.name || currentUserProfile.name || 'Usuário',   // 1h: a marca deixa a pessoa se passar por outra
        authorAvatar: obvImpostorAs()?.avatarUrl || currentUserProfile.avatarUrl || '',
        authorCosmetics: equippedCosmeticsSummary(),
        authorCosmetic: cosWritePrimary(),
        text: encrypted,
        timestamp: serverTimestamp()
    });
    if (collectionName.startsWith('dm_')) {
        try {
            await recordDmActivity(collectionName, encrypted, currentUserProfile.name || 'Usuário');
        } catch (err) {
            console.warn('Não consegui atualizar o índice de PVs (verifique as regras do Firestore):', err?.message);
        }
    }
    return true;
}

$('#chat-send-btn')?.addEventListener('click', async () => {
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    vibrate(6);
    try { await sendChatMessageText(text); }
    catch (err) { console.error('Erro ao enviar:', err); showToast('Não consegui enviar. Tente de novo.', 'error'); input.value = text; }
});
$('#chat-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chat-send-btn')?.click(); }
});

/* Foto da galeria direto no chat: vira mensagem com link do upload */
$('#gallery-chat-btn')?.addEventListener('click', () => $('#file-gallery-chat')?.click());
$('#file-gallery-chat')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    showToast('Enviando foto… ☁️', 'info', 2500);
    try {
        const url = await uploadToImgbb(file);
        await sendChatMessageText(url);
        showToast('Foto enviada! 📷', 'success');
    } catch (err) { showToast(err?.message || 'Falha ao enviar a foto.', 'error'); }
});

/* ================= INBOX (notificações de comentário) ================= */
function startInboxListener() {
    if (!currentUser || inboxUnsubscribe) return;
    const q = query(collection(db, 'inbox'), where('to', '==', currentUser.uid));
    inboxUnsubscribe = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const data = change.doc.data();
            if (inboxInitialLoad) return; // não re-notifica o histórico antigo
            pushNotification({
                type: 'comment',
                title: '💬 Novo comentário',
                body: `${data.from || 'Alguém'}: ${String(data.text || '').slice(0, 90)}`,
                section: 'feed'
            });
        });
        inboxInitialLoad = false;
    }, (err) => console.warn('Inbox offline/sem permissão:', err?.message));
}

/* ================= PVs: NOTIFICAR MENSAGENS PRIVADAS ================= */
function startDmInboxListener() {
    if (!currentUser || dmUnsubscribe) return;
    const q = query(collection(db, 'dms'), where('members', 'array-contains', currentUser.uid));
    dmUnsubscribe = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
            if (change.type !== 'modified' && change.type !== 'added') return;
            const data = change.doc.data();
            const roomHash = change.doc.id;
            const updated = data.updatedAt?.toMillis?.() || Date.now();
            const isMine = data.lastSenderId === currentUser.uid;
            // Não avisa se a pessoa está com ESTA conversa aberta agora
            const viewingThisRoom = $('#app-chat')?.classList.contains('active') && currentChatRoom === roomHash;
            if (dmInitialLoad || isMine || updated <= window.lastReadChatTimestamp || viewingThisRoom) return;

            const otherUid = (data.members || []).find((m) => m !== currentUser.uid) || '';
            const name = data.lastSenderName || 'Alguém';
            pushNotification({
                type: 'chat',
                title: '💬 Mensagem no PV',
                body: `${name}: ${decrypt(data.lastText || '').slice(0, 90)}`,
                section: 'chat',
                action: { kind: 'dm', uid: otherUid, name }
            });
        });
        dmInitialLoad = false;
    }, (err) => console.warn('PVs indisponíveis (verifique as regras do Firestore):', err?.message));
}

/* ================= MÍDIA (GIPHY / IMGBB / CLOUDINARY) ================= */
$('#media-search-btn')?.addEventListener('click', fetchMediaFromWeb);
$('#media-search-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') fetchMediaFromWeb(); });

async function fetchMediaFromWeb() {
    const term = $('#media-search-input').value.trim();
    const resultsDiv = $('#media-results');
    if (!term) { resultsDiv.innerHTML = '<p class="media-status">Digite algo para buscar.</p>'; return; }

    resultsDiv.innerHTML = '<p class="media-status">Buscando na internet… 🔍</p>';
    try {
        const res = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(term)}&limit=30&rating=g&lang=pt`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();

        if (!json?.data?.length) { resultsDiv.innerHTML = '<p class="media-status">Nada encontrado. Tente outro termo! 🙈</p>'; return; }
        resultsDiv.innerHTML = '';
        json.data.forEach((gif) => {
            const imgUrl = gif?.images?.fixed_height?.url;
            if (!imgUrl) return;
            const img = document.createElement('img');
            img.src = imgUrl;
            img.alt = gif?.title || 'GIF';
            img.loading = 'lazy';
            img.className = 'image-item';
            img.title = 'Toque para copiar o link';
            img.addEventListener('click', async () => {
                const ok = await clipboardCopy(imgUrl);
                showToast(ok ? 'Link copiado! Cole no post, no chat… 📋' : 'Não consegui copiar o link.', ok ? 'success' : 'error');
                vibrate(8);
            });
            resultsDiv.appendChild(img);
        });
    } catch (err) {
        console.error('Erro na busca:', err);
        resultsDiv.innerHTML = '<p class="media-status">Erro de conexão com o Giphy. Tente de novo em instantes.</p>';
    }
}

/* A foto da galeria vira link e O LINK É COLADO DIRETO no input do post */
$('#imgbb-upload-label')?.addEventListener('click', () => $('#imgbb-upload')?.click());
$('#imgbb-upload')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const status = $('#upload-status');
    if (status) { status.hidden = false; status.textContent = 'Convertendo sua foto em link…'; }
    try {
        const url = await uploadToImgbb(file);
        $('#post-media-url').value = url;
        showPostMediaPreview(url);
        if (status) { status.textContent = '✅ Link gerado e colado no post!'; }
        showToast('Link da foto colado no input do post! 📷', 'success');
        vibrate([10, 40, 10]);
        setTimeout(() => { if (status) status.hidden = true; }, 2600);
    } catch (err) {
        if (status) status.hidden = true;
        showToast(err?.message || 'Servidor de conversão indisponível.', 'error', 4500);
    }
});

/* Central de Mídia (vídeos via Cloudinary) */
$('#tool-btn')?.addEventListener('click', () => $('#media-tool-input')?.click());
$('#media-tool-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) { showToast('Arquivo muito grande (máx. 100 MB).', 'warn'); return; }

    const btn = $('#tool-btn');
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = '⏳ Enviando para a nuvem…';
    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', CLOUDINARY_PRESET);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/video/upload`, { method: 'POST', body: formData });
        const data = await res.json();
        if (!data?.secure_url) throw new Error(data?.error?.message || 'Falha no upload');

        $('#tool-link-display').textContent = data.secure_url;
        $('#tool-result-container').hidden = false;
        btn.textContent = '✅ Link gerado!';
        showToast('Mídia convertida em link! 🎬', 'success');
    } catch (err) {
        console.error(err);
        showToast('Erro ao converter mídia: ' + (err?.message || 'tente de novo'), 'error');
        btn.textContent = '📁 Selecionar Arquivo';
    } finally {
        btn.disabled = false;
        setTimeout(() => { btn.innerHTML = '📁 Selecionar Outro Arquivo'; }, 1600);
    }
});
$('#copy-tool-link-btn')?.addEventListener('click', async () => {
    const ok = await clipboardCopy($('#tool-link-display').textContent.trim());
    showToast(ok ? 'Link copiado! 📋' : 'Não consegui copiar.', ok ? 'success' : 'error');
});

/* ================= PESSOAS ================= */
$('#search-btn')?.addEventListener('click', performSearch);
$('#search-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') performSearch(); });

async function performSearch() {
    const term = $('#search-input').value.trim().toLowerCase();
    const resultsDiv = $('#search-results');
    if (!term) { resultsDiv.innerHTML = '<p class="muted">Digite algo para buscar.</p>'; return; }

    resultsDiv.innerHTML = '<p class="muted">Buscando… 🔍</p>';
    try {
        const snap = await getDocs(collection(db, 'users'));
        let html = '';
        let found = 0;
        snap.forEach((d) => {
            const data = d.data();
            const name = data.name || '';
            if (!name.toLowerCase().includes(term)) return;
            found++;
            const avatar = sanitizeUrl(data.avatarUrl || '');
            const initials = escapeHtml(name.slice(0, 2).toUpperCase() || 'U');
            const avatarHtml = `<span class="contact-avatar"><span class="avatar-initials" aria-hidden="true">${initials}</span>${avatar ? `<img src="${escapeHtml(avatar)}" alt="" onerror="this.remove()">` : ''}</span>`;
            html += `<div class="person-item">${avatarHtml}<span class="person-name">${escapeHtml(name)}</span><button class="person-msg-btn" data-dm-uid="${escapeHtml(d.id)}" data-dm-name="${escapeHtml(name)}">✉️ Mensagem</button></div>`;
        });
        resultsDiv.innerHTML = found ? html : '<p class="muted">Ninguém encontrado com esse nome. 🙈</p>';
    } catch (err) {
        resultsDiv.innerHTML = `<p class="muted">Erro na busca: ${escapeHtml(err?.message || 'desconhecido')}</p>`;
    }
}

/* "✉️ Mensagem" direto da busca: abre o Chat privado com a pessoa */
$('#search-results')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dm-uid]');
    if (!btn) return;
    openApp('chat');
    setTimeout(() => window.startPrivateChat(btn.dataset.dmUid, btn.dataset.dmName), 200);
});

/* ================= AVATAR VIA GALERIA ================= */
async function attachGalleryFileToAvatar(file) {
    if (!file) return;
    showToast('Enviando sua foto… ☁️', 'info', 2500);
    try {
        const url = await uploadToImgbb(file);
        const urlInput = $('#set-avatar-url');
        if (urlInput) urlInput.value = url;
        renderAvatar($('#my-avatar-display'), url, currentUserProfile.name || 'Usuário');
        if (currentUser) {
            try { await obvSetDoc(doc(db, 'users', currentUser.uid), { avatarUrl: url }, { merge: true }); currentUserProfile.avatarUrl = url; } catch { /* salva depois pelo botão */ }
        }
        showToast('Foto de perfil atualizada! 📸', 'success');
    } catch (err) { showToast(err?.message || 'Falha ao enviar a foto.', 'error'); }
}
$('#profile-gallery-btn')?.addEventListener('click', () => $('#file-gallery-avatar')?.click());
$('#set-avatar-gallery-btn')?.addEventListener('click', () => $('#file-gallery-avatar')?.click());
$('#file-gallery-avatar')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    attachGalleryFileToAvatar(file);
});

/* ================= AJUSTES: tema, cor, notificações ================= */
$('#dark-mode-toggle')?.addEventListener('change', (e) => {
    const theme = e.target.checked ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('gv_theme', theme); } catch { /* ignora */ }
    $('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1020' : '#e9ebf6');
    if (currentUser) obvSetDoc(doc(db, 'users', currentUser.uid), { theme }, { merge: true }).catch(() => {});
});

const savedColorInit = (() => { try { return localStorage.getItem('gv_primary_color'); } catch { return null; } })();
if (savedColorInit) { const picker = $('#site-color'); if (picker) picker.value = savedColorInit; }

$('#site-color')?.addEventListener('input', (e) => {
    document.documentElement.style.setProperty('--primary-color', e.target.value);
});
$('#site-color')?.addEventListener('change', (e) => {
    try { localStorage.setItem('gv_primary_color', e.target.value); } catch { /* ignora */ }
    if (currentUser) obvSetDoc(doc(db, 'users', currentUser.uid), { primaryColor: e.target.value }, { merge: true }).catch(() => {});
    showToast('Cor principal atualizada! 🎨', 'success');
});

$('#setting-browser-notif')?.addEventListener('change', async (e) => {
    const toggle = e.target;
    if (!('Notification' in window)) { showToast('Este aparelho não suporta notificações do sistema.', 'warn'); toggle.checked = false; return; }
    if (toggle.checked) {
        let permission = Notification.permission;
        if (permission === 'default') permission = await Notification.requestPermission();
        if (permission === 'granted') { try { localStorage.setItem('gv_sys_notif', '1'); } catch { /* ignora */ } showToast('Notificações do sistema ativadas! 🔔', 'success'); }
        else { toggle.checked = false; try { localStorage.setItem('gv_sys_notif', '0'); } catch { /* ignora */ } showToast('Permissão negada. Libere nas configurações do navegador.', 'warn', 5000); }
    } else {
        try { localStorage.setItem('gv_sys_notif', '0'); } catch { /* ignora */ }
        showToast('Notificações do sistema desativadas.', 'info');
    }
});

$('#setting-sound-notif')?.addEventListener('change', (e) => {
    try { localStorage.setItem('gv_sound_notif', e.target.checked ? '1' : '0'); } catch { /* ignora */ }
    if (e.target.checked) playChime();
});

/* ================= AJUSTES: notificações (lista/filtros/limpar) ================= */
$('#notif-markall-btn')?.addEventListener('click', () => { markAllNotificationsRead(); showToast('Tudo marcado como lido ✓', 'success'); });
$('#notif-clear-btn')?.addEventListener('click', async () => {
    const ok = await gvConfirm({ emoji: '🧹', title: 'Limpar histórico?', message: 'Todas as notificações serão apagadas deste aparelho.', okLabel: 'Limpar tudo' });
    if (ok) { clearAllNotifications(); showToast('Histórico de notificações limpo.', 'info'); }
});
$$('.notif-filter').forEach((btn) => btn.addEventListener('click', () => {
    notifFilter = btn.dataset.filter;
    $$('.notif-filter').forEach((b) => b.classList.toggle('active', b === btn));
    renderNotificationsList();
}));
$('#notif-permission-btn')?.addEventListener('click', async () => {
    if (!('Notification' in window)) return;
    const permission = await Notification.requestPermission();
    try { localStorage.setItem('gv_sys_notif', permission === 'granted' ? '1' : '0'); } catch { /* ignora */ }
    updateNotifPermissionButton();
    if (permission === 'granted') showToast('Notificações do sistema ativadas! 🔔', 'success');
});
function updateNotifPermissionButton() {
    const btn = $('#notif-permission-btn');
    if (!btn) return;
    const supported = 'Notification' in window;
    btn.hidden = !supported || Notification.permission !== 'default';
}

/* ================= INSTALAR APP (PWA) ================= */
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const card = $('#install-card');
    if (card) card.hidden = false;
});
$('#install-app-btn')?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    $('#install-card').hidden = true;
    if (outcome === 'accepted') showToast('Good Vibes instalado! Procure o ícone na sua tela inicial 📲', 'success', 5000);
});
window.addEventListener('appinstalled', () => {
    $('#install-card').hidden = true;
    showToast('Aplicativo instalado com sucesso! 🎉', 'success');
});

/* ================= ECONOMIA 🪙 (Loja, Inventário, Refinaria, Construção, Trabalho, Presentes) ================= */
/* Dados em window.GV_ECO (js/economy-data.js). Estado persistido em users/{uid}.
   ⚠️ A economia é autoritativa no cliente (sem servidor): dá pra trapacear
   pelo Console — vale como diversão, não como dinheiro de verdade. */
const ECO = window.GV_ECO;
const KIN = window.GV_KITCHEN;
const OBV = window.GV_OBLIVION || null;   // se o arquivo de dados não carregou, o resto do app segue sem o Relógio
/* ---------- Relógio de Bolso (v11): quem é o portador ----------
   A verdade está no registro de unicidade (oblivion_weapons): holder = uid
   do portador; holder = '' significa "guardado, esperando uma nova forja"
   (acontece quando o portador chega aos 60). */
let obvRegistry;                 // { holder, holderName } | null (não existe) | undefined (ainda não li)
const obvRegistryRef = () => doc(db, 'oblivion_weapons', OBV.WEAPON_ID);
const obvIsHolder = () => !!OBV && !!currentUser && obvRegistry?.holder === currentUser.uid;
/* O estado do Relógio no meu doc (só vale se eu for o portador). */
const oblivionNow = () => (OBV && obvIsHolder() && economyState?.oblivion?.v === OBV.STATE_VERSION && economyState.oblivion.holder === currentUser.uid ? economyState.oblivion : null);
/* ---------- Presilha 🧷 (v11.2): quem está com ela ----------
   O registro de unicidade é oblivion_weapons/arma_presilha: holder = uid de quem está
   com ela; holder = '' significa guardada (quem montar a receita na Mesa fica com ela). */
let clipRegistry;                 // { holder, holderName, createdAt, frags (joias na caixa), slots (a grade), lastTrail } | null (não existe) | undefined (ainda não li)
const clipRegistryRef = () => doc(db, 'oblivion_weapons', OBV.CLIP_ID);
const clipIsHolder = () => !!OBV && !!currentUser && !!clipRegistry && clipRegistry.holder === currentUser.uid;
const clipState = () => (OBV && clipRegistry && typeof clipRegistry === 'object' ? OBV.clipNormalize(clipRegistry) : null);
const clipBornMs = () => { const v = clipRegistry?.createdAt; return (v?.toMillis?.() ?? (typeof v === 'number' ? v : 0)) || 0; };
const STARTER_GOLD = 250;
const COLLECT_CAP_MINUTES = 12 * 60; // renda acumula no máximo 12h
const STAMINA_MAX = 100;
const STAMINA_REGEN_MS = 20 * 1000;   // +1 energia a cada 20s
const GATHER_STAMINA_COST = 20;       // energia por visita de coleta
const FARM_SLOTS_MAX = 24;

let economyState = null;      // { gold, inv, buildings, cosmetics, equipped, lastCollectAt, jobCd, gatherCd }
let economyTicker = null;
let shopPage = 1;             // paginação dos cosméticos (60 por página)
const COSMETICS_PAGE_SIZE = 60;
const giftState = { mode: 'gold' };

const ecoUserRef = () => doc(db, 'users', currentUser.uid);
const fmtGold = (n) => `${Math.floor(Number(n) || 0).toLocaleString('pt-BR')} gold`;
const matQty = (id) => (economyState?.inv?.[id] || 0);
const artifactQty = (id) => (economyState?.artifacts?.[id] || 0);
const outputInfo = (id) => ECO?.MATERIAL_BY_ID?.[id] || ECO?.ARTIFACT_BY_ID?.[id] || ECO?.ARENA_RELIC_BY_ID?.[id] || { id, name: id, emoji: '📦' };
const ARENA_CORE_IDS = { 1: 'core_evo', 2: 'core_primus' };
const isArtifact = (id) => !!(ECO?.ARTIFACT_BY_ID?.[id]);

/* ---------- Livro do Artesão: descoberta de receitas ---------- */
// Migração única: quem já forjava antes do livro existir tem a descoberta
// estimada pelo que tem hoje (artefatos, relíquias, baú). Depois disso,
// só o REGISTRO DE CRAFT abre novas páginas.
function seedKnownRecipesFromState(state) {
    const seeded = new Set();
    const arts = state?.artifacts || {};
    const ownedRelics = new Set(state?.arenaRelics || []);
    const inv = state?.inv || {};
    for (const r of ECO?.RECIPES || []) {
        if (ECO.ARTIFACT_BY_ID?.[r.out] && arts[r.out]) { seeded.add(r.id); continue; }
        if (ECO.ARENA_RELIC_BY_ID?.[r.out] && ownedRelics.has(r.out)) { seeded.add(r.id); continue; }
        if (ECO.MATERIAL_BY_ID?.[r.out] && (Number(inv[r.out]) || 0) > 0) seeded.add(r.id);
    }
    return [...seeded];
}

// Livro do Artesão: marca uma receita como catalogada (dono é o economyState).
function withDiscovery(patch, recipeId) {
    const known = Array.isArray(economyState?.knownRecipes) ? economyState.knownRecipes : [];
    return known.includes(recipeId) ? patch : { ...patch, knownRecipes: [...known, recipeId] };
}

function normalizeEconomy(d = {}) {
    return {
        gold: typeof d.gold === 'number' ? d.gold : STARTER_GOLD,
        inv: d.inv && typeof d.inv === 'object' ? { ...d.inv } : {},
        buildings: d.buildings && typeof d.buildings === 'object' ? { ...d.buildings } : {},
        cosmetics: Array.isArray(d.cosmetics) ? [...d.cosmetics] : [],
        equipped: typeof d.equippedCosmetic === 'string' ? d.equippedCosmetic : null,
        equippedMap: d.equippedCosmetics && typeof d.equippedCosmetics === 'object' ? { ...d.equippedCosmetics } : {},
        lastCollectAt: typeof d.lastCollectAt === 'number' ? d.lastCollectAt : Date.now(),
        jobCd: d.jobCd && typeof d.jobCd === 'object' ? { ...d.jobCd } : {},
        gatherCd: d.gatherCd && typeof d.gatherCd === 'object' ? { ...d.gatherCd } : {},
        creditScore: typeof d.creditScore === 'number' ? d.creditScore : 50,
        stamina: typeof d.stamina === 'number' ? Math.max(0, Math.min(STAMINA_MAX, d.stamina)) : STAMINA_MAX,
        staminaAt: typeof d.staminaAt === 'number' ? d.staminaAt : Date.now(),
        artifacts: d.artifacts && typeof d.artifacts === 'object' ? { ...d.artifacts } : {},
        arenaTree: d.arenaTree && typeof d.arenaTree === 'object' ? { ...d.arenaTree } : {},
        cardFrame: typeof d.cardFrame === 'string' ? d.cardFrame : '',
        arenaDeck: Array.isArray(d.arenaDeck) ? d.arenaDeck.filter((x) => typeof x === 'string') : [],
        arenaUpgrades: d.arenaUpgrades && typeof d.arenaUpgrades === 'object' ? { ...d.arenaUpgrades } : {},
        arenaEvo: d.arenaEvo && typeof d.arenaEvo === 'object' ? { ...d.arenaEvo } : {},
        arenaRelics: Array.isArray(d.arenaRelics) ? d.arenaRelics.filter((x) => typeof x === 'string') : [],
        arenaRelicEquips: d.arenaRelicEquips && typeof d.arenaRelicEquips === 'object' ? { ...d.arenaRelicEquips } : {},
        knownRecipes: Array.isArray(d.knownRecipes) ? d.knownRecipes.filter((x) => typeof x === 'string') : [],
        farm: d.farm && typeof d.farm === 'object' && Array.isArray(d.farm.plots)
            ? {
                unlocked: Math.max(6, Math.min(24, Number(d.farm.unlocked) || 6)),
                plots: Array.from({ length: 24 }, (_, i) => (d.farm.plots[i] && typeof d.farm.plots[i] === 'object' ? { ...d.farm.plots[i] } : null))
            }
            : { unlocked: 6, plots: Array(24).fill(null) },
        food: d.food && typeof d.food === 'object' ? { ...d.food } : {},
        dishes: d.dishes && typeof d.dishes === 'object' ? { ...d.dishes } : {},
        oven: Array.isArray(d.oven) ? d.oven.filter((o) => o && typeof o === 'object' && typeof o.readyAt === 'number').slice(0, 6) : [],
        buffs: Array.isArray(d.buffs) ? d.buffs.filter((b) => b && typeof b === 'object' && Number(b.expiresAt) > Date.now()) : [],
        pauseApplied: typeof d.pauseApplied === 'number' ? d.pauseApplied : 0,   // 5h: início da última pausa já descontada dos tempos
        oblivion: d.oblivion && typeof d.oblivion === 'object' ? d.oblivion : null,   // Relógio de Bolso: estado do portador (idade, energia)
        wateringCan: d.wateringCan && typeof d.wateringCan === 'object'
            ? (() => { const max = Math.max(1, Math.min(99, Number(d.wateringCan.max) || 8)); const w = Number(d.wateringCan.water); return { water: Number.isFinite(w) ? Math.max(0, Math.min(max, w)) : 8, max }; })()
            : { water: 8, max: 8 }
    };
}

/* Energia: regenera com o tempo (+1 a cada 20s). Atualiza só em memória;
   persiste no próximo saveEconomy — Simples e suficiente. */
const staminaCapNow = () => STAMINA_MAX + Math.round(buffValue('stamina_max'));
const regenMsNowInner = () => STAMINA_REGEN_MS / (1 + Math.min(3, buffValue('stamina_regen')));
function regenStamina() {
    if (!economyState) return staminaCapNow();
    const cap = staminaCapNow();
    const regenMs = regenMsNowInner();
    const now = Date.now();
    const elapsed = Math.max(0, now - (economyState.staminaAt || now));
    const gain = Math.floor(elapsed / regenMs);
    if (gain > 0) {
        economyState.stamina = Math.min(cap, (economyState.stamina || 0) + gain);
        economyState.staminaAt = (economyState.staminaAt || now) + gain * regenMs;
        if (economyState.stamina >= cap) economyState.staminaAt = now;
    }
    return economyState.stamina;
}

async function initEconomy() {
    if (!currentUser) return;
    try {
        const snap = await getDoc(ecoUserRef());
        const data = snap.exists() ? snap.data() : {};
        const patch = {};
        if (typeof data.gold !== 'number') patch.gold = STARTER_GOLD;
        if (!data.inv || typeof data.inv !== 'object') patch.inv = {};
        if (!data.buildings || typeof data.buildings !== 'object') patch.buildings = {};
        if (typeof data.lastCollectAt !== 'number') patch.lastCollectAt = Date.now();
        if (!Array.isArray(data.cosmetics)) patch.cosmetics = [];
        if (!data.jobCd || typeof data.jobCd !== 'object') patch.jobCd = {};
        if (!data.gatherCd || typeof data.gatherCd !== 'object') patch.gatherCd = {};
        if (typeof data.creditScore !== 'number') patch.creditScore = 50;
        if (typeof data.stamina !== 'number') patch.stamina = STAMINA_MAX;
        if (typeof data.staminaAt !== 'number') patch.staminaAt = Date.now();
        if (!data.artifacts || typeof data.artifacts !== 'object') patch.artifacts = {};
        if (!data.arenaTree || typeof data.arenaTree !== 'object') patch.arenaTree = {};
        if (typeof data.cardFrame !== 'string') patch.cardFrame = '';
        if (!Array.isArray(data.arenaDeck)) patch.arenaDeck = [];
        if (!data.farm || typeof data.farm !== 'object') patch.farm = { unlocked: 6, plots: Array(24).fill(null) };
        if (!data.food || typeof data.food !== 'object') patch.food = {};
        if (!data.dishes || typeof data.dishes !== 'object') patch.dishes = {};
        if (!Array.isArray(data.oven)) patch.oven = [];
        if (!Array.isArray(data.buffs)) patch.buffs = [];
        if (!data.wateringCan || typeof data.wateringCan !== 'object') patch.wateringCan = { water: 8, max: 8 };
        if (!data.equippedCosmetics || typeof data.equippedCosmetics !== 'object') {
            // Migração: converte o slot único antigo em slots por categoria
            const migrated = {};
            const legacyId = typeof data.equippedCosmetic === 'string' ? data.equippedCosmetic : null;
            const legacyCos = legacyId && window.GV_ECO?.COSMETIC_BY_ID?.[legacyId];
            if (legacyCos) migrated[legacyCos.cat] = legacyCos.id;
            patch.equippedCosmetics = migrated;
        }
        if (Object.keys(patch).length && !obvIsFrozen()) await obvSetDoc(ecoUserRef(), patch, { merge: true });
        economyState = normalizeEconomy({ ...data, ...patch });
        // Livro do Artesão 📖: migração única das páginas já "forjadas"
        if (!Array.isArray(data.knownRecipes) && ECO?.RECIPES) {
            if (!obvIsFrozen()) {   // com o app congelado (5h), a migração fica para o próximo login
                const seeded = seedKnownRecipesFromState(economyState);
                economyState = { ...economyState, knownRecipes: seeded };
                await obvSetDoc(ecoUserRef(), { knownRecipes: seeded }, { merge: true });
            }
        }
    } catch (err) {
        console.warn('Economia indisponível (verifique as regras do Firestore):', err?.message);
        try { const snap = await getDoc(ecoUserRef()); economyState = normalizeEconomy(snap.exists() ? snap.data() : {}); }   // a escrita falhou, mas a leitura pode ter dado certo
        catch { economyState = normalizeEconomy({}); }
    }
    await obvPauseSettle();   // 5h (Pausa): uma pausa que eu não vivi não conta nos meus tempos
    refreshEconomyUI();
    startEconomyTicker();
}

async function saveEconomy(patch) {
    if (!currentUser || !economyState) return;
    if (obvIsFrozen()) return;   // 5h (Pausa): o app está congelado; os tempos são acertados quando a pausa acabar
    economyState = { ...economyState, ...patch };
    try {
        // O inventário é um mapa completo: mesclar suas chaves manteria itens removidos.
        const opts = Object.prototype.hasOwnProperty.call(patch, 'inv')
            ? { mergeFields: Object.keys(patch) } : { merge: true };
        await obvSetDoc(ecoUserRef(), patch, opts);
    } catch (err) {
        console.warn('Falha ao salvar a economia:', err?.message);
        showToast('Não consegui salvar sua economia. Verifique as regras do Firestore.', 'error');
    }
    refreshEconomyUI();
}

/* ---------- util: cosméticos equipados (um slot por categoria) ---------- */
const EQUIP_SLOT_ORDER = ['moldura', 'aura', 'nome', 'titulo', 'emblema', 'fundo', 'efeito', 'capa', 'selo', 'reacao'];
function equippedMapIds() { return economyState?.equippedMap || {}; }
function equippedCosmetics() {
    const out = {};
    if (!ECO) return out;
    const map = equippedMapIds();
    for (const cat of EQUIP_SLOT_ORDER) {
        const id = map[cat];
        const c = id ? ECO.COSMETIC_BY_ID[id] : null;
        if (c) out[cat] = c;
    }
    return out;
}
function equippedCosmetic(cat) {
    if (cat) return equippedCosmetics()[cat] || null;
    const all = equippedCosmetics();
    return EQUIP_SLOT_ORDER.map((k) => all[k]).find(Boolean) || null;
}
const cosSummary = (c) => ({ id: c.id, cat: c.cat, emoji: c.emoji, name: c.name, theme: c.theme, themeName: c.themeName, fx: c.fx, c1: c.c1, c2: c.c2, gem: c.gem, rarity: c.rarity });
const cosWritePrimary = () => { const p = equippedCosmetic(); return p ? cosSummary(p) : null; };
function equippedCosmeticsSummary() {
    const all = equippedCosmetics();
    const out = {};
    for (const [cat, c] of Object.entries(all)) out[cat] = cosSummary(c);
    return Object.keys(out).length ? out : null;
}
/* Mapa de cosméticos de um doc (post/comentário/chat), com fallback p/ formato antigo */
function cosmicMapOf(data) {
    if (data?.authorCosmetics && typeof data.authorCosmetics === 'object') return data.authorCosmetics;
    const legacy = data?.authorCosmetic;
    if (legacy?.cat) return { [legacy.cat]: legacy };
    return {};
}
/* Reação equipada (cosmético de reação ativo) */
function myEquippedCat(cat) {
    return equippedCosmetic(cat);
}
/* Flair no nome do autor (título / emblema) */
function renderAuthorFlair(c) {
    if (!c) return '';
    const name = escapeHtml(c.name || 'Cosmético');
    const c1 = safeCssColor(c.c1), c2 = safeCssColor(c.c2, '#f59e0b');
    if (c.cat === 'titulo') {
        const themeTxt = escapeHtml(c.themeName || c.theme || 'Membro');
        return `<span class="author-title" style="--c1:${c1};--c2:${c2}" title="${name}">${escapeHtml(c.emoji || '')} ${themeTxt}</span>`;
    }
    if (c.cat === 'emblema') {
        return `<span class="author-emblem" style="--c1:${c1};--c2:${c2}" title="${name}">${escapeHtml(c.emoji || '🏅')}</span>`;
    }
    return '';
}
const nameHtmlFor = (name, c) => (c?.cat === 'nome'
    ? `<span class="author-name-grad" style="background-image:linear-gradient(135deg, ${safeCssColor(c.c1)}, ${safeCssColor(c.c2, '#f59e0b')})">${escapeHtml(name)}</span>`
    : escapeHtml(name));
/* Avatar com moldura/aura: um único círculo autocontido (sem :has, sem herdar cascata) */
const cosAvatarHTML = (moldura, aura, innerHTML) => {
    if (!moldura && !aura) return innerHTML;
    const src = moldura || aura;
    src.c1 = safeCssColor(src.c1); src.c2 = safeCssColor(src.c2, '#f59e0b');
    const classes = ['cos-avatar'];
    if (moldura) classes.push('cos-moldura');
    if (aura) classes.push('cos-aura');
    return `<span class="${classes.join(' ')}" style="--c1:${src.c1};--c2:${src.c2}"><span class="cos-avatar-inner">${innerHTML}</span></span>`;
};
const innerAvatarHTML = (url, name) => {
    const safe = sanitizeUrl(url || '');
    const initials = escapeHtml((name || 'GV').trim().substring(0, 2).toUpperCase() || 'GV');
    return `<span class="avatar-initials" aria-hidden="true">${initials}</span>` + (safe ? `<img src="${escapeHtml(safe)}" alt="" onerror="this.remove()">` : '');
};
function authorCosmeticChip(cosmetic) {
    if (!cosmetic?.emoji) return '';
    if (cosmetic.cat === 'emblema' || cosmetic.cat === 'titulo') return renderAuthorFlair(cosmetic);
    // Posts antigos (chip simples) continuam legíveis
    if (!cosmetic.cat) {
        const title = escapeHtml(cosmetic.name || 'Cosmético');
        return `<span class="author-cosmetic" title="${title}">${escapeHtml(cosmetic.emoji)} ${title}</span>`;
    }
    return '';
}

/* ---------- renda passiva ---------- */
function incomeRate() {
    if (!economyState || !ECO) return 0;
    const buildingBoost = 1 + Math.min(1.5, buffValue('construction_income'));
    const fromBuildings = ECO.BUILDINGS.reduce((sum, b) => sum + (economyState.buildings[b.id] || 0) * b.rate, 0) * buildingBoost;
    const fromArtifacts = ECO.ARTIFACTS.reduce((sum, a) => sum + (economyState.artifacts?.[a.id] || 0) * a.passive, 0);
    return fromBuildings + fromArtifacts;
}
function pendingGain() {
    if (!economyState) return 0;
    const minutes = Math.min((Date.now() - (economyState.lastCollectAt || Date.now())) / 60000, COLLECT_CAP_MINUTES);
    return Math.max(0, Math.floor(incomeRate() * minutes));
}

/* ---------- RENDERERS ---------- */
function renderEcoBalances() {
    if (!ECO) return;
    const gold = fmtGold(economyState?.gold);
    ['shop-gold', 'inv-gold', 'construction-gold', 'work-gold', 'arena-gold'].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = gold; });
    const rate = document.getElementById('shop-rate');
    if (rate) rate.textContent = incomeRate() ? `+${incomeRate()} gold/min de renda` : 'Construa para ter renda passiva';
}

function cosmeticCardHTML(c, owned) {
    const isEquipped = economyState?.equippedMap?.[c.cat] === c.id;
    const price = c.price;
    const priceHtml = c.price.toLocaleString('pt-BR');
    let btn;
    if (isEquipped) btn = '<button class="cosmetic-buy equipped" disabled>⭐ Equipado</button>';
    else if (owned) btn = `<button class="cosmetic-buy owned" data-equip-cosmetic="${c.id}">✅ No seu baú</button>`;
    else btn = `<button class="cosmetic-buy" data-buy-cosmetic="${c.id}">🪙 ${priceHtml}</button>`;
    return `<div class="cosmetic-card" title="${escapeHtml(c.name)} — ${escapeHtml(c.rarityName)}">
        <span class="cosmetic-emoji">${c.catEmoji}${c.emoji}</span>
        <span class="cosmetic-name">${escapeHtml(c.name)}</span>
        <span class="rarity-chip rarity-${safeCssSlug(c.rarity)}">${c.gem} ${escapeHtml(c.rarityName)}</span>
        <span class="cosmetic-effect">${escapeHtml(c.effect || '')}</span>
        ${owned ? '' : `<span class="cosmetic-price">🪙 ${priceHtml}</span>`}
        ${btn}
    </div>`;
}

function filteredCosmetics() {
    const q = ($('#shop-search')?.value || '').trim().toLowerCase();
    const cat = $('#shop-cat')?.value || '';
    const rar = $('#shop-rarity')?.value || '';
    return ECO.COSMETICS.filter((c) =>
        (!cat || c.cat === cat) && (!rar || c.rarity === rar) && (!q || c.name.toLowerCase().includes(q))
    );
}

function renderCosmeticShop() {
    const grid = $('#cosmetic-grid');
    if (!grid || !ECO) return;
    const ownedSet = new Set(economyState?.cosmetics || []);
    const filtered = filteredCosmetics();
    const shown = filtered.slice(0, shopPage * COSMETICS_PAGE_SIZE);
    const countEl = $('#shop-cosmetic-count');
    if (countEl) countEl.textContent = `${filtered.length.toLocaleString('pt-BR')} cosméticos · você possui ${ownedSet.size.toLocaleString('pt-BR')}`;
    grid.innerHTML = shown.map((c) => cosmeticCardHTML(c, ownedSet.has(c.id))).join('') || '<p class="inv-empty">Nada por aqui… tente outra busca 🔍</p>';
    const more = $('#shop-load-more');
    if (more) {
        more.hidden = shown.length >= filtered.length;
        more.textContent = `Carregar mais (${(filtered.length - shown.length).toLocaleString('pt-BR')} restantes)`;
    }
}

function renderInventory() {
    if (!ECO) return;
    const gold = fmtGold(economyState?.gold);
    const invGold = $('#inv-gold'); if (invGold) invGold.textContent = gold;
    const equippedAll = equippedCosmetics();
    const eq = $('#equipped-card');
    if (eq) {
        const entries = Object.values(equippedAll);
        eq.innerHTML = entries.length
            ? entries.map((c) => {
                const catMeta = ECO.COSMETIC_CATEGORIES.find((k) => k.id === c.cat);
                return `<button class="eq-slot" data-equip-cosmetic="${escapeHtml(c.id)}" title="Tocar para remover o slot de ${escapeHtml(catMeta?.word || c.cat)}"><span class="eco-equipped-emoji">${c.catEmoji}${c.emoji}</span><span class="eco-equipped-info"><small>${escapeHtml(catMeta?.word || c.cat)} · <i>${escapeHtml(c.rarityName)}</i></small><strong>${escapeHtml(c.name)}</strong><small class="eco-effect-line"><span class="eco-swatch" style="background:linear-gradient(135deg, ${safeCssColor(c.c1)}, ${safeCssColor(c.c2, '#f59e0b')})"></span>${escapeHtml(c.effect || '')}</small></span><span class="eq-remove">✕</span></button>`;
            }).join('')
            : `<span class="eco-equipped-emoji">🫥</span><span class="eco-equipped-info"><small>Nenhum cosmético equipado</small><strong>Toque nos cosméticos do seu baú para equipar — cada um muda seu visual pra valer ✨</strong></span>`;
    }

    const grid = $('#inventory-grid');
    const ownedEntries = ECO.ALL_MATERIALS.filter((m) => matQty(m.id) > 0);
    const materialTypes = ECO.ALL_MATERIALS.filter((m) => !m.weapon).length;   // a Arma do Oblívio não entra na contagem de materiais
    if (grid) {
        grid.innerHTML = ownedEntries.length
            ? ownedEntries.map((m) => `<div class="inv-cell${m.weapon ? ' inv-weapon' : ''}" title="${escapeHtml(m.name)}${m.weapon ? (m.id === OBV?.CLIP_ID ? ' — Arma do Oblívio: item único, abre o app Presilha' : ' — Arma do Oblívio: item único, abre o app Relógio') : ''}"><span class="inv-emoji">${m.emoji}</span><span class="inv-name">${escapeHtml(m.name)}</span><span class="inv-qty">${m.weapon ? 'único' : `×${matQty(m.id)}`}</span></div>`).join('')
            : '<p class="inv-empty">Nada no baú ainda. Visite o Trabalho 💼 pra começar a juntar!</p>';
        const count = $('#inv-mat-count'); if (count) count.textContent = `${ownedEntries.filter((m) => !m.weapon).length}/${materialTypes} tipos`;
    }

    const ownedBox = $('#owned-cosmetics');
    if (ownedBox) {
        const ownedSet = new Set(economyState?.cosmetics || []);
        const ownedItems = ECO.COSMETICS.filter((c) => ownedSet.has(c.id));
        ownedBox.innerHTML = ownedItems.length
            ? ownedItems.map((c) => cosmeticCardHTML(c, true)).join('')
            : '<p class="inv-empty">Você ainda não tem cosméticos. A Loja 🪙 te espera — tem 1.000 opções!</p>';
        const count = $('#inv-cos-count'); if (count) count.textContent = `${ownedItems.length}/1.000`;
    }
}

/* ============ MESA DE TRABALHO 🛠️ (craft 3x3 com formato, estilo Minecraft) ============ */
let craftGrid = Array(9).fill(null);   // ids de materiais posicionados (reserva lógica, não sai do baú até craftar)
let craftSelected = null;              // material escolhido por toque (fluxo tap-to-place)

const craftGridReservations = () => {
    const used = {};
    for (const id of craftGrid) if (id) used[id] = (used[id] || 0) + 1;
    return used;
};

function matchCraftRecipe(grid) {
    if (!ECO) return null;
    for (const r of ECO.RECIPES) {
        if (!r.shape || !r.key) continue;
        const rows = r.shape.length, cols = Math.max(...r.shape.map((row) => row.length));
        for (let dy = 0; dy <= 3 - rows; dy++) {
            for (let dx = 0; dx <= 3 - cols; dx++) {
                const expected = new Array(9).fill(null);
                for (let ry = 0; ry < rows; ry++) {
                    for (let cx = 0; cx < cols; cx++) {
                        const ch = r.shape[ry][cx] || '.';
                        if (ch !== '.') expected[(dy + ry) * 3 + (dx + cx)] = r.key[ch] || null;
                    }
                }
                let ok = true;
                for (let i = 0; i < 9; i++) { if ((grid[i] || null) !== expected[i]) { ok = false; break; } }
                if (ok) return r;
            }
        }
    }
    return null;
}

function renderCraftArea() {
    const tray = $('#craft-tray');
    const gridEl = $('#craft-grid');
    if (!ECO || !economyState || !gridEl) return;

    // Grade 3x3
    const used = craftGridReservations();
    gridEl.innerHTML = craftGrid.map((id, i) => {
        if (!id) return `<button class="craft-cell" data-craft-cell="${i}" aria-label="Célula ${i + 1} vazia"></button>`;
        const m = ECO.MATERIAL_BY_ID[id];
        return `<button class="craft-cell filled" data-craft-cell="${i}" aria-label="Célula ${i + 1}: ${escapeHtml(m?.name || id)} — toque para devolver">${m?.emoji || '📦'}</button>`;
    }).join('');

    // Bandeja com o que o jogador tem (menos o que está na grade)
    const owned = ECO.ALL_MATERIALS
        .map((m) => ({ m, qty: (economyState.inv[m.id] || 0) - (used[m.id] || 0) }))
        .filter((x) => x.qty > 0);
    if (tray) {
        tray.innerHTML = owned.length
            ? owned.map(({ m, qty }) => `<button class="craft-tray-item${craftSelected === m.id ? ' selected' : ''}" data-craft-mat="${escapeHtml(m.id)}" aria-pressed="${craftSelected === m.id}" aria-label="${escapeHtml(m.name)}, ${qty} no baú"><span class="tray-emoji">${m.emoji}</span><span class="tray-qty">×${qty}</span><span class="tray-name">${escapeHtml(m.name)}</span></button>`).join('')
            : '<p class="craft-tray-empty">Baú vazio por aqui — trabalhe 💼 e colete 🌿 pra conseguir materiais!</p>';
    }

    // Resultado
    // Segredos da Arena ⚔️ (relíquias e núcleos forjáveis na bancada)
    const secrets = $('#arena-craft-secrets');
    if (secrets && ECO?.ARENA_RELICS) {
        const ownedRelics = new Set(economyState.arenaRelics || []);
        const invNow = economyState.inv || {};
        const items = [
            ...ECO.ARENA_RELICS.map((r) => ({ emoji: r.emoji, name: r.name, hint: r.hint, status: ownedRelics.has(r.id) ? `<span class="artifact-passive">✓ Forjada</span>` : '<span class="artifact-passive">🔒 ???</span>', owned: ownedRelics.has(r.id) })),
            ...(ECO.ARENA_MATERIALS || []).map((m) => ({ emoji: m.emoji, name: m.name, hint: m.hint, status: (Number(invNow[m.id]) || 0) > 0 ? `<span class="artifact-passive">×${invNow[m.id]} no Baú</span>` : '<span class="artifact-passive">🔒 ???</span>', owned: (Number(invNow[m.id]) || 0) > 0 }))
        ];
        secrets.innerHTML = items.map((a) => a.owned
            ? `<div class="artifact-card"><span class="artifact-emoji">${a.emoji}</span><span class="artifact-info"><span class="artifact-name">${escapeHtml(a.name)}</span><span class="artifact-hint">${escapeHtml(a.hint)}</span></span>${a.status}</div>`
            : `<div class="artifact-card locked"><span class="artifact-emoji">🕳️</span><span class="artifact-info"><span class="artifact-name">???</span><span class="artifact-hint">${escapeHtml(a.hint)}</span></span>${a.status}</div>`
        ).join('');
    }

    const match = matchCraftRecipe(craftGrid);
    const resultEl = $('#craft-result');
    const resultName = $('#craft-result-name');
    const craftBtn = $('#craft-do-btn');
    if (resultEl && resultName && craftBtn) {
        if (match) {
            const out = outputInfo(match.out);
            const artifact = ECO.ARTIFACT_BY_ID?.[match.out];
            resultEl.innerHTML = `${out?.emoji || '📦'}${match.qty > 1 ? `<span class="cell-qty">×${match.qty}</span>` : ''}`;
            resultEl.classList.add('ready');
            const clipOut = !!OBV && match.out === OBV.CLIP_ID;
            const clipWhy = clipOut ? clipCraftBlock() : '';
            resultName.textContent = artifact ? `${out?.name} · +${artifact.passive} gold/min 🧿`
                : clipOut ? `${out?.name || match.out} — existe uma só no mundo${clipWhy ? `: ${clipWhy}` : ''}`
                : `${out?.name || match.out} (×${match.qty})`;
            craftBtn.disabled = !!clipWhy;
        } else {
            resultEl.innerHTML = '<span class="craft-result-empty">?</span>';
            resultEl.classList.remove('ready');
            resultName.textContent = craftGrid.some(Boolean) ? 'formato sem receita…' : 'sem receita';
            craftBtn.disabled = true;
        }
    }
}

function placeCraftMaterial(id, cellIndex) {
    if (!ECO || !economyState) return;
    if (!ECO.MATERIAL_BY_ID[id]) return;
    const cell = Number(cellIndex);
    if (!(cell >= 0 && cell < 9)) return;
    const used = craftGridReservations();
    const already = craftGrid[cell] === id;
    const reserved = (used[id] || 0) - (already ? 1 : 0);
    const available = (economyState.inv[id] || 0) - reserved;
    if (available < 1) { showToast('Você não tem esse material sobrando 👀', 'warn'); return; }
    craftGrid[cell] = id;
    renderCraftArea();
}

function clearCraftGrid() {
    craftGrid = Array(9).fill(null);
    craftSelected = null;
    renderCraftArea();
}

async function craftNow() {
    if (!ECO || !economyState) return;
    const match = matchCraftRecipe(craftGrid);
    if (!match) { showToast('Esse formato não bate com nenhuma receita 🤔', 'warn'); return; }
    const relicOut = ECO.ARENA_RELIC_BY_ID?.[match.out];
    if (relicOut && (economyState.arenaRelics || []).includes(relicOut.id)) {
        showToast(`Você já tem a ${relicOut.name} ${relicOut.emoji} — essa forja não dá nada novo.`, 'info');
        return;
    }
    const clipOut = !!OBV && match.out === OBV.CLIP_ID;   // Presilha: item único, quem manda é o registro
    if (clipOut) {
        const why = clipCraftBlock();
        if (why) { showToast(`Não dá: ${why}.`, 'warn'); return; }
    }
    const noConsume = !clipOut && Math.random() < buffValue('craft_refund');
    const doubleYield = !clipOut && Math.random() < buffValue('craft_double');
    const inv = { ...economyState.inv };
    if (!noConsume) {
        for (const id of craftGrid) {
            if (!id) continue;
            inv[id] = (inv[id] || 0) - 1;
            if (inv[id] <= 0) delete inv[id];
        }
    }
    const artifact = ECO.ARTIFACT_BY_ID?.[match.out];
    // 📖 Olhar de Águia: forjar pode catalogar uma receita extra do Livro do Artesão
    if (Math.random() < buffValue('book_luck') && Array.isArray(economyState?.knownRecipes)) {
        const knownSet = new Set(economyState.knownRecipes);
        const unknown = (ECO.RECIPES || []).filter((r) => r.id !== match.id && !knownSet.has(r.id));
        if (unknown.length) {
            const pick = unknown[Math.floor(Math.random() * unknown.length)];
            const bookPatch = { knownRecipes: [...economyState.knownRecipes, pick.id] };
            economyState = { ...economyState, ...bookPatch };
            await obvSetDoc(ecoUserRef(), bookPatch, { merge: true });
            const outName = (outputInfo(pick.out)?.name) || pick.out;
            showToast(`📖 Olhar de Águia: “${outName}” catalogada no Livro do Artesão!`, 'success', 4500);
        }
    }
    craftGrid = Array(9).fill(null);
    craftSelected = null;
    if (relicOut) {
        const arenaRelics = [...(economyState.arenaRelics || []), relicOut.id];
        addLedger('craft', `Relíquia forjada: ${relicOut.name}`, 0);
        await saveEconomy(withDiscovery({ inv, arenaRelics }, match.id));
        renderArenaRelicShop();
        if (arenaCardTreeOpenId) renderCardTreeModal();
        vibrate([12, 60, 12, 60, 18]);
        showToast(`⚒️ ${relicOut.emoji} ${relicOut.name} forjada na bancada! Equipe na Árvore da carta.`, 'success', 4500);
        return;
    }
    if (artifact) {
        const artifacts = { ...(economyState.artifacts || {}) };
        artifacts[artifact.id] = (artifacts[artifact.id] || 0) + 1;
        addLedger('craft', `Artefato ativado: ${artifact.name} (+${artifact.passive} gold/min)`, 0);
        await saveEconomy(withDiscovery({ inv, artifacts }, match.id));
        vibrate([12, 60, 12, 60, 18]);
        showToast(`🧿 ${artifact.emoji} ${artifact.name} ativado! +${artifact.passive} gold/min para sempre`, 'success', 4500);
        return;
    }
    if (clipOut) {
        const before = { ...economyState.inv };
        await saveEconomy(withDiscovery({ inv }, match.id));   // os materiais saem do baú...
        const claim = await clipClaim();                       // ...e só então ela é criada
        if (!claim) {   // alguém chegou primeiro, ou as regras não deixam: os materiais voltam
            await saveEconomy({ inv: before });
            showToast('Não consegui criar a Presilha: ou outra pessoa acabou de ficar com ela, ou as regras novas (v6.9.0) ainda não foram publicadas no Console. Os materiais voltaram para o baú.', 'error', 8000);
            renderCraftArea();
            return;
        }
        addLedger('craft', claim.created ? 'Presilha criada na Mesa de Trabalho' : 'Presilha assumida na Mesa de Trabalho', 0);
        vibrate([12, 60, 12, 60, 18]);
        showToast(claim.created ? '🧷 Presilha criada! O app Presilha apareceu na tela inicial.' : '🧷 A Presilha estava guardada — agora está com você.', 'success', 6000);
        await clipOnRegistry();
        if (claim.created) await clipBirthTrails();
        return;
    }
    const craftedQty = match.qty * (doubleYield ? 2 : 1);
    inv[match.out] = (inv[match.out] || 0) + craftedQty;
    addLedger('craft', `Craft: ${outputInfo(match.out)?.name || match.out} ×${craftedQty}`, 0);
    await saveEconomy(withDiscovery({ inv }, match.id));
    vibrate([12, 40, 12, 40, 18]);
    const out = outputInfo(match.out);
    showToast(`⚒️ ${out?.emoji || ''} ${out?.name || match.out} ×${craftedQty} craftado!${doubleYield ? ' (Dose Dupla!)' : ''}${noConsume ? ' (Materiais preservados!)' : ''}`, 'success', 4000);
}

/* ================= LIVRO DO ARTESÃO 📖 =================
   Catálogo visual de TODAS as receitas da Mesa de Trabalho.
   Página "aberta" só para o que o jogador já forjou — o formato
   inteiro (grade 3x3 + materiais) aparece então. O que ainda não
   foi forjado fica como dica/??? — o espírito de descoberta mora aqui. */
const CORE_IDS = ARENA_CORE_IDS ? [ARENA_CORE_IDS[1], ARENA_CORE_IDS[2]] : ['core_evo', 'core_primus'];

function knownRecipeSet() {
    return new Set(Array.isArray(economyState?.knownRecipes) ? economyState.knownRecipes : []);
}

function recipeInputsHTML(r) {
    const counts = {};
    for (const row of r.shape) {
        for (const ch of row) {
            if (ch === '.' || ch === ' ') continue;
            const id = r.key[ch];
            counts[id] = (counts[id] || 0) + 1;
        }
    }
    return Object.entries(counts).map(([id, qty]) => {
        const m = ECO.MATERIAL_BY_ID?.[id];
        return `<span class="recipe-input" title="${escapeHtml(m?.name || id)}">${m?.emoji || '📦'} ${escapeHtml(m?.name || id)} <b>×${qty}</b></span>`;
    }).join('');
}

function recipeGridMiniHTML(r) {
    const rows = r.shape.length;
    const cols = Math.max(...r.shape.map((row) => row.length));
    const oy = Math.floor((3 - rows) / 2), ox = Math.floor((3 - cols) / 2);
    const cells = [];
    for (let gy = 0; gy < 3; gy++) {
        for (let gx = 0; gx < 3; gx++) {
            const ry = gy - oy, cx = gx - ox;
            const ch = (ry >= 0 && ry < rows && cx >= 0 && cx < cols) ? (r.shape[ry][cx] || '.') : '.';
            const id = ch !== '.' ? r.key[ch] : null;
            const m = id ? ECO.MATERIAL_BY_ID?.[id] : null;
            cells.push(m
                ? `<span class="recipe-cell filled" title="${escapeHtml(m.name)}">${m.emoji}</span>`
                : '<span class="recipe-cell"></span>');
        }
    }
    return `<div class="recipe-grid-mini" role="img" aria-label="Formato da receita">${cells.join('')}</div>`;
}

function recipeCardHTML(r, kind, isKnown) {
    const out = outputInfo(r.out);
    if (!isKnown) {
        const locked = (kind === 'relic' || kind === 'artifact' || kind === 'core');
        const hintSource = kind === 'relic' ? ECO.ARENA_RELIC_BY_ID?.[r.out]
            : kind === 'artifact' ? ECO.ARTIFACT_BY_ID?.[r.out]
            : ECO.MATERIAL_BY_ID?.[r.out] || null;   // a Presilha tem dica; os outros materiais não
        const hint = hintSource?.hint;
        const title = locked ? '???' : `${out?.emoji || ''} ${escapeHtml(out?.name || r.out)}`;
        const icon = locked ? '🕳️' : (out?.emoji || '📦');
        return `<div class="recipe-card locked"><span class="recipe-emoji">${icon}</span><div class="recipe-info"><span class="recipe-name">${title}</span><span class="recipe-hint">${hint ? escapeHtml(hint) : 'Forje esta receita na Mesa de Trabalho 🛠️'}</span></div><span class="recipe-state">🔒 não catalogada</span></div>`;
    }
    const meta = kind === 'artifact'
        ? `+${ECO.ARTIFACT_BY_ID?.[r.out]?.passive || 0} gold/min`
        : kind === 'relic' ? 'equipa na Árvore da carta'
        : kind === 'core' ? 'moeda de Evolução ✦' : (r.out === OBV?.CLIP_ID ? 'existe uma só no mundo' : `rende ×${r.qty}`);
    return `<div class="recipe-card known"><span class="recipe-emoji">${out?.emoji || '📦'}</span><div class="recipe-info"><span class="recipe-name">${escapeHtml(out?.name || r.out)}</span><span class="recipe-hint">${escapeHtml(meta)}</span><div class="recipe-inputs">${recipeInputsHTML(r)}</div></div><div class="recipe-side">${recipeGridMiniHTML(r)}<span class="recipe-state ok">✓ catalogada</span></div></div>`;
}

function renderRecipeBook() {
    const wrap = $('#recipes-book');
    if (!wrap || !ECO) return;
    const known = knownRecipeSet();
    const groups = [
        { kind: 'relic', title: '⚔️ Relíquias da Arena', blurb: 'forjadas na bancada — ou compradas na loja, se você for ansioso', items: ECO.RECIPES.filter((r) => ECO.ARENA_RELIC_BY_ID?.[r.out]) },
        { kind: 'core', title: '✦ Núcleos de Evolução', blurb: 'pagam a Evolução da carta sem gastar gold', items: ECO.RECIPES.filter((r) => CORE_IDS.includes(r.out)) },
        { kind: 'artifact', title: '🧿 Artefatos', blurb: 'renda pequena, para sempre', items: ECO.RECIPES.filter((r) => ECO.ARTIFACT_BY_ID?.[r.out]) },
        { kind: 'refinery', title: '🛠️ Refinaria & Bancada', blurb: 'os serviços de sempre da bancada', items: ECO.RECIPES.filter((r) => !ECO.ARTIFACT_BY_ID?.[r.out] && !ECO.ARENA_RELIC_BY_ID?.[r.out] && !CORE_IDS.includes(r.out)) },
    ];
    let total = 0, found = 0;
    const sections = groups.map((g) => {
        total += g.items.length;
        const got = g.items.filter((r) => known.has(r.id)).length;
        found += got;
        return `<section class="recipe-section"><div class="recipe-section-head"><h3 class="eco-h3">${g.title} <span class="eco-h3-count">${got}/${g.items.length} catalogadas</span></h3><p class="card-sub recipe-section-blurb">${escapeHtml(g.blurb)}</p></div><div class="recipe-cards">${g.items.map((r) => recipeCardHTML(r, g.kind, known.has(r.id))).join('')}</div></section>`;
    }).join('');
    wrap.innerHTML = sections;
    const pct = total ? Math.round((found / total) * 100) : 0;
    const fill = $('#recipes-progress-fill'); if (fill) fill.style.width = `${pct}%`;
    const txt = $('#recipes-progress-text'); if (txt) txt.textContent = `${found} de ${total} receitas catalogadas`;
}

/* Drag & drop por pointer events (funciona no celular) + fallback de toque */
let craftDrag = null;       // { id, startX, startY, ghost, moved }
function craftPointerDown(e) {
    const item = e.target.closest?.('[data-craft-mat]');
    if (!item) return;
    const id = item.dataset.craftMat;
    craftDrag = { id, startX: e.clientX, startY: e.clientY, ghost: null, moved: false };
    const move = (ev) => {
        if (!craftDrag) return;
        const dx = ev.clientX - craftDrag.startX, dy = ev.clientY - craftDrag.startY;
        if (!craftDrag.moved && Math.hypot(dx, dy) > 9) {
            craftDrag.moved = true;
            const ghost = document.createElement('div');
            ghost.className = 'craft-ghost';
            ghost.textContent = ECO?.MATERIAL_BY_ID?.[id]?.emoji || '📦';
            document.body.appendChild(ghost);
            craftDrag.ghost = ghost;
        }
        if (craftDrag.ghost) {
            craftDrag.ghost.style.left = `${ev.clientX}px`;
            craftDrag.ghost.style.top = `${ev.clientY}px`;
            const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-craft-cell]');
            document.querySelectorAll('.craft-cell.drop-target').forEach((c) => c.classList.toggle('drop-target', c === under));
        }
    };
    const up = (ev) => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (!craftDrag) return;
        const wasDrag = craftDrag.moved;
        craftDrag.ghost?.remove();
        document.querySelectorAll('.craft-cell.drop-target').forEach((c) => c.classList.remove('drop-target'));
        const id = craftDrag.id;
        craftDrag = null;
        if (!wasDrag) {
            // Toque simples: alterna a seleção para tap-to-place
            craftSelected = craftSelected === id ? null : id;
            renderCraftArea();
            return;
        }
        const cellEl = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-craft-cell]');
        if (cellEl) placeCraftMaterial(id, Number(cellEl.dataset.craftCell));
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
}

function craftCellClick(e) {
    const cell = e.target.closest?.('[data-craft-cell]');
    if (!cell) return;
    const i = Number(cell.dataset.craftCell);
    if (craftSelected) { placeCraftMaterial(craftSelected, i); return; }
    if (craftGrid[i]) { craftGrid[i] = null; renderCraftArea(); }
}

function renderConstruction() {
    const list = $('#construction-list');
    if (!list || !economyState || !ECO) return;
    const income = $('#construction-income');
    if (income) income.textContent = `${incomeRate()} gold/min · acumulado: ${fmtGold(pendingGain())}`;
    const collectBtn = $('#collect-btn');
    if (collectBtn) collectBtn.disabled = pendingGain() <= 0;
    list.innerHTML = ECO.BUILDINGS.map((b) => {
        const owned = economyState.buildings[b.id] || 0;
        const costChips = Object.entries(b.costMats).map(([id, qty]) => {
            const m = ECO.MATERIAL_BY_ID[id];
            const have = matQty(id);
            const ok = have >= qty;
            return `<span class="mat-chip ${ok ? 'mat-ok' : 'mat-missing'}">${m?.emoji || ''} ${have}/${qty}</span>`;
        }).join('');
        const canBuild = economyState.gold >= b.costGold && Object.entries(b.costMats).every(([id, qty]) => matQty(id) >= qty);
        return `<div class="building-card"><span class="building-emoji">${b.emoji}</span><span class="building-info"><span class="building-name">${escapeHtml(b.name)}${owned ? ` <span class="building-owned">×${owned}</span>` : ''}</span><span class="building-desc">${escapeHtml(b.desc)}</span><span class="building-cost"><span class="mat-chip ${economyState.gold >= b.costGold ? 'mat-ok' : 'mat-missing'}">🪙 ${b.costGold.toLocaleString('pt-BR')}</span>${costChips}</span></span><button class="building-build" data-build="${b.id}" ${canBuild ? '' : 'disabled'}>Construir</button></div>`;
    }).join('');

    // Artefatos 🧿 — renda pequena e para sempre, conquistados por descoberta
    const artifactList = $('#artifact-list');
    if (artifactList) {
        const arts = economyState.artifacts || {};
        artifactList.innerHTML = ECO.ARTIFACTS.map((a) => {
            const owned = arts[a.id] || 0;
            if (!owned) {
                return `<div class="artifact-card locked"><span class="artifact-emoji">🕳️</span><span class="artifact-info"><span class="artifact-name">??? </span><span class="artifact-hint">${escapeHtml(a.hint)}</span></span><span class="artifact-passive">+${a.passive}/min</span></div>`;
            }
            return `<div class="artifact-card">${owned > 1 ? `<span class="artifact-owned">×${owned}</span>` : ''}<span class="artifact-emoji">${a.emoji}</span><span class="artifact-info"><span class="artifact-name">${escapeHtml(a.name)}</span><span class="artifact-hint">${escapeHtml(a.desc)}</span></span><span class="artifact-passive">+${a.passive * owned}/min</span></div>`;
        }).join('');
    }
}

function formatCountdown(ms) {
    const total = Math.ceil(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m > 0 ? `⏳ ${m}:${String(s).padStart(2, '0')}` : `⏳ 0:${String(s).padStart(2, '0')}`;
}

function renderWork() {
    const jobList = $('#job-list');
    if (jobList && economyState && ECO) {
        const now = Date.now();
        jobList.innerHTML = ECO.JOBS.map((j) => {
            const readyAt = Number(economyState.jobCd[j.id] || 0);
            const remaining = Math.max(0, readyAt - now);
            const bonusParts = [];
            if (j.bonus) bonusParts.push(`${ECO.MATERIAL_BY_ID[j.bonus.id]?.emoji || ''} ${ECO.MATERIAL_BY_ID[j.bonus.id]?.name || ''} ${Math.round(j.bonus.chance * 100)}%`);
            if (j.bonus2) bonusParts.push(`${ECO.MATERIAL_BY_ID[j.bonus2.id]?.emoji || ''} ${ECO.MATERIAL_BY_ID[j.bonus2.id]?.name || ''} ${Math.round(j.bonus2.chance * 100)}%`);
            const bonusTxt = bonusParts.length ? ` · bônus: ${bonusParts.join(' + ')}` : '';
            return `<div class="job-card"><span class="job-emoji">${j.emoji}</span><span class="job-info"><span class="job-name">${escapeHtml(j.name)}</span><span class="job-pay">🪙 ${j.goldMin}–${j.goldMax}${bonusTxt}</span><span class="job-desc">${escapeHtml(j.desc)} · recarrega em ${j.cdMinutes}min</span></span><button class="job-btn" data-job="${j.id}" ${remaining > 0 ? 'disabled' : ''}>${remaining > 0 ? formatCountdown(remaining) : 'Trabalhar 💪'}</button></div>`;
        }).join('');
    }
    const gatherCostView = Math.max(5, GATHER_STAMINA_COST - Math.round(buffValue('gather_stamina')));
    const stamina = regenStamina();
    const countEl = $('#stamina-count'); if (countEl) countEl.textContent = `${Math.floor(stamina)}/${staminaCap()}`;
    const fillEl = $('#stamina-fill'); if (fillEl) fillEl.style.width = `${Math.min(100, (stamina / staminaCap()) * 100)}%`;
    const gatherList = $('#gather-list');
    if (gatherList && economyState && ECO) {
        const now = Date.now();
        gatherList.innerHTML = ECO.GATHER_LOCATIONS.map((loc) => {
            const readyAt = Number(economyState.gatherCd[loc.id] || 0);
            const remaining = Math.max(0, readyAt - now);
            const cdMin = Math.round((loc.cdSeconds || 120) / 60);
            const dropsTxt = loc.drops.slice(0, 4).map(([id]) => ECO.MATERIAL_BY_ID[id]?.emoji || '').join(' ') + '…';
            const power = Number(loc.power) || 1;
            const difficulty = power >= 0.95 ? '🟢 fácil' : power >= 0.8 ? '🟡 médio' : '🔴 difícil';
            const noStamina = stamina < gatherCostView;
            const disabled = remaining > 0 || noStamina;
            const label = remaining > 0 ? formatCountdown(remaining) : (noStamina ? '⚡ sem energia' : 'Coletar ⛏️');
            return `<div class="gather-card"><span class="gather-emoji">${loc.emoji}</span><span class="gather-info"><span class="gather-name">${escapeHtml(loc.name)}</span><span class="gather-desc">${dropsTxt} ${cdMin}min de descanso</span><span class="gather-meta">⚡ ${gatherCostView} por visita · dificuldade ${difficulty}</span></span><button class="gather-btn" data-gather="${loc.id}" ${disabled ? 'disabled' : ''}>${label}</button></div>`;
        }).join('');
    }
}

function renderProfileCosmetics() {
    const capaSlot = equippedCosmetic('capa');
    const fundo = equippedCosmetic('fundo');
    // Capa do perfil (cosmético de capa, ou o fundo como reserva)
    const cover = $('#profile-cover');
    if (cover) {
        const capa = capaSlot || fundo || null;
        if (capa) {
            cover.hidden = false;
            cover.style.background = `linear-gradient(120deg, ${capa.c1}, ${capa.c2})`;
            cover.innerHTML = `<span class="profile-cover-emoji">${capa.emoji}</span><span class="profile-cover-theme">${escapeHtml(capa.themeName || '')} · ${escapeHtml(capa.rarityName || '')}</span>`;
        } else {
            cover.hidden = true;
            cover.removeAttribute('style');
            cover.innerHTML = '';
        }
    }
    // Fundo do tema tinge o card do perfil
    const pCard = document.querySelector('#app-profile .profile-card');
    if (pCard) {
        if (fundo) {
            pCard.classList.add('profile-fundo');
            pCard.style.setProperty('--f1', fundo.c1);
            pCard.style.setProperty('--f2', fundo.c2);
        } else {
            pCard.classList.remove('profile-fundo');
            pCard.style.removeProperty('--f1');
            pCard.style.removeProperty('--f2');
        }
    }
    // Moldura/Aura no próprio avatar do perfil (mesmo wrapper do feed)
    applyAvatarCosmetics($('#my-avatar-display'));
}

function refreshEconomyUI() {
    if (!economyState || !ECO) return;
    renderEcoBalances();
    renderProfileCosmetics();
    renderCosmeticShop();
    renderCardCosmeticShop();
    renderInventory();
    renderCraftArea();
    renderConstruction();
    renderWork();
    renderFarm();
    renderKitchen();
    const book = $('#recipes-book');
    if (book && book.childElementCount) renderRecipeBook();
}

function startEconomyTicker() {
    stopEconomyTicker();
    economyTicker = setInterval(() => {
        if (!currentUser || !economyState || obvIsFrozen()) return;
        renderEcoBalances();
        const income = $('#construction-income');
        if (income) income.textContent = `${incomeRate()} gold/min · acumulado: ${fmtGold(pendingGain())}`;
        const collectBtn = $('#collect-btn');
        if (collectBtn) collectBtn.disabled = pendingGain() <= 0;
        renderWork();
        renderFarm();
        if (economyState && (economyState.oven || []).some((o) => o.readyAt <= Date.now())) { void ovenCollect(true, true).then(() => renderOvenPane()); } else { renderOvenPane(); }
        renderBuffsPane();
    }, 1000);
}
function stopEconomyTicker() { if (economyTicker) { clearInterval(economyTicker); economyTicker = null; } }

/* ---------- AÇÕES ---------- */
async function buyCosmetic(id) {
    const c = ECO.COSMETIC_BY_ID[id];
    if (!c || !economyState) return;
    if (economyState.cosmetics.includes(id)) { showToast('Você já tem esse cosmético ✨', 'info'); return; }
    const price = Math.max(1, Math.floor(c.price * (1 - Math.min(0.5, buffValue('shop_discount')))));
    if (economyState.gold < price) { showToast(`Falta gold! São ${fmtGold(price)} 🪙`, 'warn'); return; }
    addLedger('compra', `Cosmético: ${c.name}`, -price);
    await saveEconomy({ gold: economyState.gold - price, cosmetics: [...economyState.cosmetics, id] });
    vibrate([12, 40, 12]);
    showToast(`${c.emoji} ${c.name} virou seu! ✨`, 'success', 3500);
}
async function equipCosmetic(id) {
    if (!economyState || !ECO) return;
    const c = ECO.COSMETIC_BY_ID[id];
    if (!c || !economyState.cosmetics.includes(id)) return;
    const map = { ...equippedMapIds() };
    if (map[c.cat] === id) delete map[c.cat];
    else map[c.cat] = id;
    economyState = { ...economyState, equippedMap: map };
    await saveEconomy({ equippedCosmetics: map });
    const catMeta = ECO.COSMETIC_CATEGORIES.find((k) => k.id === c.cat);
    const slot = catMeta?.word?.toLowerCase() || c.cat;
    showToast(map[c.cat] ? `${c.emoji} Equipado em “${slot}”! Vai aparecer no feed ⭐` : `Cosmético guardado de volta.`, 'info');
}
async function buildStructure(id) {
    const b = ECO.BUILDINGS.find((x) => x.id === id);
    if (!b || !economyState) return;
    const buildCost = Math.max(1, Math.floor(b.costGold * (1 - Math.min(0.5, buffValue('build_discount')))));
    if (economyState.gold < buildCost) { showToast(`Faltam ${fmtGold(buildCost - economyState.gold)} 🪙`, 'warn'); return; }
    const ok = Object.entries(b.costMats).every(([mid, qty]) => matQty(mid) >= qty);
    if (!ok) { showToast('Faltam materiais para construir 👀', 'warn'); return; }
    const inv = { ...economyState.inv };
    for (const [mid, qty] of Object.entries(b.costMats)) {
        inv[mid] = (inv[mid] || 0) - qty;
        if (inv[mid] <= 0) delete inv[mid];
    }
    const buildings = { ...economyState.buildings, [id]: (economyState.buildings[id] || 0) + 1 };
    addLedger('obra', `Construção: ${b.name}`, -buildCost);
    await saveEconomy({ gold: economyState.gold - buildCost, inv, buildings });
    vibrate([12, 40, 12, 40, 12]);
    showToast(`🏗️ ${b.name} construída! +${b.rate} gold/min`, 'success', 4000);
}
async function collectIncome(silent = false) {
    if (!economyState) return;
    const gross = pendingGain();
    if (gross <= 0) { if (!silent) showToast('Nada para coletar ainda — deixa a renda trabalhar 🏦', 'info'); return; }
    const gain = await collectGain(gross, 'Renda das construções');
    addLedger('renda', 'Renda das construções', gain);
    await saveEconomy({ gold: economyState.gold + gain, lastCollectAt: Date.now() });
    if (!silent) {   // 9h: a máquina faz o mesmo, sem aviso na tela
        vibrate([10, 30, 10]);
        showToast(`🏦 +${fmtGold(gain)} de renda!`, 'success', 3500);
    }
}
async function doJob(id, silent = false) {
    const job = ECO.JOBS.find((j) => j.id === id);
    if (!job || !economyState) return;
    if ((economyState.jobCd[id] || 0) > Date.now()) return;
    let payGross = Math.floor((job.goldMin + Math.random() * (job.goldMax - job.goldMin + 1)) * (1 + (buffValue('work_pay'))));
    const doubled = Math.random() < buffValue('work_double');
    if (doubled) payGross *= 2;
    const pay = await collectGain(payGross, job.name);
    addLedger('trabalho', `Trabalho: ${job.name}`, pay);
    const jobCd = { ...economyState.jobCd, [id]: Date.now() + job.cdMinutes * 60000 * (1 - Math.min(0.75, buffValue('work_cd'))) };
    const patch = { gold: economyState.gold + pay, jobCd };
    let bonusTxt = '';
    const bonusLuck = buffValue('work_bonus');
    if (job.bonus && Math.random() < Math.min(0.95, job.bonus.chance + bonusLuck)) {
        const inv = { ...economyState.inv };
        inv[job.bonus.id] = (inv[job.bonus.id] || 0) + job.bonus.qty;
        patch.inv = inv;
        bonusTxt = ` + ${ECO.MATERIAL_BY_ID[job.bonus.id]?.emoji || ''}×${job.bonus.qty}`;
    }
    if (job.bonus2 && Math.random() < Math.min(0.95, job.bonus2.chance + bonusLuck)) {
        const inv = { ...(patch.inv || economyState.inv) };
        inv[job.bonus2.id] = (inv[job.bonus2.id] || 0) + job.bonus2.qty;
        patch.inv = inv;
        bonusTxt += ` + ${ECO.MATERIAL_BY_ID[job.bonus2.id]?.emoji || ''}×${job.bonus2.qty}`;
    }
    const w = refillWateringCan(2);   // 🚰 trabalho repõe o regador (+2)
    patch.wateringCan = w.wateringCan;
    await saveEconomy(patch);
    if (!silent) {   // 9h: a máquina faz o mesmo, sem aviso na tela
        vibrate([10, 30, 10]);
        showToast(`💼 ${job.name}: +${fmtGold(pay)}${doubled ? ' (Dobrou!)' : ''}${bonusTxt}${w.added > 0 ? ` · 💧+${w.added}` : ' · 💧 cheio'}`, 'success', 3500);
    }
}
/* ============ MINIGAME DE COLETA ⛏️ (toque rápido / força de braço) ============ */
const MASH_DURATION_MS = 5000;
const MASH_TIERS = [55, 35, 18];   // 3, 2, 1 materiais (antes do power do local)
const mashGame = { loc: null, taps: 0, started: false, endsAt: 0, raf: 0, over: false };

const gatherWeightRoll = (loc) => {
    const luck = buffValue('gather_luck');
    const effWeight = (w) => (luck > 0 && Number(w) <= 5 ? Number(w) * luck : Number(w));   // faro raro destaca os achados difíceis
    const totalWeight = loc.drops.reduce((sum, d) => sum + effWeight(d[1]), 0);
    let roll = Math.random() * totalWeight;
    for (const [mid, weight] of loc.drops) { roll -= effWeight(weight); if (roll <= 0) return mid; }
    return loc.drops[0][0];
};
const mashEffective = () => mashGame.taps * (Number(mashGame.loc?.power) || 1);

function mashRender() {
    const eff = mashEffective();
    const tapsEl = $('#mash-taps'); if (tapsEl) tapsEl.textContent = String(mashGame.taps);
    const fill = $('#mash-fill'); if (fill) fill.style.width = `${Math.min(100, (eff / MASH_TIERS[0]) * 100)}%`;
}

function mashTick() {
    if (!mashGame.loc || mashGame.over) return;
    const left = Math.max(0, mashGame.endsAt - Date.now());
    const timer = $('#mash-timer'); if (timer) timer.textContent = `${(left / 1000).toFixed(1)}s`;
    if (left <= 0) { void finishMashGame(); return; }
    mashGame.raf = requestAnimationFrame(mashTick);
}

function startGatherGame(id) {
    const loc = ECO?.GATHER_LOCATIONS.find((l) => l.id === id);
    if (!loc || !economyState) return;
    const readyAt = Number(economyState.gatherCd[id] || 0);
    if (readyAt > Date.now()) { showToast('Esse local ainda está descansando 😌', 'info'); return; }
    const gatherCost = Math.max(5, GATHER_STAMINA_COST - Math.round(buffValue('gather_stamina')));
    const stamina = regenStamina();
    if (stamina < gatherCost) { showToast(`Energia insuficiente ⚡ — recarrega com o tempo (faltam ~${Math.ceil((gatherCost - stamina) * STAMINA_REGEN_MS / 60000)}min)`, 'warn'); return; }
    mashGame.loc = loc;
    mashGame.taps = 0;
    mashGame.started = false;
    mashGame.over = false;
    cancelAnimationFrame(mashGame.raf);
    const setText = (sel, txt) => { const el = $(sel); if (el) el.textContent = txt; };
    setText('#gather-game-emoji', loc.emoji);
    setText('#gather-game-title', loc.name);
    setText('#gather-game-sub', `Toque no botão o MÁXIMO que puder em ${MASH_DURATION_MS / 1000} segundos!`);
    setText('#mash-btn-emoji', loc.emoji);
    setText('#mash-timer', `${(MASH_DURATION_MS / 1000).toFixed(1)}s`);
    setText('#mash-taps', '0');
    const fill = $('#mash-fill'); if (fill) fill.style.width = '0%';
    const feedback = $('#gather-feedback'); if (feedback) { feedback.textContent = 'Toque para começar! 💪'; feedback.className = 'gather-feedback'; }
    const mashBtn = $('#mash-btn'); if (mashBtn) { mashBtn.hidden = false; mashBtn.disabled = false; }
    $('#gather-done-btn').hidden = true;
    openModal('gather-game-modal');
}

function mashTap() {
    if (!mashGame.loc || mashGame.over) return;
    if (!mashGame.started) {
        mashGame.started = true;
        mashGame.endsAt = Date.now() + MASH_DURATION_MS;
        const feedback = $('#gather-feedback'); if (feedback) { feedback.textContent = ''; feedback.className = 'gather-feedback'; }
        cancelAnimationFrame(mashGame.raf);
        mashGame.raf = requestAnimationFrame(mashTick);
    }
    mashGame.taps += 1;
    vibrate(4);
    mashRender();
}

async function finishMashGame() {
    if (mashGame.over) return;
    mashGame.over = true;
    cancelAnimationFrame(mashGame.raf);
    const loc = mashGame.loc;
    if (!loc || !economyState) return;
    const eff = mashEffective();
    const bonusRolls = Math.round(buffValue('gather_rolls'));
    const rolls = (eff >= MASH_TIERS[0] ? 3 : eff >= MASH_TIERS[1] ? 2 : eff >= MASH_TIERS[2] ? 1 : 0) + bonusRolls;
    const picks = {};
    for (let i = 0; i < rolls; i++) {
        const mid = gatherWeightRoll(loc);
        picks[mid] = (picks[mid] || 0) + 1;
    }
    const inv = { ...economyState.inv };
    const summary = Object.entries(picks).map(([mid, qty]) => {
        inv[mid] = (inv[mid] || 0) + qty;
        const m = ECO.MATERIAL_BY_ID[mid];
        return `${m?.emoji || ''}${qty} ${m?.name || mid}`;
    }).join('  ');
    const staminaNow = regenStamina();
    const gatherCd = { ...economyState.gatherCd, [loc.id]: Date.now() + (loc.cdSeconds || 120) * 1000 * (1 - Math.min(0.75, buffValue('gather_speed'))) };
    const wRiverside = loc.id === 'rio_praia' ? refillWateringCan(3) : null;   // 🚰 Rio & Praia enche a lata
    const gatherCost = Math.max(5, GATHER_STAMINA_COST - Math.round(buffValue('gather_stamina')));
    const patchSave = { inv, gatherCd, stamina: Math.max(0, staminaNow - gatherCost), staminaAt: Date.now() };
    if (wRiverside) patchSave.wateringCan = wRiverside.wateringCan;
    await saveEconomy(patchSave);
    const timer = $('#mash-timer'); if (timer) timer.textContent = '0.0s';
    const feedback = $('#gather-feedback');
    $('#gather-game-sub').textContent = summary ? `Você coletou: ${summary}` : 'Dessa vez não veio nada. Da próxima sai! 😤';
    if (feedback) { feedback.textContent = `${summary ? `Coleta concluída com ${mashGame.taps} toques! 🎒` : `Só ${mashGame.taps} toques… o braço tremeu? 🍃`}${wRiverside && wRiverside.added > 0 ? ` · 💧+${wRiverside.added} no regador` : ''}`; feedback.className = `gather-feedback ${summary ? 'good' : 'miss'}`; }
    const mashBtn = $('#mash-btn'); if (mashBtn) mashBtn.hidden = true;
    $('#gather-done-btn').hidden = false;
}

function closeGatherGame(cancelled) {
    cancelAnimationFrame(mashGame.raf);
    if (cancelled && mashGame.loc && !mashGame.over) showToast('Coleta cancelada — energia intacta ⚡', 'info');
    mashGame.loc = null;
    mashGame.over = false;
    closeModal('gather-game-modal');
    renderWork();
}

/* ============================================================
   REGADOR 🚰 — limite + recarga FORA da fazenda (trabalho/coleta)
   ============================================================ */
const WATERING_CAN_MAX = 8;
function wateringCanOf() {
    const w = economyState?.wateringCan;
    if (w && typeof w === 'object') {
        const max = Math.max(1, Math.min(99, Number(w.max) || WATERING_CAN_MAX));
        const n = Number(w.water);
        return { water: Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : WATERING_CAN_MAX, max };
    }
    return { water: WATERING_CAN_MAX, max: WATERING_CAN_MAX };
}
/* Repõe água (retorna o patch pronto p/ saveEconomy + quanto entrou) */
function refillWateringCan(n) {
    const cur = wateringCanOf();
    const water = Math.min(cur.max, cur.water + (Number(n) || 0));
    return { wateringCan: { water, max: cur.max }, added: water - cur.water };
}
/* Consome 1 água; retorna o novo estado ou null se vazio */
function useWateringCan() {
    const cur = wateringCanOf();
    if (cur.water <= 0) return null;
    return { water: cur.water - 1, max: cur.max };
}

/* ============================================================
   FAZENDA 🌱 & COZINHA 🍳 (v6.0.0) — cultivo, forno, pratos, buffs
   ============================================================ */
const FARM_SLOTS = 24;
const farmGrowMsNow = (crop) => Math.max(5000, (Number(crop?.growSec) || 60) * 1000 * (1 - Math.min(0.6, buffValue('farm_grow'))));
const farmQualityBump = (q) => (Math.random() < buffValue('farm_quality') ? Math.min(3, q + 1) : q);
const FARM_BASE_UNLOCK = 6;
const FARM_MAX_WATER = 4;
const FARM_PLOT_YIELD = (quality) => 2 + quality;   // ⭐→3 · ⭐⭐→4 · ⭐⭐⭐→5
const OVEN_BASE_MS = { 1: 30 * 1000, 2: 90 * 1000, 3: 180 * 1000 };
const OVEN_MAX_SLOTS = 6;
const farmUnlockCost = (unlocked) => Math.round(150 * Math.pow(1.8, Math.max(0, unlocked - FARM_BASE_UNLOCK)));

/* ---------- chaves compostas de qualidade (tomate@2) ---------- */
const foodKeyOf = (id, q) => `${id}@${Math.max(1, Math.min(3, q || 1))}`;
const parseFoodKey = (k) => { const i = String(k).lastIndexOf('@'); const id = i > 0 ? k.slice(0, i) : k; return { id, q: Math.max(1, Math.min(3, Number(k.slice(i + 1)) || 1)) }; };
const foodCount = (id, q) => (economyState?.food?.[foodKeyOf(id, q)] || 0);
const foodCountAll = (id) => foodCount(id, 1) + foodCount(id, 2) + foodCount(id, 3);
const dishCount = (dishId, q) => (economyState?.dishes?.[foodKeyOf(dishId, q)] || 0);
const starStr = (q) => '⭐'.repeat(q);
const farmStateOf = () => {
    const f = economyState?.farm;
    if (f && Array.isArray(f.plots)) {
        return { unlocked: Math.max(FARM_BASE_UNLOCK, Math.min(FARM_SLOTS, Number(f.unlocked) || FARM_BASE_UNLOCK)), plots: Array.from({ length: FARM_SLOTS }, (_, i) => (f.plots[i] && typeof f.plots[i] === 'object' ? f.plots[i] : null)) };
    }
    return { unlocked: FARM_BASE_UNLOCK, plots: Array(FARM_SLOTS).fill(null) };
};
let farmSelectedCrop = 'tomate';

/* ---------- Fornalha: fila + carvão ---------- */
async function ovenCollect(all = false, silent = false) {
    if (!economyState) return 0;
    const now = Date.now();
    const oven = economyState.oven || [];
    const ready = oven.filter((o) => o.readyAt <= now);
    if (!ready.length) return 0;
    const dishes = { ...(economyState.dishes || {}) };
    const toasts = [];
    for (const o of ready) {
        const k = foodKeyOf(o.dishId, o.quality);
        const crit = Math.random() < buffValue('kitchen_crit');
        dishes[k] = (dishes[k] || 0) + 1 + (crit ? 1 : 0);
        const d = KIN?.KITCHEN_DISH_BY_ID?.[o.dishId];
        if (d) toasts.push(`${d.emoji} ${d.name} ${starStr(o.quality)}${crit ? ' ×2!' : ''}`);
    }
    await saveEconomy({ dishes, oven: oven.filter((o) => o.readyAt > now) });
    if (!silent) showToast(`🍽️ Saiu do forno: ${toasts.slice(0, 3).join(' · ')}${toasts.length > 3 ? ` +${toasts.length - 3}` : ''}`, 'success', 4500);
    return ready.length;
}

/* ---------- Efeitos de comida (buffs) ---------- */
/* v7.1.0 — tetos: o efeito nunca passa do teto do stat, nem somando pratos */
const effectCapOf = (effectId) => Number(KIN?.EFFECT_CAPS?.[effectId]?.cap) || 0;
const buffSum = (effectId) => (economyState?.buffs || []).filter((b) => b.effectId === effectId && b.expiresAt > Date.now()).reduce((sum, b) => sum + (Number(b.value) || 0), 0);
const buffValue = (effectId) => { const sum = buffSum(effectId); const cap = effectCapOf(effectId); return cap > 0 ? Math.min(cap, sum) : sum; };
const buffAtCap = (effectId) => { const cap = effectCapOf(effectId); return cap > 0 && buffSum(effectId) >= cap - 1e-9; };
const activeBuffs = () => (economyState?.buffs || []).filter((b) => b.expiresAt > Date.now()).sort((a, b) => a.expiresAt - b.expiresAt);
const pruneBuffs = (list) => (Array.isArray(list) ? list : []).filter((b) => b && Number(b.expiresAt) > Date.now());
const staminaCap = () => STAMINA_MAX + Math.round(buffValue('stamina_max'));
const regenMsNow = regenMsNowInner;   // v7.1.0: mesma conta do regenStamina (antes: /2 fixo)

async function eatDish(dishId, quality, silent = false) {
    const dish = KIN?.KITCHEN_DISH_BY_ID?.[dishId];
    if (!dish || !economyState) return;
    quality = Math.max(1, Math.min(3, Number(quality) || 1));
    const k = foodKeyOf(dishId, quality);
    if ((economyState.dishes?.[k] || 0) <= 0) return;
    const eff = KIN.effectForDish(dish, quality);
    const alreadyAtCap = eff.durMin > 0 && buffAtCap(eff.effectId);   // v7.1.0: já no teto → só estende o tempo
    const dishes = { ...(economyState.dishes || {}) };
    dishes[k] -= 1;
    if (dishes[k] <= 0) delete dishes[k];
    const patch = { dishes };
    if (eff.durMin > 0) {
        patch.buffs = pruneBuffs([...(economyState.buffs || []), { effectId: eff.effectId, name: eff.name, emoji: eff.emoji, desc: eff.desc, value: eff.value, quality, expiresAt: Date.now() + eff.durMin * 60000 }]);
    }
    if (eff.effectId === 'farm_water') {
        patch.wateringCan = refillWateringCan(eff.value).wateringCan;
    }
    if (eff.effectId === 'stamina_refill') {
        const now = Date.now();
        const elapsed = Math.max(0, now - (economyState.staminaAt || now));
        const gain = Math.floor(elapsed / regenMsNow());
        const current = Math.min(staminaCap(), (economyState.stamina || 0) + gain);
        patch.stamina = Math.min(staminaCap(), current + eff.value);
        patch.staminaAt = now;
    }
    await saveEconomy(patch);
    if (!silent) {   // 9h: a máquina faz o mesmo, sem aviso na tela
        vibrate([8, 30, 8]);
        showToast(`${eff.emoji} ${dish.name} ${starStr(quality)} — ${eff.desc}${eff.durMin ? ` por ${eff.durMin}min` : ''}${alreadyAtCap ? ' · já no teto: só estende o tempo' : ''}!`, 'success', 4500);
    }
}

/* ---------- Render: Fazenda ---------- */
function renderFarm() {
    const grid = $('#farm-plots');
    if (!grid || !economyState || !KIN) return;
    const goldEl = $('#farm-gold'); if (goldEl) goldEl.textContent = fmtGold(economyState.gold);
    const can = wateringCanOf();
    const wCount = $('#watering-count'); if (wCount) wCount.textContent = `${can.water}/${can.max}`;
    const wFill = $('#watering-fill'); if (wFill) wFill.style.width = `${(can.water / can.max) * 100}%`;
    const wCard = $('#watering-card'); if (wCard) wCard.classList.toggle('watering-empty', can.water <= 0);
    const f = farmStateOf();
    const now = Date.now();
    grid.innerHTML = f.plots.map((p, i) => {
        if (i >= f.unlocked) {
            return `<div class="farm-plot locked"><div class="farm-plot-emoji">🔒</div><div class="farm-plot-name">Canteiro ${i + 1}</div></div>`;
        }
        if (!p || !KIN.FARM_CROP_BY_ID[p.crop]) {
            const sel = KIN.FARM_CROP_BY_ID[farmSelectedCrop];
            return `<div class="farm-plot"><div class="farm-plot-emoji">🟫</div><div class="farm-plot-name">Vazio</div><button class="farm-plant-btn" data-farm-plant="${i}">Plantar ${sel ? sel.emoji : '🌱'}</button></div>`;
        }
        const c = KIN.FARM_CROP_BY_ID[p.crop];
        const total = farmGrowMsNow(c);
        const done = Math.min(1, (now - (p.plantedAt || now)) / total);
        const ready = done >= 1;
        const water = Math.min(FARM_MAX_WATER, Number(p.water) || 0);
        const drops = water ? '💧'.repeat(water) : '<span class="farm-plot-stage">sem rega = ⭐</span>';
        const stage = ready ? 'Pronto para colher!' : (done < 0.34 ? 'Brotando…' : done < 0.7 ? 'Crescendo…' : 'Quase lá…');
        const timeTxt = ready ? '' : formatCountdown((p.plantedAt || now) + total - now);
        const emoji = ready ? c.emoji : (done < 0.34 ? '🌱' : done < 0.7 ? '🌿' : c.emoji);
        return `<div class="farm-plot${ready ? ' ready' : ''}">
            <div class="farm-plot-emoji">${emoji}</div>
            <div class="farm-plot-name">${escapeHtml(c.name)}</div>
            <div class="farm-plot-stage">${ready ? stage : `${stage} ${timeTxt}`}</div>
            <div class="farm-plot-water">${drops}</div>
            <div class="farm-progress"><div class="farm-progress-fill" style="width:${Math.round(done * 100)}%"></div></div>
            ${ready
                ? `<button class="farm-harvest-btn" data-farm-harvest="${i}">Colher 🧺</button>`
                : `<button class="farm-water-btn" data-farm-water="${i}" ${(water >= FARM_MAX_WATER || can.water <= 0) ? 'disabled' : ''} title="${can.water <= 0 ? 'Regador vazio — trabalhe ou colete no Rio & Praia' : ''}">Regar 💧 ${water}/${FARM_MAX_WATER}</button>`}
        </div>`;
    }).join('');
    const cost = Math.max(1, Math.floor(farmUnlockCost(f.unlocked) * (1 - Math.min(0.5, buffValue('farm_cost')))));
    const btn = $('#farm-expand-btn');
    if (btn) {
        const capped = f.unlocked >= FARM_SLOTS;
        btn.disabled = capped;
        btn.innerHTML = capped ? '🌟 Horta completa! (24 canteiros)' : `🔓 Abrir novo canteiro (${cost} 🪙)`;
    }
    const tray = $('#farm-crop-tray');
    if (tray) {
        tray.innerHTML = KIN.FARM_CROPS.map((c) => `<button class="farm-crop${farmSelectedCrop === c.id ? ' selected' : ''}" data-farm-crop="${c.id}"><span class="farm-crop-emoji">${c.emoji}</span><span class="farm-crop-name">${escapeHtml(c.name)}</span><span class="farm-crop-time">⏱ ${c.growSec < 120 ? `${c.growSec}s` : `${Math.round(c.growSec / 60)}min`}</span></button>`).join('');
    }
}

async function farmPlant(idx) {
    if (!economyState || !KIN) return;
    const f = farmStateOf();
    if (idx < 0 || idx >= f.unlocked || f.plots[idx]) return;
    if (!KIN.FARM_CROP_BY_ID[farmSelectedCrop]) return;
    f.plots[idx] = { crop: farmSelectedCrop, plantedAt: Date.now(), water: 0 };
    await saveEconomy({ farm: f });
    vibrate(6);
}
async function farmWater(idx) {
    if (!economyState) return;
    const f = farmStateOf();
    const p = f.plots[idx];
    if (!p) return;
    const crop = KIN?.FARM_CROP_BY_ID?.[p.crop];
    if (!crop) return;
    if (Date.now() >= p.plantedAt + farmGrowMsNow(crop)) { showToast('Já está no ponto — colha! 🧺', 'info'); return; }
    const w = Math.min(FARM_MAX_WATER, (Number(p.water) || 0) + 1);
    if (w === p.water) return;
    const can = useWateringCan();
    if (!can) { showToast('🚰 Regador vazio! Reponha com Trabalho (+2💧) ou Coleta no Rio & Praia (+3💧)', 'warn', 4500); return; }
    f.plots[idx] = { ...p, water: w };
    await saveEconomy({ farm: f, wateringCan: can });
    vibrate(4);
}
async function farmHarvest(idx) {
    if (!economyState || !KIN) return;
    const f = farmStateOf();
    const p = f.plots[idx];
    if (!p) return;
    const crop = KIN.FARM_CROP_BY_ID[p.crop];
    if (!crop || Date.now() < p.plantedAt + farmGrowMsNow(crop)) return;
    const quality = farmQualityBump(KIN.farmQualityFor(Number(p.water) || 0));
    const qty = FARM_PLOT_YIELD(quality) + Math.round(buffValue('farm_yield'));
    const food = { ...(economyState.food || {}) };
    const k = foodKeyOf(p.crop, quality);
    food[k] = (food[k] || 0) + qty;
    f.plots[idx] = null;
    await saveEconomy({ farm: f, food });
    vibrate([10, 40, 10]);
    showToast(`🧺 ${qty}× ${crop.name} ${starStr(quality)}!`, 'success', 3500);
}
async function farmHarvestAll(silent = false) {
    if (!economyState || !KIN) return;
    const f = farmStateOf();
    const now = Date.now();
    let any = false;
    const food = { ...(economyState.food || {}) };
    const lines = [];
    f.plots = f.plots.map((p) => {
        if (!p) return p;
        const crop = KIN.FARM_CROP_BY_ID[p.crop];
        if (!crop || now < p.plantedAt + farmGrowMsNow(crop)) return p;
        any = true;
        const quality = farmQualityBump(KIN.farmQualityFor(Number(p.water) || 0));
        const qty = FARM_PLOT_YIELD(quality) + Math.round(buffValue('farm_yield'));
        const k = foodKeyOf(p.crop, quality);
        food[k] = (food[k] || 0) + qty;
        lines.push(`${crop.emoji}×${qty} ${starStr(quality)}`);
        return null;
    });
    if (!any) { if (!silent) showToast('Nada maduro ainda — deixa a horta trabalhar 🌱', 'info'); return; }
    await saveEconomy({ farm: f, food });
    if (!silent) {   // 9h: a máquina faz o mesmo, sem aviso na tela
        vibrate([10, 30, 10, 30, 10]);
        showToast(`🧺 Colheita: ${lines.slice(0, 4).join(' · ')}${lines.length > 4 ? '…' : ''}`, 'success', 4000);
    }
}
async function farmExpand() {
    if (!economyState) return;
    const f = farmStateOf();
    if (f.unlocked >= FARM_SLOTS) return;
    const cost = Math.max(1, Math.floor(farmUnlockCost(f.unlocked) * (1 - Math.min(0.5, buffValue('farm_cost')))));
    if (economyState.gold < cost) { showToast(`Faltam ${fmtGold(cost - economyState.gold)} 🪙 pro próximo canteiro`, 'warn'); return; }
    f.unlocked = f.unlocked + 1;
    await saveEconomy({ gold: economyState.gold - cost, farm: f });
    addLedger('fazenda', 'Novo canteiro na Fazenda', -cost);
    vibrate([12, 40, 12]);
    showToast(`🔓 Canteiro ${f.unlocked} aberto!`, 'success', 3500);
}

/* ---------- Render: Cozinha (bancada, fornalha, receitas, despensa, ativos) ---------- */
let kitchenBench = [];   // pilhas { key, id, q, qty } — 1 pilha por qualidade
const benchCounts = () => {
    const placed = {};
    for (const s of kitchenBench) placed[s.id] = (placed[s.id] || 0) + s.qty;
    return placed;
};
const foodEntries = () => Object.entries(economyState?.food || {})
    .map(([k, qty]) => ({ ...parseFoodKey(k), key: k, qty: Number(qty) || 0 }))
    .filter((e) => e.qty > 0)
    .sort((a, b) => (ECO?.MATERIAL_BY_ID?.[a.id]?.name || a.id).localeCompare(ECO?.MATERIAL_BY_ID?.[b.id]?.name || b.id) || a.q - b.q);
const dishEntries = () => Object.entries(economyState?.dishes || {})
    .map(([k, qty]) => ({ ...parseFoodKey(k), key: k, qty: Number(qty) || 0 }))
    .filter((e) => e.qty > 0)
    .sort((a, b) => {
        const da = KIN?.KITCHEN_DISH_BY_ID?.[a.id]; const db = KIN?.KITCHEN_DISH_BY_ID?.[b.id];
        return (db?.tier || 0) - (da?.tier || 0) || (da?.name || '').localeCompare(db?.name || '');
    });
const canCookDish = (dish) => {
    if (!dish) return { ok: false, missing: '?' };
    const missing = [];
    for (const ing of dish.ingredients) {
        const have = foodCountAll(ing.id);
        if (have < ing.qty) missing.push(`${ECO?.MATERIAL_BY_ID?.[ing.id]?.emoji || ''}${(ing.qty - have)} ${ECO?.MATERIAL_BY_ID?.[ing.id]?.name || ing.id}`);
    }
    return { ok: missing.length === 0, missing: missing.join(', ') };
};
function benchMatches() {
    if (!KIN) return [];
    const placed = benchCounts();
    if (!Object.keys(placed).length) return [];
    const out = [];
    for (const dish of KIN.KITCHEN_DISHES) {
        const req = {};
        for (const ing of dish.ingredients) req[ing.id] = (req[ing.id] || 0) + ing.qty;
        const keys = new Set([...Object.keys(placed), ...Object.keys(req)]);
        let ok = true;
        for (const k of keys) { if ((placed[k] || 0) !== (req[k] || 0)) { ok = false; break; } }
        if (ok) out.push(dish);
    }
    return out.sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name));
}
let kitchenPickedDish = null;

/* Adiciona 1 unidade à pilha da grade (respeitando a despensa real) */
function benchAdd(key) {
    if (!economyState) return;
    const e = parseFoodKey(key);
    const avail = foodCount(e.id, e.q);
    if (avail < 1) { showToast('Acabou esse ingrediente na despensa 🧺', 'warn'); return; }
    const stack = kitchenBench.find((st) => st.key === key);
    if (stack) {
        if (stack.qty >= Math.min(avail, 20)) { showToast('Esse é todo o seu estoque 😄', 'info'); return; }
        stack.qty += 1;
    } else {
        if (kitchenBench.length >= 9) { showToast('Grade cheia! (9 pilhas diferentes)', 'warn'); return; }
        kitchenBench.push({ key, id: e.id, q: e.q, qty: 1 });
    }
    renderKitchen();
}

function renderKitchen() {
    if (!economyState || !KIN) return;
    /* --- bancada --- */
    const grid = $('#kitchen-craft-grid');
    if (grid) {
        const cells = kitchenBench.slice(0, 9);
        grid.innerHTML = Array.from({ length: 9 }, (_, i) => {
            const s = cells[i];
            if (!s) return `<div class="craft-cell empty" data-kitchen-cell="${i}" aria-label="Célula vazia"></div>`;
            const m = ECO?.MATERIAL_BY_ID?.[s.id];
            return `<button class="craft-cell filled" data-kitchen-cell="${i}" aria-label="Remover um ${m?.name || s.id}"><span class="craft-cell-emoji">${m?.emoji || '❓'}</span>${s.qty > 1 ? `<span class="craft-cell-qty">${s.qty}</span>` : ''}<span class="kitchen-q">${'★'.repeat(s.q)}</span></button>`;
        }).join('');
    }
    const matches = benchMatches();
    if (kitchenPickedDish && !matches.some((d) => d.id === kitchenPickedDish)) kitchenPickedDish = null;
    if (!kitchenPickedDish && matches.length) kitchenPickedDish = matches[0].id;
    const picked = matches.find((d) => d.id === kitchenPickedDish) || null;
    const resultEl = $('#kitchen-result');
    const resultName = $('#kitchen-result-name');
    const resultEff = $('#kitchen-result-effect');
    if (resultEl) resultEl.innerHTML = picked ? `<span class="craft-result-emoji">${picked.emoji}</span>` : '<span class="craft-result-empty">?</span>';
    if (resultName) resultName.textContent = picked ? `${picked.name} ${KIN.TIER_LABEL[picked.tier] ? '' : ''}`.trim() : (matches.length ? `${matches.length} receitas fecham!` : 'sem receita');
    if (resultEff) resultEff.textContent = picked ? `${KIN.TIER_LABEL[picked.tier]} · ${KIN.PREP_METHODS[picked.prep].emoji} ${KIN.PREP_METHODS[picked.prep].name}` : '';
    const cookBtn = $('#kitchen-cook-btn');
    if (cookBtn) cookBtn.disabled = !picked;
    const matchList = $('#kitchen-match-list');
    if (matchList) {
        matchList.innerHTML = matches.length > 1
            ? `<div class="craft-match" style="border-style:dashed"><span>${matches.length} pratos fecham com esses ingredientes — toque para escolher:</span></div>` + matches.slice(0, 6).map((d) => `<div class="craft-match"><span class="craft-match-emoji">${d.emoji}</span><span><strong>${escapeHtml(d.name)}</strong><br><small>${KIN.TIER_LABEL[d.tier]}</small></span><button class="chip-btn${d.id === kitchenPickedDish ? ' accent' : ''}" data-match-pick="${d.id}">${d.id === kitchenPickedDish ? 'Escolhido ✔' : 'Escolher'}</button></div>`).join('')
            : '';
    }
    const tray = $('#kitchen-tray');
    if (tray) {
        const entries = foodEntries();
        tray.innerHTML = entries.length
            ? entries.map((e) => { const m = ECO?.MATERIAL_BY_ID?.[e.id]; return `<button class="craft-tray-item kitchen-tray-item" data-kitchen-tray="${e.key}"><span class="craft-tray-emoji">${m?.emoji || '❓'}</span><span class="craft-tray-name">${escapeHtml(m?.name || e.id)}</span><span class="craft-tray-qty">×${e.qty}</span><span class="kitchen-q">${'★'.repeat(e.q)}</span></button>`; }).join('')
            : '<p class="inv-empty">Despensa vazia! Plante na Fazenda 🌱 ou ganhe insumos no Trabalho 💼.</p>';
    }
    /* --- fornalha --- */
    renderOvenPane();
    /* --- receitas --- */
    renderRecipesGrid();
    /* --- despensa --- */
    renderPantry();
    /* --- ativos --- */
    renderBuffsPane();
}

function renderOvenPane() {
    const list = $('#oven-list');
    if (!list || !economyState || !KIN) return;
    const oven = economyState.oven || [];
    const coal = matQty('carvao_vegetal');
    const coalCount = $('#oven-coal-count'); if (coalCount) coalCount.textContent = `${coal} 🪵`;
    const coalBtn = $('#oven-coal-btn'); if (coalBtn) coalBtn.disabled = coal < 1 || !oven.length;
    if (!oven.length) {
        list.innerHTML = '<div class="oven-empty">A fornalha está vazia. Cozinhe algo na bancada 🔪 — tudo passa por aqui antes de ir pra despensa!</div>';
        return;
    }
    const now = Date.now();
    list.innerHTML = oven.map((o, i) => {
        const d = KIN.KITCHEN_DISH_BY_ID[o.dishId];
        const total = Math.max(1, (o.totalMs || 60000));
        const remaining = Math.max(0, o.readyAt - now);
        const pct = Math.min(100, Math.round((1 - remaining / total) * 100));
        const ready = remaining <= 0;
        return `<div class="oven-card${ready ? ' oven-card-ready' : ''}"><span class="oven-card-emoji">${d?.emoji || '🍽️'}</span><div class="oven-card-main"><div class="oven-card-name">${escapeHtml(d?.name || String(o.dishId))} ${starStr(Math.max(1, Math.min(3, Number(o.quality) || 1)))}</div><div class="oven-card-time">${ready ? 'Pronto! 🎉' : `Assando… ${formatCountdown(remaining)}`}</div><div class="oven-progress"><div class="oven-progress-fill" style="width:${pct}%"></div></div></div>${ready ? `<button class="farm-harvest-btn" style="width:auto" data-oven-collect="1">Retirar 🍽️</button>` : ''}</div>`;
    }).join('');
}

let recipeFilter = { q: '', family: '' };
function renderRecipesGrid() {
    const grid = $('#kitchen-recipe-grid');
    if (!grid || !KIN) return;
    const sel = $('#recipes-family-filter');
    if (sel && !sel.dataset.built) {
        sel.dataset.built = '1';
        sel.innerHTML = '<option value="">✨ Todos os 31 efeitos</option>' + KIN.KITCHEN_AREAS.map((a) => `<optgroup label="${escapeHtml(a)}">` + KIN.KITCHEN_EFFECT_STAT_IDS.filter((id) => KIN.KITCHEN_EFFECT_STATS[id].area === a).map((id) => `<option value="${id}">${KIN.KITCHEN_EFFECT_STATS[id].emoji} ${escapeHtml(KIN.KITCHEN_EFFECT_STATS[id].name)}</option>`).join('') + '</optgroup>').join('');
    }
    const q = (recipeFilter.q || '').trim().toLowerCase();
    const fam = recipeFilter.family || '';
    const filtered = KIN.KITCHEN_DISHES.filter((d) => (!fam || d.family === fam) && (!q || d.name.toLowerCase().includes(q) || d.ingredients.some((i) => (ECO?.MATERIAL_BY_ID?.[i.id]?.name || '').toLowerCase().includes(q))));
    const countEl = $('#kitchen-recipe-count'); if (countEl) countEl.textContent = `${filtered.length} de ${KIN.KITCHEN_DISHES.length} receitas`;
    grid.innerHTML = filtered.map((d) => {
        const check = canCookDish(d);
        const effInfo = KIN.effectForDish(d, 2);
        const ingChips = d.ingredients.map((i) => {
            const have = foodCountAll(i.id);
            const m = ECO?.MATERIAL_BY_ID?.[i.id];
            return `<span class="recipe-ing ${have >= i.qty ? 'ok' : 'missing'}" title="${escapeHtml(m?.name || i.id)}">${m?.emoji || '?'} ${have}/${i.qty}</span>`;
        }).join('');
        return `<div class="recipe-card"><span class="recipe-card-emoji">${d.emoji}</span><div class="recipe-card-main"><span class="recipe-card-name">${escapeHtml(d.name)}</span><span class="recipe-card-tier">${KIN.TIER_LABEL[d.tier]}</span><span class="recipe-card-effect" title="${escapeHtml(`⭐⭐ ${effInfo.desc}${effInfo.durMin ? ` · ${effInfo.durMin}min` : ''} | ⭐⭐⭐ ${KIN.effectForDish(d, 3).desc}`)}">${effInfo.emoji} ${escapeHtml(effInfo.name)}</span><span class="recipe-card-ings">${ingChips}</span><span class="recipe-prep-tag">${KIN.PREP_METHODS[d.prep].emoji} ${escapeHtml(KIN.PREP_METHODS[d.prep].name)}</span></div><button class="recipe-cook-btn" data-kitchen-cook="${d.id}" ${check.ok ? '' : 'disabled'} title="${check.ok ? 'Preparar este prato' : `Faltam: ${escapeHtml(check.missing)}`}">Cozinhar</button></div>`;
    }).join('') || '<p class="inv-empty">Nada encontrado com esse filtro 🔍</p>';
}

function renderPantry() {
    const pantry = $('#pantry-grid');
    if (!pantry || !economyState || !KIN) return;
    const entries = foodEntries();
    pantry.innerHTML = entries.length
        ? entries.map((e) => { const m = ECO?.MATERIAL_BY_ID?.[e.id]; return `<div class="inv-cell" title="${escapeHtml(m?.name || e.id)} · ${e.q} estrela${e.q > 1 ? 's' : ''}"><span class="inv-emoji">${m?.emoji || '❓'}</span><span class="inv-name">${escapeHtml(m?.name || e.id)}</span><span class="inv-qty">×${e.qty} <span class="pantry-q">${'★'.repeat(e.q)}</span></span></div>`; }).join('')
        : '<p class="inv-empty">Sem ingredientes — plante algo na Fazenda 🌱</p>';
    const list = $('#dish-list');
    if (list) {
        const dishes = dishEntries();
        list.innerHTML = dishes.length
            ? dishes.map((e) => {
                const d = KIN.KITCHEN_DISH_BY_ID[e.id];
                if (!d) return '';
                const eff = KIN.effectForDish(d, e.q);
                return `<div class="dish-card"><span class="dish-emoji">${d.emoji}</span><div class="dish-main"><div class="dish-name">${escapeHtml(d.name)} <span class="dish-quality">${starStr(e.q)} ×${e.qty}</span></div><div class="dish-effect">${eff.emoji} ${escapeHtml(eff.desc)}${eff.durMin ? ` · ${eff.durMin}min` : ''}</div></div><button class="dish-eat-btn" data-eat-dish="${e.id}" data-eat-quality="${e.q}">Comer 🍽️</button></div>`;
            }).join('')
            : '<p class="inv-empty">Nenhum prato pronto — cozinhe algo! 🍳</p>';
    }
}

function renderBuffsPane() {
    const list = $('#buff-list');
    if (!list || !economyState) return;
    const buffs = activeBuffs();
    list.innerHTML = buffs.length
        ? buffs.map((b) => {
            /* v7.1.0: texto recalculado com o valor EFETIVO (buffs antigos podiam
               ter sido gravados acima do teto; a soma também respeita o teto) */
            const cap = effectCapOf(b.effectId);
            const st = KIN?.KITCHEN_EFFECT_STATS?.[b.effectId];
            const v = Number(b.value) || 0;
            const desc = st?.desc ? st.desc(cap > 0 ? Math.min(v, cap) : v) : String(b.desc || '');
            const tag = buffAtCap(b.effectId) ? '<span class="buff-cap-tag">no teto</span>' : '';
            return `<div class="buff-card"><span class="buff-emoji">${escapeHtml(String(b.emoji || '✨'))}</span><div class="buff-main"><div class="buff-name">${escapeHtml(String(b.name || 'Efeito'))} ${starStr(Math.max(1, Math.min(3, Number(b.quality) || 1)))}${tag}</div><div class="buff-desc">${escapeHtml(desc)}</div><div class="buff-time">⏱ acaba em ${formatCountdown(Math.max(0, Number(b.expiresAt) - Date.now()))}</div></div></div>`;
        }).join('')
        : '<div class="oven-empty">Nenhum efeito ativo. Coma algo gostoso 😋</div>';
}

/* ---------- Consumo de ingredientes (usa o mais simples primeiro) ---------- */
function consumeForDish(dish) {
    for (const ing of dish.ingredients) if (foodCountAll(ing.id) < ing.qty) return null;
    const food = { ...(economyState.food || {}) };
    const consumedQ = [];
    for (const ing of dish.ingredients) {
        let need = ing.qty;
        for (const q of [1, 2, 3]) {
            if (need <= 0) break;
            const k = foodKeyOf(ing.id, q);
            const have = food[k] || 0;
            const take = Math.min(have, need);
            if (take > 0) {
                for (let i = 0; i < take; i++) consumedQ.push(q);
                food[k] = have - take;
                if (food[k] <= 0) delete food[k];
                need -= take;
            }
        }
    }
    const avg = consumedQ.reduce((a, b) => a + b, 0) / Math.max(1, consumedQ.length);
    let quality = Math.max(1, Math.min(3, Math.round(avg)));
    if (Math.random() < buffValue('kitchen_quality')) quality = Math.min(3, quality + 1);
    return { food, quality };
}

function startKitchenCook(dishId) {
    const dish = KIN?.KITCHEN_DISH_BY_ID?.[dishId];
    if (!dish || !economyState) return;
    if ((economyState.oven || []).length >= OVEN_MAX_SLOTS) { showToast('Fornalha cheia! Retire os pratos antes de cozinhar mais 🔥', 'warn'); return; }
    const check = canCookDish(dish);
    if (!check.ok) { showToast(`Faltam: ${check.missing}`, 'warn'); return; }
    openPrepGame(dish);
}

/* ============================================================
   OS 10 MINIGAMES DE PREPARO 🔪 — um por método de preparo
   ============================================================ */
const prepGame = { dish: null, raf: 0, timers: [], finalScore: 0, over: false };
const prepClearTimers = () => { prepGame.timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); prepGame.timers = []; cancelAnimationFrame(prepGame.raf); };
const prepSetFeedback = (txt, cls) => { const el = $('#prep-feedback'); if (el) { el.textContent = txt; el.className = `gather-feedback ${cls || ''}`; } };
const prepSetBody = (html) => { const el = $('#prep-game-body'); if (el) el.innerHTML = html; };
const prepSetSub = (txt) => { const el = $('#prep-game-sub'); if (el) el.textContent = txt; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function openPrepGame(dish) {
    const method = KIN.PREP_METHODS[dish.prep];
    prepGame.dish = dish;
    prepGame.over = false;
    prepGame.finalScore = 0;
    prepClearTimers();
    const emojiEl = $('#prep-game-emoji'); if (emojiEl) emojiEl.textContent = method.emoji;
    const titleEl = $('#prep-game-title'); if (titleEl) titleEl.textContent = method.name;
    prepSetSub(`${dish.name} — ${method.desc}`);
    prepSetFeedback('Capricha, chef! 👨‍🍳', '');
    const doneBtn = $('#prep-done-btn'); if (doneBtn) doneBtn.hidden = true;
    openModal('prep-game-modal');
    ({ rapido: prepStartRapido, ponto: prepStartPonto, sequencia: prepStartSequencia, whac: prepStartWhac, balanca: prepStartBalanca, memoria: prepStartMemoria, fatiar: prepStartFatiar, encher: prepStartEncher, reflexo: prepStartReflexo, ritmo: prepStartRitmo }[dish.prep] || prepStartRapido)();
}

function closePrepGame(cancelled) {
    prepClearTimers();
    if (cancelled && prepGame.dish && !prepGame.over) showToast('Preparo abandonado — ingredientes intactos 🧺', 'info');
    prepGame.dish = null;
    prepGame.over = false;
    closeModal('prep-game-modal');
}

function prepFinish(score) {
    prepClearTimers();
    prepGame.over = true;
    prepGame.finalScore = clamp01(score);
    const pct = Math.round(prepGame.finalScore * 100);
    const dish = prepGame.dish;
    let big, title, cls;
    if (prepGame.finalScore >= 0.75) { big = '🥘'; title = `Prato PERFEITO! (${pct}%)`; cls = 'good'; }
    else if (prepGame.finalScore >= 0.4) { big = '😋'; title = `Ficou bom! (${pct}%)`; cls = 'good'; }
    else { big = '🗑️'; title = `Desastre… (${pct}%)`; cls = 'miss'; }
    prepSetBody(`<div class="prep-score" style="font-size:54px;line-height:1">${big}</div><div class="prep-score">${title}</div><p class="prep-hold-hint">${prepGame.finalScore >= 0.4 ? `${dish.emoji} ${escapeHtml(dish.name)} vai pra fornalha!` : 'A fornalha não tem pena de quem erra a receita… os ingredientes foram pro lixo.'}</p>`);
    prepSetFeedback(prepGame.finalScore >= 0.75 ? 'Mão de mestre! 👨‍🍳' : prepGame.finalScore >= 0.4 ? 'Dá pro gasto 😅' : 'Vai ter que cozinhar de novo…', cls);
    const doneBtn = $('#prep-done-btn');
    if (doneBtn) { doneBtn.hidden = false; doneBtn.querySelector('.btn-label').textContent = prepGame.finalScore >= 0.4 ? 'Mandar pra fornalha 🔥' : 'Limpar a bagunça 🧽'; }
}

async function finishPrepCook() {
    const dish = prepGame.dish;
    const score = prepGame.finalScore;
    if (!dish || !economyState) { closePrepGame(false); return; }
    if (score < 0.4) {
        const consumed = consumeForDish(dish);
        if (consumed) await saveEconomy({ food: consumed.food });
        kitchenBench = [];
        kitchenPickedDish = null;
        closePrepGame(false);
        renderKitchen();
        showToast('😖 Os ingredientes foram pro lixo. Respira e tenta de novo!', 'error', 4000);
        return;
    }
    const consumed = consumeForDish(dish);
    if (!consumed) { showToast('Ops — os ingredientes acabaram no meio do preparo!', 'error'); closePrepGame(false); renderKitchen(); return; }
    const timeMs = Math.max(5000, Math.round((OVEN_BASE_MS[dish.tier] || 60000) * (1 - Math.min(0.5, buffValue('oven_speed')))));
    kitchenBench = [];
    kitchenPickedDish = null;
    if ((economyState.oven || []).length >= OVEN_MAX_SLOTS) {
        const dishes = { ...(economyState.dishes || {}) };
        const k = foodKeyOf(dish.id, consumed.quality);
        const crit = Math.random() < buffValue('kitchen_crit');
        dishes[k] = (dishes[k] || 0) + 1 + (crit ? 1 : 0);
        await saveEconomy({ food: consumed.food, dishes });
        closePrepGame(false);
        renderKitchen();
        showToast(`🍽️ Fornalha cheia — ${dish.name} foi direto pra despensa!${crit ? ' (Dose Dupla!)' : ''}`, 'success', 4000);
        return;
    }
    const oven = [...(economyState.oven || []), { dishId: dish.id, quality: consumed.quality, readyAt: Date.now() + timeMs, totalMs: timeMs }];
    await saveEconomy({ food: consumed.food, oven });
    closePrepGame(false);
    renderKitchen();
    vibrate([12, 40, 12]);
    showToast(`🔥 ${dish.name} ${starStr(consumed.quality)} na Fornalha! Fica pronto em ${Math.round(timeMs / 1000)}s`, 'success', 4500);
}

/* ---------- 1) Corte Rápido (clique frenético) ---------- */
function prepStartRapido() {
    const DUR = 8;
    let taps = 0;
    const endsAt = Date.now() + DUR * 1000;
    prepSetBody(`<button class="prep-big-btn" id="pg-mash" aria-label="Pique!">🔪</button><div class="prep-score"><strong id="pg-taps">0</strong> cortes · <span id="pg-time">${DUR}.0</span>s</div><div class="prep-bar"><div class="prep-bar-fill" id="pg-fill" style="width:0%"></div></div>`);
    const tapsEl = $('#pg-taps'); const fill = $('#pg-fill'); const timeEl = $('#pg-time');
    $('#pg-mash').addEventListener('pointerdown', () => { taps += 1; vibrate(4); if (tapsEl) tapsEl.textContent = String(taps); if (fill) fill.style.width = `${Math.min(100, (taps / 34) * 100)}%`; });
    const t = setInterval(() => {
        const left = Math.max(0, endsAt - Date.now());
        if (timeEl) timeEl.textContent = (left / 1000).toFixed(1);
        if (left <= 0) prepFinish(Math.min(1, taps / 34));
    }, 100);
    prepGame.timers.push(t);
}

/* ---------- 2) Ponto Perfeito (pare no verde) ---------- */
function prepStartPonto() {
    const center = 28 + Math.random() * 44;   // 28–72%
    const half = 12;
    let pos = 4, dir = 1, last = performance.now();
    prepSetBody(`<div class="prep-bar" style="height:44px"><div class="prep-bar-zone" style="left:${center - half}%;width:${half * 2}%"></div><div class="prep-bar-marker" id="pg-marker" style="left:4%"></div></div><div class="prep-score">Pare o indicador no <strong>verde</strong>!</div><button class="primary-btn wide" id="pg-stop"><span class="btn-label">PARAR! 🛑</span></button>`);
    const marker = $('#pg-marker');
    const loop = (now) => {
        if (prepGame.over) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        pos += dir * dt * 95;
        if (pos >= 98) { pos = 98; dir = -1; } else if (pos <= 2) { pos = 2; dir = 1; }
        if (marker) marker.style.left = `${pos}%`;
        prepGame.raf = requestAnimationFrame(loop);
    };
    prepGame.raf = requestAnimationFrame(loop);
    $('#pg-stop').addEventListener('click', () => {
        const d = Math.abs(pos - center);
        prepFinish(d <= half ? 1 : Math.max(0, 1 - (d - half) / (60 - half)));
    });
    const t = setTimeout(() => { if (!prepGame.over) { const d = Math.abs(pos - center); prepFinish(d <= half ? 1 : Math.max(0, 1 - (d - half) / (60 - half))); } }, 15000);
    prepGame.timers.push(t);
}

/* ---------- 3) Receita de Cor (sequência de passos) ---------- */
function prepStartSequencia() {
    const STEPS = ['🔪', '🔥', '🧂', '🧄', '🫑', '🍳', '🧅', '🍋'];
    const len = (prepGame.dish?.tier || 1) + 3;
    const seq = Array.from({ length: len }, () => STEPS[Math.floor(Math.random() * STEPS.length)]);
    let idx = 0, mistakes = 0, showing = true;
    prepSetBody(`<div class="prep-row" id="pg-seqk-view" style="font-size:30px;min-height:44px">${seq.map(() => '❔').join(' ')}</div><div class="prep-row" id="pg-seqk-chips" hidden>${STEPS.map((s) => `<button class="prep-chip" data-seq="${s}">${s}</button>`).join('')}</div><div class="prep-score" id="pg-seqk-status">Decorando a ordem do chef…</div>`);
    const view = $('#pg-seqk-view'); const chips = $('#pg-seqk-chips'); const status = $('#pg-seqk-status');
    // revela um a um
    let reveal = 0;
    const rt = setInterval(() => {
        if (reveal < seq.length) {
            view.innerHTML = seq.map((s, i) => (i <= reveal ? s : '❔')).join(' ');
            reveal += 1;
        } else {
            clearInterval(rt);
            showing = false;
            chips.hidden = false;
            if (status) status.textContent = 'Agora repita a sequência!';
            view.innerHTML = seq.map(() => '❔').join(' ');
        }
    }, 620);
    prepGame.timers.push(rt);
    chips.addEventListener('click', (e) => {
        if (showing || prepGame.over) return;
        const btn = e.target.closest('[data-seq]'); if (!btn) return;
        const s = btn.dataset.seq;
        if (s === seq[idx]) {
            idx += 1;
            btn.classList.add('right'); setTimeout(() => btn.classList.remove('right'), 220);
            view.innerHTML = seq.map((v, i) => (i < idx ? v : '❔')).join(' ');
            if (idx >= seq.length) prepFinish(Math.max(0, (len - mistakes) / len));
        } else {
            mistakes += 1;
            btn.classList.add('wrong'); setTimeout(() => btn.classList.remove('wrong'), 300);
            vibrate(30);
        }
    });
    const t = setTimeout(() => { if (!prepGame.over) prepFinish(Math.max(0, (idx - mistakes) / len)); }, 30000);
    prepGame.timers.push(t);
}

/* ---------- 4) Só Ingrediente Bom (toque rápido, fuja do podre) ---------- */
function prepStartWhac() {
    const good = ['🍅', '🧅', '🧄', '🥕', '🥩', '🧀', '🍓', '🍌'];
    const bad = ['🦠', '🪰', '💀'];
    let hits = 0, misses = 0, spawned = 0;
    const CELLS = 9, TOTAL = 14, DUR = 14;
    prepSetBody(`<div class="prep-score">Toque no <strong>bom</strong>, fuja do <strong>podre</strong>! 🤢</div><div class="prep-row" style="display:grid;grid-template-columns:repeat(3,64px);gap:8px" id="pg-whac-grid">${Array.from({ length: CELLS }, (_, i) => `<button class="prep-chip" data-cell="${i}" style="width:64px;height:64px"></button>`).join('')}</div><div class="prep-score">Acertos: <strong id="pg-whac-hits">0</strong> · Erros: <strong id="pg-whac-miss">0</strong></div>`);
    const grid = $('#pg-whac-grid');
    const hitEl = $('#pg-whac-hits'); const missEl = $('#pg-whac-miss');
    const cellEls = [...grid.querySelectorAll('[data-cell]')];
    const active = new Map();   // cellIdx -> 'good' | 'bad'
    const spawn = () => {
        if (spawned >= TOTAL) return;
        const free = cellEls.map((el, i) => ({ el, i })).filter(({ i }) => !active.has(i));
        if (!free.length) return;
        spawned += 1;
        const { el, i } = free[Math.floor(Math.random() * free.length)];
        const isBad = Math.random() < 0.3;
        active.set(i, isBad ? 'bad' : 'good');
        el.textContent = isBad ? bad[Math.floor(Math.random() * bad.length)] : good[Math.floor(Math.random() * good.length)];
        setTimeout(() => { if (active.get(i)) { active.delete(i); el.textContent = ''; } }, 1050);
    };
    const si = setInterval(spawn, 720);
    prepGame.timers.push(si);
    grid.addEventListener('click', (e) => {
        const el = e.target.closest('[data-cell]'); if (!el) return;
        const i = Number(el.dataset.cell);
        const kind = active.get(i);
        if (!kind) return;
        active.delete(i);
        el.textContent = '';
        if (kind === 'good') { hits += 1; el.classList.add('right'); setTimeout(() => el.classList.remove('right'), 200); }
        else { misses += 1; el.classList.add('wrong'); setTimeout(() => el.classList.remove('wrong'), 250); }
        if (hitEl) hitEl.textContent = String(hits);
        if (missEl) missEl.textContent = String(misses);
        vibrate(4);
    });
    const end = setTimeout(() => prepFinish(clamp01((hits - misses * 1.5) / 7)), DUR * 1000);
    prepGame.timers.push(end);
}

/* ---------- 5) Equilíbrio do Chef (agulha na zona verde) ---------- */
function prepStartBalanca() {
    const DUR = 12;
    let pos = 0, vel = 0, inZone = 0, elapsed = 0, last = performance.now();
    prepSetBody(`<div class="prep-bar" style="height:44px"><div class="prep-bar-zone" style="left:33.5%;width:33%"></div><div class="prep-bar-marker" id="pg-needle" style="left:50%"></div></div><div class="prep-score">Equilibre a panela <strong id="pg-bal-time">${DUR}.0</strong>s</div><div class="prep-row"><button class="big-tap-btn" id="pg-left" aria-label="Inclinar para a esquerda">⬅️</button><button class="big-tap-btn" id="pg-right" aria-label="Inclinar para a direita">➡️</button></div>`);
    const needle = $('#pg-needle'); const timeEl = $('#pg-bal-time');
    const impulse = (dir) => { vel += dir * 0.16; vibrate(3); };
    $('#pg-left').addEventListener('click', () => impulse(-1));
    $('#pg-right').addEventListener('click', () => impulse(1));
    const loop = (now) => {
        if (prepGame.over) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now; elapsed += dt;
        vel += (Math.random() - 0.5) * 0.24;
        pos += vel; vel *= 0.9; pos *= 0.99;
        pos = Math.max(-1, Math.min(1, pos));
        if (Math.abs(pos) <= 0.33) inZone += dt;
        if (needle) needle.style.left = `${(pos + 1) / 2 * 100}%`;
        if (timeEl) timeEl.textContent = Math.max(0, DUR - elapsed).toFixed(1);
        if (elapsed >= DUR) { prepFinish(inZone / DUR); return; }
        prepGame.raf = requestAnimationFrame(loop);
    };
    prepGame.raf = requestAnimationFrame(loop);
}

/* ---------- 6) Jogo da Memória (pares) ---------- */
function prepStartMemoria() {
    const pool = ['🍅', '🧀', '🥩', '🍓', '🧄', '🧅', '🐟', '🍋'];
    const chosen = pool.slice(0, 4);
    const cards = [...chosen, ...chosen].sort(() => Math.random() - 0.5);
    let open = [], matched = 0, lock = false, mistakes = 0;
    const DUR = 45;
    prepSetBody(`<div class="prep-memo-grid" id="pg-memo">${cards.map((c, i) => `<button class="prep-memo-card" data-idx="${i}" data-val="${c}">❔</button>`).join('')}</div><div class="prep-score">Pares: <strong id="pg-memo-pairs">0</strong>/4 · <span id="pg-memo-time">${DUR}s</span></div>`);
    const grid = $('#pg-memo');
    const pairEl = $('#pg-memo-pairs'); const timeEl = $('#pg-memo-time');
    let left = DUR;
    const t = setInterval(() => {
        left -= 1;
        if (timeEl) timeEl.textContent = `${Math.max(0, left)}s`;
        if (left <= 0) { clearInterval(t); prepFinish((matched / 4) * (mistakes <= 2 ? 1 : 0.85)); }
    }, 1000);
    prepGame.timers.push(t);
    grid.addEventListener('click', (e) => {
        const card = e.target.closest('.prep-memo-card');
        if (!card || lock || card.classList.contains('matched') || card.classList.contains('open') || prepGame.over) return;
        card.classList.add('open');
        card.textContent = card.dataset.val;
        open.push(card);
        if (open.length === 2) {
            const [a, b] = open;
            if (a.dataset.val === b.dataset.val) {
                a.classList.add('matched'); b.classList.add('matched');
                matched += 1; open = [];
                if (pairEl) pairEl.textContent = String(matched);
                if (matched === 4) { clearInterval(t); prepFinish(mistakes <= 2 ? 1 : 0.9); }
            } else {
                mistakes += 1; lock = true;
                setTimeout(() => { a.classList.remove('open'); b.classList.remove('open'); a.textContent = '❔'; b.textContent = '❔'; open = []; lock = false; }, 700);
            }
        }
    });
}

/* ---------- 7) Fatiar Fino (corte no risco) ---------- */
function prepStartFatiar() {
    const STRIPS = 5;
    let strip = 0, scoreSum = 0;
    let blade = 2, dir = 1, target = 50, last = performance.now();
    const speedFor = (n) => 70 + n * 16;
    const newTarget = () => { target = 15 + Math.random() * 70; };
    newTarget();
    prepSetBody(`<div class="prep-score">Tira <strong id="pg-strip">1</strong>/${STRIPS} — corte no risco amarelo!</div><div class="prep-bar" style="height:26px"><div class="prep-bar-line" id="pg-line" style="left:${target}%"></div><div class="prep-bar-marker" id="pg-blade" style="left:2%;background:#fb7185;box-shadow:0 0 8px #fb7185"></div></div><button class="primary-btn wide" id="pg-cut"><span class="btn-label">CORTE! ✂️</span></button>`);
    const bladeEl = $('#pg-blade'); const lineEl = $('#pg-line'); const stripEl = $('#pg-strip');
    const loop = (now) => {
        if (prepGame.over) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        blade += dir * dt * speedFor(strip);
        if (blade >= 98) { blade = 98; dir = -1; } else if (blade <= 2) { blade = 2; dir = 1; }
        if (bladeEl) bladeEl.style.left = `${blade}%`;
        prepGame.raf = requestAnimationFrame(loop);
    };
    prepGame.raf = requestAnimationFrame(loop);
    $('#pg-cut').addEventListener('click', () => {
        if (prepGame.over) return;
        const d = Math.abs(blade - target);
        scoreSum += clamp01(1 - d / 55);
        strip += 1;
        vibrate(5);
        if (strip >= STRIPS) { prepFinish(scoreSum / STRIPS); return; }
        if (stripEl) stripEl.textContent = String(strip + 1);
        newTarget(); if (lineEl) lineEl.style.left = `${target}%`;
    });
}

/* ---------- 8) No Ponto da Panela (encher até a marca) ---------- */
function prepStartEncher() {
    const ROUNDS = 3;
    let round = 0, scores = [], fill = 0, holding = false, target = 75, last = performance.now();
    const rateFor = (r) => 17 + r * 7 + Math.random() * 6;
    let rate = rateFor(0);
    const newTarget = () => { target = 62 + Math.random() * 20 + round * 4; };
    newTarget();
    prepSetBody(`<div class="prep-score">Rodada <strong id="pg-round">1</strong>/${ROUNDS} — encha até a marca, sem passar!</div><div class="prep-bar" style="height:44px"><div class="prep-bar-fill" id="pg-fill8" style="width:0%;background:linear-gradient(90deg,#fbbf24,#f97316)"></div><div class="prep-bar-line" id="pg-line8" style="left:${target}%"></div></div><button class="big-tap-btn" id="pg-hold" aria-label="Segure para encher">🫗</button><div class="prep-hold-hint">SEGURE o botão e SOLTE na linha!</div>`);
    const fillEl = $('#pg-fill8'); const lineEl = $('#pg-line8'); const roundEl = $('#pg-round'); const holdBtn = $('#pg-hold');
    const settle = () => {
        if (prepGame.over) return;
        const d = Math.abs(fill - target);
        scores.push(fill > 100 ? 0 : Math.max(0, 1 - Math.max(0, d - 4) / 38));
        round += 1;
        holding = false;
        if (round >= ROUNDS) { prepFinish(scores.reduce((a, b) => a + b, 0) / ROUNDS); return; }
        fill = 0; rate = rateFor(round); newTarget();
        if (fillEl) fillEl.style.width = '0%';
        if (lineEl) lineEl.style.left = `${target}%`;
        if (roundEl) roundEl.textContent = String(round + 1);
        prepSetFeedback(`Rodada ${round + 1} — mais rápido!`, '');
    };
    holdBtn.addEventListener('pointerdown', () => { holding = true; });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => holdBtn.addEventListener(ev, () => { if (holding) settle(); }));
    const loop = (now) => {
        if (prepGame.over) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (holding) {
            fill = Math.min(104, fill + rate * dt);
            if (fillEl) fillEl.style.width = `${Math.min(100, fill)}%`;
            if (fill >= 104) settle();
        }
        prepGame.raf = requestAnimationFrame(loop);
    };
    prepGame.raf = requestAnimationFrame(loop);
    const t = setTimeout(() => { if (!prepGame.over) settle(); }, 40000);
    prepGame.timers.push(t);
}

/* ---------- 9) Reflexo de Fogão (toque no verde) ---------- */
function prepStartReflexo() {
    const ROUNDS = 4;
    let round = 0, scores = [], waiting = false, greenAt = 0, roundTimer = 0;
    prepSetBody(`<div class="prep-score">Rodada <strong id="pg-round9">1</strong>/${ROUNDS}</div><button class="prep-big-btn" id="pg-reflex" style="background:radial-gradient(circle at 35% 35%,#64748b,#1e293b);box-shadow:0 8px 22px rgba(0,0,0,.4)">🔥</button><div class="prep-hold-hint" id="pg-reflex-hint">Espere a chama ficar verde…</div>`);
    const btn = $('#pg-reflex'); const hint = $('#pg-reflex-hint'); const roundEl = $('#pg-round9');
    const armRound = () => {
        waiting = true;
        btn.style.background = 'radial-gradient(circle at 35% 35%,#64748b,#1e293b)';
        if (hint) hint.textContent = 'Espere…';
        const delay = 1100 + Math.random() * 2300;
        roundTimer = setTimeout(() => {
            if (!waiting || prepGame.over) return;
            waiting = false; greenAt = performance.now();
            btn.style.background = 'radial-gradient(circle at 35% 35%,#4ade80,#15803d)';
            if (hint) hint.textContent = 'TOQUE AGORA!';
            vibrate(20);
        }, delay);
        prepGame.timers.push(roundTimer);
    };
    const next = () => {
        round += 1;
        if (round >= ROUNDS) { prepFinish(scores.reduce((a, b) => a + b, 0) / ROUNDS); return; }
        if (roundEl) roundEl.textContent = String(round + 1);
        armRound();
    };
    btn.addEventListener('click', () => {
        if (prepGame.over) return;
        if (waiting) { clearTimeout(roundTimer); waiting = false; scores.push(0); if (hint) hint.textContent = 'Cedo demais! 😬'; setTimeout(next, 700); return; }
        const rt = performance.now() - greenAt;
        scores.push(clamp01(1 - rt / 800));
        if (hint) hint.textContent = `${Math.round(rt)}ms! ${rt < 260 ? '⚡' : rt < 420 ? '👏' : '😅'}`;
        setTimeout(next, 750);
    });
    armRound();
}

/* ---------- 10) Bater No Ritmo (timing no compasso) ---------- */
function prepStartRitmo() {
    const BEATS = 12, beatMs = 60000 / 104;   // 104 bpm 🌴
    let beat = 0, taps = [], last = performance.now(), nextBeatAt = performance.now() + 900;
    prepSetBody(`<div class="prep-beat-dot" id="pg-dot"></div><div class="prep-score">Batida <strong id="pg-beat">0</strong>/${BEATS} · no compasso!</div><button class="prep-big-btn" id="pg-drum" style="background:radial-gradient(circle at 35% 35%,#facc15,#a16207);box-shadow:0 8px 22px rgba(250,204,21,.4)">🥁</button>`);
    const dot = $('#pg-dot'); const beatEl = $('#pg-beat'); const drum = $('#pg-drum');
    const startAt = performance.now();
    const beatTimes = Array.from({ length: BEATS }, (_, i) => 900 + i * beatMs);
    const loop = (now) => {
        if (prepGame.over) return;
        const elapsed = now - startAt;
        // pulsa a bolinha a cada batida
        while (beat < BEATS && elapsed >= beatTimes[beat]) {
            if (dot) { dot.classList.add('pulse'); setTimeout(() => dot.classList.remove('pulse'), 220); }
            beat += 1;
            if (beatEl) beatEl.textContent = String(beat);
        }
        if (beat >= BEATS && elapsed > beatTimes[BEATS - 1] + beatMs * 0.75) {
            // pontua: cada batida pega a batida livre mais próxima
            const used = new Set();
            let sum = 0;
            for (const tap of taps) {
                let best = Infinity, bestIdx = -1;
                beatTimes.forEach((bt, i) => { if (used.has(i)) return; const d = Math.abs(tap - bt); if (d < best) { best = d; bestIdx = i; } });
                if (bestIdx >= 0) used.add(bestIdx);
                sum += best < 120 ? 1 : best < 230 ? 0.6 : best < 340 ? 0.3 : 0;
            }
            prepFinish(sum / BEATS);
            return;
        }
        prepGame.raf = requestAnimationFrame(loop);
    };
    prepGame.raf = requestAnimationFrame(loop);
    drum.addEventListener('click', () => { taps.push(performance.now() - startAt); vibrate(4); });
}

/* ---------- Wiring: Fazenda + Cozinha ---------- */
document.addEventListener('click', async (e) => {
    const t = e.target;

    /* abas da cozinha */
    const kTab = t.closest?.('[data-kitchen-tab]');
    if (kTab) {
        document.querySelectorAll('[data-kitchen-tab]').forEach((b) => b.classList.toggle('active', b === kTab));
        ['cook', 'oven', 'recipes', 'pantry', 'buffs'].forEach((name) => { const pane = document.getElementById(`kitchen-pane-${name}`); if (pane) pane.hidden = name !== kTab.dataset.kitchenTab; });
        return;
    }
    /* fazenda */
    const cropBtn = t.closest?.('[data-farm-crop]');
    if (cropBtn) { farmSelectedCrop = cropBtn.dataset.farmCrop; renderFarm(); return; }
    const plantBtn = t.closest?.('[data-farm-plant]');
    if (plantBtn) { await farmPlant(Number(plantBtn.dataset.farmPlant)); renderFarm(); return; }
    const waterBtn = t.closest?.('[data-farm-water]');
    if (waterBtn) { await farmWater(Number(waterBtn.dataset.farmWater)); renderFarm(); return; }
    const harvestBtn = t.closest?.('[data-farm-harvest]');
    if (harvestBtn) { await farmHarvest(Number(harvestBtn.dataset.farmHarvest)); renderFarm(); return; }
    if (t.closest?.('#farm-harvest-all')) { await farmHarvestAll(); renderFarm(); return; }
    if (t.closest?.('#farm-expand-btn')) { await farmExpand(); renderFarm(); return; }
    /* cozinha: bancada */
    const trayItem = t.closest?.('[data-kitchen-tray]');
    if (trayItem) { benchAdd(trayItem.dataset.kitchenTray); return; }
    const cell = t.closest?.('[data-kitchen-cell]');
    if (cell) { const i = Number(cell.dataset.kitchenCell); const s = kitchenBench[i]; if (s) { s.qty -= 1; if (s.qty <= 0) kitchenBench.splice(i, 1); } renderKitchen(); return; }
    if (t.closest?.('#kitchen-clear-btn')) { kitchenBench = []; kitchenPickedDish = null; renderKitchen(); return; }
    if (t.closest?.('#kitchen-cook-btn')) { if (kitchenPickedDish) startKitchenCook(kitchenPickedDish); return; }
    const matchPick = t.closest?.('[data-match-pick]');
    if (matchPick) { kitchenPickedDish = matchPick.dataset.matchPick; renderKitchen(); return; }
    const cookFromBook = t.closest?.('[data-kitchen-cook]');
    if (cookFromBook) { startKitchenCook(cookFromBook.dataset.kitchenCook); return; }
    /* fornalha */
    if (t.closest?.('#oven-coal-btn')) {
        if (matQty('carvao_vegetal') < 1) { showToast('Sem carvão vegetal — colete na Floresta 🌲', 'warn'); return; }
        if (!(economyState?.oven || []).length) { showToast('A fornalha está vazia', 'info'); return; }
        const inv = { ...(economyState.inv || {}) };
        inv.carvao_vegetal -= 1;
        if (inv.carvao_vegetal <= 0) delete inv.carvao_vegetal;
        const oven = (economyState.oven || []).map((o) => ({ ...o, readyAt: o.readyAt - 30000 }));
        await saveEconomy({ inv, oven });
        showToast('🔥 Fogo no talo! −30s em tudo que está assando', 'success');
        renderKitchen();
        return;
    }
    if (t.closest?.('[data-oven-collect]')) { await ovenCollect(true); renderKitchen(); return; }
    /* despensa: comer */
    const eatBtn = t.closest?.('[data-eat-dish]');
    if (eatBtn) { await eatDish(eatBtn.dataset.eatDish, Number(eatBtn.dataset.eatQuality) || 1); renderKitchen(); renderWork(); return; }
    /* minigame: desistir / concluir */
    if (t.closest?.('#prep-quit-btn')) { if (prepGame.over) { void finishPrepCook(); } else closePrepGame(true); return; }
    if (t.closest?.('#prep-done-btn')) { await finishPrepCook(); return; }
});
document.addEventListener('input', (e) => {
    const q = e.target;
    if (q && q.id === 'recipes-search') { recipeFilter.q = q.value; renderRecipesGrid(); }
});
document.addEventListener('change', (e) => {
    const sel = e.target;
    if (sel && sel.id === 'recipes-family-filter') { recipeFilter.family = sel.value; renderRecipesGrid(); }
});

/* ---------- PRESENTES 🎁 ---------- */
function openGiftModal() {
    if (!currentUser) return;
    populateGiftMaterialOptions();
    const goldInput = $('#gift-gold-amount'); if (goldInput) goldInput.value = '';
    const qtyInput = $('#gift-material-qty'); if (qtyInput) qtyInput.value = '1';
    const search = $('#gift-search'); if (search) search.value = '';
    const results = $('#gift-results'); if (results) results.innerHTML = '<p class="muted">Digite o nome da pessoa…</p>';
    openModal('gift-modal');
}
function populateGiftMaterialOptions() {
    const select = $('#gift-material-select');
    if (!select || !ECO) return;
    const owned = ECO.ALL_MATERIALS.filter((m) => matQty(m.id) > 0);
    select.innerHTML = owned.length
        ? owned.map((m) => `<option value="${m.id}">${m.emoji} ${escapeHtml(m.name)} (×${matQty(m.id)})</option>`).join('')
        : '<option value="">Baú vazio — nada para presentear</option>';
}
async function searchGiftRecipients(term) {
    const box = $('#gift-results');
    if (!box) return;
    const q = term.trim().toLowerCase();
    if (q.length < 2) { box.innerHTML = '<p class="muted">Digite ao menos 2 letras…</p>'; return; }
    box.innerHTML = '<p class="muted">Buscando…</p>';
    try {
        const snap = await getDocs(collection(db, 'users'));
        const matches = [];
        snap.forEach((d) => {
            const data = d.data() || {};
            const name = String(data.name || '');
            if (d.id !== currentUser.uid && name.toLowerCase().includes(q)) matches.push({ uid: d.id, name });
        });
        box.innerHTML = matches.slice(0, 8).map((p) => `<div class="gift-person"><span class="gift-person-name">${escapeHtml(p.name)}</span><button class="chip-btn accent" data-send-gift="${escapeHtml(p.uid)}" data-name="${escapeHtml(p.name)}">Enviar 🎁</button></div>`).join('') || '<p class="muted">Ninguém com esse nome 🙈</p>';
    } catch (err) {
        box.innerHTML = `<p class="muted">Erro na busca: ${escapeHtml(firestorePermissionMsg(err))}</p>`;
    }
}
async function sendGift(toUid, toName) {
    if (!currentUser || !economyState) return;
    const mode = giftState.mode;
    try {
        await obvRunTransaction(db, async (tx) => {
            const ref = ecoUserRef();
            const snap = await tx.get(ref);
            const d = snap.data() || {};
            const base = { from: currentUser.uid, fromName: currentUserProfile.name || 'Alguém', to: toUid, status: 'pending', createdAt: serverTimestamp() };
            if (mode === 'gold') {
                const amount = Math.floor(Number($('#gift-gold-amount')?.value || 0));
                if (!Number.isFinite(amount) || amount < 1) throw new Error('Informe uma quantidade de gold válida.');
                const gold = typeof d.gold === 'number' ? d.gold : 0;
                if (gold < amount) throw new Error(`Você só tem ${fmtGold(gold)} 🪙`);
                tx.set(ref, { gold: gold - amount }, { merge: true });
                tx.set(doc(collection(db, 'gifts')), { ...base, gold: amount });
            } else {
                const sel = $('#gift-material-select');
                const materialId = sel?.value || '';
                const qty = Math.floor(Number($('#gift-material-qty')?.value || 0));
                const have = d.inv && typeof d.inv === 'object' ? (d.inv[materialId] || 0) : 0;
                if (!materialId) throw new Error('Escolha um material (ou seu baú está vazio).');
                if (OBV && materialId === OBV.WEAPON_ID) throw new Error('O Relógio de Bolso só pode ser entregue pelo app Relógio (Presentear).');
                if (OBV && materialId === OBV.CLIP_ID) throw new Error('A Presilha só pode ser entregue pelo app Presilha (Presentear).');
                if (!Number.isFinite(qty) || qty < 1) throw new Error('Quantidade inválida.');
                if (have < qty) throw new Error(`Você só tem ${have}× esse material.`);
                const inv = { ...(d.inv || {}) };
                inv[materialId] = have - qty;
                if (inv[materialId] <= 0) delete inv[materialId];
                tx.set(ref, { inv }, { merge: true });
                tx.set(doc(collection(db, 'gifts')), { ...base, materialId, materialQty: qty });
            }
        });
        const fresh = await getDoc(ecoUserRef());
        economyState = normalizeEconomy(fresh.data() || {});
        if (giftState.mode === 'gold') {
            const amount = Math.floor(Number($('#gift-gold-amount')?.value || 0));
            addLedger('transferencia', `Transferência para ${toName}`, -amount);
        } else {
            addLedger('presente', `Presente de material para ${toName}`, 0);
        }
        refreshEconomyUI();
        closeModal('gift-modal');
        vibrate([12, 40, 12]);
        showToast(`🎁 Presente enviado para ${toName}!`, 'success', 4000);
    } catch (err) {
        showToast(err?.message || 'Não consegui enviar o presente.', 'error', 4500);
    }
}

/* Resgata presentes pendentes (chamado no login) */
async function claimGifts() {
    if (!currentUser) return;
    try {
        const q = query(collection(db, 'gifts'), where('to', '==', currentUser.uid), where('status', '==', 'pending'), limit(20));
        const snap = await getDocs(q);
        if (snap.empty) return;
        const received = [];
        for (const giftSnap of snap.docs) {
            try {
                await obvRunTransaction(db, async (tx) => {
                    const gSnap = await tx.get(giftSnap.ref);
                    const g = gSnap.data();
                    if (!g || g.status !== 'pending') return;
                    const ref = ecoUserRef();
                    const u = (await tx.get(ref)).data() || {};
                    const patch = {};
                    const gold = Number(g.gold || 0);
                    const giftBoost = Math.min(1.5, buffValue('gift_gold'));
                    const marketBonus = g.type === 'market' ? buffValue('market_luck') : 0;
                    const luckBonus = Math.floor(gold * (Math.min(1.5, giftBoost) + marketBonus));
                    if (gold > 0) {
                        patch.gold = (typeof u.gold === 'number' ? u.gold : 0) + gold + luckBonus;
                        received.push(g.type === 'job'
                            ? `💼 ${fmtGold(gold)} de freela — ${g.fromName || 'alguém'}`
                            : g.type === 'market'
                                ? `🤝 ${fmtGold(gold)} de venda no Mercado — ${g.fromName || 'alguém'}`
                                : `🪙 ${fmtGold(gold)} de ${g.fromName || 'alguém'}`);
                        if (luckBonus > 0) received.push(`🎁 +${fmtGold(luckBonus)} de bônus de presente${marketBonus > 0 ? ' e ábia de Feirante' : ''}!`);
                        addLedger(g.type === 'job' ? 'freela' : g.type === 'market' ? 'mercado' : 'presente',
                            g.type === 'job' ? `Freela pago por ${g.fromName || 'alguém'}`
                                : g.type === 'market' ? `Venda no Mercado para ${g.fromName || 'alguém'}`
                                    : `Presente de ${g.fromName || 'alguém'}`, gold);
                    } else if (g.materialId && !(OBV && OBV.isUnique(g.materialId) && !(g.materialId === OBV.WEAPON_ID ? obvIsHolder() : clipIsHolder()))) {
                        const inv = { ...(u.inv || {}) };
                        const qty = Number(g.materialQty || 1);
                        if (OBV && OBV.isUnique(g.materialId)) inv[g.materialId] = 1;   // as armas do Oblívio são únicas: nunca somam
                        else inv[g.materialId] = (inv[g.materialId] || 0) + qty;
                        patch.inv = inv;
                        const m = ECO.MATERIAL_BY_ID[g.materialId];
                        received.push(`${m?.emoji || ''} ${qty}× ${m?.name || g.materialId} de ${g.fromName || 'alguém'}`);
                    }
                    tx.set(ref, patch, { merge: true });
                    tx.set(giftSnap.ref, { status: 'claimed', claimedAt: serverTimestamp() }, { merge: true });
                });
            } catch (err) {
                console.warn('Não consegui resgatar um presente:', err?.message);
            }
        }
        if (received.length) {
            const fresh = await getDoc(ecoUserRef());
            economyState = normalizeEconomy(fresh.data() || {});
            refreshEconomyUI();
            showToast(`🎁 Presente${received.length > 1 ? 's' : ''} recebido${received.length > 1 ? 's' : ''}: ${received.join(' · ')}`, 'success', 6000);
            vibrate([10, 40, 10, 40, 10]);
        }
    } catch (err) {
        console.warn('Presentes indisponíveis (regras do Firestore?):', err?.message);
    }
}

/* ---------- wiring dos botões ---------- */
document.addEventListener('click', async (e) => {
    const t = e.target;

    const shopTab = t.closest?.('[data-shop-tab]');
    if (shopTab) {
        document.querySelectorAll('[data-shop-tab]').forEach((b) => b.classList.toggle('active', b === shopTab));
        const target = shopTab.dataset.shopTab;
        ['cosmeticos', 'cartas', 'itens'].forEach((name) => { const pane = document.getElementById(`shop-pane-${name}`); if (pane) pane.hidden = name !== target; });
        return;
    }
    const workTab = t.closest?.('[data-work-tab]');
    if (workTab) {
        document.querySelectorAll('[data-work-tab]').forEach((b) => b.classList.toggle('active', b === workTab));
        ['board', 'gather'].forEach((name) => { const pane = document.getElementById(`work-pane-${name}`); if (pane) pane.hidden = name !== workTab.dataset.workTab; });
        return;
    }
    const giftTab = t.closest?.('[data-gift-tab]');
    if (giftTab) {
        giftState.mode = giftTab.dataset.giftTab;
        document.querySelectorAll('[data-gift-tab]').forEach((b) => b.classList.toggle('active', b === giftTab));
        const gp = $('#gift-pane-gold'), mp = $('#gift-pane-material');
        if (gp) gp.hidden = giftState.mode !== 'gold';
        if (mp) mp.hidden = giftState.mode !== 'material';
        return;
    }
    const giftQuick = t.closest?.('[data-gift-quick]');
    if (giftQuick) { const input = $('#gift-gold-amount'); if (input) input.value = giftQuick.dataset.giftQuick; return; }
    const sendGiftBtn = t.closest?.('[data-send-gift]');
    if (sendGiftBtn) { await sendGift(sendGiftBtn.dataset.sendGift, sendGiftBtn.dataset.name || 'amigo(a)'); return; }

    const buyCosmeticBtn = t.closest?.('[data-buy-cosmetic]');
    if (buyCosmeticBtn) { await buyCosmetic(buyCosmeticBtn.dataset.buyCosmetic); return; }
    const equipBtn = t.closest?.('[data-equip-cosmetic]');
    if (equipBtn) { await equipCosmetic(equipBtn.dataset.equipCosmetic); return; }
    const build = t.closest?.('[data-build]');
    if (build) { await buildStructure(build.dataset.build); return; }
    const job = t.closest?.('[data-job]');
    if (job) { await doJob(job.dataset.job); return; }
    const gather = t.closest?.('[data-gather]');
    if (gather) { startGatherGame(gather.dataset.gather); return; }
});

$('#shop-load-more')?.addEventListener('click', () => { shopPage += 1; renderCosmeticShop(); });
$('#shop-search')?.addEventListener('input', debounce(() => { shopPage = 1; renderCosmeticShop(); }, 200));
$('#shop-cat')?.addEventListener('change', () => { shopPage = 1; renderCosmeticShop(); });
$('#shop-rarity')?.addEventListener('change', () => { shopPage = 1; renderCosmeticShop(); });
$('#collect-btn')?.addEventListener('click', collectIncome);
$('#gift-open-btn')?.addEventListener('click', openGiftModal);
$('#gift-search')?.addEventListener('input', debounce((e) => searchGiftRecipients(e.target.value), 350));

/* Popula os filtros de categoria/raridade da Loja uma única vez */
(() => {
    const catSel = $('#shop-cat');
    if (catSel && ECO?.COSMETIC_CATEGORIES) {
        catSel.innerHTML = '<option value="">Todas as categorias</option>' + ECO.COSMETIC_CATEGORIES.map((c) => `<option value="${c.id}">${c.emoji} ${escapeHtml(c.word)}s</option>`).join('');
    }
    const rarSel = $('#shop-rarity');
    if (rarSel && ECO?.RARITIES) {
        rarSel.innerHTML = '<option value="">Todas as raridades</option>' + ECO.RARITIES.map((r) => `<option value="${r.id}">${r.gem} ${escapeHtml(r.name)}</option>`).join('');
    }
})();

/* ================= BANCO DO REFÚGIO 🏦 + QUADRO DE FREELAS 📜 + LEDGER ================= */
/* Posse do gold: cada movimento vira entrada no extrato (users/{uid}/ledger)
   e é guardado pelo Banco, que também empresta e pune devedores.
   ⚠️ Sem servidor, o Firestore não deixa um cliente escrever no documento de
   outro — por isso presentes/freelas/transferências são resgatados quando a
   pessoa abre o app (coleção `gifts`). Trapaça pelo Console continua possível. */

let activeLoan = null;        // empréstimo ativo do usuário (cache)
let hadAnyLoan = null;        // a conta JÁ teve algum empréstimo? (null = não sei ainda)
let boardFilter = 'open';     // 'open' | 'mine' | 'all'
let boardDocs = [];           // última carga do quadro

/* ---------- Extrato (ledger) ---------- */
async function addLedger(type, label, delta) {
    if (!currentUser) return;
    try {
        await obvAddDoc(collection(db, `users/${currentUser.uid}/ledger`), {
            type, label: String(label || '').slice(0, 120), delta: Math.round(delta || 0), at: serverTimestamp()
        });
    } catch (err) {
        console.warn('Extrato indisponível:', err?.message);
    }
}

/* ---------- Empréstimo: matemática única e transparente ---------- */
const LOAN_INTEREST = 0.06;          // 6% na liberação
const LOAN_LATE_DAILY = 0.08;        // 8% ao dia de mora
const LOAN_OVERDUE_SURCHARGE = 1.5;  // +50% após 30 dias
const LOAN_DUE_DAYS = 7;
const LOAN_SHAME_DAYS = 14;          // Caderneta dos Devedores a partir de 14 dias
const GARNISH_PCT = 0.7;             // penhora de 70% dos ganhos até quitar
const GARNISH_TOTAL_DAYS = 60;       // 60+ dias: penhora de 100%
const creditLimitFor = (score) => Math.floor((Math.max(0, Math.min(100, score ?? 50)) / 100) * 3000);
const scoreLabel = (s) => s >= 80 ? '🟢 Excelente pagador' : s >= 55 ? '🔵 Em dia com a vida' : s >= 30 ? '🟡 Atenção: pendências' : '🔴 Nome sujo no banco';
/* Conta intocada (50 padrão, zero empréstimos) não tem "pendência" nenhuma — chama de Score inicial */
const bankScoreLabel = (s) => (s === 50 && hadAnyLoan === false) ? '✨ Score inicial' : scoreLabel(s);

function loanTerms(loan) {
    const base = Math.max(0, (loan?.totalDue || 0) - (loan?.repaid || 0));
    const lateDays = loan?.dueAt && Date.now() > loan.dueAt ? Math.min(90, Math.floor((Date.now() - loan.dueAt) / 86400000)) : 0;
    let mult = 1 + LOAN_LATE_DAILY * lateDays;
    if (lateDays >= 30) mult *= LOAN_OVERDUE_SURCHARGE;
    return { base, lateDays, debt: Math.ceil(base * mult) };
}

async function getActiveLoan() {
    const q = query(collection(db, 'loans'), where('userId', '==', currentUser.uid), where('status', '==', 'active'), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() };
}

/* Penhora sobre qualquer ganho (trabalho, renda, freelas…). 70% normal; 100% após 60 dias de atraso */
async function collectGain(goldDelta, sourceLabel) {
    if (!currentUser || !economyState || goldDelta <= 0) return goldDelta;
    try {
        if (!activeLoan) activeLoan = await getActiveLoan();
        if (activeLoan && Date.now() > (activeLoan.dueAt || 0)) {
            const pct = Math.max(0.15, (loanTerms(activeLoan).lateDays >= GARNISH_TOTAL_DAYS ? 1 : GARNISH_PCT) - Math.min(0.5, buffValue('garnish_cut')));
            const garnish = Math.floor(goldDelta * pct);
            if (garnish > 0) {
                const lref = doc(db, 'loans', activeLoan.id);
                await obvRunTransaction(db, async (tx) => {
                    const lsnap = await tx.get(lref);
                    const l = lsnap.data();
                    if (!l || l.status !== 'active') return;
                    tx.set(lref, { repaid: (l.repaid || 0) + garnish }, { merge: true });
                });
                activeLoan = { ...activeLoan, repaid: (activeLoan.repaid || 0) + garnish };
                addLedger('penhora', `Penhora — ${sourceLabel}`, -garnish);
                showToast(`🏦 Penhora: ${Math.round(pct * 100)}% (${fmtGold(garnish)}) foi para o banco do refúgio`, 'warn', 5000);
                return goldDelta - garnish;
            }
        }
    } catch (err) {
        console.warn('Penhora indisponível (regras do Firestore?):', err?.message);
    }
    return goldDelta;
}

/* ---------- BANCO: render + ações ---------- */
function renderBankLoanCard() {
    const active = $('#bank-loan-active');
    const form = $('#bank-loan-form');
    if (!active || !form) return;
    const score = economyState?.creditScore ?? 50;
    const limitEl = $('#bank-credit-limit');
    if (limitEl) limitEl.textContent = fmtGold(creditLimitFor(score));
    if (activeLoan) {
        const { debt, lateDays } = loanTerms(activeLoan);
        const due = new Date(activeLoan.dueAt);
        active.hidden = false;
        form.hidden = true;
        active.innerHTML = `<div class="bank-loan-active-row"><span>💰 Pegou</span><strong>${fmtGold(activeLoan.principal)}</strong></div>
            <div class="bank-loan-active-row"><span>🧾 Dívida agora</span><strong>${fmtGold(debt)}</strong></div>
            <div class="bank-loan-active-row"><span>📅 Venceu</span><strong>${due.toLocaleDateString('pt-BR')}${lateDays ? ` · ${lateDays} dia(s) de atraso · +8%/dia${lateDays >= 30 ? ' · +50% surcharge' : ''}` : ''}</strong></div>
            <div class="bank-loan-active-row"><span>⚠️ Punição</span><strong>${lateDays > 0 ? (lateDays >= GARNISH_TOTAL_DAYS ? 'Penhora TOTAL (100%) dos seus ganhos' : 'Penhora de 70% dos seus ganhos') : 'Ainda não há mora — pague no prazo!'}</strong></div>
            <div class="gift-amount-row" style="margin-top:8px">
                <input type="number" id="loan-repay-amount" min="1" inputmode="numeric" placeholder="Quanto quer pagar agora?" aria-label="Valor para abater">
                <button class="primary-btn compact" id="loan-repay-btn"><span class="btn-label">Abater</span></button>
            </div>
            <button class="primary-btn wide" id="loan-repay-all-btn" style="margin-top:6px"><span class="btn-label">Quitar dívida (${fmtGold(debt)}) 🔥</span></button>`;
    } else {
        active.hidden = true;
        form.hidden = false;
    }
}

async function renderBankLedger() {
    const box = $('#bank-ledger');
    if (!box || !currentUser) return;
    try {
        const q = query(collection(db, `users/${currentUser.uid}/ledger`), orderBy('at', 'desc'), limit(15));
        const snap = await getDocs(q);
        const countEl = $('#bank-ledger-count');
        if (countEl) countEl.textContent = snap.size ? `${snap.size} últimos` : '';
        box.innerHTML = snap.empty
            ? '<p class="inv-empty">Seu extrato nasce vazio — cada gold que entrar ou sair aparece aqui.</p>'
            : snap.docs.map((d) => {
                const e = d.data();
                const delta = Number(e.delta) || 0;
                const cls = delta >= 0 ? 'ledger-in' : 'ledger-out';
                const sign = delta >= 0 ? '+' : '';
                const amountTxt = delta === 0 ? '🎁' : `${sign}${fmtGold(Math.abs(delta))}`;
                return `<div class="ledger-row"><span>${escapeHtml(e.label || e.type || 'Movimento')}</span><span class="ledger-delta ${cls}">${amountTxt}</span></div>`;
            }).join('');
    } catch (err) {
        box.innerHTML = `<p class="inv-empty">Extrato indisponível: ${escapeHtml(firestorePermissionMsg(err))}</p>`;
    }
}

async function renderShameList() {
    const box = $('#shame-list');
    if (!box || !currentUser) return;
    try {
        const q = query(collection(db, 'loans'), where('publicShame', '==', true), limit(20));
        const snap = await getDocs(q);
        box.innerHTML = snap.empty
            ? '<p class="inv-empty">Nenhum nome na caderneta por enquanto. 😇</p>'
            : snap.docs.map((d) => {
                const l = d.data();
                const { debt, lateDays } = loanTerms(l);
                return `<div class="shame-row"><span>🔴 <strong>${escapeHtml(l.userName || 'Alguém')}</strong> · ${lateDays} dia(s) de atraso</span><span class="shame-amount">${fmtGold(debt)}</span></div>`;
            }).join('');
    } catch (err) {
        box.innerHTML = `<p class="inv-empty">Caderneta indisponível: ${escapeHtml(firestorePermissionMsg(err))}</p>`;
    }
}

async function refreshBank(loadRemote = true) {
    if (!currentUser || !economyState) return;
    const goldEl = $('#bank-gold');
    if (goldEl) goldEl.textContent = fmtGold(economyState.gold);
    const score = economyState.creditScore ?? 50;
    const scoreEl = $('#bank-score');
    if (scoreEl) {
        scoreEl.textContent = `Score: ${score} · ${bankScoreLabel(score)}`;
        scoreEl.className = 'bank-score' + (score >= 80 ? ' great' : score < 30 ? ' bad' : '');
    }
    if (loadRemote) {
        try { hadAnyLoan = !(await getDocs(query(collection(db, 'loans'), where('userId', '==', currentUser.uid), limit(1)))).empty; }
        catch { hadAnyLoan = activeLoan ? true : null; } // sem saber, mostra a faixa normal
        if (scoreEl) scoreEl.textContent = `Score: ${score} · ${bankScoreLabel(score)}`;
        try { activeLoan = await getActiveLoan(); } catch { activeLoan = null; }
        if (activeLoan && loanTerms(activeLoan).lateDays >= LOAN_SHAME_DAYS && !activeLoan.publicShame) {
            activeLoan.publicShame = true;
            try { await obvSetDoc(doc(db, 'loans', activeLoan.id), { publicShame: true }, { merge: true }); } catch (err) { console.warn('Não consegui marcar a Caderneta:', err?.message); }
        }
    }
    renderBankLoanCard();
    renderBankLedger();
    renderShameList();
}

async function takeLoan(amount) {
    if (!currentUser || !economyState) return;
    const score = economyState.creditScore ?? 50;
    const limit = creditLimitFor(score);
    const value = Math.floor(Number(amount) || 0);
    if (value < 50) { showToast('O mínimo é 50 gold 📄', 'warn'); return; }
    if (value > limit) { showToast(`Seu limite é ${fmtGold(limit)} (score ${score}) 📈`, 'warn'); return; }
    try {
        activeLoan = await getActiveLoan();
        if (activeLoan) { showToast('Você já tem um empréstimo ativo. Quite antes de pegar outro 😅', 'warn'); return; }
        const interest = Math.max(0, LOAN_INTEREST - Math.min(LOAN_INTEREST, buffValue('bank_interest')));
        const totalDue = Math.ceil(value * (1 + interest));
        await obvRunTransaction(db, async (tx) => {
            const ref = ecoUserRef();
            const d = (await tx.get(ref)).data() || {};
            const gold = typeof d.gold === 'number' ? d.gold : 0;
            tx.set(ref, { gold: gold + value }, { merge: true });
            tx.set(doc(collection(db, 'loans')), {
                userId: currentUser.uid,
                userName: currentUserProfile.name || 'Alguém',
                principal: value,
                totalDue,
                repaid: 0,
                dueAt: Date.now() + LOAN_DUE_DAYS * 86400000,
                createdAt: serverTimestamp(),
                status: 'active',
                publicShame: false
            });
        });
        const fresh = await getDoc(ecoUserRef());
        economyState = normalizeEconomy(fresh.data() || {});
        addLedger('emprestimo', 'Empréstimo liberado no banco', value);
        refreshEconomyUI();
        await refreshBank();
        showToast(`📄 Saíram ${fmtGold(value)} pra você. Devolva com 6% até ${new Date(Date.now() + LOAN_DUE_DAYS * 86400000).toLocaleDateString('pt-BR')} 🤝`, 'success', 5000);
    } catch (err) {
        showToast(err?.message || 'O banco negou o crédito.', 'error', 4500);
    }
}

async function repayLoan(payAmount) {
    if (!currentUser || !economyState) return;
    try {
        if (!activeLoan) activeLoan = await getActiveLoan();
        if (!activeLoan) { showToast('Você não tem empréstimo ativo 😇', 'info'); return; }
        const { debt, lateDays } = loanTerms(activeLoan);
        const pay = Math.min(debt, Math.max(1, Math.floor(Number(payAmount) || 0)));
        const wasLate = lateDays > 0;
        await obvRunTransaction(db, async (tx) => {
            const ref = ecoUserRef();
            const d = (await tx.get(ref)).data() || {};
            const gold = typeof d.gold === 'number' ? d.gold : 0;
            if (gold < pay) throw new Error(`Você só tem ${fmtGold(gold)} 🪙`);
            const lref = doc(db, 'loans', activeLoan.id);
            const lsnap = await tx.get(lref);
            const l = lsnap.data();
            if (!l || l.status !== 'active') throw new Error('Esse empréstimo já foi quitado.');
            const newRepaid = (l.repaid || 0) + pay;
            const settled = (l.totalDue || 0) - newRepaid <= 0;
            tx.set(ref, { gold: gold - pay, creditScore: adjustScore(d.creditScore ?? 50, settled, wasLate, lateDays) }, { merge: true });
            tx.set(lref, { repaid: newRepaid, ...(settled ? { status: 'paid', paidAt: serverTimestamp() } : {}) }, { merge: true });
        });
        const fresh = await getDoc(ecoUserRef());
        economyState = normalizeEconomy(fresh.data() || {});
        addLedger('emprestimo', wasLate ? 'Empréstimo pago (com mora)' : 'Empréstimo pago em dia', -pay);
        activeLoan = await getActiveLoan();
        refreshEconomyUI();
        await refreshBank(false);
        showToast(wasLate ? `📄 Pago ${fmtGold(pay)}. O banco registrou o atraso no seu score (${lateDays >= GARNISH_TOTAL_DAYS ? '−30' : '−18'}) 😤` : `📄 Empréstimo pago em dia! +12 no score 👏`, 'success', 4500);
    } catch (err) {
        showToast(err?.message || 'Não consegui pagar agora.', 'error', 4500);
    }
}
const adjustScore = (score, settled, wasLate, lateDays = 0) => {
    if (!settled) return score;
    return wasLate ? Math.max(0, score - (lateDays >= GARNISH_TOTAL_DAYS ? 30 : 18)) : Math.min(100, score + 12);
};

/* ---------- QUADRO DE FREELAS 📜 (trabalho definido pelos usuários) ---------- */
const FREELA_MIN = 10, FREELA_MAX = 10000, FREELA_REVIEW_DAYS = 7;

function freelaCardHTML(j) {
    const me = currentUser?.uid;
    const isMine = j.poster === me;
    const iAmWorker = j.workerId === me;
    const reward = Number(j.reward) || 0;
    const status = j.status || 'open';
    const reviewAt = j.reviewAt?.toMillis ? j.reviewAt.toMillis() : Number(j.reviewAt) || 0;
    const reviewElapsedDays = reviewAt ? Math.floor((Date.now() - reviewAt) / 86400000) : 0;
    const canSelfRelease = iAmWorker && status === 'review' && reviewElapsedDays >= FREELA_REVIEW_DAYS;

    let actions = '';
    if (status === 'open') {
        actions = isMine
            ? `<button class="board-cancel" data-freela-cancel="${j.id}">Tirar do ar (reembolsa ${fmtGold(reward)})</button>`
            : `<button class="board-accept" data-freela-accept="${j.id}">Aceitar 💪</button>`;
    } else if (status === 'accepted') {
        if (isMine) actions = `<button class="board-cancel" data-freela-cancel="${j.id}">Tirar do ar (reembolsa ${fmtGold(reward)})</button>`;
        if (iAmWorker) actions = `<button class="board-done" data-freela-done="${j.id}">Concluí! ✓</button> <button class="board-cancel" data-freela-desist="${j.id}">Desistir</button>`;
    } else if (status === 'review') {
        if (isMine) actions = `<button class="board-pay" data-freela-pay="${j.id}">Pagar ${fmtGold(reward)} 💰</button>`;
        else if (iAmWorker) actions = canSelfRelease
            ? `<button class="board-pay" data-freela-pay="${j.id}">Liberar pagamento (7+ dias sem resposta) 💰</button>`
            : `<span class="board-status review">Aguardando aprovação do autor… (auto-libera em 7 dias)</span>`;
    }
    const statusTxt = { open: '🟢 Aberto', accepted: '🔵 Em andamento', review: '🟡 Aguardando pagamento', paid: '✅ Pago', cancelled: '⛔ Reembolsado' }[status] || status;
    return `<div class="board-card">
        <div class="board-head"><span class="board-title">${escapeHtml(j.title || 'Freela')}</span><span class="board-status">${statusTxt}</span><span class="board-reward">🪙 ${reward.toLocaleString('pt-BR')}</span></div>
        ${j.desc ? `<p class="board-desc">${escapeHtml(j.desc)}</p>` : ''}
        <span class="board-poster">Por ${escapeHtml(j.posterName || 'Alguém')}${status !== 'open' && j.workerName ? ` · Aceito por ${escapeHtml(j.workerName)}` : ''}</span>
        <div class="board-actions">${actions}</div>
    </div>`;
}

async function renderBoard() {
    const box = $('#board-list');
    if (!box || !currentUser) return;
    try {
        const q = query(collection(db, 'jobs'), orderBy('createdAt', 'desc'), limit(30));
        const snap = await getDocs(q);
        boardDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
        box.innerHTML = `<p class="inv-empty">Quadro indisponível: ${escapeHtml(firestorePermissionMsg(err))}</p>`;
        return;
    }
    const me = currentUser.uid;
    let items = boardDocs;
    if (boardFilter === 'open') items = boardDocs.filter((j) => j.status === 'open');
    else if (boardFilter === 'mine') items = boardDocs.filter((j) => j.poster === me || j.workerId === me);
    box.innerHTML = items.length
        ? items.map(freelaCardHTML).join('')
        : `<p class="inv-empty">${boardFilter === 'mine' ? 'Você ainda não publicou nem aceitou freelas.' : 'Nenhum freela aberto agora. Publique o primeiro! 📜'}</p>`;
}

async function publishFreela() {
    if (!currentUser || !economyState) return;
    const titleEl = $('#board-title');
    const descEl = $('#board-desc');
    const rewardEl = $('#board-reward');
    const title = (titleEl?.value || '').trim();
    const desc = (descEl?.value || '').trim();
    const reward = Math.floor(Number(rewardEl?.value || 0));
    if (title.length < 5) { showToast('Título muito curto (mín. 5 letras) ✍️', 'warn'); return; }
    if (!Number.isFinite(reward) || reward < FREELA_MIN || reward > FREELA_MAX) { showToast(`Recompensa entre ${FREELA_MIN} e ${FREELA_MAX} gold`, 'warn'); return; }
    if (economyState.gold < reward) { showToast('Gold insuficiente para o escrow 🪙', 'warn'); return; }
    try {
        await obvRunTransaction(db, async (tx) => {
            const ref = ecoUserRef();
            const d = (await tx.get(ref)).data() || {};
            const gold = typeof d.gold === 'number' ? d.gold : 0;
            if (gold < reward) throw new Error('Gold insuficiente no momento.');
            tx.set(ref, { gold: gold - reward }, { merge: true });
            tx.set(doc(collection(db, 'jobs')), {
                poster: currentUser.uid,
                posterName: currentUserProfile.name || 'Alguém',
                title: title.slice(0, 80),
                desc: desc.slice(0, 280),
                reward,
                status: 'open',
                workerId: null,
                workerName: null,
                reviewAt: null,
                createdAt: serverTimestamp()
            });
        });
        const fresh = await getDoc(ecoUserRef());
        economyState = normalizeEconomy(fresh.data() || {});
        addLedger('freela', `Freela publicado: ${title}`, -reward);
        titleEl.value = ''; descEl.value = ''; rewardEl.value = '';
        refreshEconomyUI();
        await renderBoard();
        showToast(`📜 Freela publicado! ${fmtGold(reward)} travados no escrow 🔒`, 'success', 4500);
    } catch (err) {
        showToast(err?.message || 'Não consegui publicar.', 'error', 4500);
    }
}

async function acceptFreela(id) {
    try {
        await obvRunTransaction(db, async (tx) => {
            const ref = doc(db, 'jobs', id);
            const d = (await tx.get(ref)).data();
            if (!d) throw new Error('Freela não encontrado.');
            if (d.status !== 'open') throw new Error('Alguém já aceitou esse freela!');
            if (d.poster === currentUser.uid) throw new Error('Você não pode aceitar o próprio freela 😅');
            tx.set(ref, { status: 'accepted', workerId: currentUser.uid, workerName: currentUserProfile.name || 'Alguém', acceptedAt: serverTimestamp() }, { merge: true });
        });
        await renderBoard();
        showToast('💪 Freela aceito! Faça o serviço e marque como concluído.', 'success', 4000);
    } catch (err) {
        showToast(err?.message || 'Não consegui aceitar.', 'error', 4000);
    }
}

async function desistFreela(id) {
    try {
        await obvRunTransaction(db, async (tx) => {
            const ref = doc(db, 'jobs', id);
            const d = (await tx.get(ref)).data();
            if (!d || d.workerId !== currentUser.uid || d.status !== 'accepted') throw new Error('Você não é o responsável por esse freela.');
            tx.set(ref, { status: 'open', workerId: null, workerName: null, acceptedAt: null }, { merge: true });
        });
        await renderBoard();
        showToast('Freela devolvido para o quadro.', 'info');
    } catch (err) {
        showToast(err?.message || 'Não consegui desistir.', 'error');
    }
}

async function completeFreela(id) {
    try {
        await obvRunTransaction(db, async (tx) => {
            const ref = doc(db, 'jobs', id);
            const d = (await tx.get(ref)).data();
            if (!d || d.workerId !== currentUser.uid || d.status !== 'accepted') throw new Error('Esse freela não está com você.');
            tx.set(ref, { status: 'review', reviewAt: serverTimestamp() }, { merge: true });
        });
        await renderBoard();
        showToast('✅ Marcado como concluído! O autor tem 7 dias pra te pagar (ou libera direto).', 'success', 5000);
    } catch (err) {
        showToast(err?.message || 'Não consegui marcar.', 'error');
    }
}

async function cancelFreela(id) {
    try {
        let refunded = 0;
        await obvRunTransaction(db, async (tx) => {
            const ref = doc(db, 'jobs', id);
            const d = (await tx.get(ref)).data();
            if (!d || d.poster !== currentUser.uid) throw new Error('Só o autor pode tirar do ar.');
            if (d.status === 'paid' || d.status === 'cancelled') throw new Error('Freela já encerrado.');
            const uref = ecoUserRef();
            const u = (await tx.get(uref)).data() || {};
            const gold = typeof u.gold === 'number' ? u.gold : 0;
            refunded = Number(d.reward) || 0;
            tx.set(uref, { gold: gold + refunded }, { merge: true });
            tx.set(ref, { status: 'cancelled', cancelledAt: serverTimestamp() }, { merge: true });
        });
        const fresh = await getDoc(ecoUserRef());
        economyState = normalizeEconomy(fresh.data() || {});
        addLedger('freela', 'Freela reembolsado ao autor', refunded);
        refreshEconomyUI();
        await renderBoard();
        showToast(`Freela tirado do ar. ${fmtGold(refunded)} voltaram pra você 🔄`, 'success');
    } catch (err) {
        showToast(err?.message || 'Não consegui tirar do ar.', 'error');
    }
}

/* Paga o freela (pelo autor a qualquer momento, ou pelo trabalhador após 7 dias) */
async function payFreela(id) {
    try {
        let jobData = null;
        await obvRunTransaction(db, async (tx) => {
            const ref = doc(db, 'jobs', id);
            const d = (await tx.get(ref)).data();
            if (!d) throw new Error('Freela não encontrado.');
            if (d.status !== 'review') throw new Error('Freela não está aguardando pagamento.');
            const isPoster = d.poster === currentUser.uid;
            const reviewAt = d.reviewAt?.toMillis ? d.reviewAt.toMillis() : Number(d.reviewAt) || 0;
            const elapsedDays = reviewAt ? (Date.now() - reviewAt) / 86400000 : 0;
            const workerCanRelease = d.workerId === currentUser.uid && elapsedDays >= FREELA_REVIEW_DAYS;
            if (!isPoster && !workerCanRelease) throw new Error('Só o autor paga — ou o trabalhador após 7 dias sem resposta.');
            if (!d.workerId) throw new Error('Freela sem trabalhador definido.');
            tx.set(doc(collection(db, 'gifts')), {
                from: d.poster,
                fromName: d.posterName || 'Alguém',
                to: d.workerId,
                gold: Number(d.reward) || 0,
                type: 'job',
                jobId: id,
                status: 'pending',
                createdAt: serverTimestamp()
            });
            tx.set(ref, { status: 'paid', paidAt: serverTimestamp() }, { merge: true });
            jobData = d;
        });
        addLedger('freela', `Freela pago: ${jobData?.title || ''}`, jobData && jobData.poster === currentUser.uid ? -(Number(jobData.reward) || 0) : 0);
        await renderBoard();
        showToast(jobData?.workerId === currentUser.uid
            ? '💰 Pagamento liberado! Entra no seu saldo assim que resgatar.'
            : '💰 Pagamento enviado! O trabalhador recebe ao abrir o app.', 'success', 4500);
    } catch (err) {
        showToast(err?.message || 'Não consegui liberar o pagamento.', 'error', 4500);
    }
}

/* ---------- MERCADO 🛒 (venda entre jogadores — o sistema NÃO compra) ---------- */
let marketListings = [];

async function fetchMarket() {
    try {
        // Sem orderBy + where combinados (evita índice composto): ordena no cliente
        const snap = await getDocs(query(collection(db, 'market'), limit(60)));
        marketListings = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((l) => l.status === 'open')
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    } catch (err) {
        console.warn('Mercado indisponível (regras do Firestore?):', err?.message);
        marketListings = [];
    }
}
const marketItemOf = (itemId) => ECO?.ALL_MATERIALS.find((m) => m.id === itemId) || { id: itemId, name: itemId, emoji: '📦', price: 0 };

function marketCardHTML(l) {
    const m = marketItemOf(l.itemId);
    const mine = l.seller === currentUser?.uid;
    const qty = Number(l.qty) || 1;
    const total = Number(l.price) || 0;
    const each = Number(l.priceEach) || Math.floor(total / Math.max(1, qty));
    const canAfford = (economyState?.gold || 0) >= total;
    const buyBtn = mine
        ? `<button class="chip-btn danger" data-market-cancel="${l.id}">Retirar</button>`
        : `<button class="primary-btn compact" data-market-buy="${l.id}" ${canAfford ? '' : 'disabled'}>Comprar</button>`;
    return `<div class="market-card">
        <span class="market-emoji">${m.emoji}</span>
        <span class="market-info">
            <span class="market-name">${qty}× ${escapeHtml(m.name)}</span>
            <span class="market-meta">🪙 ${each.toLocaleString('pt-BR')}/un · ${mine ? 'seu anúncio' : `por ${escapeHtml(l.sellerName || 'alguém')}`}</span>
            <span class="market-price">Total: ${fmtGold(total)}</span>
        </span>
        ${buyBtn}
    </div>`;
}

function updateMarketTotal() {
    const qty = Math.floor(Number($('#market-qty')?.value) || 0);
    const each = Math.floor(Number($('#market-price')?.value) || 0);
    const total = $('#market-total');
    if (total) total.textContent = fmtGold(qty * each);
}

function renderMarket() {
    renderShopItems();
    const gold = $('#market-gold');
    if (gold) gold.textContent = fmtGold(economyState?.gold || 0);
    const sel = $('#market-item-select');
    if (sel && ECO) {
        const owned = ECO.ALL_MATERIALS.filter((m) => matQty(m.id) > 0);
        const cur = sel.value;
        sel.innerHTML = owned.length
            ? owned.map((m) => `<option value="${m.id}">${m.emoji} ${escapeHtml(m.name)} (tenho ${matQty(m.id)})</option>`).join('')
            : '<option value="">Nada no baú pra vender — trabalhe e colete primeiro 🎒</option>';
        if (cur && owned.some((m) => m.id === cur)) sel.value = cur;
    }
    updateMarketTotal();
    const list = $('#market-list');
    const count = $('#market-count');
    if (list) {
        const others = marketListings.filter((l) => l.seller !== currentUser?.uid);
        list.innerHTML = others.length
            ? others.map(marketCardHTML).join('')
            : '<p class="inv-empty">Nada à venda por enquanto. Pode ser o primeiro a anunciar 📢</p>';
        if (count) count.textContent = `${others.length} anúncio(s)`;
    }
    const mineBox = $('#my-listings');
    if (mineBox) {
        const mine = marketListings.filter((l) => l.seller === currentUser?.uid);
        mineBox.innerHTML = mine.length
            ? mine.map(marketCardHTML).join('')
            : '<p class="inv-empty">Seus anúncios ficam aqui até alguém comprar.</p>';
    }
}

async function refreshMarket() {
    if (!currentUser) return;
    await fetchMarket();
    renderMarket();
}

async function publishMarketListing() {
    if (!currentUser || !economyState || !ECO) return;
    const id = $('#market-item-select')?.value;
    const item = id ? ECO.MATERIAL_BY_ID[id] : null;
    const qty = Math.floor(Number($('#market-qty')?.value) || 0);
    const priceEach = Math.floor(Number($('#market-price')?.value) || 0);
    if (!item) { showToast('Escolha um item pra anunciar 🎒', 'warn'); return; }
    if (OBV && id === OBV.WEAPON_ID) { showToast('O Relógio de Bolso não pode ser anunciado no Mercado. Use o app Relógio → Presentear.', 'warn'); return; }
    if (OBV && id === OBV.CLIP_ID) { showToast('A Presilha não pode ser anunciada no Mercado. Use o app Presilha → Presentear.', 'warn'); return; }
    if (qty < 1) { showToast('Quantidade mínima: 1', 'warn'); return; }
    if (priceEach < 1) { showToast('Preço mínimo: 1 gold por unidade 🪙', 'warn'); return; }
    const have = matQty(id);
    if (qty > have) { showToast(`Você só tem ${have}× ${item.name} 👀`, 'warn'); return; }
    const total = qty * priceEach;
    // Escrow: ler e gravar o baú na mesma transação; não reenviar uma cópia antiga depois.
    const sellerUid = currentUser.uid;
    const sellerName = currentUserProfile?.name || 'Alguém';
    try {
        const committedInv = await obvRunTransaction(db, async (tx) => {
            const ref = doc(db, 'users', sellerUid);
            const u = (await tx.get(ref)).data() || {};
            const invNow = { ...(u.inv || {}) };
            const haveNow = invNow[id] || 0;
            if (haveNow < qty) throw new Error(`O baú mudou — você só tem ${haveNow}× ${item.name}`);
            invNow[id] = haveNow - qty;
            if (invNow[id] <= 0) delete invNow[id];
            // O mapa inteiro deve substituir o anterior, inclusive removendo itens zerados.
            tx.set(ref, { inv: invNow }, { mergeFields: ['inv'] });
            tx.set(doc(collection(db, 'market')), {
                seller: sellerUid,
                sellerName,
                itemId: id, qty, priceEach, price: total,
                status: 'open', createdAt: serverTimestamp()
            });
            return invNow;
        });
        // Uma troca de conta durante a transação não deve atualizar a interface da conta nova.
        if (currentUser?.uid !== sellerUid || !economyState) return;
        economyState = { ...economyState, inv: committedInv };
        refreshEconomyUI();
        addLedger('mercado', `Anunciou ${qty}× ${item.name} por ${fmtGold(total)}`, 0);
        const qtyEl = $('#market-qty'), priceEl = $('#market-price');
        if (qtyEl) qtyEl.value = '';
        if (priceEl) priceEl.value = '';
        await refreshMarket();
        vibrate(10);
        showToast(`📢 ${qty}× ${item.name} no Mercado por ${fmtGold(total)}!`, 'success');
    } catch (err) {
        showToast(err?.message || 'Não consegui anunciar.', 'error', 4500);
    }
}

async function buyMarketListing(id) {
    if (!currentUser || !economyState || !ECO) return;
    const l = marketListings.find((x) => x.id === id);
    if (!l) { showToast('Anúncio não encontrado — atualizando…', 'info'); await refreshMarket(); return; }
    if (l.seller === currentUser.uid) { showToast('Esse anúncio é seu 😄', 'info'); return; }
    const qty = Number(l.qty) || 1;
    const quotedPrice = Number(l.price) || 0;
    const marketDiscount = Math.min(0.5, buffValue('market_buy'));
    const total = Math.max(1, Math.floor(quotedPrice * (1 - marketDiscount)));
    const m = marketItemOf(l.itemId);
    const buyerUid = currentUser.uid;
    const buyerName = currentUserProfile?.name || 'Alguém';
    const buyerRef = doc(db, 'users', buyerUid);
    try {
        await obvRunTransaction(db, async (tx) => {
            const mref = doc(db, 'market', id);
            const ms = await tx.get(mref);
            const md = ms.data();
            if (!md || md.status !== 'open') throw new Error('Esse anúncio já foi vendido ou retirado.');
            if (md.seller === buyerUid) throw new Error('Esse anúncio é seu 😄');
            // Não concluir uma compra com os dados de uma listagem desatualizada.
            if (md.seller !== l.seller || md.itemId !== l.itemId || !Number.isSafeInteger(md.qty) || md.qty < 1 || md.qty !== qty || !Number.isSafeInteger(md.price) || md.price < 1 || md.price !== quotedPrice) {
                throw new Error('Esse anúncio mudou. Confira os dados atualizados antes de comprar.');
            }
            const u = (await tx.get(buyerRef)).data() || {};
            const gold = typeof u.gold === 'number' ? u.gold : 0;
            if (gold < total) throw new Error(`Faltam ${fmtGold(total - gold)} 🪙`);
            const inv = { ...(u.inv || {}) };
            inv[md.itemId] = (inv[md.itemId] || 0) + (Number(md.qty) || 1);
            tx.set(buyerRef, { gold: gold - total, inv }, { merge: true });
            tx.set(mref, { status: 'sold', buyerId: buyerUid, buyerName, soldAt: serverTimestamp() }, { merge: true });
            // Pagamento pro vendedor via presente (ele resgata ao abrir o app)
            tx.set(doc(collection(db, 'gifts')), {
                from: buyerUid,
                fromName: buyerName,
                to: md.seller,
                status: 'pending',
                createdAt: serverTimestamp(),
                gold: total,
                type: 'market',
                marketId: id
            });
        });
        if (currentUser?.uid !== buyerUid || !economyState) return;
        const fresh = await getDoc(buyerRef);
        if (currentUser?.uid !== buyerUid || !economyState) return;
        economyState = normalizeEconomy(fresh.data() || {});
        addLedger('mercado', `Compra: ${qty}× ${m.name} de ${l.sellerName || 'alguém'}`, -total);
        refreshEconomyUI();
        await refreshMarket();
        vibrate([12, 30, 12]);
        showToast(`🤝 ${qty}× ${m.name} é seu! O gold foi pro vendedor.`, 'success', 4000);
    } catch (err) {
        showToast(err?.message || 'Não consegui comprar.', 'error', 4500);
        await refreshMarket();
    }
}

async function cancelMarketListing(id) {
    if (!currentUser || !economyState) return;
    try {
        let refunded = null;
        await obvRunTransaction(db, async (tx) => {
            const mref = doc(db, 'market', id);
            const ms = await tx.get(mref);
            const md = ms.data();
            if (!md || md.status !== 'open') throw new Error('Esse anúncio já não está aberto.');
            if (md.seller !== currentUser.uid) throw new Error('Só quem anunciou pode retirar.');
            const uref = ecoUserRef();
            const u = (await tx.get(uref)).data() || {};
            const inv = { ...(u.inv || {}) };
            inv[md.itemId] = (inv[md.itemId] || 0) + (Number(md.qty) || 1);
            tx.set(uref, { inv }, { merge: true });
            tx.set(mref, { status: 'cancelled', cancelledAt: serverTimestamp() }, { merge: true });
            refunded = { itemId: md.itemId, qty: Number(md.qty) || 1 };
        });
        const fresh = await getDoc(ecoUserRef());
        economyState = normalizeEconomy(fresh.data() || {});
        const m = refunded ? marketItemOf(refunded.itemId) : null;
        addLedger('mercado', `Retirou do mercado: ${refunded?.qty || 0}× ${m?.name || ''}`, 0);
        refreshEconomyUI();
        await refreshMarket();
        showToast('Anúncio retirado — os itens voltaram pro seu baú 🎒', 'info');
    } catch (err) {
        showToast(err?.message || 'Não consegui retirar.', 'error', 4500);
    }
}

/* ---------- wiring ---------- */
document.addEventListener('click', async (e) => {
    const t = e.target;
    const openUser = t.closest?.('[data-open-user]');
    if (openUser) {
        e.preventDefault();
        const fake = openUser.closest?.('[data-obv-fake-post]');
        if (fake && fake.dataset.obvFakePost === currentUser?.uid) { void obvIllusionBreak(); return; }   // 6h: ela tocou num post da ilusão
        void openUserProfile(openUser.dataset.openUser); return;
    }
    const marketBuy = t.closest?.('[data-market-buy]');
    if (marketBuy) { await buyMarketListing(marketBuy.dataset.marketBuy); return; }
    const marketCancel = t.closest?.('[data-market-cancel]');
    if (marketCancel) { await cancelMarketListing(marketCancel.dataset.marketCancel); return; }
    const boardFilterBtn = t.closest?.('[data-board-filter]');
    if (boardFilterBtn) {
        boardFilter = boardFilterBtn.dataset.boardFilter;
        document.querySelectorAll('[data-board-filter]').forEach((b) => b.classList.toggle('accent', b === boardFilterBtn));
        await renderBoard();
        return;
    }
    const accept = t.closest?.('[data-freela-accept]');
    if (accept) { await acceptFreela(accept.dataset.freelaAccept); return; }
    const desist = t.closest?.('[data-freela-desist]');
    if (desist) { await desistFreela(desist.dataset.freelaDesist); return; }
    const done = t.closest?.('[data-freela-done]');
    if (done) { await completeFreela(done.dataset.freelaDone); return; }
    const cancel = t.closest?.('[data-freela-cancel]');
    if (cancel) { await cancelFreela(cancel.dataset.freelaCancel); return; }
    const pay = t.closest?.('[data-freela-pay]');
    if (pay) { await payFreela(pay.dataset.freelaPay); return; }
    const loanAmountBtn = t.closest?.('[data-loan-amount]');
    if (loanAmountBtn) { const input = $('#loan-amount'); if (input) input.value = loanAmountBtn.dataset.loanAmount; return; }
    if (t.closest?.('#loan-max-btn')) { const input = $('#loan-amount'); if (input) input.value = String(creditLimitFor(economyState?.creditScore ?? 50)); return; }
    if (t.closest?.('#loan-take-btn')) { await takeLoan($('#loan-amount')?.value); return; }
    if (t.closest?.('#loan-repay-btn')) { await repayLoan($('#loan-repay-amount')?.value); return; }
    if (t.closest?.('#loan-repay-all-btn')) { await repayLoan(Number.MAX_SAFE_INTEGER); return; }
});

$('#board-publish-btn')?.addEventListener('click', publishFreela);
$('#market-publish-btn')?.addEventListener('click', publishMarketListing);
$('#market-qty')?.addEventListener('input', updateMarketTotal);
$('#market-price')?.addEventListener('input', updateMarketTotal);
$('#bank-transfer-btn')?.addEventListener('click', () => {
    giftState.mode = 'gold';
    document.querySelectorAll('[data-gift-tab]').forEach((b) => b.classList.toggle('active', b.dataset.giftTab === 'gold'));
    const gp = $('#gift-pane-gold'), mp = $('#gift-pane-material');
    if (gp) gp.hidden = false;
    if (mp) mp.hidden = true;
    openGiftModal();
});

/* ================= ENERGIA DA CASA (engajamento ambiental) ================= */
// A cada 3 minutos com o app aberto, a casa distribui uma energia:
// curte um post recente de outra pessoa (80% das vezes) ou descurtida (20%).
// Não é uma pessoa tocando — é o app respirando (ver regras no app).
// Nunca impulsiona: post próprio, post com 🔞 ou posts com mais de 7 dias.
const AMBIENT_INTERVAL_MS = 3 * 60 * 1000;
const AMBIENT_DISLIKE_RATE = 0.2;   // fração de descurtidas (0.2 = 20%)
const AMBIENT_MAX_AGE_MS = 7 * 24 * 3600 * 1000;
let ambientTimer = null;
let ambientUsed = new Set();        // posts já impulsionados nesta sessão

function ambientCandidates() {
    const me = currentUser?.uid;
    if (!me) return [];
    const now = Date.now();
    return (feedPostsCache || []).filter((p) => {
        if (!p || !p.id) return false;
        if (p.userId === me) return false;
        if (p.isNsfw) return false;
        const ts = p.timestamp?.toMillis ? p.timestamp.toMillis() : Number(p.timestamp) || 0;
        if (ts && now - ts > AMBIENT_MAX_AGE_MS) return false;
        return true;
    });
}

async function ambientPulse() {
    if (document.hidden || !currentUser) return;
    const candidates = ambientCandidates();
    if (!candidates.length) return;
    const fresh = candidates.filter((p) => !ambientUsed.has(p.id));
    const pool = fresh.length ? fresh : candidates;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const dislike = Math.random() < AMBIENT_DISLIKE_RATE;
    ambientUsed.add(pick.id);
    if (ambientUsed.size > 300) ambientUsed = new Set([...ambientUsed].slice(-150));
    try {
        await obvUpdateDoc(doc(db, 'posts', pick.id), dislike ? { dislikes: increment(1) } : { likes: increment(1) });
        console.log(`🌊 Energia da casa: ${dislike ? '👎' : '👍'} no post ${pick.id}`);
    } catch (err) {
        console.warn('🌊 Energia da casa não pôde ser entregue:', err?.message);
    }
}

function startAmbientVibes() {
    stopAmbientVibes();
    ambientTimer = setInterval(ambientPulse, AMBIENT_INTERVAL_MS);
}
function stopAmbientVibes() {
    if (ambientTimer) { clearInterval(ambientTimer); ambientTimer = null; }
    ambientUsed = new Set();
}

/* ================= ARENA ⚔️ (cartas, deck, árvore e PvP ao vivo) ================= */
/* Cartas criadas pelos jogadores vivem em `cards`; as partidas ao vivo em
   `arena_matches`. ⚠️ Sem servidor: um cliente alterado pode forçar resultado
   (vale como aposta entre amigos, não como cassino). O pote — gold e cosméticos
   — fica CUSTODIADO na partida desde o início: quem perder confirma o prejuízo
   na hora, e quem vencer resgata tudo (gold + cosméticos) numa liquidação só,
   automática ao abrir o app (claimArenaSettlements). */

let arenaCards = [];
let arenaMatchUnsub = null;
let arenaOpenMatchId = null;
let arenaOpenMatchCache = null;
let arenaBetMode = null;                 // { type: 'create' } | { type: 'accept', matchId }
let arenaBetSelected = new Set();        // ids de cosméticos na aposta
let arenaDraft = { artUrl: '', cost: 3, power: 3, effect: '' };
let arenaSaveBusy = false;
let arenaHandDrag = null;
let arenaSelectedHand = null;
let arenaPollTimer = null;
/* Partidas ativas que já vimos nesta sessão — o auto-abrir só puxa
   TRANSIÇÕES (desafio aceito agora), nunca puxa de volta quem saiu */
const arenaKnownActive = new Set();
let arenaKnownActiveInit = false;
/* Convites que já avisamos nesta sessão (não notificar 2x) */
let arenaInvitesSeenInit = false;
const arenaInviteSeen = new Set();

const ARENA_DECK_MIN = 5;               // mínimo de cartas pra formar deck
const ARENA_DECK_MAX_POINTS = 30;       // 30 pontos por deck
const ARENA_TREE_MAX = 30;              // 30 pontos pra espalhar na árvore
const ARENA_HP = 60;
const ARENA_SHIELD_MAX = 40;
const ARENA_TOKEN_TURNS = 3;
const ARENA_CARD_LIMIT = 30;            // teto de cartas criadas por jogador
const ARENA_ART_MAX = 500;              // teto de URL de arte
const ARENA_FRONT_MAX = 3;              // criaturas na frente
const ARENA_BACK_MAX = 4;               // retaguarda: estruturas + residências
const ARENA_EVO_T1 = 500;               // custo do Ponto de Evolução I
const ARENA_EVO_T2 = 1200;              // custo do Ponto de Evolução II
const ARENA_RESQ_TURNS = 2;             // resquício (carta jogada de efeito rápido) fica 2 turnos no campo
/* Cada carta evolui pelo PRÓPRIO TRAÇO — 3 caminhos, 2 evoluções cada.
   Cada nó MUDA a mecânica do efeito (não é % — é outra jogada). */
const ARENA_EVO = {
    dano: {
        word: 'Lâmina', icon: 'arena-sword', style: 'rajada',
        aura: 'golpe físico direto + Sangramento (2/turno, 2 turnos)',
        branches: [
            { key: 'amputar', name: 'Amputar', tagline: 'a ferida como arma',
              t1: { name: 'Cortar Fundo', desc: 'O Sangramento dura +1 turno (3 no total).' },
              t2: { name: 'Corrupção Necrótica', desc: 'A ferida final causa dano DOBRADO antes de fechar (o Sangramento detona).' } },
            { key: 'estocada', name: 'Estocada', tagline: 'precisão fatal',
              t1: { name: 'Golpe Penetrante', desc: 'O golpe ATRAVESSA o escudo físico, indo direto na vida.' },
              t2: { name: 'Lâmina Arrancadora', desc: 'O golpe também causa 4 de dano em CADA criatura inimiga (pode destruí-las).' } },
            { key: 'execucao', name: 'Execução', tagline: 'caçador de feridos',
              t1: { name: 'Sentença', desc: 'Alvo com 25% de vida ou menos leva +60% de dano no golpe.' },
              t2: { name: 'Misericórdia Letal', desc: 'Contra alvos com 50% de vida ou menos, o Sangramento causa o dobro.' } }
        ]
    },
    dano_fogo: {
        word: 'Ignição', icon: 'arena-flame', style: 'rajada',
        aura: 'dano mágico de fogo + Queimadura (2/turno, 2 turnos)',
        branches: [
            { key: 'incendio', name: 'Incêndio', tagline: 'queima de espalhar',
              t1: { name: 'Propagação', desc: 'Todas as criaturas inimigas sofrem 4 de dano de fogo imediatamente.' },
              t2: { name: 'Brasa Eterna', desc: 'Suas Queimaduras NÃO expiram enquanto você tiver uma Estrutura em campo.' } },
            { key: 'tormento', name: 'Tormento', tagline: 'o fogo abastece',
              t1: { name: 'Roubo de Chamas', desc: 'Você se cura 50% do dano que a jogada causou.' },
              t2: { name: 'Marca de Cinza', desc: 'Cada turno que o alvo queimar, +2 de dano mágico fixo (empilha até +6).' } },
            { key: 'labareda', name: 'Labareda', tagline: 'timing é tudo',
              t1: { name: 'Explosão Inicial', desc: 'Seu dano de fogo atravessa o escudo mágico (vai direto na vida).' },
              t2: { name: 'Combustão', desc: 'Se o alvo estiver com 0 de escudos, o dano desta jogada é DOBRADO.' } }
        ]
    },
    dano_agua: {
        word: 'Maré', icon: 'arena-droplet', style: 'rajada',
        aura: 'erosão (rói escudo mágico) + dano de água',
        branches: [
            { key: 'diluvio', name: 'Dilúvio', tagline: 'desmontar muralhas',
              t1: { name: 'Erosão Total', desc: 'Erosão também rói 3 de escudo FÍSICO.' },
              t2: { name: 'Absorver a Corrente', desc: 'Você ganha escudo mágico igual ao total que você corroeu.' } },
            { key: 'sedada', name: 'Sedada', tagline: 'afogar o ritmo',
              t1: { name: 'Encharcar', desc: 'O dano de água também ATORDOA (rival não compra no próximo turno).' },
              t2: { name: 'Ressaca', desc: 'Se o rival está atordoado, este golpe causa +50% de dano.' } },
            { key: 'marebaxa', name: 'Maré Baixa', tagline: 'água que contorna',
              t1: { name: 'Fissura', desc: 'Metade do dano desta jogada ignora o escudo mágico.' },
              t2: { name: 'Transbordar', desc: 'Se o alvo ficar com 0 escudos, o golpe atinge também TODAS as criaturas inimigas (5).' } }
        ]
    },
    dano_ar: {
        word: 'Tempestade', icon: 'arena-wind', style: 'rajada',
        aura: 'ignora escudos indo direto na vida + atordoa (sem compra)',
        branches: [
            { key: 'vendaval', name: 'Vendaval', tagline: 'nenhum respiro',
              t1: { name: 'Turbilhão', desc: 'O atordoamento dura +1 turno (2 turnos sem comprar).' },
              t2: { name: 'Ímpeto', desc: 'Se o alvo JÁ estava atordoado, este golpe é DOBRADO.' } },
            { key: 'laminas', name: 'Lâminas ao Vento', tagline: 'vento que desarma',
              t1: { name: 'Fio Cortante', desc: '+1 de dano por carta na MÃO DO RIVAL (informação pública).' },
              t2: { name: 'Desarmar', desc: 'O golpe ARRANCA 1 carta aleatória da mão do rival.' } },
            { key: 'arcort', name: 'Ar Cortante', tagline: 'sem perigo de escudo',
              t1: { name: 'Esquiva', desc: 'Você ganha Esquiva: o próximo dano físico contra você cai a 50%.' },
              t2: { name: 'Faseamento', desc: 'Sua Esquiva anula 100% do dano físico (não apenas 50%).' } }
        ]
    },
    dano_terra: {
        word: 'Terremoto', icon: 'arena-mountain', style: 'residencia',
        aura: 'dano de terra + você GANHA muralha física ao jogar; a residência fica no campo (+2 dano em golpes de terra)',
        branches: [
            { key: 'monolito', name: 'Monólito', tagline: 'erga o que não cai',
              t1: { name: 'Núcleo de Granito', desc: 'A residência é inabalável: sua muralha ganha +2 de escudo físico extra.' },
              t2: { name: 'Aura Sísmica', desc: 'A residência dá +4 de dano mágico aos seus golpes de terra (antes eram +2).' } },
            { key: 'abundancia', name: 'Abundância', tagline: 'a terra provê',
              t1: { name: 'Pele de Pedra', desc: 'A muralha física desta jogada é DOBRADA.' },
              t2: { name: 'Raízes Profundas', desc: 'Enquanto o Monólito estiver no seu campo, você cura 2 no início do seu turno.' } },
            { key: 'demolicao', name: 'Demolição', tagline: 'quebradeira total',
              t1: { name: 'Cataclisma', desc: 'O golpe também atinge TODAS as criaturas inimigas com 5 de dano.' },
              t2: { name: 'Linha de Trincamento', desc: 'Golpes de terra causam o DOBRO contra criaturas e estruturas.' } }
        ]
    },
    cura: {
        word: 'Bênção', icon: 'arena-heart', style: 'residencia',
        aura: 'restaura vida (o excedente vira escudo) · a residência fica no campo (+2 vida/turno)',
        branches: [
            { key: 'renovacao', name: 'Renovação', tagline: 'vida que retorna',
              t1: { name: 'Vitalidade', desc: '+4 de cura por criatura SUA em campo.' },
              t2: { name: 'Segundo Fôlego', desc: 'O excedente se transforma em escudo MÁGICO no dobro da taxa.' } },
            { key: 'espelho', name: 'Espelho', tagline: 'cura que se protege',
              t1: { name: 'Refletir Energia', desc: 'O excedente vira escudo FÍSICO também (metade de cada).' },
              t2: { name: 'Couraça Vital', desc: 'Em vez de escudo, o excedente vira Barreira de 30%.' } },
            { key: 'purificacao', name: 'Purificação', tagline: 'expulsar a sujeira',
              t1: { name: 'Limpeza', desc: 'A cura também remove Sangramento e Queimadura DE VOCÊ.' },
              t2: { name: 'Santidade', desc: 'A cura desta jogada é TOTAL (você volta ao máximo sempre).' } }
        ]
    },
    defesa: {
        word: 'Bastião', icon: 'arena-shield', style: 'residencia',
        aura: 'escudo físico + Espinhos (4, 2 turnos) · a residência fica no campo (+1 escudo físico/turno)',
        branches: [
            { key: 'fortaleza', name: 'Fortaleza', tagline: 'uma parede de espinhos',
              t1: { name: 'Espinhos Duradouros', desc: 'Espinhos duram +1 turno (3 no total).' },
              t2: { name: 'Espinhos Totais', desc: 'Espinhos refletem também dano MÁGICO sofrido pelo Bastião.' } },
            { key: 'contraataque', name: 'Contra-ataque', tagline: 'cada pancada dói nos dois',
              t1: { name: 'Riposta', desc: 'Ao refletir dano com Espinhos, você COMPRA 1 carta.' },
              t2: { name: 'Mártir de Ferro', desc: 'Cada golpe que seus Espinhos devolvem te cura 4.' } },
            { key: 'muralha', name: 'Muralha de Aço', tagline: 'nada passa',
              t1: { name: 'Baluarte', desc: 'Você é IMUNE a dano físico neste turno.' },
              t2: { name: 'Muro Perfeito', desc: 'Espinhos causam 50% a mais de dano e ignoram Barreiras.' } }
        ]
    },
    defesa_magica: {
        word: 'Véu', icon: 'arena-shield-mag', style: 'residencia',
        aura: 'escudo mágico + Barreira (−25% dano mágico, 2 cargas) · a residência fica no campo (+1 escudo mágico/turno)',
        branches: [
            { key: 'prisao', name: 'Prisão', tagline: 'a barreira manda',
              t1: { name: 'Barreira Total', desc: 'A PRIMEIRA carga da Barreira absorve 100% do dano.' },
              t2: { name: 'Santuário', desc: 'Você NÃO pode ser atordoado enquanto tiver Barreira.' } },
            { key: 'reflexao', name: 'Reflexão', tagline: 'devolva o que veio',
              t1: { name: 'Transubstanciação', desc: '50% do dano mágico ABSORVIDO pela Barreira é DEVOLVIDO ao lançador.' },
              t2: { name: 'Descarga', desc: 'Se sua Barreira zerar as cargas, o rival sofre Queimadura 4/turno (2 turnos).' } },
            { key: 'santuario', name: 'Santuário', tagline: 'fortaleza interior',
              t1: { name: 'Afinidade Etérea', desc: 'No início do seu turno, +2 de escudo mágico EXTRA.' },
              t2: { name: 'Ápice', desc: 'Enquanto você tiver Barreira, você cura 3 no início do seu turno.' } }
        ]
    },
    invocacao: {
        word: 'Invocação', icon: 'arena-moon', style: 'summon',
        aura: 'criatura na frente golpeando pelo dobro do poder por 3 turnos',
        branches: [
            { key: 'ferocidade', name: 'Ferocidade', tagline: 'sangue frio, garras quentes',
              t1: { name: 'Carga Imediata', desc: 'A criatura ataca IMEDIATAMENTE ao ser invocada (50% da força).' },
              t2: { name: 'Fúria Primordial', desc: 'O golpe da criatura ignora o escudo físico.' } },
            { key: 'horda', name: 'Horda', tagline: 'um exército de um só gesto',
              t1: { name: 'Enxame', desc: 'Invoca 2 criaturas MENORES (poder 2, 2 turnos) em vez de uma.' },
              t2: { name: 'Vínculo Vital', desc: 'A criatura te cura 2 a cada golpe que ela dá.' } },
            { key: 'retorno', name: 'Retorno', tagline: 'a morte é só um intervalo',
              t1: { name: 'Persistência', desc: 'A criatura dura +2 turnos.' },
              t2: { name: 'Último Suspiro', desc: 'Quando a criatura expira, ela EXPLODE: 6 direto na vida do rival.' } }
        ]
    },
    estrutura: {
        word: 'Estrutura', icon: 'arena-tower', style: 'estrutura',
        aura: 'dano imediato + dano mágico por turno + cura 1/turno · fica na retaguarda',
        branches: [
            { key: 'industrial', name: 'Poder Industrial', tagline: 'a máquina que nutre',
              t1: { name: 'Sobrecarga', desc: 'A estrutura cura você +3 por turno (em vez de 1).' },
              t2: { name: 'Núcleo de Gênese', desc: 'A estrutura cura também 2 de escudo MÁGICO por turno.' } },
            { key: 'artilharia', name: 'Artilharia', tagline: 'canhão de longo alcance',
              t1: { name: 'Bombardeio', desc: 'A estrutura atinge também as CRIATURAS inimigas com 3.' },
              t2: { name: 'Mina Terrestre', desc: 'A estrutura IGNORA o escudo mágico da retaguarda… atravessa tudo.' } },
            { key: 'fortaleza', name: 'Bastião Industrial', tagline: 'para o desespero',
              t1: { name: 'Último Recurso', desc: 'Com 20 de vida ou menos, a estrutura causa o DOBRO.' },
              t2: { name: 'Baluarte Vivo', desc: 'Enquanto você tiver a estrutura, seu escudo físico +4.' } }
        ]
    }
};
const ARENA_EVO_ORDER = ['dano', 'dano_fogo', 'dano_agua', 'dano_ar', 'dano_terra', 'cura', 'defesa', 'defesa_magica', 'invocacao', 'estrutura'];
const arenaEvoOf = (cardId) => ({ branch: '', t1: false, t2: false, ...(economyState?.arenaEvo?.[cardId] || {}) });
const arenaEvoPathCost = (tierIdx) => (tierIdx === 1 ? ARENA_EVO_T1 : ARENA_EVO_T2);
const arenaRelicOwned = (relicId) => (economyState?.arenaRelics || []).includes(relicId);
const arenaRelicEquippedOn = (cardId) => economyState?.arenaRelicEquips?.[cardId] || '';

/* Glifo vetorial (SVG) por categoria — sem emojis na Arena */
const ARENA_CATEGORY_GLYPHS = { dano: 'arena-sword', dano_fogo: 'arena-flame', dano_agua: 'arena-droplet', dano_ar: 'arena-wind', dano_terra: 'arena-mountain', cura: 'arena-heart', defesa: 'arena-shield', defesa_magica: 'arena-shield-mag', invocacao: 'arena-moon', estrutura: 'arena-tower' };
const arenaCatGlyphId = (catId) => ARENA_CATEGORY_GLYPHS[catId] || 'arena-swords';
const arenaCatIconSVG = (catId, size = 16) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><use href="#${arenaCatGlyphId(catId)}"></use></svg>`;
const arenaHexIconSVG = (size = 12) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><use href="#arena-hex"></use></svg>`;

/* ============ ARENA 2.0 — Traços de efeito (10 por categoria · 100 no total) ============
   Cada carta forjada escolhe UM traço. O traço define a mecânica; a Evolução (patamares)
   muda a mecânica de novo por cima. Traço ausente (cartas antigas) = traço 1 da categoria. */
const ARENA_EFFECTS = {
    dano: [
        { id: 'golpe_sombrio', name: 'Golpe Sombrio', desc: (b) => `Causa ${b} de dano físico + Sangramento 2/turno (2 turnos, ignora escudos) e deixa um Resquício no campo.`, mech: { bleed: { dmg: 2, turns: 2 } } },
        { id: 'lamina_sangrenta', name: 'Lâmina Sangrenta', desc: (b) => `Causa ${b} de dano físico + Sangramento 4/turno (2 turnos, ignora escudos) e deixa um Resquício.`, mech: { bleed: { dmg: 4, turns: 2 } } },
        { id: 'estocada_perfurante', name: 'Estocada Perfurante', desc: (b) => `Causa ${b} de dano físico e ATRAVESSA o escudo físico, indo direto na vida + Sangramento.`, mech: { piercePhys: true, bleed: { dmg: 2, turns: 2 } } },
        { id: 'danca_lascas', name: 'Dança das Lascas', desc: (b) => `Dois golpes de ${Math.max(1, Math.round(b * 0.6))} cada (total ${Math.max(1, Math.round(b * 0.6)) * 2}) + Sangramento.`, mech: { hits: 2, hitPct: 0.6, bleed: { dmg: 2, turns: 2 } } },
        { id: 'sentenca', name: 'Sentença do Pai', desc: (b) => `Causa ${b} de dano físico; contra alvo com 25% de vida ou menos, +60% (${Math.round(b * 1.6)}) + Sangramento.`, mech: { doubleIfLowHp: 0.6, bleed: { dmg: 2, turns: 2 } } },
        { id: 'laceracao', name: 'Laceração Cruel', desc: (b) => `Causa ${b} de dano físico; o Sangramento causa o DOBRO contra alvo com 50% de vida ou menos.`, mech: { bleed: { dmg: 2, turns: 2, vsWounded: true } } },
        { id: 'fonte_carmesim', name: 'Fonte Carmesim', desc: (b) => `Causa ${b} de dano físico e VOCÊ SE CURA 50% do que causou + Sangramento.`, mech: { healOnDmgPct: 0.5, bleed: { dmg: 2, turns: 2 } } },
        { id: 'aniquilar', name: 'Aniquilar', desc: (b) => `Causa ${Math.round(b * 0.6)} de dano físico (−40%) que IGNORA Espinhos e Esquiva do alvo. Sem Sangramento.`, mech: { dmgMult: 0.6, ignoreThorns: true, ignoreDodge: true, bleed: false } },
        { id: 'furia_tropeiro', name: 'Fúria do Tropeiro', desc: (b) => `Causa ${b} de dano físico + 2 por criatura SUA em campo + Sangramento.`, mech: { perAllySummon: 2, bleed: { dmg: 2, turns: 2 } } },
        { id: 'ferida_aberta', name: 'Ferida Aberta', desc: (b) => `Causa ${b} de dano físico + Sangramento 2/turno por 3 turnos; a cada turno que o alvo sangrar, VOCÊ compra 1.`, mech: { bleed: { dmg: 2, turns: 3, draw: true } } }
    ],
    dano_fogo: [
        { id: 'labareda_sol', name: 'Labareda de Sol', desc: (b) => `Causa ${b} de dano de fogo + Queimadura 2/turno (2 turnos) e deixa um Resquício.`, mech: { burn: { dmg: 2, turns: 2 } } },
        { id: 'propagacao', name: 'Propagação', desc: (b) => `Causa ${b} de fogo + Queimadura e ALCANÇA TODAS as criaturas inimigas com 4 de dano.`, mech: { dmgAllCreatures: 4, burn: { dmg: 2, turns: 2 } } },
        { id: 'roubo_chamas', name: 'Roubo de Chamas', desc: (b) => `Causa ${b} de dano de fogo e VOCÊ SE CURA 50% do que causou + Queimadura.`, mech: { healOnDmgPct: 0.5, burn: { dmg: 2, turns: 2 } } },
        { id: 'combustao', name: 'Combustão', desc: (b) => `Causa ${b} de fogo + Queimadura; contra alvo SEM NENHUM escudo, o dano é DOBRADO (${b * 2}).`, mech: { doubleIfNoShields: 1, burn: { dmg: 2, turns: 2 } } },
        { id: 'brasa_eterna', name: 'Brasa Eterna', desc: (b) => `Causa ${b} de fogo; a Queimadura NÃO EXPIRA enquanto você tiver uma Estrutura em campo.`, mech: { burn: { dmg: 2, turns: 2, eternal: true } } },
        { id: 'marca_cinza', name: 'Marca de Cinza', desc: (b) => `Causa ${b} de fogo; cada turno que o alvo queimar, a Queimadura ganha +2 (até +6).`, mech: { burn: { dmg: 2, turns: 2, mark: 0 } } },
        { id: 'chama_perfurante', name: 'Chama Perfurante', desc: (b) => `Causa ${b} de fogo ATRAVESSANDO o escudo mágico (Barreira ainda funciona) + Queimadura.`, mech: { pierceMag: true, burn: { dmg: 2, turns: 2 } } },
        { id: 'inferno_crescente', name: 'Inferno Crescente', desc: (b) => `Causa ${b} de fogo; contra alvo JÁ EM CHAMAS, +60% (${Math.round(b * 1.6)}) + Queimadura.`, mech: { burningMult: 0.6, burn: { dmg: 2, turns: 2 } } },
        { id: 'chama_purificadora', name: 'Chama Purificadora', desc: (b) => `Causa ${b} de fogo + Queimadura e REMOVE a sua ferida (Sangramento e Queimadura de você).`, mech: { clearWound: true, burn: { dmg: 2, turns: 2 } } },
        { id: 'chama_vingativa', name: 'Chama Vingativa', desc: (b) => `Causa ${b} de fogo + Queimadura; se VOCÊ estiver ferido, +60% (${Math.round(b * 1.6)}).`, mech: { wrathMult: 0.6, burn: { dmg: 2, turns: 2 } } }
    ],
    dano_agua: [
        { id: 'mare_mansa', name: 'Maré Mansa', desc: (b) => `Rói 3 de escudo mágico e causa ${b} de água + deixa um Resquício.`, mech: { erodeMag: 3 } },
        { id: 'erosao_total', name: 'Erosão Total', desc: (b) => `Rói 3 de escudo mágico E 3 de escudo físico; causa ${b} de água.`, mech: { erodeMag: 3, erodePhys: 3 } },
        { id: 'corrente_absorvente', name: 'Corrente Absorvente', desc: (b) => `Rói 3 de escudo mágico (+${b} de água) e você GANHA escudo mágico igual ao total corroído.`, mech: { erodeMag: 3, absorbEroded: true } },
        { id: 'encharcar', name: 'Encharcar', desc: (b) => `Rói 3 de escudo mágico, causa ${b} de água e o alvo FICA ATORDOADO (não compra no próximo turno).`, mech: { erodeMag: 3, stun: 1 } },
        { id: 'ressaca', name: 'Ressaca', desc: (b) => `Rói 3 de escudo mágico, causa ${b} de água; contra alvo JÁ ATORDOADO, +50% (${Math.round(b * 1.5)}).`, mech: { erodeMag: 3, doubleIfStunned: 0.5 } },
        { id: 'fissura', name: 'Fissura', desc: (b) => `Rói 3 de escudo mágico, causa ${b} de água; metade do dano IGNORA o escudo mágico.`, mech: { erodeMag: 3, pierceHalf: true } },
        { id: 'transbordar', name: 'Transbordar', desc: (b) => `Rói 3 de escudo mágico e causa ${b} de água; com escudos do alvo ZERADOS, também atinge TODAS as criaturas inimigas (5).`, mech: { erodeMag: 3, allIfNoShieldsCreatures: 5 } },
        { id: 'maremoto', name: 'Maremoto', desc: (b) => `Rói 3 de escudo mágico e causa ${b} de água +20% por criatura SUA em campo.`, mech: { erodeMag: 3, summonDmgPct: 0.2 } },
        { id: 'abraco_sal', name: 'Abraço de Sal', desc: (b) => `Rói 3 de escudo mágico, causa ${b} de água e você ganha 6 de escudo mágico.`, mech: { erodeMag: 3, shieldMagFlat: 6 } },
        { id: 'correnteza_profunda', name: 'Correnteza Profunda', desc: (b) => `Rói 6 (o DOBRO) de escudo mágico e causa ${b} de água.`, mech: { erodeMag: 6 } }
    ],
    dano_ar: [
        { id: 'rajada_sertaneja', name: 'Rajada Sertaneja', desc: (b) => `Causa ${b} DIRETO na vida (ignora escudos) + atordoa (rival não compra no próximo turno) + Resquício.`, mech: { stun: 1 } },
        { id: 'turbilhao', name: 'Turbilhão', desc: (b) => `Causa ${b} direto na vida + atordoa por 2 TURNOS (o rival não compra duas vezes).`, mech: { stun: 2 } },
        { id: 'impeto', name: 'Ímpeto', desc: (b) => `Causa ${b} direto na vida + atordoa; contra alvo JÁ ATORDOADO, o golpe é DOBRADO (${b * 2}).`, mech: { stun: 1, doubleIfStunned: 1 } },
        { id: 'fio_cortante', name: 'Fio Cortante', desc: (b) => `Causa ${b} direto na vida + 1 por carta na MÃO DO RIVAL + atordoa.`, mech: { stun: 1, perHandFoe: 1 } },
        { id: 'desarmar', name: 'Desarmar', desc: (b) => `Causa ${b} direto na vida + ATORDOA e ARRANCA 1 carta aleatória da mão do rival.`, mech: { stun: 1, discardFoeRandom: true } },
        { id: 'corte_esquiva', name: 'Corte Esquivado', desc: (b) => `Causa ${b} direto na vida + atordoa e VOCÊ GANHA Esquiva (−50% no próximo dano físico recebido).`, mech: { stun: 1, dodge: 0.5 } },
        { id: 'faseamento', name: 'Faseamento', desc: (b) => `Causa ${b} direto na vida + atordoa e VOCÊ FICA INTANGÍVEL (Esquiva anula 100% do próximo dano físico).`, mech: { stun: 1, dodge: 1 } },
        { id: 'relampeio', name: 'Relampeio', desc: (b) => `Causa ${Math.round(b * 1.8)} direto na vida (+80%!) mas NÃO atordoa.`, mech: { stun: 0, dmgMult: 1.8 } },
        { id: 'vendaval_ascendente', name: 'Vendaval Ascendente', desc: (b) => `Causa ${b} direto na vida e VOCÊ COMPRA 2 cartas.`, mech: { stun: 0, drawOnPlay: 2 } },
        { id: 'olho_tormento', name: 'Olho do Tormento', desc: (b) => `Causa ${b} direto na vida + atordoa e VOCÊ SE CURA 4.`, mech: { stun: 1, healFlat: 4 } }
    ],
    dano_terra: [
        { id: 'monolito', name: 'Monólito', desc: (b) => `Causa ${b} de dano de terra + 2 de muralha física; a residência FICA NO CAMPO (+2 dano em golpes de terra).`, mech: {} },
        { id: 'nucleo_granito', name: 'Núcleo de Granito', desc: (b) => `Causa ${b} de terra + 4 de muralha; a residência FICA NO CAMPO (+2).`, mech: { wallBonus: 2 } },
        { id: 'pele_pedra', name: 'Pele de Pedra', desc: (b) => `Causa ${b} de terra + muralha física DOBRADA (4); a residência FICA NO CAMPO.`, mech: { wallDouble: true } },
        { id: 'raizes_profundas', name: 'Raízes Profundas', desc: (b) => `Causa ${b} de terra + 2 de muralha; a residência FICA NO CAMPO e você CURA 2 no início de cada turno.`, mech: { rootsHeal: true } },
        { id: 'cataclisma', name: 'Cataclisma', desc: (b) => `Causa ${b} de terra + atinge TODAS as criaturas inimigas com 5 de dano + residência no campo.`, mech: { dmgAllCreatures: 5 } },
        { id: 'trincamento', name: 'Linha de Trincamento', desc: (b) => `Causa ${b} de terra; o golpe causa o DOBRO contra criaturas e estruturas + residência no campo.`, mech: { trincamento: true } },
        { id: 'aura_sismica', name: 'Aura Sísmica', desc: (b) => `Causa ${b} de terra + 2 de muralha; a residência é AMPLIFICADA (+4 de dano em golpes de terra).`, mech: { residenceAura: 4 } },
        { id: 'terremoto_maior', name: 'Terremoto Maior', desc: (b) => `Causa ${Math.round(b * 1.3)} de terra (+30%!) + 2 de muralha; a residência FICA NO CAMPO.`, mech: { dmgMult: 1.3 } },
        { id: 'abraco_terra', name: 'Abraço da Terra', desc: (b) => `Causa ${b} de terra + 2 de muralha e VOCÊ SE CURA 5; a residência FICA NO CAMPO.`, mech: { healFlat: 5 } },
        { id: 'montanha_inabalavel', name: 'Montanha Inabalável', desc: (b) => `Causa ${b} de terra + 5 de muralha (3+2) e +3 de escudo físico EXTRA; a residência FICA NO CAMPO.`, mech: { wallBonus: 3, shieldPhysFlat: 3 } }
    ],
    cura: [
        { id: 'bencao_sertao', name: 'Benção do Sertão', desc: (b) => `Restaura ${b} de vida (excedente vira 50% escudo mágico); a residência FICA NO CAMPO (+2 vida/turno).`, mech: {} },
        { id: 'vitalidade', name: 'Vitalidade', desc: (b) => `Restaura ${b} de vida + 4 por criatura SUA em campo; a residência FICA NO CAMPO.`, mech: { healPerSummon: 4 } },
        { id: 'segundo_folego', name: 'Segundo Fôlego', desc: (b) => `Restaura ${b} de vida; o EXCEDENTE vira escudo mágico na taxa de 100%; a residência FICA NO CAMPO.`, mech: { overflowAll: true } },
        { id: 'refletir_energia', name: 'Refletir Energia', desc: (b) => `Restaura ${b} de vida; o excedente vira METADE escudo físico e METADE mágico; a residência FICA NO CAMPO.`, mech: { overflowSplit: true } },
        { id: 'couraca_vital', name: 'Couraça Vital', desc: (b) => `Restaura ${b} de vida; o excedente vira uma BARREIRA de 30%; a residência FICA NO CAMPO.`, mech: { overflowBarrier: 0.3 } },
        { id: 'limpeza', name: 'Limpeza', desc: (b) => `Restaura ${b} de vida e ESTANCA a sua ferida (remove Sangramento e Queimadura); a residência FICA NO CAMPO.`, mech: { clearWound: true } },
        { id: 'santidade', name: 'Santidade', desc: (b) => `Restaura TODA a vida (você volta ao máximo sempre); a residência FICA NO CAMPO.`, mech: { fullHeal: true } },
        { id: 'oracao_aco', name: 'Oração de Aço', desc: (b) => `Restaura ${Math.round(b / 2)} de vida (metade), mas você ganha 6 de escudo físico; a residência FICA NO CAMPO.`, mech: { healMult: 0.5, shieldPhysFlat: 6 } },
        { id: 'milagre_menor', name: 'Milagre Menor', desc: (b) => `Restaura ${b} de vida — DOBRADA se você estiver com 30% de vida ou menos; a residência FICA NO CAMPO.`, mech: { lowHpDouble: true } },
        { id: 'oracao_constante', name: 'Oração Constante', desc: (b) => `Restaura ${b} de vida + 3 de escudo físico E 3 de escudo mágico; a residência FICA NO CAMPO.`, mech: { healPhys: 3, healMag: 3 } }
    ],
    defesa: [
        { id: 'bastiao_sertao', name: 'Bastião do Sertão', desc: (b) => `+${b} de escudo físico + Espinhos 4 (2 turnos); a residência FICA NO CAMPO (+1 escudo/turno).`, mech: {} },
        { id: 'espinhos_duraveis', name: 'Espinhos Duradouros', desc: (b) => `+${b} de escudo físico + Espinhos 4 que duram 3 TURNOS; a residência FICA NO CAMPO.`, mech: { thornsTurns: 3 } },
        { id: 'espinhos_totais', name: 'Espinhos Totais', desc: (b) => `+${b} de escudo físico + Espinhos que refletem também dano MÁGICO; a residência FICA NO CAMPO.`, mech: { thornsReflectiveMagic: true } },
        { id: 'riposta', name: 'Riposta', desc: (b) => `+${b} de escudo físico + Espinhos; ao refletir, você COMPRA 1 carta; a residência FICA NO CAMPO.`, mech: { thornsRiposte: true } },
        { id: 'martir_ferro', name: 'Mártir de Ferro', desc: (b) => `+${b} de escudo físico + Espinhos; cada reflexão te CURA 4; a residência FICA NO CAMPO.`, mech: { thornsMartyr: true } },
        { id: 'baluarte', name: 'Baluarte', desc: (b) => `+${b} de escudo físico + Espinhos e você fica IMUNE a dano físico até o seu próximo turno; a residência FICA NO CAMPO.`, mech: { dodge: 1 } },
        { id: 'muro_perfeito', name: 'Muro Perfeito', desc: (b) => `+${b} de escudo físico + Espinhos que causam 50% a MAIS e perfuram Barreiras; a residência FICA NO CAMPO.`, mech: { thornsDirect: true } },
        { id: 'muralha_cinzas', name: 'Muralha de Cinzas', desc: (b) => `+${b + 4} de escudo físico (o base SOMA 4) + Espinhos; a residência FICA NO CAMPO.`, mech: { shieldPhysFlat: 4 } },
        { id: 'fortaleza_viva', name: 'Fortaleza Viva', desc: (b) => `+${b} de escudo físico + Espinhos; as pedras te CURAM 4; a residência FICA NO CAMPO.`, mech: { healFlat: 4 } },
        { id: 'defesa_disciplinar', name: 'Defesa Disciplinada', desc: (b) => `+${b} de escudo físico + Espinhos; o rival PERDE 2 de escudo físico; a residência FICA NO CAMPO.`, mech: { shaveFoePhys: 2 } }
    ],
    defesa_magica: [
        { id: 'veu_orvalho', name: 'Véu de Orvalho', desc: (b) => `+${b} de escudo mágico + Barreira (−25%, 2 cargas); a residência FICA NO CAMPO (+1 escudo mágico/turno).`, mech: {} },
        { id: 'barreira_total', name: 'Barreira Total', desc: (b) => `+${b} de escudo mágico + Barreira cuja PRIMEIRA carga absorve 100%; a residência FICA NO CAMPO.`, mech: { wardFirstFull: true } },
        { id: 'santuario', name: 'Santuário', desc: (b) => `+${b} de escudo mágico + Barreira; enquanto você tiver Barreira, NÃO PODE SER ATORDOADO; a residência FICA NO CAMPO.`, mech: { wardNoStun: true } },
        { id: 'transubstanciacao', name: 'Transubstanciação', desc: (b) => `+${b} de escudo mágico + Barreira; 50% do dano ABSORVIDO é DEVOLVIDO a quem lançou; a residência FICA NO CAMPO.`, mech: { wardReflectBack: true } },
        { id: 'descarga', name: 'Descarga', desc: (b) => `+${b} de escudo mágico + Barreira; se a sua Barreira for ZERADA, o rival estoura em chamas (Queimadura 4); a residência FICA NO CAMPO.`, mech: { wardOnBreak: true } },
        { id: 'afinidade_eterea', name: 'Afinidade Etérea', desc: (b) => `+${b} de escudo mágico + Barreira; no início do turno você ganha +2 de escudo mágico por Véu no campo; a residência FICA NO CAMPO.`, mech: { afinidade: true } },
        { id: 'apice', name: 'Ápice', desc: (b) => `+${b} de escudo mágico + Barreira; enquanto você tiver Barreira, cura 3 no início do turno; a residência FICA NO CAMPO.`, mech: { apice: true } },
        { id: 'veu_profundo', name: 'Véu Profundo', desc: (b) => `+${b} de escudo mágico + Barreira REFORÇADA (−40%, 2 cargas); a residência FICA NO CAMPO.`, mech: { wardPct: 0.4 } },
        { id: 'muralha_astral', name: 'Muralha Astral', desc: (b) => `+${b} de escudo mágico + Barreira com 3 CARGAS (−25% cada); a residência FICA NO CAMPO.`, mech: { wardCharges: 3 } },
        { id: 'veu_espelho', name: 'Véu Espelhado', desc: (b) => `+${b + 3} de escudo mágico (base SOMA 3) + Barreira; a residência FICA NO CAMPO.`, mech: { shieldMagFlat: 3 } }
    ],
    invocacao: [
        { id: 'invocar_alvorada', name: 'Invocar Alvorada', desc: (b, p) => `Invoca uma criatura (poder ${p}, 3 turnos, ${2 + p} de vida) que golpeia ~${p * 2}/turno no início dos seus turnos.`, mech: {} },
        { id: 'carga_imediata', name: 'Carga Imediata', desc: (b, p) => `Invoca a criatura E ela ataca AGORA, com metade da força (${p}).`, mech: { immediateAtkPct: 0.5 } },
        { id: 'furia_primordial', name: 'Fúria Primordial', desc: (b, p) => `Invoca uma criatura cujo golpe IGNORA o escudo físico.`, mech: { fury: true } },
        { id: 'enxame', name: 'Enxame', desc: () => `Invoca 2 criaturas MENORES (poder 2, 2 turnos) em vez de uma. Requer 2 espaços na frente.`, mech: { summonCount: 2, summonPower: 2, summonTurns: 2 } },
        { id: 'vinculo_vital', name: 'Vínculo Vital', desc: (b, p) => `Invoca uma criatura; toda vez que ela golpear, você cura 2.`, mech: { healMe: true } },
        { id: 'persistencia', name: 'Persistência', desc: (b, p) => `Invoca uma criatura que dura 5 TURNOS (+2).`, mech: { persistTurns: 2 } },
        { id: 'ultimo_suspiro', name: 'Último Suspiro', desc: (b, p) => `Invoca uma criatura; ao expirar, ela EXPLODE: 6 direto na vida do rival.`, mech: { deathburst: 6 } },
        { id: 'invocacao_tatica', name: 'Invocação Tática', desc: (b, p) => `Invoca uma criatura com +2 de PODER (poder ${p + 2}).`, mech: { powBonus: 2 } },
        { id: 'pacto_sombra', name: 'Pacto de Sombra', desc: (b, p) => `Você PERDE 3 de vida e invoca uma criatura cujo golpe causa o DOBRO (${p * 4}).`, mech: { shadowPactHp: 3, strikeMult: 2 } },
        { id: 'pacto_reforco', name: 'Pacto de Reforço', desc: (b, p) => `Invoca sua criatura E um reforço menor (poder 2, 2 turnos). Requer 2 espaços na frente.`, mech: { extraSmallSummon: true } }
    ],
    estrutura: [
        { id: 'torre_vigia', name: 'Torre Vigia', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno e cura 1/turno; 8 de vida; fica na retaguarda (máx. 4).`, mech: {} },
        { id: 'sobrecarga', name: 'Sobrecarga', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno e CURA +3 por turno (em vez de 1); 8 de vida.`, mech: { genHeal: 3 } },
        { id: 'nucleo_genese', name: 'Núcleo de Gênese', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno, cura 1 e a torre GERA 2 de escudo mágico por turno; 8 de vida.`, mech: { genMag: 2 } },
        { id: 'bombardeio', name: 'Bombardeio', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno; a cada turno, atinge 3 de TODAS as criaturas inimigas; 8 de vida.`, mech: { bombardCreatures: 3 } },
        { id: 'mina_terrestre', name: 'Mina Terrestre', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno ATRAVESSANDO o escudo mágico; cura 1; 8 de vida.`, mech: { pierceMagTick: true } },
        { id: 'ultimo_recurso', name: 'Último Recurso', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno: DOBRADO enquanto você tiver 20 de vida ou menos; 8 de vida.`, mech: { desperationDouble: true } },
        { id: 'baluarte_vivo', name: 'Baluarte Vivo', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno; enquanto a torre existir, seu escudo físico +4 por turno; 8 de vida.`, mech: { bulwark: 4 } },
        { id: 'torre_devastadora', name: 'Torre Devastadora', desc: (b, p) => `Imediato ${Math.round((Math.max(1, Math.round(p * 2) + 1)) * 1.5)} (+50%!) + tick ${Math.max(1, Math.round(p))}/turno; cura 1; 8 de vida.`, mech: { structImmediateMult: 1.5 } },
        { id: 'fortaleza_montanha', name: 'Fortaleza da Montanha', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno; a torre tem 14 DE VIDA (o dobro); cura 1.`, mech: { structHpBonus: 6 } },
        { id: 'torre_vampirica', name: 'Torre Vampírica', desc: (b, p) => `Imediato ${Math.max(1, Math.round(p * 2) + 1)} + tick ${Math.max(1, Math.round(p))}/turno; cada tick TE CURA 3; 8 de vida.`, mech: { tickHeal: 3 } }
    ]
};
const ARENA_EFFECT_ORDER = Object.keys(ARENA_EFFECTS);
const arenaEffectSpec = (card) => {
    const list = ARENA_EFFECTS[card?.category];
    if (!list) return null;
    if (card?.effect) { const found = list.find((e) => e.id === card.effect); if (found) return found; }
    return list[0];
};
const arenaEffectDesc = (category, effectId, power) => {
    const list = ARENA_EFFECTS[category];
    if (!list) return '';
    const e = (effectId ? list.find((x) => x.id === effectId) : null) || list[0];
    const p = Math.max(1, Number(power) || 1);
    const base = Math.max(1, Math.round(p * 3) + 2);
    return e.desc(base, p);
};
const CSS_FX_IDS = new Set(['flame', 'flash', 'neon', 'sparkle', 'aurora', 'rainbow', 'comet', 'glow', 'shimmer']);
const arenaTraitName = (category, effectId) => {
    const list = ARENA_EFFECTS[category];
    if (!list) return '';
    return (list.find((x) => x.id === effectId) || list[0]).name;
};

const arenaDeckIds = () => (economyState?.arenaDeck || []).filter((id) => typeof id === 'string');
const arenaTreePts = () => Object.values(economyState?.arenaTree || {}).reduce((a, b) => a + (Number(b) || 0), 0);
const arenaCardsById = () => Object.fromEntries(arenaCards.map((c) => [c.id, c]));

/* Moldura equipada (cosmético de carta) — vale pra TODAS as suas cartas */
function myCardFrame() {
    if (!ECO) return null;
    const id = economyState?.cardFrame;
    if (!id) return null;
    if (!(economyState?.cosmetics || []).includes(id)) return null; // apostado/perdido — não possui mais
    return ECO.CARD_COSMETIC_BY_ID?.[id] || null;
}
function cardFaceHTML(card, { mini = false, extraClass = '', attrs = '', frameOverride = null } = {}) {
    const cat = ECO?.CARD_CATEGORY_BY_ID?.[card.category];
    const frame = frameOverride || myCardFrame();
    const style = frame ? `--f1:${safeCssColor(frame.c1)};--f2:${safeCssColor(frame.c2, '#f59e0b')}` : '';
    const tintClass = ARENA_CATEGORY_GLYPHS[card.category] ? `tint-${card.category}` : '';
    const art = sanitizeUrl(card.artUrl || '');
    // Arte: imagem enviada > emblema SVG da categoria (emojis só em cartas antigas)
    const artHtml = art
        ? `<img src="${escapeHtml(art)}" alt="" loading="lazy" onerror="this.remove()">`
        : (card.emoji
            ? `<span class="cf-legacy-emoji">${escapeHtml(card.emoji)}</span>`
            : `<svg class="cf-emblem" viewBox="0 0 24 24" aria-hidden="true"><use href="#${arenaCatGlyphId(card.category)}"></use></svg>`);
    const flavor = card.flavor ? escapeHtml(card.flavor) : '&nbsp;';
    const traitName = card.effect ? arenaTraitName(card.category, card.effect) : '';
    return `<div class="card-face${mini ? ' card-face--mini' : ''} ${tintClass} ${extraClass}" style="${style}" ${attrs}>
        <div class="cf-name">${escapeHtml(card.name || 'Sem nome')}</div>
        <div class="cf-art ${tintClass}">${artHtml}</div>
        ${traitName ? `<div class="cf-effect">${escapeHtml(traitName)}</div>` : ''}
        <div class="cf-flavor">${flavor}</div>
        <div class="cf-bottom">
            <span class="cf-gem cf-cost" title="Custo no deck">${Number(card.cost) || 1}</span>
            <span class="cf-cat">${arenaCatIconSVG(card.category, 12)}${escapeHtml(cat?.word || card.category || '')}</span>
            <span class="cf-gem cf-power" title="Poder do efeito">${Number(card.power) || 1}</span>
        </div>
    </div>`;
}
function arenaCardThumbHTML(c) {
    const tintClass = ARENA_CATEGORY_GLYPHS[c.category] ? `tint-${c.category}` : '';
    const art = sanitizeUrl(c.artUrl || '');
    const inner = art
        ? `<img src="${escapeHtml(art)}" alt="" loading="lazy" onerror="this.remove()">`
        : (c.emoji
            ? `<span class="arena-legacy-emoji">${escapeHtml(c.emoji)}</span>`
            : `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${arenaCatGlyphId(c.category)}"></use></svg>`);
    return `<span class="arena-deck-thumb ${tintClass}">${inner}</span>`;
}

/* ---------- Deck: estatísticas e validação ---------- */
function arenaDeckStats(ids = arenaDeckIds()) {
    const byId = arenaCardsById();
    let points = 0;
    const counts = {};
    const cards = [];
    for (const id of ids) {
        const c = byId[id];
        if (!c) continue;
        points += Number(c.cost) || 0;
        counts[c.category] = (counts[c.category] || 0) + 1;
        cards.push(c);
    }
    return { points, counts, cards, size: cards.length };
}
function arenaTreeBonusFor(catId, counts = arenaDeckStats().counts, tree = economyState?.arenaTree || {}) {
    const pts = Math.max(0, Number(tree[catId]) || 0);
    const affinity = Number(counts[catId]) || 0;
    const mult = 1 + pts * 0.06 + affinity * 0.02;
    return { pts, affinity, mult, pct: Math.round((mult - 1) * 100) };
}
function validateArenaDeck() {
    const stats = arenaDeckStats();
    if (stats.size < ARENA_DECK_MIN) {
        const missing = arenaDeckIds().length - stats.size;
        const reason = missing > 0
            ? `${missing} carta(s) do seu deck não carregaram — confira se as regras do Firestore foram publicadas`
            : `monte um deck com pelo menos ${ARENA_DECK_MIN} cartas (hoje: ${stats.size})`;
        return { ok: false, reason, ...stats };
    }
    if (stats.points > ARENA_DECK_MAX_POINTS) return { ok: false, reason: `deck com ${stats.points} pts — o limite é ${ARENA_DECK_MAX_POINTS}`, ...stats };
    return { ok: true, ...stats };
}
function arenaTreePointsUsed() { return arenaTreePts(); }

/* ---------- Cartas: CRUD ---------- */
async function loadArenaCards() {
    if (!currentUser) return;
    try {
        const snap = await getDocs(query(collection(db, 'cards'), where('ownerId', '==', currentUser.uid)));
        arenaCards = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        arenaCards.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    } catch (err) {
        console.warn('Não consegui carregar suas cartas (rules publicadas?):', err?.message);
        arenaCards = [];
    }
    renderArenaCardsUI();
}
function renderArenaCardsUI() {
    renderArenaDeckPane();
    renderArenaCardsGrid();
    updateArenaDeckCheck();
}
function renderArenaCardsGrid() {
    const grid = $('#arena-cards-grid');
    const countEl = $('#arena-cards-count');
    if (!grid) return;
    if (countEl) countEl.textContent = `${arenaCards.length}/${ARENA_CARD_LIMIT}`;
    const deckSet = new Set(arenaDeckIds());
    grid.innerHTML = arenaCards.length
        ? arenaCards.map((c) => { const evo = arenaEvoOf(c.id); const evoTier = (evo.t1 ? 1 : 0) + (evo.t2 ? 1 : 0); const evoWord = ARENA_EVO[c.category]?.word || 'Evolução'; return `<div class="card-in-grid">
            ${cardFaceHTML(c, { mini: true })}
            <div class="card-in-grid-actions">
                <button class="card-deck-toggle${deckSet.has(c.id) ? ' indk' : ''}" data-arena-deck-toggle="${escapeHtml(c.id)}">${deckSet.has(c.id) ? '✓ No deck' : '+ Deck'}</button>
                <button class="card-upgrade" data-arena-card-upgrade="${escapeHtml(c.id)}" title="Evolução ${escapeHtml(evoWord)}: escolha o caminho e evolua a carta">✦${evoTier > 0 ? `<span class="up-count">${evoTier}</span>` : ''}</button>
                <button class="card-delete" data-arena-card-delete="${escapeHtml(c.id)}" aria-label="Apagar carta" title="Apagar carta"><svg viewBox="0 0 24 24"><use href="#arena-trash"></use></svg></button>
            </div>
        </div>`; }).join('')
        : `<div class="arena-empty">
            <svg viewBox="0 0 24 24"><use href="#arena-cards"></use></svg>
            <b>Nenhuma carta ainda</b>
            <span>Forje sua primeira carta na aba Forja.</span>
            <button class="arena-btn arena-btn-primary arena-btn-sm" data-arena-tab="create" type="button"><svg viewBox="0 0 24 24"><use href="#arena-sparkles"></use></svg>Forjar carta</button>
        </div>`;
}
const arenaNormalizeName = (value = '') => String(value).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const arenaCollapseSpaces = (value = '') => String(value).replace(/\s+/g, ' ').trim();
async function saveArenaCard() {
    if (!currentUser || arenaSaveBusy) return;
    if (arenaCards.length >= ARENA_CARD_LIMIT) { showToast(`Teto de ${ARENA_CARD_LIMIT} cartas — apague uma pra criar outra.`, 'warn'); return; }
    const name = arenaCollapseSpaces($('#ac-name')?.value || '');
    const flavor = arenaCollapseSpaces($('#ac-flavor')?.value || '').slice(0, 120);
    const rawUrl = ($('#ac-art-url')?.value || '').trim();
    const artUrl = rawUrl ? (sanitizeUrl(rawUrl)?.slice(0, ARENA_ART_MAX) || '') : '';
    const category = $('#ac-category')?.value || 'dano';
    const cost = Math.min(5, Math.max(1, Number(arenaDraft.cost) || 3));
    const power = Math.min(5, Math.max(1, Number(arenaDraft.power) || 3));
    const effect = forgeEffectId(category);
    if (name.length < 3) { showToast('Dê um nome com pelo menos 3 letras.', 'warn'); return; }
    if (rawUrl && !artUrl) { showToast('Esse link de imagem não é válido (use http/https).', 'warn'); return; }
    if (!ECO?.CARD_CATEGORY_BY_ID?.[category]) { showToast('Categoria inválida.', 'error'); return; }
    const dupe = arenaCards.find((c) => arenaNormalizeName(c.name) === arenaNormalizeName(name));
    if (dupe) { showToast(`Você já tem “${dupe.name}”. Escolha outro nome ou apague-a.`, 'warn'); return; }
    const btn = $('#ac-save-btn');
    const label = btn?.querySelector('.btn-label');
    arenaSaveBusy = true;
    if (btn) btn.disabled = true;
    if (label) label.textContent = 'Forjando…';
    try {
        await obvAddDoc(collection(db, 'cards'), {
            ownerId: currentUser.uid,
            ownerName: currentUserProfile.name || 'Usuário',
            ownerAvatar: currentUserProfile.avatarUrl || '',
            name, flavor,
            emoji: '',
            artUrl: artUrl || '',
            category, cost, power, effect,
            createdAt: serverTimestamp()
        });
        showToast(`“${name}” forjada! Boa sorte na Arena.`, 'success', 3500);
        vibrate([12, 40, 12]);
        if ($('#ac-name')) $('#ac-name').value = '';
        if ($('#ac-flavor')) $('#ac-flavor').value = '';
        if ($('#ac-art-url')) $('#ac-art-url').value = '';
        arenaDraft.artUrl = '';
        arenaDraft.cost = 3;
        arenaDraft.power = 3;
        arenaDraft.effect = '';
        arenaSyncPips();
        renderArenaEffectGrid();
        const counter = $('#ac-flavor-count');
        if (counter) counter.textContent = '0/120';
        const clearBtn = $('#ac-art-clear');
        if (clearBtn) clearBtn.hidden = true;
        renderArenaCreatePreview();
        await loadArenaCards();
        setArenaTab('cards');
    } catch (err) {
        console.warn('Falha ao criar carta:', err?.message);
        showToast('Não consegui salvar a carta. Verifique se as rules da Arena foram publicadas.', 'error', 5000);
    } finally {
        arenaSaveBusy = false;
        if (btn) btn.disabled = false;
        if (label) label.textContent = 'Forjar carta';
    }
}
async function deleteArenaCard(id) {
    const card = arenaCards.find((c) => c.id === id);
    const ok = await gvConfirm({ emoji: '🗑️', title: 'Apagar carta?', message: card ? `“${card.name}” será apagada para sempre.` : 'A carta será apagada.', okLabel: 'Apagar' });
    if (!ok) return;
    try {
        await obvDeleteDoc(doc(db, 'cards', id));
    } catch (err) {
        console.warn(err);
        showToast('Não consegui apagar a carta.', 'error'); return;
    }
    const deck = arenaDeckIds().filter((x) => x !== id);
    await saveEconomy({ arenaDeck: deck });
    showToast('Carta apagada.', 'info');
    await loadArenaCards();
}

/* ---------- Deck ---------- */
async function toggleArenaCardInDeck(id) {
    const deck = arenaDeckIds();
    const idx = deck.indexOf(id);
    if (idx >= 0) {
        await saveEconomy({ arenaDeck: deck.filter((x) => x !== id) });
        renderArenaCardsUI();
        return;
    }
    const card = arenaCards.find((c) => c.id === id);
    if (!card) return;
    const stats = arenaDeckStats(deck);
    if (stats.points + (Number(card.cost) || 0) > ARENA_DECK_MAX_POINTS) {
        showToast(`Deck cheio! “${card.name}” custa ${card.cost} pts (${stats.points}/${ARENA_DECK_MAX_POINTS})`, 'warn');
        return;
    }
    await saveEconomy({ arenaDeck: [...deck, id] });
    vibrate(8);
    renderArenaCardsUI();
}
function renderArenaDeckPane() {
    const stats = arenaDeckStats();
    const pts = $('#arena-deck-points');
    if (pts) pts.textContent = String(stats.points);
    const count = $('#arena-deck-count');
    if (count) count.textContent = `${stats.size} carta${stats.size === 1 ? '' : 's'}`;
    const size = $('#arena-deck-size');
    if (size) size.textContent = stats.size ? `${stats.points}/${ARENA_DECK_MAX_POINTS} pts · ${stats.size}` : 'vazio';
    const deckMeter = $('#arena-deck-meter');
    if (deckMeter) deckMeter.style.width = `${Math.min(100, (stats.points / ARENA_DECK_MAX_POINTS) * 100)}%`;
    const list = $('#arena-deck-list');
    if (list) {
        list.innerHTML = stats.cards.length
            ? stats.cards.map((c) => `<button class="arena-deck-row" data-arena-deck-toggle="${escapeHtml(c.id)}" title="Tocar para tirar do deck" aria-label="Remover ${escapeHtml(c.name)} do deck">
                ${arenaCardThumbHTML(c)}
                <span class="arena-deck-info"><span class="arena-deck-name">${escapeHtml(c.name)}</span><span class="arena-deck-meta tint-${ARENA_CATEGORY_GLYPHS[c.category] ? escapeHtml(c.category) : ''}">${arenaCatIconSVG(c.category, 12)}<span>${escapeHtml(ECO?.CARD_CATEGORY_BY_ID?.[c.category]?.word || c.category || '')}</span></span></span>
                <span class="arena-deck-cost" title="Custo em pontos do deck">${arenaHexIconSVG()}${Number(c.cost) || 1}</span>
                <span class="arena-deck-remove" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#arena-minus"></use></svg></span>
            </button>`).join('')
            : `<div class="arena-deck-empty">
                <svg viewBox="0 0 24 24"><use href="#arena-layers"></use></svg>
                <b>Deck vazio</b>
                <span>Monte até ${ARENA_DECK_MAX_POINTS} pontos de cartas na aba Cartas.</span>
                <button class="arena-btn arena-btn-ghost arena-btn-sm" data-arena-tab="cards" type="button"><svg viewBox="0 0 24 24"><use href="#arena-cards"></use></svg>Ver minhas cartas</button>
            </div>`;
    }
    renderArenaTree();
}
function renderArenaTree() {
    const wrap = $('#arena-tree');
    const totalEl = $('#arena-tree-points');
    if (!wrap || !ECO) return;
    const tree = economyState?.arenaTree || {};
    const used = arenaTreePointsUsed();
    if (totalEl) totalEl.textContent = String(used);
    const treeMeter = $('#arena-tree-meter');
    if (treeMeter) treeMeter.style.width = `${Math.min(100, (used / ARENA_TREE_MAX) * 100)}%`;
    const stats = arenaDeckStats();
    wrap.innerHTML = ECO.CARD_CATEGORIES.map((cat) => {
        const bonus = arenaTreeBonusFor(cat.id, stats.counts, tree);
        const pts = bonus.pts;
        const tint = `tint-${cat.id}`;
        return `<div class="arena-tree-row ${tint}${pts > 0 ? ' has-points' : ''}">
            <span class="tree-badge">${arenaCatIconSVG(cat.id, 19)}</span>
            <span class="tree-info">
                <span class="tree-name">${escapeHtml(cat.word)}</span>
                <span class="tree-bonus"><b>+${bonus.pct}%</b> · árvore ${pts} pt${pts === 1 ? '' : 's'} + ${bonus.affinity} carta${bonus.affinity === 1 ? '' : 's'} no deck</span>
            </span>
            <span class="tree-controls">
                <button class="tree-btn" data-arena-tree="${cat.id}" data-delta="-1" ${pts <= 0 ? 'disabled' : ''} aria-label="Tirar 1 ponto de ${escapeHtml(cat.word)}"><svg viewBox="0 0 24 24"><use href="#arena-minus"></use></svg></button>
                <span class="tree-pts">${pts}</span>
                <button class="tree-btn" data-arena-tree="${cat.id}" data-delta="1" ${used >= ARENA_TREE_MAX ? 'disabled' : ''} aria-label="Pôr 1 ponto em ${escapeHtml(cat.word)}"><svg viewBox="0 0 24 24"><use href="#arena-plus"></use></svg></button>
            </span>
        </div>`;
    }).join('');
}
async function adjustArenaTree(catId, delta) {
    if (!economyState) return;
    const tree = { ...(economyState.arenaTree || {}) };
    const cur = Math.max(0, Number(tree[catId]) || 0);
    if (delta > 0 && arenaTreePointsUsed() >= ARENA_TREE_MAX) { showToast(`Árvore cheia! São ${ARENA_TREE_MAX} pontos no total 🌳`, 'warn'); return; }
    const next = Math.max(0, Math.min(ARENA_TREE_MAX, cur + delta));
    if (next === 0) delete tree[catId]; else tree[catId] = next;
    await saveEconomy({ arenaTree: tree });
    renderArenaCardsUI();
}

/* ---------- Loja: cosméticos de carta (molduras) ---------- */
function renderCardCosmeticShop() {
    const grid = $('#card-cosmetic-grid');
    if (!grid || !ECO?.CARD_COSMETICS) return;
    const owned = new Set(economyState?.cosmetics || []);
    const equipped = economyState?.cardFrame || '';
    grid.innerHTML = ECO.CARD_COSMETICS.map((c) => {
        const isOwned = owned.has(c.id);
        const isEquipped = equipped === c.id;
        let btn;
        if (isEquipped) btn = '<button class="cosmetic-buy equipped" disabled>⭐ Em uso</button>';
        else if (isOwned) btn = `<button class="cosmetic-buy owned" data-equip-card-frame="${escapeHtml(c.id)}">🃏 Usar nas cartas</button>`;
        else btn = `<button class="cosmetic-buy" data-buy-card-frame="${escapeHtml(c.id)}">🪙 ${c.price.toLocaleString('pt-BR')}</button>`;
        return `<div class="cosmetic-card" title="${escapeHtml(c.name)} — ${escapeHtml(c.rarityName)}">
            <span class="cosmetic-emoji" style="background:linear-gradient(160deg, ${safeCssColor(c.c1)}, ${safeCssColor(c.c2, '#f59e0b')});border-radius:14px;display:flex;align-items:center;justify-content:center;width:64px;height:88px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.18), 0 4px 12px rgba(0,0,0,.4);font-size:30px">🃏</span>
            <span class="cosmetic-name">${escapeHtml(c.name)}</span>
            <span class="rarity-chip rarity-${safeCssSlug(c.rarity)}">${escapeHtml(c.rarityName)}</span>
            <span class="cosmetic-effect">${escapeHtml(c.desc || '')}</span>
            ${isOwned ? '' : `<span class="cosmetic-price">🪙 ${c.price.toLocaleString('pt-BR')}</span>`}
            ${btn}
        </div>`;
    }).join('');
    renderArenaRelicShop();
}
async function buyCardFrame(id) {
    const c = ECO?.CARD_COSMETIC_BY_ID?.[id];
    if (!c || !economyState) return;
    if (economyState.cosmetics.includes(id)) { showToast('Você já tem essa moldura ✨', 'info'); return; }
    if (economyState.gold < c.price) { showToast(`Falta gold! São ${fmtGold(c.price)} 🪙`, 'warn'); return; }
    addLedger('compra', `Moldura de carta: ${c.name}`, -c.price);
    await saveEconomy({ gold: economyState.gold - c.price, cosmetics: [...economyState.cosmetics, id] });
    vibrate([12, 40, 12]);
    showToast(`🃏 ${c.name} é sua! Equipe pra mudar todas as cartas.`, 'success', 3500);
}
async function equipCardFrame(id) {
    if (!economyState || !ECO?.CARD_COSMETIC_BY_ID?.[id]) return;
    if (!economyState.cosmetics.includes(id)) { showToast('Compre a moldura antes 🪙', 'warn'); return; }
    const next = economyState.cardFrame === id ? '' : id;
    await saveEconomy({ cardFrame: next });
    const c = ECO.CARD_COSMETIC_BY_ID[id];
    showToast(next ? `🃏 Moldura “${c.name}” aplicada em todas as suas cartas!` : 'Moldura guardada de volta.', 'info');
}

/* ---------- Loja: relíquias da Arena (equipam por carta) ---------- */
function renderArenaRelicShop() {
    const grid = $('#arena-relic-grid');
    if (!grid) return;
    if (!ECO?.ARENA_RELICS) { grid.innerHTML = ''; return; }
    const owned = new Set(economyState?.arenaRelics || []);
    grid.innerHTML = ECO.ARENA_RELICS.map((r) => {
        const has = owned.has(r.id);
        return `<div class="cosmetic-card" title="${escapeHtml(r.name)} — ${escapeHtml(r.desc)}">
            <span class="cosmetic-emoji relic-emoji" style="background:radial-gradient(circle at 42% 38%, ${safeCssColor(r.tint)}66, transparent 72%),linear-gradient(160deg,#1e1b4b,#0f172a);border:1px solid ${safeCssColor(r.tint)}55;border-radius:14px;display:flex;align-items:center;justify-content:center;width:64px;height:64px;font-size:32px">${r.emoji}</span>
            <span class="cosmetic-name">${escapeHtml(r.name)}</span>
            <span class="cosmetic-effect">${escapeHtml(r.desc)}</span>
            ${has ? '<span class="cosmetic-price" style="color:#6ee7b7">✓ Sua</span>' : `<span class="cosmetic-price">🪙 ${r.price.toLocaleString('pt-BR')}</span>`}
            ${has
                ? '<button class="cosmetic-buy equipped" disabled>Equipe na Árvore da carta ✦</button>'
                : `<button class="cosmetic-buy" data-buy-arena-relic="${escapeHtml(r.id)}">Comprar 🪙 ${r.price.toLocaleString('pt-BR')}</button>`}
        </div>`;
    }).join('');
}
async function buyArenaRelic(id) {
    const r = ECO?.ARENA_RELIC_BY_ID?.[id];
    if (!r || !economyState) return;
    if (economyState.arenaRelics.includes(id)) { showToast('Você já tem essa relíquia', 'info'); return; }
    if (economyState.gold < r.price) { showToast(`Falta gold! São ${fmtGold(r.price)} 🪙`, 'warn'); return; }
    addLedger('compra', `Relíquia da Arena: ${r.name}`, -r.price);
    await saveEconomy({ gold: economyState.gold - r.price, arenaRelics: [...economyState.arenaRelics, id] });
    vibrate([12, 40, 12]);
    showToast(`${r.emoji} ${r.name} é sua! Equipe na Árvore da carta.`, 'success', 3500);
    renderArenaRelicShop();
    if (arenaCardTreeOpenId) renderCardTreeModal(); // atualiza o gold do modal aberto
}

/* ---------- Evolução da carta (1 caminho por carta, escolhe-se e evolui em 2 patamares) ---------- */
let arenaCardTreeOpenId = null;
const ARENA_EVO_ORDER_SET = new Set(ARENA_EVO_ORDER);
function arenaEvoPathCostFor(tier) { return tier === 1 ? ARENA_EVO_T1 : ARENA_EVO_T2; }
function openCardTreeModal(cardId) {
    arenaCardTreeOpenId = cardId;
    renderCardTreeModal();
    openModal('arena-card-tree-modal');
}
function renderCardTreeModal() {
    const cardId = arenaCardTreeOpenId;
    if (!cardId || !economyState) return;
    const card = (arenaCards || []).find((c) => c.id === cardId);
    if (!card) return;
    const evo = arenaEvoOf(cardId);
    const profile = ARENA_EVO[card.category];
    const relicId = arenaRelicEquippedOn(cardId);
    const setHtml = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
    setHtml('#ctm-face', cardFaceHTML(card, { mini: true }));
    const goldEl = $('#ctm-gold'); if (goldEl) goldEl.textContent = Math.floor(Number(economyState.gold) || 0).toLocaleString('pt-BR');
    const chosen = profile?.branches.find((b) => b.key === evo.branch);
    const tier = (evo.t1 ? 1 : 0) + (evo.t2 ? 1 : 0);
    const relicBit = relicId && ECO?.ARENA_RELIC_BY_ID?.[relicId] ? ` · ${ECO.ARENA_RELIC_BY_ID[relicId].emoji} ${escapeHtml(ECO.ARENA_RELIC_BY_ID[relicId].name)}` : '';
    const invNow = economyState.inv || {};
    const coresT1 = Number(invNow.core_evo) || 0, coresT2 = Number(invNow.core_primus) || 0;
    setHtml('#ctm-cores', `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-sparkles"></use></svg><b>${coresT1}</b> Núcleo · <b>${coresT2}</b> Duplo <span class="ctm-cores-hint">do Baú — forjados na Mesa 🛠️</span>`);
    setHtml('#ctm-summary', `Traço <b>${escapeHtml(profile?.word || card.category)}</b> · Caminho <b>${chosen ? escapeHtml(chosen.name) : 'não traçado'}</b> · Patamar <b>${tier}/2</b>${relicBit}`);
    if (!profile) { setHtml('#ctm-branches', '<p class="muted">Categoria sem evolução definida.</p>'); }
    else {
        const sealed = !!evo.branch;
        setHtml('#ctm-branches', `<div class="evo-head"><span class="evo-style evo-style--${escapeHtml(profile.style)}">${escapeHtml({rajada: 'Estilo Rajada', residencia: 'Estilo Residência', summon: 'Estilo Invocação', estrutura: 'Estilo Estrutura'}[profile.style] || profile.style)}</span><span class="evo-aura">${escapeHtml(profile.aura)}</span></div>`
            + profile.branches.map((b) => {
                const isChosen = evo.branch === b.key;
                const lockedOut = sealed && !isChosen;
                const t1Owned = isChosen && evo.t1;
                const t2Owned = isChosen && evo.t2;
                const t1Cost = ARENA_EVO_T1, t2Cost = ARENA_EVO_T2;
                const gold = Number(economyState.gold) || 0;
                const canT1 = coresT1 >= 1 || gold >= t1Cost;
                const canT2 = coresT2 >= 1 || gold >= t2Cost;
                const t1Pay = coresT1 >= 1 ? '✦ 1 Núcleo' : `🪙 ${t1Cost.toLocaleString('pt-BR')}`;
                const t2Pay = coresT2 >= 1 ? '✦✦ 1 Primordial' : `🪙 ${t2Cost.toLocaleString('pt-BR')}`;
                const t1Disabled = lockedOut || t1Owned || !canT1;
                const t2Disabled = lockedOut || !t1Owned || t2Owned || !canT2;
                const status = lockedOut ? '🔒 selado' : isChosen ? (t2Owned ? '✔ completo' : t1Owned ? 'T1 ✔' : 'traçado') : 'disponível';
                return `<div class="ctm-branch evo-branch${isChosen ? ' is-chosen' : ''}${lockedOut ? ' is-locked' : ''}">
            <div class="ctm-branch-head">
                <span class="ctm-branch-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${escapeHtml(profile.icon)}"></use></svg></span>
                <span class="ctm-branch-title"><b>${escapeHtml(b.name)} <small style="opacity:.6">${escapeHtml(status)}</small></b><span>${escapeHtml(b.tagline)}</span></span>
            </div>
            <div class="evo-tiers">
                <div class="evo-tier${t1Owned ? ' owned' : ''}">
                    <span class="evo-tier-tag">T1 · Patamar 1</span>
                    <b>${escapeHtml(b.t1.name)}</b>
                    <p>${escapeHtml(b.t1.desc)}</p>
                    <button class="ctm-buy${t1Owned ? ' maxed' : ''}" data-arena-evo="${escapeHtml(b.key)}" data-card-id="${escapeHtml(cardId)}" data-tier="1" ${t1Disabled ? 'disabled' : ''}>${t1Owned ? 'Aprendido ✓' : lockedOut ? 'Caminho selado' : evo.branch === '' ? `Traçar caminho — ${t1Pay}` : `Evoluir — ${t1Pay}`}</button>
                </div>
                <div class="evo-tier${t2Owned ? ' owned' : ''}${!t1Owned && !lockedOut ? ' needs-t1' : ''}">
                    <span class="evo-tier-tag">T2 · Patamar 2</span>
                    <b>${escapeHtml(b.t2.name)}</b>
                    <p>${escapeHtml(b.t2.desc)}</p>
                    <button class="ctm-buy${t2Owned ? ' maxed' : ''}" data-arena-evo="${escapeHtml(b.key)}" data-card-id="${escapeHtml(cardId)}" data-tier="2" ${t2Disabled ? 'disabled' : ''}>${t2Owned ? 'Dominado ✓' : lockedOut ? 'Caminho selado' : !t1Owned ? 'Requer T1' : `Evoluir — ${t2Pay}`}</button>
                </div>
            </div>
        </div>`;
            }).join(''));
    }
    const relics = ECO?.ARENA_RELICS || [];
    setHtml('#ctm-relics', relics.map((r) => {
        const owned = (economyState.arenaRelics || []).includes(r.id);
        const equipped = arenaRelicEquippedOn(cardId) === r.id;
        const cls = equipped ? 'ctm-relic equipped' : owned ? 'ctm-relic owned' : 'ctm-relic';
        const action = equipped ? 'EQUIPADA ✓' : owned ? 'EQUIPAR' : `🔒 🪙 ${r.price.toLocaleString('pt-BR')}`;
        return `<button class="${cls}" data-equip-arena-relic="${escapeHtml(r.id)}" data-card-id="${escapeHtml(cardId)}" aria-pressed="${equipped ? 'true' : 'false'}" title="${escapeHtml(r.desc)}">
            <span class="ctm-relic-emoji">${r.emoji}</span>
            <span class="ctm-relic-name">${escapeHtml(r.name)}</span>
            <span class="ctm-relic-desc">${escapeHtml(r.desc)}</span>
            <span class="ctm-relic-action">${action}</span>
        </button>`;
    }).join(''));
}
async function buyArenaEvolution(cardId, branch, tier) {
    if (!economyState) return;
    const card = (arenaCards || []).find((c) => c.id === cardId);
    if (!card) return;
    const profile = ARENA_EVO[card.category];
    const branchDef = profile?.branches.find((b) => b.key === branch);
    if (!branchDef) return;
    const evo = arenaEvoOf(cardId);
    if (evo.branch && evo.branch !== branch) { showToast('O caminho desta carta já foi selado.', 'warn'); return; }
    const t = Number(tier) || 1;
    if (t === 1 && evo.t1) { showToast('Patamar 1 já aprendido.', 'info'); return; }
    if (t === 2 && !evo.t1) { showToast('Aprenda o Patamar 1 primeiro.', 'warn'); return; }
    if (t === 2 && evo.t2) { showToast('Esta carta já dominou o Patamar 2.', 'info'); return; }
    const cost = t === 1 ? ARENA_EVO_T1 : ARENA_EVO_T2;
    const coreId = ARENA_CORE_IDS[t];
    const inv = { ...(economyState.inv || {}) };
    const hasCore = (Number(inv[coreId]) || 0) >= 1;
    if (!hasCore && Number(economyState.gold) < cost) {
        const coreName = t === 1 ? 'Núcleo de Evolução' : 'Núcleo Duplo';
        showToast(`Falta recurso — ${fmtGold(cost)} 🪙 ou 1 ${coreName} (forjado na Mesa de Trabalho)`, 'warn', 4500);
        return;
    }
    if (!evo.branch) {
        const ok = window.confirm(`Traçar o caminho ${branchDef.name} é PERMANENTE para “${card.name}”.\n\nVocê não poderá trocar de caminho depois. Confirmar?`);
        if (!ok) return;
    }
    const next = { branch, t1: true, t2: t === 2 ? true : !!evo.t2 };
    if (hasCore) {
        inv[coreId] = (Number(inv[coreId]) || 0) - 1;
        if (inv[coreId] <= 0) delete inv[coreId];
        const coreName = t === 1 ? 'Núcleo de Evolução' : 'Núcleo Duplo';
        addLedger('craft', `Evolução ${profile.word} · ${branchDef.name} T${t} — ${card.name} (via ${coreName})`, 0);
        await saveEconomy({ inv, arenaEvo: { ...(economyState.arenaEvo || {}), [cardId]: next } });
    } else {
        addLedger('compra', `Evolução ${profile.word} · ${branchDef.name} T${t} — ${card.name}`, -cost);
        await saveEconomy({ gold: economyState.gold - cost, arenaEvo: { ...(economyState.arenaEvo || {}), [cardId]: next } });
    }
    vibrate([12, 25, 12]);
    showToast(t === 1 ? `${branchDef.t1.name} aprendido! ✦` : `${branchDef.t2.name} dominado! ✦✦`, 'success', 2200);
    renderCardTreeModal();
    renderArenaCardsGrid();
}
async function toggleArenaRelicEquip(cardId, relicId) {
    if (!(economyState?.arenaRelics || []).includes(relicId)) { showToast('Compre a relíquia primeiro na Loja 🪙', 'warn'); return; }
    const equips = { ...(economyState.arenaRelicEquips || {}) };
    if (equips[cardId] === relicId) delete equips[cardId]; else equips[cardId] = relicId;
    await saveEconomy({ arenaRelicEquips: equips });
    const r = ECO?.ARENA_RELIC_BY_ID?.[relicId];
    showToast(equips[cardId] ? `${r?.emoji || '✦'} ${r?.name || 'Relíquia'} equipada nesta carta!` : 'Relíquia guardada.', 'success', 2200);
    renderCardTreeModal();
}

/* ---------- Criação de carta: preview ao vivo ---------- */
/* Traço de efeito: 10 sabores por categoria — cada carta forja o seu próprio.
   A descrição é SEMPRE derivada do mech (uma fonte da verdade). */
const forgeEffectId = (category) => {
    const list = ARENA_EFFECTS[category] || [];
    if (arenaDraft.effect && list.some((e) => e.id === arenaDraft.effect)) return arenaDraft.effect;
    return list[0]?.id || '';
};
function renderArenaEffectGrid() {
    const grid = $('#ac-effect-grid');
    if (!grid) return;
    const category = $('#ac-category')?.value || 'dano';
    const list = ARENA_EFFECTS[category] || [];
    const active = forgeEffectId(category);
    arenaDraft.effect = active;
    grid.innerHTML = list.map((e, i) => {
        const on = e.id === active;
        const tip = escapeHtml(arenaEffectDesc(category, e.id, arenaDraft.power));
        return `<button type="button" class="effect-chip${on ? ' is-active' : ''}" role="radio" aria-checked="${on ? 'true' : 'false'}" data-effect="${escapeHtml(e.id)}" title="${tip}"><span class="effect-chip-num">${i + 1}</span><span class="effect-chip-name">${escapeHtml(e.name)}</span></button>`;
    }).join('');
}
function arenaSyncPips() {
    document.querySelectorAll('.arena-pip[data-pip]').forEach((btn) => {
        const group = btn.dataset.pip;
        const value = Number(btn.dataset.value);
        const current = group === 'cost' ? arenaDraft.cost : arenaDraft.power;
        const active = value === current;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}
function arenaSyncCreateFormUI() {
    arenaSyncPips();
    document.querySelectorAll('#ac-effect-grid .effect-chip').forEach((btn) => {
        const on = btn.dataset.effect === arenaDraft.effect;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    const flavor = $('#ac-flavor');
    const counter = $('#ac-flavor-count');
    if (counter) counter.textContent = `${(flavor?.value || '').length}/120`;
    const catNow = $('#ac-category')?.value || 'dano';
    const hint = $('#ac-effect-hint-text');
    if (hint) hint.textContent = arenaEffectDesc(catNow, forgeEffectId(catNow), arenaDraft.power);
    const clearBtn = $('#ac-art-clear');
    if (clearBtn) clearBtn.hidden = !($('#ac-art-url')?.value || arenaDraft.artUrl);
}
function renderArenaCreatePreview() {
    const box = $('#ac-preview');
    if (!box) return;
    arenaSyncCreateFormUI();
    const catSel = $('#ac-category');
    const category = catSel?.value || 'dano';
    const draft = {
        name: ($('#ac-name')?.value || '').trim() || 'Sua carta',
        artUrl: sanitizeUrl(($('#ac-art-url')?.value || '').trim()) || arenaDraft.artUrl || '',
        category,
        cost: arenaDraft.cost,
        power: arenaDraft.power,
        flavor: ($('#ac-flavor')?.value || '').trim(),
        effect: forgeEffectId(category)
    };
    box.outerHTML = cardFaceHTML(draft, { attrs: 'id="ac-preview"' });
}
function fillArenaCategorySelect() {
    const sel = $('#ac-category');
    if (!sel || !ECO?.CARD_CATEGORIES) return;
    sel.innerHTML = ECO.CARD_CATEGORIES.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.word)} — ${escapeHtml(c.desc)}</option>`).join('');
    renderArenaEffectGrid();
}


/* ---------- BATALHA ⚔️ (partida ao vivo no Firestore) ---------- */
const arenaOtherSide = (side) => (side === 'A' ? 'B' : 'A');
const arenaSideField = (side, field) => `${field}${side}`;
const arenaMySideIn = (m) => (m?.playerA === currentUser?.uid ? 'A' : m?.playerB === currentUser?.uid ? 'B' : null);

function arenaShuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
function arenaCardSnapshot(c) {
    return { id: c.id, name: c.name || 'Sem nome', emoji: c.emoji || '🃏', artUrl: c.artUrl || '', category: c.category, cost: Number(c.cost) || 1, power: Number(c.power) || 1, flavor: c.flavor || '', effect: c.effect || '' };
}
function arenaDeckSnapshot() {
    const byId = arenaCardsById();
    return arenaDeckIds().map((id) => byId[id]).filter(Boolean).map(arenaCardSnapshot);
}
function arenaCatCounts(cards) {
    const counts = {};
    for (const c of cards) counts[c.category] = (counts[c.category] || 0) + 1;
    return counts;
}
/* Congele a árvore de cada carta + relíquias equipadas DENTRO do doc da partida
   (o cálculo dos efeitos roda no cliente de quem joga a jogada). */
function arenaUpgradeSnapshot(cards) {
    const out = {};
    for (const c of cards) {
        const u = arenaEvoOf(c.id);
        out[c.id] = { branch: u.branch || '', t1: !!u.t1, t2: !!u.t2 };
    }
    return out;
}
function arenaRelicSnapshot(cards) {
    const out = {};
    for (const c of cards) { const r = arenaRelicEquippedOn(c.id); if (r) out[c.id] = r; }
    return out;
}
/* Leitura no documento da partida — quem age calcula com o que está aqui */
const arenaUpgInMatch = (m, side, cardId) => (m?.[`upg${side}`] || {})[cardId] || { branch: '', t1: false, t2: false };
const arenaRelicInMatch = (m, side, cardId) => (m?.[`relics${side}`] || {})[cardId] || '';
/* Multiplicadores finais de uma jogada: Refúgio (+6%/ponto de árvore) · Afinidade (+2%/carta do ramo) · Amplificador (+20%) */
function arenaCombatMult(m, side, card) {
    const upg = arenaUpgInMatch(m, side, card.id);
    const ref = (Number(m?.[`tree${side}`]?.[card.category]) || 0) * 0.06;
    const aff = (Number(m?.[`catCount${side}`]?.[card.category]) || 0) * 0.02;
    const relic = arenaRelicInMatch(m, side, card.id);
    const pow = (1 + (relic === 'relic_orbe' ? 0.20 : 0));
    return { mult: 1 + ref + aff, pow, evo: upg, eco: 0, relic };
}
function arenaMultOf(match, side, catId) {
    const tree = match?.[`tree${side}`] || {};
    const counts = match?.[`catCount${side}`] || {};
    let mult = 1 + (Number(tree[catId]) || 0) * 0.06 + (Number(counts[catId]) || 0) * 0.02;
    try {
        const me = arenaMySideIn(match);
        if (me && side === me && typeof catId === 'string' && (catId.indexOf('dano') === 0 || catId === 'invocacao')) {
            mult += buffValue('arena_inspire');
        }
    } catch { /* sem contexto de usuário — segue 1.0 */ }
    return mult;
}
const arenaAbsorb = (shield, dmg) => {
    const absorbed = Math.min(Math.max(0, shield), dmg);
    return { shieldLeft: Math.max(0, shield - absorbed), rest: dmg - absorbed };
};
const arenaEffectBase = (power) => Math.round(power * 3) + 2;

function arenaMatchCardName(m, side) {
    return side === 'A' ? (m.playerAName || 'Jogador A') : (m.playerBName || 'Jogador B');
}
function arenaLogPush(m, entries) {
    const log = [...(m.log || []), ...entries].slice(-8);
    return log;
}

/* Aplica os efeitos de início de turno do lado `side` sobre o match (cópia rasa já feita pelo chamador).
   Retorna novas arrays de field/hand/deck + hp dos DOIS lados + logs. */
function arenaStartOfTurnPatch(m, side) {
    const foe = arenaOtherSide(side);
    const hpFoeKey = arenaSideField(foe, 'hp');
    const hpMeKey = arenaSideField(side, 'hp');
    const fieldKey = arenaSideField(side, 'field');
    const handKey = arenaSideField(side, 'hand');
    const deckKey = arenaSideField(side, 'deck');
    const shieldFoeKey = arenaSideField(foe, 'shield');
    const shieldMeKey = arenaSideField(side, 'shield');
    const log = [];
    let hpFoe = Number(m[hpFoeKey]) || ARENA_HP;
    let hpMe = Number(m[hpMeKey]) || ARENA_HP;
    const shieldFoe = { ...(m[shieldFoeKey] || { phys: 0, mag: 0 }) };
    const shieldMe = { ...(m[shieldMeKey] || { phys: 0, mag: 0 }) };
    const meName = arenaMatchCardName(m, side);
    const foeNameHere = arenaMatchCardName(m, foe);
    const foeHandKeyS = arenaSideField(foe, 'hand');
    const foeDeckKeyS = arenaSideField(foe, 'deck');
    const extraPatch = {}; // patches condicionais (descarte reembaralhado / ferida aberta)
    let foeFieldWork = null; // cópia mutável do campo inimigo (dano de criaturas-combate e bombardeio)
    const foeFieldKeyX = arenaSideField(foe, 'field');
    const hasResidence = (trait) => (m[fieldKey] || []).some((u) => u.kind === 'residence' && u.trait === trait);
    const residenceCount = (trait) => (m[fieldKey] || []).filter((u) => u.kind === 'residence' && u.trait === trait).length;

    // 1) Dano ao longo do tempo // sem changelog: Sangramento real não dispara Espinhos (é ferida, não golpe)
    const dotKey = arenaSideField(side, 'dot');
    const dot = m[dotKey];
    let dotNext = dot && (Number(dot.turns) || 0) > 0 ? { ...dot } : null;
    const hasStructure = (m[fieldKey] || []).some((u) => u.kind === 'structure');
    if (dotNext) {
        let dmg = Math.max(1, Number(dotNext.dmg) || 0);
        if (dotNext.type === 'burn') dmg += Math.min(6, Number(dotNext.mark) || 0);
        if (dotNext.vsWounded && hpMe / ARENA_HP <= 0.5) dmg *= 2;
        const left = (Number(dotNext.turns) || 0) - 1;
        if (dotNext.detonateFinal && left === 0) dmg *= 2;
        hpMe -= dmg;
        const label = dotNext.type === 'burn' ? 'queimadura' : 'sangramento';
        log.push(`${dotNext.type === 'burn' ? '🔥' : '🩸'} ${meName} sofreu ${dmg} de ${label} (${left} turno${left === 1 ? '' : 's'} restante)`);
        if (dotNext.type === 'burn' && dotNext.mark !== undefined) dotNext = { ...dotNext, mark: Math.min(6, (Number(dotNext.mark) || 0) + 2) };
        if (dotNext.detonateFinal && left === 0) log.push(`💀 Corrupção Necrótica: a ferida detonou por ${dmg}`);
        if (dotNext.draw && left > 0) {
            let fDeck = [...(m[foeDeckKeyS] || [])];
            const fHand = [...(m[foeHandKeyS] || [])];
            if (fDeck.length && fHand.length < 5) { fHand.push(fDeck[0]); fDeck = fDeck.slice(1); extraPatch[foeDeckKeyS] = fDeck; extraPatch[foeHandKeyS] = fHand; log.push(`🃏 Ferida Aberta: ${foeNameHere} comprou 1 carta`); }
        }
        if (left > 0) dotNext = { ...dotNext, turns: left };
        else if (dotNext.type === 'burn' && dotNext.eternal && hasStructure) { dotNext = { ...dotNext, turns: 2 }; log.push('🔥 Brasa Eterna: a queimadura se renova (estrutura em campo)'); }
        else dotNext = null;
    }

    const thornsKey = arenaSideField(side, 'thorns');
    const thorns = m[thornsKey];
    let thornsNext = thorns && (Number(thorns.turns) || 0) > 0 ? { ...thorns, turns: (Number(thorns.turns) || 0) - 1 } : null;
    if (thorns && thornsNext && thornsNext.turns === 0) { thornsNext = null; log.push(`🛡️ Os Espinhos de ${meName} se apagaram`); }

    // Esquiva (Ar Cortante t1): decai no início do seu turno
    const dodgeKey = arenaSideField(side, 'dodge');
    const dodge = Number(m[dodgeKey]) ? m[dodgeKey] : null;

    let foeCreatureHit = 0;
    const field = [];
    for (const unit of m[fieldKey] || []) {
        const u = { ...unit };
        if (u.kind === 'summon') {
            const mult = arenaMultOf(m, side, 'invocacao');
            const dmg = Math.max(1, Math.round((Number(u.power) || 1) * 2 * mult * Math.max(1, Number(u.strikeMult) || 1)));
            const foeThorns = m[arenaSideField(foe, 'thorns')];
            if (foeFieldWork === null) foeFieldWork = [...(m[foeFieldKeyX] || [])];
            const targetIdx = foeFieldWork.findIndex((fu) => fu.kind === 'summon');
            if (targetIdx >= 0) {
                // Combate entre criaturas (o rival revida!)
                const t = { ...foeFieldWork[targetIdx] };
                const back = Math.max(1, Math.round((Number(t.power) || 1) * 2 * arenaMultOf(m, foe, 'invocacao') * Math.max(1, Number(t.strikeMult) || 1)));
                t.hp = (Number(t.hp) || (2 + (Number(t.power) || 1))) - dmg;
                u.hp = (Number(u.hp) || (2 + (Number(u.power) || 1))) - back;
                log.push(`⚔️ ${u.emoji || '🗿'} ${u.name} golpeou ${t.name} por ${dmg} (revide de ${back})`);
                if (u.healMe) { hpMe = Math.min(ARENA_HP, hpMe + 2); log.push('💚 Vínculo Vital: +2 de vida'); }
                if (t.hp <= 0) { foeFieldWork.splice(targetIdx, 1); log.push(`💥 ${t.name} foi destruída no confronto!`); }
                else foeFieldWork[targetIdx] = t;
                if (u.hp <= 0) { log.push(`💥 ${u.name} foi destruída no confronto!`); continue; }
            } else if (u.fury) { hpFoe -= dmg; log.push(`${u.emoji || '🗿'} ${meName}: ${u.name} atravessou o escudo físico por ${dmg}`); }
            else {
                const { shieldLeft, rest } = arenaAbsorb(shieldFoe.phys, dmg);
                shieldFoe.phys = shieldLeft;
                hpFoe -= rest;
                log.push(`${u.emoji || '🗿'} ${meName}: ${u.name} golpeou por ${dmg} (${rest} na vida)`);
            }
            if (u.healMe && targetIdx < 0) { hpMe = Math.min(ARENA_HP, hpMe + 2); log.push('💚 Vínculo Vital: +2 de vida'); }
            if (foeThorns && (Number(foeThorns.turns) || 0) > 0 && dmg > 0 && !u.fury && targetIdx < 0) {
                const back = Math.max(1, Number(foeThorns.amount) || 0);
                hpMe -= back;
                log.push(`🛡️ Os Espinhos de ${foeNameHere} devolvem ${back} em ${meName}`);
            }
            u.turnsLeft = (Number(u.turnsLeft) || ARENA_TOKEN_TURNS) - 1;
            if (u.turnsLeft > 0) field.push(u);
            else {
                if (u.deathburst) { hpFoe -= 6; log.push(`💥 ${u.name} explode: 6 direto na vida de ${foeNameHere}`); }
                log.push(`⏳ ${u.name} se desfez`);
            }
        } else if (u.kind === 'structure') {
            const hpBet = Number(m[hpMeKey]) || ARENA_HP;
            const lowHp = hpBet <= 20 && u.desperation;
            const dmg = Math.max(1, Math.round((Number(u.tick) || 1) * (lowHp ? 2 : 1)));
            if (u.pierceMag) { hpFoe -= dmg; log.push(`🏗️ ${meName}: ${u.name} atravessou o escudo mágico por ${dmg}`); }
            else {
                const { shieldLeft, rest } = arenaAbsorb(shieldFoe.mag, dmg);
                shieldFoe.mag = shieldLeft;
                hpFoe -= rest;
                log.push(`🏗️ ${meName}: ${u.name} causou ${dmg} de dano`);
            }
            const heal = Math.max(0, Number(u.heal) || 0);
            if (heal > 0) hpMe = Math.min(ARENA_HP, hpMe + heal);
            if (Number(u.tickHeal) > 0) hpMe = Math.min(ARENA_HP, hpMe + Number(u.tickHeal));
            if (u.genMagic) shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + 2);
            if (u.bombard) foeCreatureHit = (foeCreatureHit || 0) + 3;
            field.push(u);
        } else if (u.kind === 'resquicio') {
            const left = (Number(u.turnsLeft) || 0) - 1;
            if (left > 0) field.push({ ...u, turnsLeft: left });
            else log.push(`🌫️ ${u.name} se dissipou`);
        } else {
            field.push(u); // residências permanecem
        }
    }

    // 3a) Bombardeio acumulado: acerta criaturas inimigas (usa o working copy, se já existe)
    if (foeCreatureHit > 0) {
        if (foeFieldWork === null) foeFieldWork = [...(m[foeFieldKeyX] || [])];
        const bombed = [];
        for (const fu of foeFieldWork) {
            if (fu.kind === 'summon') {
                const hpLeft = (Number(fu.hp) || (2 + (Number(fu.power) || 1))) - foeCreatureHit;
                if (hpLeft <= 0) { log.push(`💥 Bombardeio destruiu ${fu.name}!`); continue; }
                bombed.push({ ...fu, hp: hpLeft });
            } else bombed.push({ ...fu });
        }
        foeFieldWork = bombed;
    }

    // 3) Auras das residências e estruturas (side começa o turno com elas)
    const bless = residenceCount('cura');
    if (bless > 0) { hpMe = Math.min(ARENA_HP, hpMe + 2 * bless); log.push(`💚 Bênção: +${2 * bless} de vida (aura)`); }
    const bastion = residenceCount('defesa');
    if (bastion > 0) { shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + bastion); }
    const veilUnits = (m[fieldKey] || []).filter((u) => u.kind === 'residence' && u.trait === 'defesa_magica');
    const veil = veilUnits.length;
    if (veil > 0) { shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + veil); }
    const afinity = veilUnits.filter((u) => u.afinidade).length;
    if (afinity > 0) { shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + 2 * afinity); log.push(`✨ Afinidade Etérea: +${2 * afinity} de escudo mágico`); }
    const wardSelf = m[arenaSideField(side, 'ward')];
    if (wardSelf && Number(wardSelf.charges) > 0 && wardSelf.apice) { hpMe = Math.min(ARENA_HP, hpMe + 3); log.push('✨ Ápice: +3 de vida (você tem Barreira)'); }
    const bulwarkCount = (m[fieldKey] || []).filter((u) => u.kind === 'structure' && u.bulwark).length;
    if (bulwarkCount > 0) { shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + 4 * bulwarkCount); log.push(`🧱 Baluarte Vivo: +${4 * bulwarkCount} de escudo físico`); }
    const roots = residenceCount('dano_terra') > 0;
    if (roots && (m[fieldKey] || []).some((u) => u.kind === 'residence' && u.trait === 'dano_terra' && u.roots)) { hpMe = Math.min(ARENA_HP, hpMe + 2); }

    // 4) Compra — atordoamento
    const skipKey = arenaSideField(side, 'skipDraw');
    const skipObj = m[skipKey];
    let skipTurns = typeof skipObj === 'object' && skipObj ? Number(skipObj.turns) || 0 : Number(skipObj) || 0;
    const hand = [...(m[handKey] || [])];
    let deck = [...(m[deckKey] || [])];
    if (skipTurns > 0) {
        skipTurns -= 1;
        log.push(`🌪️ ${meName} foi atordoado e não comprou carta (${skipTurns} turno${skipTurns === 1 ? '' : 's'} restante)`);
    } else {
        if (deck.length === 0) {
            const discKey = arenaSideField(side, 'discard');
            const disc = [...(m[discKey] || [])];
            if (disc.length > 0) {
                for (let i = disc.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = disc[i]; disc[i] = disc[j]; disc[j] = tmp; }
                deck = disc;
                extraPatch[discKey] = [];
                log.push('🔀 O monte acabou — o descarte foi reembaralhado');
            }
        }
        while (hand.length < 5 && deck.length) {
            hand.push(deck[0]);
            deck = deck.slice(1);
        }
    }

    const patch = {
        [hpMeKey]: hpMe,
        [shieldMeKey]: shieldMe,
        [fieldKey]: field,
        [handKey]: hand,
        [deckKey]: deck,
        [shieldFoeKey]: shieldFoe,
        [hpFoeKey]: hpFoe,
        [dotKey]: dotNext && (Number(dotNext.turns) || 0) > 0 ? dotNext : null,
        [thornsKey]: thornsNext,
        [skipKey]: skipTurns > 0 ? { turns: skipTurns } : null,
        [dodgeKey]: null,
        ...extraPatch
    };
    if (foeFieldWork !== null) patch[foeFieldKeyX] = foeFieldWork;
    return { patch, log, hpFoe, hpMe, foe };
}

function arenaFinishPatch(m, winnerUid, logEntries) {
    return {
        status: 'finished',
        winner: winnerUid,
        finishedAt: serverTimestamp(),
        log: arenaLogPush(m, logEntries)
    };
}

/* Joga uma carta da mão (transação) */
async function playArenaCard(cardId) {
    if (!currentUser || !arenaOpenMatchId) return;
    const matchId = arenaOpenMatchId;
    try {
        await obvRunTransaction(db, async (tx) => {
            const mRef = doc(db, 'arena_matches', matchId);
            const snap = await tx.get(mRef);
            const m = snap.data();
            if (!m || m.status !== 'active') throw new Error('A partida não está ativa.');
            const side = arenaMySideIn(m);
            if (!side) throw new Error('Você não faz parte desta partida.');
            if (m.turn !== side) throw new Error('Ainda não é seu turno.');
            const foe = arenaOtherSide(side);
            const handKey = arenaSideField(side, 'hand');
            const hand = [...(m[handKey] || [])];
            const idx = hand.findIndex((c) => c.id === cardId);
            if (idx < 0) throw new Error('Carta não está na sua mão.');
            const card = hand[idx];
            const cat = ECO?.CARD_CATEGORY_BY_ID?.[card.category];
            if (!cat) throw new Error('Categoria desconhecida.');
            const { mult, pow, evo, relic } = arenaCombatMult(m, side, card);
            const eff = Number(card.power) * mult * pow;
            const meName = arenaMatchCardName(m, side);
            const foeName = arenaMatchCardName(m, foe);
            const evoBranch = evo.branch || '';
            const evoT1 = !!evo.t1;
            const evoT2 = !!evo.t2;
            const hasB = (b) => evoBranch === b;
            const upg = (b, t) => hasB(b) && (t === 1 ? evoT1 : evoT2);
            const SPEC = arenaEffectSpec(card)?.mech || {};
            const myDotNow = m[arenaSideField(side, 'dot')];
            // EVO por cima do traço (sem multiplicar duas vezes): Vendaval T2 e Ressaca T2 usam o mesmo gatilho
            const EFF = { ...SPEC };
            if (upg('vendaval', 2)) EFF.doubleIfStunned = Math.max(Number(EFF.doubleIfStunned) || 0, 1);
            if (upg('sedada', 2)) EFF.doubleIfStunned = Math.max(Number(EFF.doubleIfStunned) || 0, 0.5);
            const patch = {};
            const log = [];
            let hpMe = Number(m[arenaSideField(side, 'hp')]) || ARENA_HP;
            let hpFoe = Number(m[arenaSideField(foe, 'hp')]) || ARENA_HP;
            const shieldMe = { ...(m[arenaSideField(side, 'shield')] || { phys: 0, mag: 0 }) };
            const shieldFoe = { ...(m[arenaSideField(foe, 'shield')] || { phys: 0, mag: 0 }) };
            const wardFoe = { ...(m[arenaSideField(foe, 'ward')] || { pct: 0, charges: 0 }) };
            const dotFoeBase = m[arenaSideField(foe, 'dot')] || null;
            let dotFoeNext = dotFoeBase && Number(dotFoeBase.turns) > 0 ? { ...dotFoeBase } : null;
            const skipFoeBase = m[arenaSideField(foe, 'skipDraw')];
            let skipFoeNext = typeof skipFoeBase === 'object' && skipFoeBase ? { ...skipFoeBase } : (Number(skipFoeBase) ? { turns: Number(skipFoeBase) } : null);
            const foeHandKey = arenaSideField(foe, 'hand');
            const foeHandCount = (m[foeHandKey] || []).length;
            const myHandCount = hand.length;
            const fieldKey = arenaSideField(side, 'field');
            const field = [...(m[fieldKey] || [])];
            const summons = field.filter((u) => u.kind === 'summon').length;
            const backline = field.filter((u) => u.kind === 'structure' || u.kind === 'residence').length;
            const sideDeckKey = arenaSideField(side, 'deck');
            let sideDeck = [...(m[sideDeckKey] || [])];
            const drawForMe = (n = 1) => {
                let drew = 0;
                while (drew < n && hand.length < 5) {
                    if (sideDeck.length === 0) {
                        const dKey = arenaSideField(side, 'discard');
                        const disc = [...(m[dKey] || [])];
                        if (disc.length === 0) break;
                        for (let i = disc.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = disc[i]; disc[i] = disc[j]; disc[j] = tmp; }
                        sideDeck = disc;
                        patch[dKey] = [];
                        log.push('🔀 O monte acabou — o descarte foi reembaralhado');
                    }
                    hand.push(sideDeck[0]); sideDeck = sideDeck.slice(1); drew += 1;
                }
                if (drew > 0) patch[sideDeckKey] = sideDeck;
                return drew;
            };
            const foeFieldKey = arenaSideField(foe, 'field');
            const curFoeField = () => patch[foeFieldKey] || m[foeFieldKey] || [];
            const dmgCreatures = (dmg, { doubleIfTrincamento = false } = {}) => {
                if (!(dmg > 0) && !doubleIfTrincamento) return 0;
                const mul = doubleIfTrincamento ? 2 : 1;
                const foeField = [];
                let hit = 0;
                for (const fu of curFoeField()) {
                    if (fu.kind === 'summon') {
                        const hpLeft = (Number(fu.hp) || (2 + (Number(fu.power) || 1))) - dmg * mul;
                        hit += 1;
                        if (hpLeft <= 0) { log.push(`💥 ${meName} destruiu ${fu.name}!`); continue; }
                        foeField.push({ ...fu, hp: hpLeft });
                    } else foeField.push({ ...fu });
                }
                patch[foeFieldKey] = foeField;
                return hit;
            };
            const dmgStructures = (dmg, mul = 1) => {
                const foeField = [...curFoeField()];
                const out = [];
                for (const fu of foeField) {
                    if (fu.kind === 'structure') {
                        const hpLeft = (Number(fu.hp) || 8) - dmg * mul;
                        if (hpLeft <= 0) { log.push(`💥 ${meName} DESTRUIU a estrutura ${fu.name}!`); continue; }
                        out.push({ ...fu, hp: hpLeft });
                    } else out.push({ ...fu });
                }
                patch[foeFieldKey] = out;
            };
            const terraResidenceAura = () => field.filter((u) => u.kind === 'residence' && u.trait === 'dano_terra').reduce((acc, u) => acc + (Number(u.aura) || 2), 0);
            const stunnedNow = !!(skipFoeNext && Number(skipFoeNext.turns) > 0);
            const foeWardNoStun = wardFoe.charges > 0 && !!wardFoe.noStun;

            /* Escudos/condições de ambos os lados */
            const reflectFoeThorns = (dmg, src) => {
                const foeThorns = m[arenaSideField(foe, 'thorns')];
                if (!(foeThorns && Number(foeThorns.turns) > 0) || dmg <= 0) return;
                if (src === 'mag' && !foeThorns.reflectiveMagic) return;
                let back = Math.max(1, Number(foeThorns.amount) || 0);
                if (foeThorns.direct) back = Math.floor(back * 1.5);
                hpMe -= back;
                log.push(`🛡️ Os Espinhos de ${foeName} devolvem ${back} em ${meName}`);
                if (foeThorns.riposte) { const drew = drawForMe(1); if (drew) log.push('🃏 Riposta: você compra 1 carta'); }
                if (foeThorns.martyr) { hpMe = Math.min(ARENA_HP, hpMe + 4); log.push('🩸 Mártir de Ferro: +4 de vida'); }
            };
            const dealPhys = (dmg, { pierce = false, ignoreThorns = false, ignoreDodge = false } = {}) => {
                const foeDodge = m[arenaSideField(foe, 'dodge')];
                if (!ignoreDodge && foeDodge && Number(foeDodge.pct) > 0) {
                    const pct = Math.min(1, Number(foeDodge.pct));
                    const reduced = Math.round(dmg * (1 - pct));
                    log.push(`💨 Esquiva de ${foeName}: ${dmg} → ${reduced}`);
                    dmg = reduced;
                }
                if (pierce) { hpFoe -= dmg; log.push(`🏹 Golpe atravessou o escudo físico (${dmg} direto na vida)`); }
                else {
                    const { shieldLeft, rest } = arenaAbsorb(shieldFoe.phys, dmg);
                    shieldFoe.phys = shieldLeft; hpFoe -= rest;
                }
                if (!ignoreThorns) reflectFoeThorns(dmg, 'phys');
                return dmg;
            };
            const dealMag = (dmg, { ignoreBarrier = false, ignoreShield = false } = {}) => {
                let amount = dmg;
                if (!ignoreBarrier && wardFoe.charges > 0) {
                    const firstFull = wardFoe.firstFull && Number(wardFoe.charges) === 2 ? 1 : (Number(wardFoe.pct) || 0);
                    amount = Math.max(0, Math.round(dmg * (1 - firstFull)));
                    const absorbed = dmg - amount;
                    if (wardFoe.reflectBack && absorbed > 0) { hpMe -= Math.round(absorbed * 0.5); log.push(`🔮 Transubstanciação: ${Math.round(absorbed * 0.5)} de dano devolvido a ${meName}`); }
                    wardFoe.charges = Math.max(0, (Number(wardFoe.charges) || 0) - 1);
                    if (wardFoe.charges === 0 && wardFoe.onBreak) { patch[arenaSideField(side, 'dot')] = { dmg: 4, turns: 2, type: 'burn' }; log.push(`💥 Descarga: a Barreira de ${foeName} estourou — Queimadura 4 em ${meName}`); }
                    log.push(`🔮 Barreira de ${foeName} absorveu parte do dano mágico (${dmg} → ${amount})`);
                }
                if (ignoreShield) { hpFoe -= amount; reflectFoeThorns(amount, 'mag'); return amount; }
                const { shieldLeft, rest } = arenaAbsorb(shieldFoe.mag, amount);
                shieldFoe.mag = shieldLeft; hpFoe -= rest;
                reflectFoeThorns(amount, 'mag');
                return rest;
            };
            const addDotFoe = (dmg, type, extra) => {
                let turns = 2;
                if (type === 'bleed' && hasB('amputar') && evoT1) turns += 1;
                if (!dotFoeNext || (Number(dotFoeNext.dmg) || 0) <= dmg) dotFoeNext = { dmg, turns, type, ...(extra || {}) };
                else dotFoeNext = { ...dotFoeNext, turns: Math.max(turns, Number(dotFoeNext.turns) || 0), ...(extra || {}) };
            };
            const addThornsMe = (amount, { reflectiveMagic = false, direct = false, riposte = false, martyr = false, turns = 2 } = {}) => {
                const bestTurns = (hasB('fortaleza') && evoT1 ? 3 : turns);
                patch[arenaSideField(side, 'thorns')] = { amount, turns: bestTurns, reflectiveMagic, direct, riposte, martyr };
            };
            const addWardMe = (pct) => {
                const payload = { pct, charges: 2 };
                if (hasB('prisao') && evoT1) payload.firstFull = true;
                if (hasB('reflexao') && evoT1) payload.reflectBack = true;
                if (hasB('reflexao') && evoT2) payload.onBreak = true;
                if (hasB('prisao') && evoT2) payload.noStun = true;
                if (hasB('santuario') && evoT2) payload.apice = true;
                patch[arenaSideField(side, 'ward')] = payload;
            };
            const mainAmountOf = () => Math.max(1, Math.round(eff * 3) + 2);
            const healSelf = (n) => { hpMe = Math.min(ARENA_HP, hpMe + n); return n; };
            const relicNote = () => { if (relic === 'relic_escama') { shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + 4); log.push(`🛡️ Placa de Aço: +4 de escudo físico para ${meName}`); } if (relic === 'relic_sifao') { const h = healSelf(Math.max(1, Math.round(mainAmountOf() * 0.25))); log.push(`🩸 Frasco de Cura: ${meName} se cura ${h}`); } };
            const relicEcho = (primaryFn, primary) => { if (relic === 'relic_eco') { const echo = Math.max(1, Math.round(primary * 0.4)); primaryFn(echo); log.push(`🐚 Repetidor: efeito disparou de novo (${echo})`); } };
            const spawnResquicio = () => {
                field.push({ kind: 'resquicio', uid: `rq_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, name: card.name, emoji: card.emoji || '🌫️', trait: card.category, turnsLeft: ARENA_RESQ_TURNS });
            };
            const spawnResidence = (trait, extra) => {
                field.push({ kind: 'residence', uid: `res_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, name: card.name, emoji: card.emoji || '✨', trait, turnsLeft: 999, ...(extra || {}) });
            };
            const tryStunFoe = (turns) => {
                if (foeWardNoStun) { log.push(`🛕 Santuário de ${foeName}: o atordoamento foi anulado`); return; }
                skipFoeNext = { turns: Math.max(Number(skipFoeNext?.turns) || 0, turns) };
            };
            const tryResidence = (trait, extra) => {
                if (backline >= ARENA_BACK_MAX) throw new Error(`Retaguarda cheia (máx. ${ARENA_BACK_MAX}).`);
                spawnResidence(trait, extra);
            };

            const dmgBase = Math.max(1, Math.round(eff * 3) + 2);
            const applyCondMults = (dmg) => {
                if (EFF.doubleIfLowHp && hpFoe / ARENA_HP <= (EFF.lowHpThresh ?? 0.25)) dmg *= (1 + EFF.doubleIfLowHp);
                if (EFF.doubleIfStunned && stunnedNow) dmg *= (1 + EFF.doubleIfStunned);
                if (EFF.doubleIfNoShields && shieldFoe.phys <= 0 && shieldFoe.mag <= 0) dmg *= (1 + (EFF.doubleIfNoShields ?? 1));
                if (EFF.burningMult && dotFoeNext && dotFoeNext.type === 'burn') dmg *= (1 + EFF.burningMult);
                if (EFF.wrathMult && myDotNow && (Number(myDotNow.turns) || 0) > 0) dmg *= (1 + EFF.wrathMult);
                if (EFF.perHandFoe) dmg += EFF.perHandFoe * foeHandCount;
                if (EFF.perHandMe) dmg += EFF.perHandMe * Math.max(0, myHandCount - 1);
                if (EFF.perAllySummon) dmg += EFF.perAllySummon * summons;
                if (EFF.summonDmgPct) dmg *= (1 + EFF.summonDmgPct * summons);
                return dmg;
            };
            switch (cat.kind) {
                case 'physical': {
                    const pierce = SPEC.piercePhys || upg('estocada', 1);
                    const strikeOnce = (pct) => {
                        let dmg = Math.max(1, Math.round(dmgBase * (SPEC.dmgMult || 1) * pct));
                        if (upg('execucao', 1) && hpFoe / ARENA_HP <= 0.25) dmg = Math.round(dmg * 1.6);
                        dmg = Math.round(applyCondMults(dmg));
                        dealPhys(dmg, { pierce, ignoreThorns: SPEC.ignoreThorns, ignoreDodge: SPEC.ignoreDodge });
                        return dmg;
                    };
                    const hits = SPEC.hits === 2 ? [SPEC.hitPct || 0.6, SPEC.hitPct || 0.6] : [1];
                    const dealt = hits.map((pct) => strikeOnce(pct));
                    const total = dealt.reduce((a, b) => a + b, 0);
                    if (upg('estocada', 2)) dmgCreatures(4);
                    if (SPEC.healOnDmgPct) healSelf(Math.round(total * SPEC.healOnDmgPct));
                    const bleedExtra = {};
                    if (upg('execucao', 2)) bleedExtra.vsWounded = true;
                    if (upg('amputar', 2)) bleedExtra.detonateFinal = true;
                    const bleedSpec = SPEC.bleed === false ? null : (SPEC.bleed || { dmg: 2, turns: 2 });
                    if (bleedSpec) addDotFoe(bleedSpec.dmg, 'bleed', { ...bleedSpec, ...bleedExtra });
                    spawnResquicio();
                    log.push(`🗡️ ${meName} usou ${card.name}: ${hits.length > 1 ? `${dealt.join(' + ')} = ` : ''}${total} de dano físico${pierce ? ' (atravessou o escudo)' : ''}${bleedSpec ? ' + Sangramento' : ''}`);
                    relicEcho(dealPhys, total);
                    break;
                }
                case 'magic': {
                    if (card.category === 'dano_fogo') {
                        const ignoreShield = SPEC.pierceMag || upg('labareda', 1);
                        let dmg = Math.max(1, Math.round(dmgBase * (SPEC.dmgMult || 1)));
                        if (upg('labareda', 2) && shieldFoe.mag <= 0 && shieldFoe.phys <= 0) dmg *= 2;
                        dmg = Math.round(applyCondMults(dmg));
                        dealMag(dmg, { ignoreShield });
                        const burnSpec = SPEC.burn === false ? null : (SPEC.burn || { dmg: 2, turns: 2 });
                        const burnExtra = { ...(burnSpec || {}) };
                        if (upg('incendio', 2)) burnExtra.eternal = true;
                        if (upg('tormento', 2)) burnExtra.mark = 0;
                        if (burnSpec) addDotFoe(burnSpec.dmg ?? 2, 'burn', burnExtra);
                        if (upg('incendio', 1)) dmgCreatures(4);
                        if (SPEC.healOnDmgPct) healSelf(Math.round(dmg * SPEC.healOnDmgPct));
                        if (upg('tormento', 1)) healSelf(Math.round(dmg * 0.5));
                        spawnResquicio();
                        log.push(`🔥 ${meName} usou ${card.name}: ${dmg} de dano de fogo${ignoreShield ? ' (atravessou o escudo)' : ''}${burnSpec ? ' + Queimadura' : ''}`);
                        relicEcho(dealMag, dmg);
                    } else if (card.category === 'dano_agua') {
                        const erodeMag = SPEC.erodeMag ?? 3, erodePhys = SPEC.erodePhys || (upg('diluvio', 1) ? 3 : 0);
                        const beforeMag = shieldFoe.mag, beforePhys = shieldFoe.phys;
                        shieldFoe.mag = Math.max(0, shieldFoe.mag - erodeMag);
                        if (erodePhys) shieldFoe.phys = Math.max(0, shieldFoe.phys - erodePhys);
                        const corroded = (beforeMag - shieldFoe.mag) + (beforePhys - shieldFoe.phys);
                        if ((SPEC.absorbEroded || upg('diluvio', 2)) && corroded > 0) { shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + corroded); log.push(`🌊 Absorver a Corrente: +${corroded} de escudo mágico`); }
                        if (SPEC.stun) tryStunFoe(SPEC.stun);
                        else if (upg('sedada', 1)) tryStunFoe(1);
                        let dmg = Math.max(1, Math.round(dmgBase * (SPEC.dmgMult || 1)));
                        dmg = Math.round(applyCondMults(dmg));
                        const halfPierce = (SPEC.pierceHalf || upg('marebaxa', 1)) ? Math.round(dmg / 2) : 0;
                        const rest = dealMag(dmg - halfPierce);
                        if (halfPierce) { hpFoe -= halfPierce; log.push(`🌊 Fissura: ${halfPierce} ignorou o escudo mágico`); }
                        if ((upg('marebaxa', 2) || SPEC.allIfNoShieldsCreatures) && shieldFoe.mag <= 0 && shieldFoe.phys <= 0) dmgCreatures(SPEC.allIfNoShieldsCreatures || 5);
                        spawnResquicio();
                        log.push(`💧 ${meName} usou ${card.name}: Erosão ${erodeMag} no escudo mágico${erodePhys ? ` + ${erodePhys} no físico` : ''} + ${dmg} de água`);
                        relicEcho(dealMag, dmg - halfPierce);
                    } else if (card.category === 'dano_ar') {
                        let amount = Math.max(1, Math.round(dmgBase * (SPEC.dmgMult || 1)));
                        if (upg('laminas', 1)) amount += foeHandCount;
                        amount = applyCondMults(amount);
                        amount = Math.max(1, Math.round(amount));
                        hpFoe -= amount;
                        let stunTurns = SPEC.stun !== undefined ? SPEC.stun : (upg('vendaval', 1) ? 2 : 1);
                        if (upg('vendaval', 1)) stunTurns = Math.max(stunTurns, 2);
                        if (stunTurns > 0) tryStunFoe(stunTurns);
                        const dodgePct = SPEC.dodge !== undefined ? SPEC.dodge : ((upg('arcort', 1) || upg('arcort', 2)) ? (upg('arcort', 2) ? 1 : 0.5) : null);
                        if (dodgePct !== null) patch[arenaSideField(side, 'dodge')] = { pct: dodgePct };
                        if (SPEC.discardFoeRandom || upg('laminas', 2)) {
                            const foeHand = [...(m[foeHandKey] || [])];
                            if (foeHand.length) { const dropIdx = Math.floor(Math.random() * foeHand.length); const dropped = foeHand.splice(dropIdx, 1)[0]; patch[foeHandKey] = foeHand; log.push(`🌪️ Desarmar arrancou “${dropped?.name || 'uma carta'}” da mão de ${foeName}`); }
                        }
                        spawnResquicio();
                        log.push(`🌪️ ${meName} usou ${card.name}: ${amount} direto na vida${stunnedNow ? ' (o rival estava atordoado!)' : ''}`);
                        relicEcho((n) => { hpFoe -= n; }, amount);
                    } else if (card.category === 'dano_terra') {
                        const auraBonus = terraResidenceAura();
                        const trincamento = SPEC.trincamento || upg('demolicao', 2);
                        let dmg = Math.max(1, Math.round(dmgBase * (SPEC.dmgMult || 1))) + auraBonus;
                        dmg = Math.round(applyCondMults(dmg));
                        const rest = dealMag(dmg);
                        if (upg('demolicao', 1)) dmgCreatures(5);
                        if (trincamento) { dmgCreatures(dmg, { doubleIfTrincamento: true }); dmgStructures(dmg, 2); }
                        let wall = 2 + (upg('monolito', 1) ? 2 : 0) + (SPEC.wallBonus || 0);
                        if (upg('abundancia', 1) || SPEC.wallDouble) wall *= 2;
                        shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + wall);
                        tryResidence('dano_terra', { roots: !!(upg('abundancia', 2) || SPEC.rootsHeal), aura: SPEC.residenceAura || (upg('monolito', 2) ? 4 : 2) });
                        log.push(`🪨 ${meName} usou ${card.name}: ${dmg} de dano de terra (${rest} na vida) + ${wall} de muralha${auraBonus ? ` (aura +${auraBonus})` : ''}`);
                        relicEcho(dealMag, dmg);
                    } else {
                        const rest = dealMag(dmgBase);
                        log.push(`${cat.emoji} ${meName} usou ${card.name}: ${dmgBase} de dano mágico (${rest} na vida)`);
                        relicEcho(dealMag, dmgBase);
                    }
                    break;
                }
                case 'heal': {
                    let heal = dmgBase;
                    if (EFF.healMult) heal = Math.max(1, Math.round(heal * EFF.healMult));
                    if (upg('purificacao', 2) || EFF.fullHeal) heal = ARENA_HP;
                    if (upg('renovacao', 1)) heal += 4 * summons;
                    if (EFF.healPerSummon) heal += EFF.healPerSummon * summons;
                    if (EFF.lowHpDouble && hpMe / ARENA_HP <= 0.3) heal *= 2;
                    const before = hpMe;
                    hpMe = Math.min(ARENA_HP, hpMe + heal);
                    const overflow = Math.max(0, before + heal - ARENA_HP);
                    if (overflow > 0) {
                        if (upg('espelho', 2) || EFF.overflowBarrier) { addWardMe(upg('espelho', 2) ? 0.30 : (EFF.overflowBarrier || 0.30)); log.push('🔮 Couraça Vital: o excedente virou Barreira de 30%'); }
                        else {
                            const rate = (upg('renovacao', 2) || EFF.overflowAll) ? 1 : 0.5;
                            const toShield = Math.round(overflow * rate);
                            if (upg('espelho', 1) || EFF.overflowSplit) {
                                const half = Math.round(toShield / 2);
                                shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + half);
                                shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + (toShield - half));
                                log.push(`✂️ Sobrecura dividida: ${half} físico e ${toShield - half} mágico`);
                            } else {
                                shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + toShield);
                                if (toShield > 0) log.push(`🔮 Sobrecura: ${toShield} virou escudo mágico`);
                            }
                        }
                    }
                    if (upg('purificacao', 1) || EFF.clearWound) { patch[arenaSideField(side, 'dot')] = null; log.push('✨ Limpeza: sua ferida foi estancada'); }
                    tryResidence('cura');
                    log.push(`💚 ${meName} usou ${card.name}: +${Math.min(heal, ARENA_HP - before)} de vida e deixou sua bênção no campo`);
                    relicEcho((n) => { hpMe = Math.min(ARENA_HP, hpMe + n); }, heal);
                    break;
                }
                case 'shield': {
                    const add = dmgBase + (EFF.shieldPhysFlat || 0);
                    shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + add);
                    addThornsMe(4, {
                        reflectiveMagic: (hasB('fortaleza') && evoT2) || EFF.thornsReflectiveMagic,
                        direct: (hasB('muralha') && evoT2) || EFF.thornsDirect,
                        riposte: (hasB('contraataque') && evoT1) || EFF.thornsRiposte,
                        martyr: (hasB('contraataque') && evoT2) || EFF.thornsMartyr,
                        turns: (hasB('fortaleza') && evoT1) || EFF.thornsTurns ? 3 : 2
                    });
                    if (upg('muralha', 1) || EFF.dodge === 1) patch[arenaSideField(side, 'dodge')] = { pct: 1 };
                    tryResidence('defesa');
                    log.push(`🛡️ ${meName} ergueu ${card.name}: +${add} de escudo físico + Espinhos`);
                    relicEcho((n) => { shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + n); }, add);
                    break;
                }
                case 'shieldmagic': {
                    const add = dmgBase + (EFF.shieldMagFlat || 0);
                    shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + add);
                    const wardPct = EFF.wardPct ?? 0.25;
                    const wardCharges = EFF.wardCharges ?? 2;
                    const wardPayload = { pct: wardPct, charges: wardCharges };
                    if ((hasB('prisao') && evoT1) || EFF.wardFirstFull) wardPayload.firstFull = true;
                    if ((hasB('reflexao') && evoT1) || EFF.wardReflectBack) wardPayload.reflectBack = true;
                    if ((hasB('reflexao') && evoT2) || EFF.wardOnBreak) wardPayload.onBreak = true;
                    if ((hasB('prisao') && evoT2) || EFF.wardNoStun) wardPayload.noStun = true;
                    if ((hasB('santuario') && evoT2) || EFF.apice) wardPayload.apice = true;
                    patch[arenaSideField(side, 'ward')] = wardPayload;
                    tryResidence('defesa_magica', { afinidade: (upg('santuario', 1) || EFF.afinidade) ? true : false });
                    log.push(`🔮 ${meName} ergueu ${card.name}: +${add} de escudo mágico + Barreira`);
                    relicEcho((n) => { shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + n); }, add);
                    break;
                }
                case 'summon': {
                    const basePower = Math.max(1, Number(card.power) || 1) + (EFF.powBonus || 0);
                    if (EFF.shadowPactHp) { hpMe -= EFF.shadowPactHp; log.push(`🌑 Pacto de Sombra: você sacrifica ${EFF.shadowPactHp} de vida`); }
                    const extraTurns = (upg('retorno', 1) ? 2 : 0) + (EFF.persistTurns || 0);
                    const specCount = EFF.summonCount || ((hasB('horda') && evoT1) ? 2 : 1);
                    const specPower = EFF.summonPower ?? (hasB('horda') && evoT1 ? 2 : basePower);
                    const specTurns = (EFF.summonTurns || (hasB('horda') && evoT1 ? 2 : ARENA_TOKEN_TURNS)) + extraTurns;
                    const needSlots = EFF.extraSmallSummon ? 2 : specCount;
                    if (summons + needSlots > ARENA_FRONT_MAX) throw new Error(`Frente cheia: ${needSlots >= 2 ? 'esta invocação precisa de 2 espaços' : `máx. ${ARENA_FRONT_MAX} criaturas`}.`);
                    const spawnOne = (suffix, name, power, turns, hp) => field.push({ kind: 'summon', uid: `tk_${Date.now()}_${suffix}_${Math.floor(Math.random() * 1e6)}`, name, emoji: card.emoji || '🗿', category: card.category, power, hp, fury: (upg('ferocidade', 2) || EFF.fury) ? true : false, healMe: (upg('horda', 2) || EFF.healMe) ? true : false, deathburst: (upg('retorno', 2) || EFF.deathburst) ? true : false, strikeMult: EFF.strikeMult || 1, turnsLeft: turns });
                    if (EFF.extraSmallSummon) {
                        spawnOne(0, `${card.name} (reforço)`, 2, 2, 4);
                        spawnOne(1, card.name, basePower, ARENA_TOKEN_TURNS + extraTurns, 2 + basePower);
                        log.push(`🗿 ${meName} invocou ${card.name} + um reforço!`);
                    } else if (specCount >= 2) {
                        for (let i = 0; i < specCount; i++) spawnOne(i, specPower === 2 && specTurns === 2 ? `${card.name} (enxame)` : card.name, specPower, specTurns, 2 + specPower);
                        log.push(`🗿 ${meName} invocou ${specCount}× ${card.name}!`);
                    } else {
                        spawnOne(0, card.name, basePower, ARENA_TOKEN_TURNS + extraTurns, 2 + basePower);
                        log.push(`🗿 ${meName} invocou ${card.name}!`);
                    }
                    if (upg('ferocidade', 1) || EFF.immediateAtkPct) {
                        const pct = EFF.immediateAtkPct ?? 0.5;
                        const hasteDmg = Math.max(1, Math.round(basePower * mult * 2 * pct));
                        dealPhys(hasteDmg, { pierce: upg('ferocidade', 2) || EFF.fury });
                        log.push(`⚡ Carga Imediata: golpe de ${hasteDmg} na hora`);
                    }
                    relicEcho(() => { const u2 = field[field.length - 1]; if (u2 && u2.kind === 'summon') u2.turnsLeft += 1; }, 1);
                    break;
                }
                case 'structure': {
                    if (backline >= ARENA_BACK_MAX) throw new Error(`Retaguarda cheia (máx. ${ARENA_BACK_MAX}).`);
                    const desperation = !!(upg('fortaleza', 1) || EFF.desperationDouble);
                    const lowHp = desperation && hpMe <= 20;
                    const immMult = (EFF.structImmediateMult || 1) * (lowHp ? 2 : 1);
                    const dmg = Math.max(1, Math.round((Math.round(eff * 2) + 1) * immMult));
                    const rest = dealMag(dmg, { ignoreShield: upg('artilharia', 2) || EFF.pierceMagTick });
                    const tick = Math.max(1, Math.round(eff)) * (lowHp ? 2 : 1);
                    const heal = (upg('industrial', 1) || EFF.genHeal) ? 3 : 1;
                    const tickHeal = EFF.tickHeal ? EFF.tickHeal : 0;
                    field.push({ kind: 'structure', uid: `st_${Date.now()}_${Math.floor(Math.random() * 1e6)}`, name: card.name, emoji: '🏗️', category: card.category, tick, heal, hp: 8 + (EFF.structHpBonus || 0), desperation, pierceMag: !!(upg('artilharia', 2) || EFF.pierceMagTick), genMagic: (upg('industrial', 2) || EFF.genMag) ? true : false, bulwark: (upg('fortaleza', 2) || EFF.bulwark) ? (EFF.bulwark || 4) : 0, bombard: (upg('artilharia', 1) || EFF.bombardCreatures) ? 3 : 0, tickHeal, immediate: dmg });
                    if (upg('artilharia', 1) || EFF.bombardCreatures) dmgCreatures(EFF.bombardCreatures || 3);
                    log.push(`🏗️ ${meName} ergueu ${card.name}: ${dmg} imediato + ${tick}/turno e cura ${heal}/turno`);
                    relicEcho(dealMag, dmg);
                    break;
                }
                default:
                    throw new Error('Efeito desconhecido.');
            }
            relicNote();
            // Extras genéricos do traço (fora dos ramos principais)
            if (EFF.healFlat) healSelf(EFF.healFlat);
            if (EFF.healPhys) shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + EFF.healPhys);
            if (EFF.healMag) shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + EFF.healMag);
            if (EFF.shieldPhysFlat && cat.kind !== 'shield') shieldMe.phys = Math.min(ARENA_SHIELD_MAX, shieldMe.phys + EFF.shieldPhysFlat);
            if (EFF.shieldMagFlat && cat.kind !== 'shieldmagic') shieldMe.mag = Math.min(ARENA_SHIELD_MAX, shieldMe.mag + EFF.shieldMagFlat);
            if (EFF.dodge && cat.kind !== 'shield' && cat.kind !== 'magic') patch[arenaSideField(side, 'dodge')] = { pct: EFF.dodge };
            if (EFF.drawOnPlay) drawForMe(EFF.drawOnPlay);
            if (EFF.dmgAllCreatures) dmgCreatures(EFF.dmgAllCreatures);
            if (EFF.clearWound && cat.kind !== 'heal') { patch[arenaSideField(side, 'dot')] = null; log.push('✨ Limpeza: sua ferida foi estancada'); }
            if (EFF.shaveFoePhys) { const before = shieldFoe.phys; shieldFoe.phys = Math.max(0, shieldFoe.phys - EFF.shaveFoePhys); if (before > shieldFoe.phys) log.push(`🛡️ o rival perdeu ${before - shieldFoe.phys} de escudo físico`); }

            // Statuses: merge do documento original + alterações desta jogada
            patch[arenaSideField(foe, 'dot')] = dotFoeNext;
            patch[arenaSideField(foe, 'skipDraw')] = skipFoeNext && Number(skipFoeNext.turns) > 0 ? skipFoeNext : null;
            if (patch[arenaSideField(side, 'ward')] === undefined) {
                const oldWard = m[arenaSideField(side, 'ward')];
                patch[arenaSideField(side, 'ward')] = oldWard && (Number(oldWard.charges) || 0) > 0 ? oldWard : null;
            }
            patch[arenaSideField(foe, 'ward')] = (Number(wardFoe.charges) || 0) > 0 ? wardFoe : null;
            if (patch[arenaSideField(side, 'dot')] === undefined) {
                const oldDot = m[arenaSideField(side, 'dot')];
                patch[arenaSideField(side, 'dot')] = oldDot && (Number(oldDot.turns) || 0) > 0 ? oldDot : null;
            }

            // Remove da mão, descarta a carta jogada e passa a vez
            const discardKey = arenaSideField(side, 'discard');
            patch[discardKey] = [...(m[arenaSideField(side, 'discard')] || []), { id: card.id, name: card.name, category: card.category, cost: card.cost, power: card.power, effect: card.effect || '' }].slice(-60);
            hand.splice(idx, 1);
            patch[arenaSideField(side, 'hp')] = hpMe;
            patch[arenaSideField(side, 'shield')] = shieldMe;
            patch[arenaSideField(foe, 'hp')] = hpFoe;
            patch[arenaSideField(foe, 'shield')] = shieldFoe;
            patch[fieldKey] = field;
            patch[handKey] = hand;

            const winner = side === 'A' ? m.playerA : m.playerB;
            if (hpFoe <= 0) {
                Object.assign(patch, arenaFinishPatch(m, winner, [...log, `🏆 ${foeName} caiu! ${meName} venceu!`]));
            } else if (hpMe <= 0) {
                Object.assign(patch, arenaFinishPatch(m, foe === 'A' ? m.playerA : m.playerB, [...log, `🏆 Os espinhos de ${foeName} derrubaram ${meName}!`]));
            } else {
                const mAfter = { ...m, ...patch };
                const start = arenaStartOfTurnPatch(mAfter, foe);
                Object.assign(patch, start.patch);
                log.push(...start.log);
                patch.turn = foe;
                patch.turnNumber = (Number(m.turnNumber) || 1) + 1;
                const meDead = (start.hpFoe ?? patch[arenaSideField(side, 'hp')]) <= 0;
                const selfDead = (start.hpMe ?? patch[arenaSideField(foe, 'hp')]) <= 0;
                if (meDead) {
                    Object.assign(patch, arenaFinishPatch(m, foe === 'A' ? m.playerA : m.playerB, [...log, `🏆 Os gatilhos de ${foeName} derrubaram ${meName}!`]));
                } else if (selfDead) {
                    Object.assign(patch, arenaFinishPatch(m, winner, [...log, `🏆 ${foeName} sucumbiu aos próprios gatilhos!`]));
                } else {
                    patch.status = 'active';
                    patch.log = arenaLogPush(m, log);
                }
            }
            tx.update(mRef, pruneUndefinedDeep(patch));
        });
        vibrate(15);
        arenaSelectedHand = null;
    } catch (err) {
        console.warn('playArenaCard:', err);
        showToast(err?.message || 'Não consegui jogar a carta.', 'warn');
    }
}

async function passArenaTurn() {
    if (!currentUser || !arenaOpenMatchId) return;
    const matchId = arenaOpenMatchId;
    try {
        await obvRunTransaction(db, async (tx) => {
            const mRef = doc(db, 'arena_matches', matchId);
            const snap = await tx.get(mRef);
            const m = snap.data();
            if (!m || m.status !== 'active') throw new Error('A partida não está ativa.');
            const side = arenaMySideIn(m);
            if (!side) throw new Error('Você não faz parte desta partida.');
            if (m.turn !== side) throw new Error('Ainda não é seu turno.');
            const foe = arenaOtherSide(side);
            const meName = arenaMatchCardName(m, side);
            const foeName = arenaMatchCardName(m, foe);
            const log = [`⏭️ ${meName} passou o turno`];
            const patch = {};
            const mAfter = { ...m };
            const start = arenaStartOfTurnPatch(mAfter, foe);
            Object.assign(patch, start.patch);
            log.push(...start.log);
            patch.turn = foe;
            patch.turnNumber = (Number(m.turnNumber) || 1) + 1;
            const meDead = (start.hpFoe ?? patch[arenaSideField(side, 'hp')]) <= 0;
            const selfDead = (start.hpMe ?? patch[arenaSideField(foe, 'hp')]) <= 0;
            if (meDead) {
                Object.assign(patch, arenaFinishPatch(m, foe === 'A' ? m.playerA : m.playerB, [...log, `🏆 Os gatilhos de ${foeName} derrubaram ${meName}!`]));
            } else if (selfDead) {
                Object.assign(patch, arenaFinishPatch(m, side === 'A' ? m.playerA : m.playerB, [...log, `🏆 ${foeName} sucumbiu aos próprios gatilhos!`]));
            } else {
                patch.status = 'active';
                patch.log = arenaLogPush(m, log);
            }
            tx.update(mRef, pruneUndefinedDeep(patch));
        });
        arenaSelectedHand = null;
    } catch (err) {
        showToast(err?.message || 'Não consegui passar o turno.', 'warn');
    }
}

/* Desistir (= derrota) */
async function forfeitArenaMatch() {
    if (!currentUser || !arenaOpenMatchId) return;
    const ok = await gvConfirm({ emoji: '🏳️', title: 'Desistir da partida?', message: 'O oponente leva o pote inteiro.', okLabel: 'Desistir' });
    if (!ok) return;
    const matchId = arenaOpenMatchId;
    try {
        await obvRunTransaction(db, async (tx) => {
            const mRef = doc(db, 'arena_matches', matchId);
            const snap = await tx.get(mRef);
            const m = snap.data();
            if (!m || m.status !== 'active') throw new Error('A partida não está ativa.');
            const side = arenaMySideIn(m);
            if (!side) throw new Error('Você não faz parte desta partida.');
            const winner = side === 'A' ? m.playerB : m.playerA;
            const loserName = arenaMatchCardName(m, side);
            tx.update(mRef, pruneUndefinedDeep(arenaFinishPatch(m, winner, [`🏳️ ${loserName} desistiu`])));
        });
    } catch (err) {
        showToast(err?.message || 'Não consegui desistir.', 'warn');
    }
}

/* ---------- POTE: escrow e liquidação ---------- */
async function reloadEconomyFromServer() {
    if (!currentUser) return;
    try {
        const fresh = await getDoc(ecoUserRef());
        economyState = normalizeEconomy(fresh.data() || {});
        refreshEconomyUI();
    } catch (err) { console.warn('reload econ:', err?.message); }
}

/* Busca as minhas partidas (como A ou como B). O Firestore exige que a query
   implique a regra de leitura — por isso NUNCA consultamos por 'winner':
   as regras não conseguem provar que winner == eu implica que eu seja A ou B,
   e a query inteira é recusada (Missing or insufficient permissions). */
async function fetchMyArenaMatchDocs(limitA = 25, limitB = 25) {
    if (!currentUser) return [];
    const [a, b] = await Promise.all([
        getDocs(query(collection(db, 'arena_matches'), where('playerA', '==', currentUser.uid), limit(limitA))),
        getDocs(query(collection(db, 'arena_matches'), where('playerB', '==', currentUser.uid), limit(limitB)))
    ]);
    return [...a.docs, ...b.docs].map((d) => ({ id: d.id, ...d.data() }));
}

/* Convite RECUSADO pelo convidado: a aposta do anfitrião ficou em escrow e
   quem pode devolvê-la é o próprio anfitrião — feito aqui, uma única vez. */
async function claimDeclinedArenaRefunds(mine = null, { silent = true } = {}) {
    if (!currentUser) return 0;
    const docs = mine ?? await fetchMyArenaMatchDocs(25, 25).catch(() => []);
    const declined = docs.filter((m) => m.status === 'cancelled' && m.declinedBy && !(m.stakeA && m.stakeA.refunded));
    let refunded = 0;
    for (const m of declined) {
        const matchRef = doc(db, 'arena_matches', m.id);
        try {
            await obvRunTransaction(db, async (tx) => {
                const snap = await tx.get(matchRef);
                const data = snap.data();
                if (!data || data.status !== 'cancelled' || !data.declinedBy) return;
                if (data.stakeA?.refunded) return;
                const stakeGold = Number(data.stakeA?.gold) || 0;
                const stakeCos = Array.isArray(data.stakeA?.cosmetics) ? data.stakeA.cosmetics : [];
                const uRef = ecoUserRef();
                const u = (await tx.get(uRef)).data() || {};
                const cos = Array.isArray(u.cosmetics) ? u.cosmetics : [];
                tx.set(uRef, { gold: (typeof u.gold === 'number' ? u.gold : 0) + stakeGold, cosmetics: [...cos, ...stakeCos] }, { merge: true });
                tx.update(matchRef, { stakeA: { ...(data.stakeA || { gold: stakeGold, cosmetics: stakeCos }), refunded: true } });
            });
            refunded++;
            addLedger('arena', 'Aposta de convite devolvida', Number(m.stakeA?.gold) || 0);
        } catch (err) { console.warn('devolver aposta do convite:', err?.message); }
    }
    if (refunded > 0) {
        await reloadEconomyFromServer();
        if (!silent) showToast('Aposta do convite recusado devolvida!', 'success');
    }
    return refunded;
}

/* Liquida UMA partida encerrada em favor do vencedor. Idempotente. */
async function settleArenaMatchDoc(matchRef, m) {
    if (!m || m.status !== 'finished' || m.winner !== currentUser?.uid) return { gold: 0, cos: 0 };
    let credited = { gold: 0, cos: 0 };
    await obvRunTransaction(db, async (tx) => {
        const snap = await tx.get(matchRef);
        const data = snap.data();
        if (!data || data.status !== 'finished' || data.winner !== currentUser.uid) return;
        const uRef = ecoUserRef();
        const u = (await tx.get(uRef)).data() || {};
        const stakeAGold = Number(data.stakeA?.gold) || 0;
        const stakeBGold = Number(data.stakeB?.gold) || 0;
        const cosA = Array.isArray(data.stakeA?.cosmetics) ? data.stakeA.cosmetics.filter((x) => typeof x === 'string') : [];
        const cosB = Array.isArray(data.stakeB?.cosmetics) ? data.stakeB.cosmetics.filter((x) => typeof x === 'string') : [];
        const owned = Array.isArray(u.cosmetics) ? u.cosmetics : [];
        const patch = {
            gold: (typeof u.gold === 'number' ? u.gold : 0) + stakeAGold + stakeBGold,
            cosmetics: [...owned, ...cosA, ...cosB]
        };
        tx.set(uRef, patch, { merge: true });
        tx.update(matchRef, { status: 'settled', settledAt: serverTimestamp() });
        credited = { gold: stakeAGold + stakeBGold, cos: cosA.length + cosB.length };
    });
    return credited;
}

async function claimArenaSettlements({ silent = false } = {}) {
    if (!currentUser) return 0;
    let totalGold = 0, totalCos = 0, count = 0;
    try {
        const mine = await fetchMyArenaMatchDocs(25, 25);
        for (const m of mine) {
            if (m.status !== 'finished' || m.winner !== currentUser.uid) continue;
            const got = await settleArenaMatchDoc(doc(db, 'arena_matches', m.id), m);
            if (got.gold || got.cos) { totalGold += got.gold; totalCos += got.cos; count++; }
        }
        // Devolve a aposta de convites recusados (o convidado não pode tocar no seu doc)
        await claimDeclinedArenaRefunds(mine, { silent: true });
    } catch (err) {
        console.warn('Resgate de potes indisponível:', err?.message);
        if (!silent) showToast(firestorePermissionMsg(err), 'error', 6000);
    }
    if (count > 0) {
        addLedger('arena', 'Pote de batalha na Arena', totalGold);
        await reloadEconomyFromServer();
        if (!silent) showToast(`🏆 Pote${count > 1 ? 's' : ''} resgatado${count > 1 ? 's' : ''}: +${fmtGold(totalGold)}${totalCos ? ` e ${totalCos} cosmético(s)` : ''}!`, 'success', 5000);
    }
    return count;
}

function arenaStakeText(stake) {
    const gold = Number(stake?.gold) || 0;
    const cos = (stake?.cosmetics || []).length;
    const parts = [];
    if (gold > 0) parts.push(`${fmtGold(gold)}`);
    if (cos > 0) parts.push(`${cos} cosmético${cos > 1 ? 's' : ''}`);
    return parts.length ? parts.join(' + ') : 'nada (amistosa)';
}

/* Criar desafio: aposta do desafiador (gold + cosméticos) sai da carteira */
async function createArenaChallengeFromBet(stakeGold, stakeCos) {
    const check = validateArenaDeck();
    if (!check.ok) { showToast(`Monte seu deck primeiro — ${check.reason}`, 'warn', 4500); return false; }
    const uid = currentUser.uid;
    const myName = currentUserProfile.name || 'Usuário';
    const myAvatar = currentUserProfile.avatarUrl || '';
    const shuffled = arenaShuffle(arenaDeckSnapshot());
    const handA = shuffled.slice(0, 5);
    const restA = shuffled.slice(5);
    const stats = arenaDeckStats();
    try {
        await obvRunTransaction(db, async (tx) => {
            const uRef = ecoUserRef();
            const u = (await tx.get(uRef)).data() || {};
            const gold = typeof u.gold === 'number' ? u.gold : 0;
            if (gold < stakeGold) throw new Error('OURO_INSUFICIENTE');
            const cos = Array.isArray(u.cosmetics) ? u.cosmetics : [];
            for (const id of stakeCos) if (!cos.includes(id)) throw new Error('COSMETICO_AUSENTE');
            tx.set(uRef, { gold: gold - stakeGold, cosmetics: cos.filter((c) => !stakeCos.includes(c)) }, { merge: true });
            const matchRef = doc(collection(db, 'arena_matches'));
            tx.set(matchRef, {
                playerA: uid, playerAName: myName, playerAAvatar: myAvatar,
                playerB: '', playerBName: '', playerBAvatar: '',
                starter: 'A', status: 'waiting', turn: 'A', turnNumber: 1,
                hpA: ARENA_HP, hpB: ARENA_HP,
                shieldA: { phys: 0, mag: 0 }, shieldB: { phys: 0, mag: 0 },
                deckA: restA, handA, deckB: [], handB: [],
                discardA: [], discardB: [],
                fieldA: [], fieldB: [],
                treeA: { ...(economyState?.arenaTree || {}) }, catCountA: arenaCatCounts(arenaDeckSnapshot()),
                treeB: {}, catCountB: {},
                stakeA: { gold: stakeGold, cosmetics: stakeCos },
                stakeB: { gold: 0, cosmetics: [] },
                potGold: stakeGold,
                winner: '',
                upgA: arenaUpgradeSnapshot(shuffled), relicsA: arenaRelicSnapshot(shuffled),
                upgB: {}, relicsB: {},
                log: [`⚔️ ${myName} abriu um desafio — pote: ${arenaStakeText({ gold: stakeGold, cosmetics: stakeCos })}`],
                createdAt: serverTimestamp()
            });
        });
        addLedger('arena', 'Aposta em desafio da Arena', -stakeGold);
        vibrate([12, 40, 12]);
        showToast('Desafio criado! Agora é só esperar alguém aceitar ⚔️', 'success', 4000);
        await reloadEconomyFromServer();
        refreshArenaBattlePane();
        return true;
    } catch (err) {
        console.warn('createChallenge:', err);
        showToast(err?.message === 'OURO_INSUFICIENTE' ? 'Gold insuficiente pra essa aposta 🪙' : err?.message === 'COSMETICO_AUSENTE' ? 'Esse cosmético não está mais no seu baú.' : 'Não consegui criar o desafio. Rules publicadas?', 'error', 4500);
        return false;
    }
}

/* Convite direto: desafiador escolhe o nick; só o convidado vê (fica 'invited',
   fora do mural). A aposta do anfitrião fica em escrow até a resposta —
   se for aceito, vira partida; se for recusado, devolvemos via claim. */
async function createArenaInviteFromBet(stakeGold, stakeCos, target) {
    const check = validateArenaDeck();
    if (!check.ok) { showToast(`Monte seu deck primeiro — ${check.reason}`, 'warn', 4500); return false; }
    if (!target || !target.uid) { showToast('Não achei esse jogador.', 'warn'); return false; }
    const uid = currentUser.uid;
    const myName = currentUserProfile.name || 'Usuário';
    const myAvatar = currentUserProfile.avatarUrl || '';
    const shuffled = arenaShuffle(arenaDeckSnapshot());
    const handA = shuffled.slice(0, 5);
    const restA = shuffled.slice(5);
    const stats = arenaDeckStats();
    try {
        await obvRunTransaction(db, async (tx) => {
            const uRef = ecoUserRef();
            const u = (await tx.get(uRef)).data() || {};
            const gold = typeof u.gold === 'number' ? u.gold : 0;
            if (gold < stakeGold) throw new Error('OURO_INSUFICIENTE');
            const cos = Array.isArray(u.cosmetics) ? u.cosmetics : [];
            for (const id of stakeCos) if (!cos.includes(id)) throw new Error('COSMETICO_AUSENTE');
            tx.set(uRef, { gold: gold - stakeGold, cosmetics: cos.filter((c) => !stakeCos.includes(c)) }, { merge: true });
            const matchRef = doc(collection(db, 'arena_matches'));
            tx.set(matchRef, {
                playerA: uid, playerAName: myName, playerAAvatar: myAvatar,
                playerB: '', playerBName: '', playerBAvatar: '',
                invitedTo: target.uid, invitedToName: target.name || 'Jogador', invitedToAvatar: target.avatarUrl || '',
                starter: 'A', status: 'invited', turn: 'A', turnNumber: 1,
                hpA: ARENA_HP, hpB: ARENA_HP,
                shieldA: { phys: 0, mag: 0 }, shieldB: { phys: 0, mag: 0 },
                deckA: restA, handA, deckB: [], handB: [],
                discardA: [], discardB: [],
                fieldA: [], fieldB: [],
                treeA: { ...(economyState?.arenaTree || {}) }, catCountA: arenaCatCounts(arenaDeckSnapshot()),
                treeB: {}, catCountB: {},
                stakeA: { gold: stakeGold, cosmetics: stakeCos },
                stakeB: { gold: 0, cosmetics: [] },
                potGold: stakeGold,
                winner: '',
                upgA: arenaUpgradeSnapshot(shuffled), relicsA: arenaRelicSnapshot(shuffled),
                upgB: {}, relicsB: {},
                log: [`⚔️ ${myName} convidou ${target.name || 'um jogador'} pra um duelo — pote: ${arenaStakeText({ gold: stakeGold, cosmetics: stakeCos })}`],
                createdAt: serverTimestamp()
            });
        });
        addLedger('arena', 'Aposta em convite da Arena', -stakeGold);
        vibrate([12, 40, 12]);
        showToast(`Convite enviado para ${target.name || 'o jogador'}! ⚔️`, 'success', 4000);
        await reloadEconomyFromServer();
        refreshArenaBattlePane();
        return true;
    } catch (err) {
        console.warn('createInvite:', err);
        showToast(err?.message === 'OURO_INSUFICIENTE' ? 'Gold insuficiente pra essa aposta 🪙' : err?.message === 'COSMETICO_AUSENTE' ? 'Esse cosmético não está mais no seu baú.' : 'Não consegui enviar o convite. Rules publicadas?', 'error', 4500);
        return false;
    }
}

/* Aceitar convite/desafio: mesma transação, mas exige ser o convidado (ou qualquer um, se for desafio público) */
async function acceptArenaChallengeFromBet(matchId, stakeGold, stakeCos) {
    const check = validateArenaDeck();
    if (!check.ok) { showToast(`Monte seu deck primeiro — ${check.reason}`, 'warn', 4500); return false; }
    const uid = currentUser.uid;
    const myName = currentUserProfile.name || 'Usuário';
    const myAvatar = currentUserProfile.avatarUrl || '';
    const shuffled = arenaShuffle(arenaDeckSnapshot());
    const handB = shuffled.slice(0, 5);
    const restB = shuffled.slice(5);
    const catCountB = arenaCatCounts(arenaDeckSnapshot());
    const treeB = { ...(economyState?.arenaTree || {}) };
    try {
        await obvRunTransaction(db, async (tx) => {
            const mRef = doc(db, 'arena_matches', matchId);
            const mSnap = await tx.get(mRef);
            const m = mSnap.data();
            const isInvite = m?.status === 'invited';
            if (!m || (m.status !== 'waiting' && !(isInvite && m.invitedTo === uid))) throw new Error('JOGO_ACABOU');
            if (m.playerA === uid) throw new Error('PROPRIO');
            const uRef = ecoUserRef();
            const u = (await tx.get(uRef)).data() || {};
            const gold = typeof u.gold === 'number' ? u.gold : 0;
            if (gold < stakeGold) throw new Error('OURO_INSUFICIENTE');
            const cos = Array.isArray(u.cosmetics) ? u.cosmetics : [];
            for (const id of stakeCos) if (!cos.includes(id)) throw new Error('COSMETICO_AUSENTE');
            tx.set(uRef, { gold: gold - stakeGold, cosmetics: cos.filter((c) => !stakeCos.includes(c)) }, { merge: true });
            tx.update(mRef, pruneUndefinedDeep({
                status: 'active',
                playerB: uid, playerBName: myName, playerBAvatar: myAvatar,
                stakeB: { gold: stakeGold, cosmetics: stakeCos },
                potGold: (Number(m.stakeA?.gold) || 0) + stakeGold,
                turn: 'A', turnNumber: 1,
                deckB: restB, handB,
                treeB, catCountB,
                upgB: arenaUpgradeSnapshot(shuffled), relicsB: arenaRelicSnapshot(shuffled),
                acceptedAt: serverTimestamp(),
                log: [...(m.log || []), `🤝 ${myName} aceitou! ${arenaMatchCardName(m, 'A')} começa. Boa batalha!`].slice(-8)
            }));
        });
        addLedger('arena', 'Aposta em desafio da Arena', -stakeGold);
        vibrate([12, 40, 12]);
        await reloadEconomyFromServer();
        openArenaMatch(matchId);
        return true;
    } catch (err) {
        console.warn('acceptChallenge:', err);
        const msg = err?.message === 'JOGO_ACABOU' ? 'Esse desafio já foi aceito ou cancelado 😅'
            : err?.message === 'PROPRIO' ? 'Você não pode aceitar o próprio desafio.'
            : err?.message === 'OURO_INSUFICIENTE' ? 'Gold insuficiente pra essa aposta 🪙'
            : err?.message === 'COSMETICO_AUSENTE' ? 'Esse cosmético não está mais no seu baú.'
            : 'Não consegui aceitar. Rules publicadas?';
        showToast(msg, 'warn', 4500);
        refreshArenaBattlePane();
        return false;
    }
}

/* Convidado RECUSA: não mexe na aposta do anfitrião (quem devolve é o cliente dele) */
async function declineArenaInvite(matchId) {
    if (!currentUser) return;
    const ok = await gvConfirm({ emoji: '🚫', title: 'Recusar o convite?', message: 'O desafiante recebe a aposta dele de volta.', okLabel: 'Recusar' });
    if (!ok) return;
    try {
        await obvRunTransaction(db, async (tx) => {
            const mRef = doc(db, 'arena_matches', matchId);
            const mSnap = await tx.get(mRef);
            const m = mSnap.data();
            if (!m || m.status !== 'invited' || m.invitedTo !== currentUser.uid) throw new Error('INVALIDA');
            tx.update(mRef, pruneUndefinedDeep({ status: 'cancelled', declinedAt: serverTimestamp(), declinedBy: currentUser.uid }));
        });
        showToast('Convite recusado.', 'info');
        refreshArenaBattlePane();
    } catch (err) {
        console.warn('declineInvite:', err);
        showToast('Não consegui recusar esse convite.', 'warn');
    }
}

/* Busca usuário pelo nick (exato, case-insensitive) — mesmo padrão das buscas do app */
async function findUserByNick(nick) {
    const q = String(nick || '').trim().toLowerCase();
    if (!q) return null;
    const snap = await getDocs(collection(db, 'users'));
    let found = null;
    snap.forEach((d) => {
        if (found) return;
        const data = d.data() || {};
        const name = String(data.name || '');
        if (name.trim().toLowerCase() === q) found = { uid: d.id, name, avatarUrl: data.avatarUrl || '' };
    });
    return found;
}

/* Linha de convite recebido (avatar + aposta + aceitar/recusar) */
function arenaInviteRowHTML(m) {
    const avatar = sanitizeUrl(m.playerAAvatar || '');
    const avatarHtml = avatar
        ? `<img src="${escapeHtml(avatar)}" alt="" loading="lazy" onerror="this.remove()">`
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-swords"></use></svg>';
    return `<div class="arena-challenge is-invite">
        <span class="arena-challenge-avatar">${avatarHtml}</span>
        <span class="arena-challenge-info"><strong>${escapeHtml(m.playerAName || 'Alguém')} te convidou</strong>
            <span class="arena-pot"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-coin"></use></svg>Pote: ${escapeHtml(arenaStakeText(m.stakeA))}</span></span>
        <button class="arena-btn arena-btn-ghost arena-btn-sm" data-arena-decline="${escapeHtml(m.id)}">Recusar</button>
        <button class="arena-btn arena-btn-primary arena-btn-sm" data-arena-accept="${escapeHtml(m.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-swords"></use></svg>Aceitar</button>
    </div>`;
}

async function cancelArenaChallenge(matchId) {
    if (!currentUser) return;
    try {
        await obvRunTransaction(db, async (tx) => {
            const mRef = doc(db, 'arena_matches', matchId);
            const mSnap = await tx.get(mRef);
            const m = mSnap.data();
            if (!m || (m.status !== 'waiting' && m.status !== 'invited') || m.playerA !== currentUser.uid) throw new Error('INVALIDA');
            const uRef = ecoUserRef();
            const u = (await tx.get(uRef)).data() || {};
            const cos = Array.isArray(u.cosmetics) ? u.cosmetics : [];
            const stakeCos = Array.isArray(m.stakeA?.cosmetics) ? m.stakeA.cosmetics : [];
            tx.set(uRef, {
                gold: (typeof u.gold === 'number' ? u.gold : 0) + (Number(m.stakeA?.gold) || 0),
                cosmetics: [...cos, ...stakeCos]
            }, { merge: true });
            tx.update(mRef, pruneUndefinedDeep({ status: 'cancelled', cancelledAt: serverTimestamp() }));
        });
        showToast('Desafio cancelado — aposta devolvida ↩️', 'info');
        await reloadEconomyFromServer();
        refreshArenaBattlePane();
    } catch (err) {
        showToast('Não consegui cancelar esse desafio.', 'warn');
    }
}

/* ---------- ARENA: telas ---------- */
const ARENA_TABS = ['deck', 'cards', 'create', 'battle'];
function setArenaTab(name) {
    document.querySelectorAll('[data-arena-tab]').forEach((b) => b.classList.toggle('active', b.dataset.arenaTab === name));
    ARENA_TABS.forEach((t) => { const pane = $(`#arena-pane-${t}`); if (pane) pane.hidden = t !== name; });
    if (name === 'battle') void refreshArenaBattlePane();
    if (name === 'create') { fillArenaCategorySelect(); renderArenaCreatePreview(); }
}

function updateArenaDeckCheck() {
    const el = $('#arena-deck-check');
    if (!el) return;
    const v = validateArenaDeck();
    el.classList.toggle('ok', v.ok);
    el.classList.toggle('bad', !v.ok);
    el.innerHTML = v.ok
        ? `<svg viewBox="0 0 24 24" class="arena-check-ico" aria-hidden="true"><use href="#arena-check-circle"></use></svg><span><strong>Deck pronto!</strong> ${v.size} cartas · ${v.points}/${ARENA_DECK_MAX_POINTS} pts</span>`
        : `<svg viewBox="0 0 24 24" class="arena-check-ico" aria-hidden="true"><use href="#arena-alert"></use></svg><span>${escapeHtml(v.reason)}</span>`;
}

function arenaChallengeRowHTML(m, isMine) {
    const invited = m.status === 'invited';
    const avatar = sanitizeUrl(invited ? (m.invitedToAvatar || '') : (m.playerAAvatar || ''));
    const avatarHtml = avatar
        ? `<img src="${escapeHtml(avatar)}" alt="" loading="lazy" onerror="this.remove()">`
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-swords"></use></svg>';
    const title = invited ? `Convite para ${m.invitedToName || 'jogador'}` : (m.playerAName || 'Alguém');
    return `<div class="arena-challenge${invited ? ' is-invite' : ''}">
        <span class="arena-challenge-avatar">${avatarHtml}</span>
        <span class="arena-challenge-info"><strong>${escapeHtml(title)}${invited ? '<small class="arena-invite-tag">convite direto</small>' : ''}</strong>
            <span class="arena-pot"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-coin"></use></svg>${invited ? 'Aguardando resposta…' : `Pote: ${escapeHtml(arenaStakeText(m.stakeA))}`}</span></span>
        ${isMine
            ? `<button class="arena-btn arena-btn-ghost arena-btn-sm" data-arena-cancel="${escapeHtml(m.id)}">Cancelar</button>`
            : `<button class="arena-btn arena-btn-primary arena-btn-sm arena-accept-btn" data-arena-accept="${escapeHtml(m.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-swords"></use></svg>Aceitar</button>`}
    </div>`;
}
function arenaHistoryRowHTML(m) {
    const me = currentUser?.uid;
    const iAmA = m.playerA === me;
    const oppName = (iAmA ? m.playerBName : m.playerAName) || 'Rival';
    const won = m.winner === me;
    const potText = arenaStakeText({ gold: Number(m.potGold) || 0, cosmetics: [...(m.stakeA?.cosmetics || []), ...(m.stakeB?.cosmetics || [])] });
    const date = m.finishedAt?.toDate?.() || m.createdAt?.toDate?.() || null;
    const dateText = date ? date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
    return `<div class="arena-history-row">
        <span class="arena-result ${won ? 'win' : 'lose'}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${won ? 'arena-trophy' : 'arena-x-circle'}"></use></svg></span>
        <span class="arena-history-info">${won ? 'Vitória' : 'Derrota'} contra <strong>${escapeHtml(oppName)}</strong>${dateText ? `<small>${dateText}</small>` : ''}</span>
        <span class="arena-pot">${won ? `+${escapeHtml(potText)}` : ''}</span>
    </div>`;
}

async function refreshArenaBattlePane() {
    if (!currentUser) return;
    updateArenaDeckCheck();
    // Minhas partidas (uma busca só — usada pelo banner, pelo histórico e pelo auto-abrir)
    let mine = [];
    try {
        mine = await fetchMyArenaMatchDocs(25, 25);
    } catch (err) { console.warn('minhas partidas:', err?.message); }

    // Auto-abrir: meu desafio/convite acabou de ser aceito → entra na sala sozinho
    const activeMine = mine.filter((m) => m.status === 'active');
    if (!arenaKnownActiveInit) {
        // Na primeira carga da sessão, partidas já ativas não puxam ninguém pra dentro
        activeMine.forEach((m) => arenaKnownActive.add(m.id));
        arenaKnownActiveInit = true;
    }
    const freshActive = activeMine.find((m) => !arenaKnownActive.has(m.id));
    activeMine.forEach((m) => arenaKnownActive.add(m.id));
    const arenaVisible = document.getElementById('app-arena')?.classList.contains('active');
    if (freshActive && !arenaOpenMatchId && arenaVisible) {
        showToast('⚔️ Seu desafio foi aceito! Entrando na sala…', 'success', 3000);
        openArenaMatch(freshActive.id);
        return;
    }

    // Convites recusados com aposta retida → devolve automaticamente (uma vez)
    void claimDeclinedArenaRefunds(mine, { silent: true });

    // Potes pendentes de resgate
    const pending = mine.filter((m) => m.status === 'finished' && m.winner === currentUser.uid);
    const banner = $('#arena-settle-banner');
    if (banner) {
        banner.innerHTML = pending.length
            ? `<div class="arena-settle"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-coin"></use></svg><span class="arena-settle-text">Você tem <strong>${pending.length}</strong> pote${pending.length > 1 ? 's' : ''} de batalha pra resgatar!</span><button class="arena-btn arena-btn-primary arena-btn-sm" id="arena-claim-pots-btn">Resgatar</button></div>`
            : '';
    }
    // Botão "partida em andamento" — voltar pra sala quando quiser
    const resumeBtn = $('#arena-resume-match-btn');
    const resumable = mine.find((m) => m.status === 'active');
    if (resumeBtn) {
        resumeBtn.hidden = !resumable;
        if (resumable) resumeBtn.dataset.matchId = resumable.id;
    }

    // Convites diretos recebidos (discreto, acima do mural)
    try {
        const iSnap = await getDocs(query(collection(db, 'arena_matches'), where('invitedTo', '==', currentUser.uid), limit(10)));
        const invites = iSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => m.status === 'invited');
        const head = $('#arena-invites-head');
        const list = $('#arena-invite-list');
        if (head) head.hidden = invites.length === 0;
        if (list) {
            if (arenaInvitesSeenInit) {
                for (const m of invites) {
                    if (!arenaInviteSeen.has(m.id)) showToast(`⚔️ ${m.playerAName || 'Alguém'} te convidou para um duelo!`, 'info', 4500);
                }
            }
            arenaInvitesSeenInit = true;
            arenaInviteSeen.clear();
            invites.forEach((m) => arenaInviteSeen.add(m.id));
            list.innerHTML = invites.map(arenaInviteRowHTML).join('');
        }
    } catch (err) { console.warn('convites:', err?.message); }

    // Desafios abertos + meus desafios esperando
    try {
        const snap = await getDocs(query(collection(db, 'arena_matches'), where('status', '==', 'waiting'), limit(20)));
        const uid = currentUser.uid;
        const waiting = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const open = waiting.filter((m) => m.playerA !== uid)
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        const myPending = mine.filter((m) => (m.status === 'waiting' || m.status === 'invited') && m.playerA === uid)
            .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        const countEl = $('#arena-open-count');
        if (countEl) countEl.textContent = open.length ? `${open.length} aberto${open.length > 1 ? 's' : ''}` : '';
        const list = $('#arena-challenge-list');
        if (list) {
            const html = myPending.map((m) => arenaChallengeRowHTML(m, true)).join('')
                + open.map((m) => arenaChallengeRowHTML(m, false)).join('');
            list.innerHTML = html || '<p class="muted">Nenhum desafio aberto agora. Crie o primeiro! ⚔️</p>';
        }
    } catch (err) {
        console.warn('desafios abertos:', err?.message);
        const list = $('#arena-challenge-list');
        if (list) list.innerHTML = '<p class="muted">Não consegui carregar os desafios (rules da Arena publicadas?).</p>';
    }
    // Histórico recente (a partir da busca compartilhada)
    try {
        const hist = mine
            .filter((m) => m.status === 'finished' || m.status === 'settled')
            .sort((x, y) => (y.finishedAt?.toMillis?.() || y.createdAt?.toMillis?.() || 0) - (x.finishedAt?.toMillis?.() || x.createdAt?.toMillis?.() || 0))
            .slice(0, 10);
        const box = $('#arena-history-list');
        if (box) box.innerHTML = hist.length ? hist.map(arenaHistoryRowHTML).join('') : '<p class="muted">Nenhuma batalha ainda. O primeiro sangue é seu! ⚔️</p>';
    } catch (err) { console.warn('histórico:', err?.message); }
}

/* ---------- Tela de batalha ---------- */
function openArenaMatch(matchId) {
    arenaOpenMatchId = matchId;
    const hub = $('#arena-hub'); if (hub) hub.hidden = true;
    const matchEl = $('#arena-match'); if (matchEl) matchEl.hidden = false;
    arenaSelectedHand = null;
    if (arenaMatchUnsub) { try { arenaMatchUnsub(); } catch { /* ignora */ } }
    arenaMatchUnsub = onSnapshot(doc(db, 'arena_matches', matchId), (snap) => {
        const data = snap.data();
        if (!data) { showToast('Partida não encontrada 👀', 'warn'); leaveArenaMatch(); return; }
        arenaOpenMatchCache = { id: matchId, ...data };
        renderArenaMatch(arenaOpenMatchCache);
    }, (err) => {
        console.warn('onSnapshot match:', err?.message);
        showToast('Não consegui ouvir a partida. Verifique as rules.', 'warn');
    });
}
function leaveArenaMatch() {
    if (arenaOpenMatchId) arenaKnownActive.add(arenaOpenMatchId); // não puxa de volta quem saiu
    arenaOpenMatchId = null;
    arenaOpenMatchCache = null;
    arenaSelectedHand = null;
    if (arenaMatchUnsub) { try { arenaMatchUnsub(); } catch { /* ignora */ } arenaMatchUnsub = null; }
    const hub = $('#arena-hub'); if (hub) hub.hidden = false;
    const matchEl = $('#arena-match'); if (matchEl) matchEl.hidden = true;
    const finish = $('#arena-finish'); if (finish) finish.hidden = true;
    refreshArenaUI();
}
function arenaTokenHTML(u, m, side) {
    const shortName = String(u.name || '').slice(0, 16);
    const title = escapeHtml(u.name || '');
    if (u.kind === 'residence') {
        const aura = { cura: '+2 vida/turno', defesa: '+1 escudo fís./turno', defesa_magica: '+1 escudo mág./turno', dano_terra: `+${Number(u.aura) || 2} dano em golpes de terra` }[u.trait] || 'residência';
        return `<span class="am-token am-token--residence" title="${title} — residência: ${aura}. Fica no campo."><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-tree-icon"></use></svg><small>${escapeHtml(shortName)}</small><b>${aura}</b></span>`;
    }
    if (u.kind === 'resquicio') {
        return `<span class="am-token am-token--resquicio" title="${title} — resquício do efeito (${Number(u.turnsLeft) || 1} turno${Number(u.turnsLeft) === 1 ? '' : 's'} restante)"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-wind"></use></svg><small>${escapeHtml(shortName)}</small><b>resquício · ${Number(u.turnsLeft) || 1}t</b></span>`;
    }
    if (u.kind === 'structure') {
        const healBit = Number(u.heal) > 0 ? ` · cura ${Number(u.heal)}` : '';
        return `<span class="am-struct" title="${title} — tick de dano mágico por turno e cura do dono (HP ${Number(u.hp) || 8})"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-tower"></use></svg>${escapeHtml(shortName)} · ${Number(u.tick) || 1}/turno${healBit} · ${Number(u.hp) || 8}❤</span>`;
    }
    const golpe = m && side ? Math.max(1, Math.round((Number(u.power) || 1) * 2 * arenaMultOf(m, side, 'invocacao'))) : Math.max(1, (Number(u.power) || 1) * 2);
    const furyBit = u.fury ? ' · atravessa escudo' : '';
    const hpBit = Number(u.hp) ? ` · ${Number(u.hp)}❤` : '';
    return `<span class="am-token" title="${title} — golpe ${golpe}/turno${furyBit}${hpBit}"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-moon"></use></svg><small>${escapeHtml(shortName)}</small><b>golpe ${golpe} · ${Number(u.turnsLeft) || 0} turnos${hpBit}</b></span>`;
}
/* Linha de efeitos ativos de um lado (sangramento, espinhos, barreira, atordoado) */
function arenaStatusChipsHTML(m, side) {
    const chips = [];
    const dot = m[`dot${side}`];
    if (dot && (Number(dot.turns) || 0) > 0) {
        const isBurn = dot.type === 'burn';
        const markBit = Number(dot.mark) > 0 ? ` (+${Number(dot.mark)} marca)` : '';
        chips.push(`<span class="am-status-chip ${isBurn ? 'am-status-burn' : 'am-status-bleed'}">${isBurn ? '🔥 Queimadura' : '🩸 Sangramento'} ${Number(dot.dmg) || 0}×${Number(dot.turns)}${markBit}</span>`);
    }
    const th = m[`thorns${side}`];
    if (th && (Number(th.turns) || 0) > 0) chips.push(`<span class="am-status-chip am-status-thorns">🛡️ Espinhos ${Number(th.amount) || 0}×${Number(th.turns)}</span>`);
    const w = m[`ward${side}`];
    if (w && (Number(w.charges) || 0) > 0) chips.push(`<span class="am-status-chip am-status-ward">🔮 Barreira ${Math.round((Number(w.pct) || 0) * 100)}%×${Number(w.charges)}</span>`);
    const skipChip = m[`skipDraw${side}`];
    const skipTurnsChip = typeof skipChip === 'object' && skipChip ? Number(skipChip.turns) || 0 : Number(skipChip) || 0;
    if (skipTurnsChip > 0) chips.push(`<span class="am-status-chip am-status-stun">🌪️ Atordoado (${skipTurnsChip}t, não compra)</span>`);
    return chips.join('');
}

function renderArenaMatch(m) {
    const me = arenaMySideIn(m) || 'A';
    const foe = arenaOtherSide(me);
    const myUid = currentUser?.uid;
    const oppName = arenaMatchCardName(m, foe);
    const oppAvatarEl = $('#am-opponent-avatar');
    const oppAvatar = sanitizeUrl(foe === 'A' ? m.playerAAvatar : m.playerBAvatar);
    if (oppAvatarEl) {
        if (oppAvatar) { oppAvatarEl.src = oppAvatar; oppAvatarEl.style.visibility = 'visible'; }
        else oppAvatarEl.style.visibility = 'hidden';
    }
    const setText = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    setText('#am-opponent-name', oppName);
    const oppHp = Math.max(0, Number(m[`hp${foe}`]) || 0);
    const myHp = Math.max(0, Number(m[`hp${me}`]) || 0);
    const oppShield = m[`shield${foe}`] || { phys: 0, mag: 0 };
    const myShield = m[`shield${me}`] || { phys: 0, mag: 0 };
    const oppHpEl = $('#am-opponent-hp'); if (oppHpEl) oppHpEl.style.width = `${(oppHp / ARENA_HP) * 100}%`;
    const myHpEl = $('#am-me-hp'); if (myHpEl) myHpEl.style.width = `${(myHp / ARENA_HP) * 100}%`;
    setText('#am-opponent-hpnum', String(oppHp));
    setText('#am-me-hpnum', String(myHp));
    const oppHandCount = (m[`hand${foe}`] || []).length;
    const oppDeckCount = (m[`deck${foe}`] || []).length;
    setText('#am-opponent-shield-phys', String(oppShield.phys || 0));
    setText('#am-opponent-shield-mag', String(oppShield.mag || 0));
    setText('#am-opponent-hand', String(oppHandCount));
    setText('#am-opponent-deck', String(oppDeckCount));
    setText('#am-me-shield-phys', String(myShield.phys || 0));
    setText('#am-me-shield-mag', String(myShield.mag || 0));
    setText('#am-me-turn', String(Number(m.turnNumber) || 1));
    const statusOpp = $('#am-status-opponent'); if (statusOpp) statusOpp.innerHTML = arenaStatusChipsHTML(m, foe);
    const statusMe = $('#am-status-me'); if (statusMe) statusMe.innerHTML = arenaStatusChipsHTML(m, me);
    const oppFieldUnits = m[`field${foe}`] || [];
    const myFieldUnits = m[`field${me}`] || [];
    const oppSummons = oppFieldUnits.filter((u) => u.kind === 'summon').length;
    const mySummons = myFieldUnits.filter((u) => u.kind === 'summon').length;
    const backOf = (units) => units.filter((u) => u.kind === 'structure' || u.kind === 'residence').length;
    const oppStructures = backOf(oppFieldUnits);
    const myStructures = backOf(myFieldUnits);
    setText('#am-front-count-opponent', `${oppSummons}/${ARENA_FRONT_MAX}`);
    setText('#am-front-count-me', `${mySummons}/${ARENA_FRONT_MAX}`);
    setText('#am-back-count-opponent', `${oppStructures}/${ARENA_BACK_MAX}`);
    setText('#am-back-count-me', `${myStructures}/${ARENA_BACK_MAX}`);

    // Turno
    const active = m.status === 'active';
    const myTurn = active && m.turn === me;
    const turnTag = $('#am-turn-tag');
    if (turnTag) turnTag.hidden = !myTurn;
    const turnTagOpp = $('#am-turn-tag-opp');
    if (turnTagOpp) turnTagOpp.hidden = !(active && !myTurn);
    const hint = $('#am-table-hint');
    if (hint) hint.textContent = active ? (myTurn ? 'solte a carta aqui pra jogar' : `aguardando ${oppName}…`) : '';

    // Pilhas (monte de compra + descarte)
    const myDiscPile = m[`discard${me}`] || [];
    const foeDiscPile = m[`discard${foe}`] || [];
    setText('#am-pile-deck-me', String((m[`deck${me}`] || []).length));
    setText('#am-pile-deck-foe', String((m[`deck${foe}`] || []).length));
    setText('#am-pile-discard-me', String(myDiscPile.length));
    setText('#am-pile-discard-foe', String(foeDiscPile.length));
    setText('#am-pile-discard-me-top', myDiscPile.length ? `descarte · ${myDiscPile[myDiscPile.length - 1].name || ''}` : 'descarte');
    setText('#am-pile-discard-foe-top', foeDiscPile.length ? `descarte · ${foeDiscPile[foeDiscPile.length - 1].name || ''}` : 'descarte');

    // Campos (criaturas) e estruturas
    const oppFieldEl = $('#am-board-opponent');
    if (oppFieldEl) oppFieldEl.innerHTML = oppFieldUnits.filter(u => u.kind === 'summon').map((u) => arenaTokenHTML(u, m, foe)).join('');
    const myFieldEl = $('#am-board-me');
    if (myFieldEl) myFieldEl.innerHTML = myFieldUnits.filter(u => u.kind === 'summon').map((u) => arenaTokenHTML(u, m, me)).join('');
    const backKinds = (u) => u.kind === 'structure' || u.kind === 'residence' || u.kind === 'resquicio';
    const oppStructEl = $('#am-structures-opponent');
    if (oppStructEl) oppStructEl.innerHTML = oppFieldUnits.filter(backKinds).map((u) => arenaTokenHTML(u, m, foe)).join('');
    const myStructEl = $('#am-structures-me');
    if (myStructEl) myStructEl.innerHTML = myFieldUnits.filter(backKinds).map((u) => arenaTokenHTML(u, m, me)).join('');

    // Log
    const logEl = $('#arena-log');
    if (logEl) logEl.innerHTML = (m.log || []).slice(-4).map((l) => `<div>${escapeHtml(l)}</div>`).join('');

    // Mão
    const handEl = $('#arena-hand');
    if (handEl) {
        handEl.innerHTML = (m[`hand${me}`] || []).map((c) => {
            let playable = m.status === 'active' && m.turn === me;
            let why = '';
            if (playable && c.category === 'invocacao' && mySummons >= ARENA_FRONT_MAX) { playable = false; why = 'Frente cheia (máx. 3 criaturas)'; }
            if (playable && (c.category === 'estrutura' || c.category === 'dano_terra' || c.category === 'cura' || c.category === 'defesa' || c.category === 'defesa_magica') && myStructures >= ARENA_BACK_MAX) { playable = false; why = `Retaguarda cheia (máx. ${ARENA_BACK_MAX})`; }
            const selected = arenaSelectedHand === c.id;
            const title = why ? ` title="${escapeHtml(why)}"` : '';
            return cardFaceHTML(c, { extraClass: `${playable ? '' : 'disabled'}${selected ? ' selected' : ''}`, attrs: `data-arena-hand-card="${escapeHtml(c.id)}" role="button" tabindex="0"${title}` });
        }).join('') || '<p class="muted" style="padding:14px">Mão vazia — passe o turno e compre mais 🂠</p>';
    }

    // Botões de ação
    const passBtn = $('#arena-pass-btn'); if (passBtn) passBtn.disabled = !myTurn;
    const forfeitBtn = $('#arena-forfeit-btn'); if (forfeitBtn) forfeitBtn.disabled = m.status !== 'active';

    // Fim de jogo
    const finishEl = $('#arena-finish');
    if (finishEl) {
        const over = m.status === 'finished' || m.status === 'settled' || m.status === 'cancelled';
        finishEl.hidden = !over;
        if (over) {
            const won = m.winner === myUid;
            const cancelled = m.status === 'cancelled';
            const settled = m.status === 'settled';
            finishEl.classList.toggle('am-finish--win', won && !cancelled);
            finishEl.classList.toggle('am-finish--lose', !won && !cancelled);
            finishEl.classList.toggle('am-finish--cancel', cancelled);
            const iconUse = $('#am-finish-icon-use');
            if (iconUse) iconUse.setAttribute('href', cancelled ? '#arena-flag' : won ? '#arena-trophy' : '#arena-x-circle');
            const myStake = me === 'A' ? m.stakeA : m.stakeB;
            const foeStake = me === 'A' ? m.stakeB : m.stakeA;
            const allCos = [...(m.stakeA?.cosmetics || []), ...(m.stakeB?.cosmetics || [])];
            const potGold = Number(m.potGold) || 0;
            const hasStake = potGold > 0 || allCos.length > 0;
            setText('#am-finish-title', cancelled ? 'Desafio cancelado' : won ? 'Você venceu!' : 'Você perdeu…');
            const subEl = $('#am-finish-sub');
            if (subEl) {
                if (cancelled) subEl.textContent = 'O desafio foi cancelado antes de começar. Nada foi apostado.';
                else if (settled) subEl.textContent = won ? 'Pote resgatado e guardado no seu bolso. GG!' : 'O pote foi para as mãos do rival. GG!';
                else if (won) subEl.textContent = hasStake ? 'Bom trabalho — o pote inteiro é seu.' : 'Vitória suada. Continue forjando seu deck!';
                else subEl.textContent = hasStake ? 'O rival leva o pote dessa vez. Revanche vinga!' : 'Derrota apertada. A próxima é sua!';
            }
            const potBox = $('#am-finish-pot');
            if (potBox) {
                if (hasStake && !cancelled) {
                    const coin = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-coin"></use></svg>';
                    const rows = [];
                    rows.push(`<div class="am-finish-pot-row"><span>${coin}Sua aposta</span><b>${escapeHtml(arenaStakeText(myStake))}</b></div>`);
                    rows.push(`<div class="am-finish-pot-row"><span>${coin}Rival apostou</span><b>${escapeHtml(arenaStakeText(foeStake))}</b></div>`);
                    rows.push(`<div class="am-finish-pot-row is-total"><span>${coin}Pote total</span><b>${escapeHtml(arenaStakeText({ gold: potGold, cosmetics: allCos }))}</b></div>`);
                    potBox.innerHTML = rows.join('');
                } else {
                    potBox.innerHTML = ''; // aposta vazia (amistosa ou cancelada) → some via CSS :empty
                }
            }
            const settleBtn = $('#am-settle-btn');
            if (settleBtn) {
                const canClaim = won && m.status === 'finished';
                settleBtn.hidden = !canClaim;
                settleBtn.disabled = !canClaim;
                const label = settleBtn.querySelector('.btn-label');
                if (label) label.textContent = 'Receber pote';
            }
        }
    }
}

/* Drag & drop (Pointer Events — funciona com toque) */
function arenaHandPointerDown(e) {
    const cardEl = e.target.closest?.('[data-arena-hand-card]');
    if (!cardEl || cardEl.classList.contains('disabled')) return;
    const m = arenaOpenMatchCache;
    if (!m) return;
    const me = arenaMySideIn(m);
    if (m.status !== 'active' || m.turn !== me) { showToast('Ainda não é seu turno ⏳', 'info'); return; }
    const cardId = cardEl.dataset.arenaHandCard;
    arenaHandDrag = { cardId, startX: e.clientX, startY: e.clientY, ghost: null, dragging: false };
    document.addEventListener('pointermove', arenaHandPointerMove);
    document.addEventListener('pointerup', arenaHandPointerUp, { once: true });
    document.addEventListener('pointercancel', arenaHandPointerCancel, { once: true });
}
function arenaHandPointerMove(e) {
    const d = arenaHandDrag;
    if (!d) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.dragging && Math.hypot(dx, dy) > 12) {
        // Toque deslizando na HORIZONTAL = folhear a mão (scroll nativo);
        // arrastar na VERTICAL = levar a carta até a mesa.
        if (e.pointerType === 'touch' && Math.abs(dx) > Math.abs(dy)) {
            document.removeEventListener('pointermove', arenaHandPointerMove);
            arenaHandDrag = null;
            return;
        }
        d.dragging = true;
        const ghost = document.createElement('div');
        ghost.className = 'arena-ghost';
        ghost.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#arena-swords"></use></svg>';
        document.body.appendChild(ghost);
        d.ghost = ghost;
    }
    if (d.dragging && d.ghost) {
        d.ghost.style.left = `${e.clientX}px`;
        d.ghost.style.top = `${e.clientY}px`;
        const table = $('#arena-table');
        if (table) {
            const r = table.getBoundingClientRect();
            const over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
            table.classList.toggle('drop-target', over);
        }
    }
}
function arenaHandPointerUp(e) {
    document.removeEventListener('pointermove', arenaHandPointerMove);
    const d = arenaHandDrag;
    arenaHandDrag = null;
    const table = $('#arena-table');
    if (table) table.classList.remove('drop-target');
    if (!d) return;
    if (d.dragging) {
        if (d.ghost) d.ghost.remove();
        if (table) {
            const r = table.getBoundingClientRect();
            const over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
            if (over) { playArenaCard(d.cardId); return; }
        }
    } else {
        // Toque simples: seleciona (toque de novo na mesa pra jogar)
        arenaSelectedHand = arenaSelectedHand === d.cardId ? null : d.cardId;
        if (arenaOpenMatchCache) renderArenaMatch(arenaOpenMatchCache);
    }
}
function arenaHandPointerCancel() {
    document.removeEventListener('pointermove', arenaHandPointerMove);
    const d = arenaHandDrag;
    arenaHandDrag = null;
    if (d?.ghost) d.ghost.remove();
    const table = $('#arena-table');
    if (table) table.classList.remove('drop-target');
}
function arenaTableTap() {
    if (!arenaSelectedHand) return;
    const id = arenaSelectedHand;
    arenaSelectedHand = null;
    playArenaCard(id);
}

function refreshArenaUI() {
    renderEcoBalances();
    fillArenaCategorySelect();
    renderArenaCreatePreview();
    renderCardCosmeticShop();
    loadArenaCards().catch((err) => console.warn('loadArenaCards:', err));
    void refreshArenaBattlePane();
}
function startArenaPolling() {
    if (arenaPollTimer) return;
    arenaPollTimer = setInterval(() => {
        const win = document.getElementById('app-arena');
        if (!win?.classList.contains('active')) return;
        if (arenaOpenMatchId) return; // onSnapshot cobre a partida ao vivo
        void refreshArenaBattlePane();
    }, 6000);
}

/* ---------- ARENA: wiring ---------- */
function openArenaBetModal(mode) {
    arenaBetMode = mode;
    arenaBetSelected = new Set();
    const title = $('#arena-bet-title');
    const sub = $('#arena-bet-sub');
    if (title) title.textContent = mode?.type === 'accept' ? '⚔️ Aceitar desafio' : mode?.type === 'invite' ? `⚔️ Convite para ${mode?.inviteeName || 'jogador'}` : '⚔️ Criar desafio';
    if (sub) sub.textContent = mode?.type === 'accept'
        ? 'Empate o pote ou supere: coloque sua parte e leve tudo se vencer.'
        : mode?.type === 'invite'
            ? 'Defina a aposta do convite. Só ' + (mode?.inviteeName || 'o convidado') + ' vê — se aceitar, o pote vira dele ao vencer.'
            : 'Defina sua aposta. Quem vencer leva o pote inteiro.';
    const input = $('#arena-bet-gold');
    if (input) input.value = '';
    renderArenaBetCosmetics();
    openModal('arena-bet-modal');
}
function renderArenaBetCosmetics() {
    const box = $('#arena-bet-cosmetics');
    if (!box || !ECO) return;
    const equippedIds = new Set(Object.values(economyState?.equippedMap || {}));
    if (economyState?.cardFrame) equippedIds.add(economyState.cardFrame); // moldura em uso fica de fora
    const ownedIds = (economyState?.cosmetics || []);
    const items = ownedIds
        .filter((id) => !equippedIds.has(id)) // equipados ficam de fora da aposta
        .map((id) => ECO.COSMETIC_BY_ID?.[id] || ECO.CARD_COSMETIC_BY_ID?.[id])
        .filter(Boolean);
    box.innerHTML = items.length
        ? items.map((c) => `<label class="arena-bet-cosm"><input type="checkbox" value="${escapeHtml(c.id)}" ${arenaBetSelected.has(c.id) ? 'checked' : ''}><span>${escapeHtml(c.emoji || '✨')} ${escapeHtml(c.name)} <small class="muted">· ${escapeHtml(c.rarityName || '')}</small></span></label>`).join('')
        : '<p class="muted">Nenhum cosmético disponível pra apostar (os equipados ficam de fora). Pode apostar só gold!</p>';
}
async function confirmArenaBet() {
    const goldInput = $('#arena-bet-gold');
    const stakeGold = Math.max(0, Math.floor(Number(goldInput?.value) || 0));
    const owned = new Set(economyState?.cosmetics || []);
    const stakeCos = [...arenaBetSelected].filter((id) => owned.has(id));
    if (!economyState) return;
    if (stakeGold > (economyState.gold || 0)) { showToast('Gold insuficiente pra essa aposta 🪙', 'warn'); return; }
    const btn = $('#arena-bet-confirm');
    if (btn) btn.disabled = true;
    let ok = false;
    if (arenaBetMode?.type === 'accept') ok = await acceptArenaChallengeFromBet(arenaBetMode.matchId, stakeGold, stakeCos);
    else if (arenaBetMode?.type === 'invite') ok = await createArenaInviteFromBet(stakeGold, stakeCos, { uid: arenaBetMode.inviteeId, name: arenaBetMode.inviteeName, avatarUrl: arenaBetMode.inviteeAvatar || '' });
    else ok = await createArenaChallengeFromBet(stakeGold, stakeCos);
    if (btn) btn.disabled = false;
    if (ok) closeModal('arena-bet-modal');
}

/* Troca de abas e cliques dinâmicos da Arena (delegação) */
document.addEventListener('click', async (e) => {
    const t = e.target;

    const arenaTab = t.closest?.('[data-arena-tab]');
    if (arenaTab) { setArenaTab(arenaTab.dataset.arenaTab); return; }

    const deckToggle = t.closest?.('[data-arena-deck-toggle]');
    if (deckToggle) { await toggleArenaCardInDeck(deckToggle.dataset.arenaDeckToggle); return; }

    const cardDelete = t.closest?.('[data-arena-card-delete]');
    if (cardDelete) { await deleteArenaCard(cardDelete.dataset.arenaCardDelete); return; }

    const treeBtn = t.closest?.('[data-arena-tree]');
    if (treeBtn) { await adjustArenaTree(treeBtn.dataset.arenaTree, Number(treeBtn.dataset.delta) || 0); return; }

    const effectChip = t.closest?.('#ac-effect-grid .effect-chip');
    if (effectChip) {
        arenaDraft.effect = effectChip.dataset.effect || '';
        renderArenaEffectGrid();
        renderArenaCreatePreview();
        return;
    }

    const pip = t.closest?.('.arena-pip[data-pip]');
    if (pip) {
        const value = Math.min(5, Math.max(1, Number(pip.dataset.value) || 3));
        if (pip.dataset.pip === 'cost') arenaDraft.cost = value;
        else if (pip.dataset.pip === 'power') arenaDraft.power = value;
        renderArenaCreatePreview();
        return;
    }

    const ctmWorkbench = t.closest?.('#ctm-workbench-btn');
    if (ctmWorkbench) { closeModal('arena-card-tree-modal'); openApp('refinery'); return; }
    const recipesBench = t.closest?.('#recipes-go-bench');
    if (recipesBench) { closeApp(); openApp('refinery'); return; }

    const acceptBtn = t.closest?.('[data-arena-accept]');
    if (acceptBtn) { openArenaBetModal({ type: 'accept', matchId: acceptBtn.dataset.arenaAccept }); return; }

    const declineBtn = t.closest?.('[data-arena-decline]');
    if (declineBtn) { await declineArenaInvite(declineBtn.dataset.arenaDecline); return; }

    const cancelBtn = t.closest?.('[data-arena-cancel]');
    if (cancelBtn) { await cancelArenaChallenge(cancelBtn.dataset.arenaCancel); return; }

    const buyFrame = t.closest?.('[data-buy-card-frame]');
    if (buyFrame) { await buyCardFrame(buyFrame.dataset.buyCardFrame); renderCardCosmeticShop(); return; }

    const equipFrame = t.closest?.('[data-equip-card-frame]');
    if (equipFrame) { await equipCardFrame(equipFrame.dataset.equipCardFrame); renderCardCosmeticShop(); return; }

    const claimPots = t.closest?.('#arena-claim-pots-btn');
    if (claimPots) { await claimArenaSettlements(); refreshArenaBattlePane(); return; }

    const cardUpgrade = t.closest?.('[data-arena-card-upgrade]');
    if (cardUpgrade) { openCardTreeModal(cardUpgrade.dataset.arenaCardUpgrade); return; }

    const upgBtn = t.closest?.('[data-arena-evo]');
    if (upgBtn) { await buyArenaEvolution(upgBtn.dataset.cardId, upgBtn.dataset.arenaEvo, upgBtn.dataset.tier); return; }

    const buyRelic = t.closest?.('[data-buy-arena-relic]');
    if (buyRelic) { await buyArenaRelic(buyRelic.dataset.buyArenaRelic); return; }

    const equipRelic = t.closest?.('[data-equip-arena-relic]');
    if (equipRelic) { await toggleArenaRelicEquip(equipRelic.dataset.cardId, equipRelic.dataset.equipArenaRelic); return; }
});

/* Criar carta: preview ao vivo + upload de arte */
['ac-name', 'ac-flavor', 'ac-art-url'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', debounce(renderArenaCreatePreview, 120));
});
document.getElementById('ac-category')?.addEventListener('change', () => { renderArenaEffectGrid(); renderArenaCreatePreview(); });
$('#ac-form')?.addEventListener('submit', (e) => { e.preventDefault(); void saveArenaCard(); });
$('#ac-art-clear')?.addEventListener('click', () => {
    const input = $('#ac-art-url');
    if (input) input.value = '';
    arenaDraft.artUrl = '';
    renderArenaCreatePreview();
    $('#ac-name')?.focus();
});
$('#ac-art-upload')?.addEventListener('click', () => $('#file-gallery-card')?.click());
$('#file-gallery-card')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    showToast('Enviando a arte… ☁️', 'info', 2500);
    try {
        const url = await uploadToImgbb(file);
        const input = $('#ac-art-url');
        if (input) input.value = url;
        arenaDraft.artUrl = url;
        renderArenaCreatePreview();
        showToast('Arte pronta! Só salvar a carta.', 'success');
    } catch (err) { showToast(err?.message || 'Falha ao enviar a imagem.', 'error'); }
});
$('#ac-save-btn')?.addEventListener('click', saveArenaCard);

/* Batalha: botões e modal de aposta */
$('#arena-create-challenge-btn')?.addEventListener('click', () => {
    const v = validateArenaDeck();
    if (!v.ok) { showToast(`Monte seu deck primeiro — ${v.reason}`, 'warn', 4500); return; }
    openArenaBetModal({ type: 'create' });
});
$('#arena-invite-btn')?.addEventListener('click', async () => {
    const input = $('#arena-invite-nick');
    const nick = (input?.value || '').trim();
    if (!nick) { showToast('Digite o nick de quem você quer desafiar.', 'warn'); return; }
    const v = validateArenaDeck();
    if (!v.ok) { showToast(`Monte seu deck primeiro — ${v.reason}`, 'warn', 4500); return; }
    const btn = $('#arena-invite-btn');
    if (btn) btn.disabled = true;
    try {
        const target = await findUserByNick(nick);
        if (!target) { showToast(`Ninguém com o nick “${nick}” 🙈`, 'warn'); return; }
        if (target.uid === currentUser.uid) { showToast('Você não pode convidar a si mesmo.', 'warn'); return; }
        openArenaBetModal({ type: 'invite', inviteeId: target.uid, inviteeName: target.name, inviteeAvatar: target.avatarUrl || '' });
        if (input) input.value = '';
    } catch (err) {
        showToast(firestorePermissionMsg(err), 'error', 5000);
    } finally {
        if (btn) btn.disabled = false;
    }
});
$('#arena-resume-match-btn')?.addEventListener('click', (e) => {
    const id = e.currentTarget.dataset.matchId;
    if (id) openArenaMatch(id);
});
$('#arena-bet-confirm')?.addEventListener('click', confirmArenaBet);
$('#arena-bet-cosmetics')?.addEventListener('change', (e) => {
    const input = e.target.closest?.('input[type="checkbox"]');
    if (!input) return;
    if (input.checked) arenaBetSelected.add(input.value);
    else arenaBetSelected.delete(input.value);
});
$('#arena-pass-btn')?.addEventListener('click', passArenaTurn);
$('#arena-forfeit-btn')?.addEventListener('click', forfeitArenaMatch);
$('#am-leave-btn')?.addEventListener('click', leaveArenaMatch);
$('#am-settle-btn')?.addEventListener('click', async () => {
    if (!arenaOpenMatchId) return;
    const btn = $('#am-settle-btn');
    const label = btn?.querySelector('.btn-label');
    if (btn) btn.disabled = true;
    if (label) label.textContent = 'Resgatando…';
    try {
        await claimArenaSettlements();
    } catch (err) {
        console.warn('resgate de pote:', err?.message);
    }
    const cache = arenaOpenMatchCache;
    if (cache && cache.status === 'finished' && cache.winner === currentUser?.uid) {
        // Ainda não resgatou (rules pendentes, por exemplo) — deixa tentar de novo
        if (btn) btn.disabled = false;
        if (label) label.textContent = 'Tentar de novo';
        showToast('Não consegui resgatar agora. Tente de novo em instantes.', 'warn');
        return;
    }
    if (label) label.textContent = 'Pote resgatado!';
    // O onSnapshot troca a tela para o estado "settled" (some com o botão)
    if (arenaOpenMatchCache) renderArenaMatch(arenaOpenMatchCache);
});
const arenaHandEl = $('#arena-hand');
if (arenaHandEl) {
    arenaHandEl.addEventListener('pointerdown', arenaHandPointerDown);
    arenaHandEl.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && arenaHandEl.scrollWidth > arenaHandEl.clientWidth) {
            e.preventDefault();
            arenaHandEl.scrollLeft += e.deltaY;
        }
    }, { passive: false });
}
$('#arena-table')?.addEventListener('click', arenaTableTap);

/* A flag é validada no token Firebase apenas para exibir a prévia; qualquer
   futura operação administrativa precisará de autorização própria no servidor. */
const adminPreviewVisibility = criarControleVisibilidadeAdmin({
    usuarioAtual: () => auth.currentUser,
    onChange: (permitido) => {
        adminPreviewPermitido = permitido;
        if (!permitido && $('#app-admin-preview')?.classList.contains('active')) closeApp(true);
        renderHomeIcons();
    }
});
onIdTokenChanged(auth, (user) => { void adminPreviewVisibility.atualizar(user); });

/* ================= ESTADO DE AUTENTICAÇÃO ================= */
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        void adminPreviewVisibility.atualizar(user);
        loadUserProfile();
        loadFeed();
        window.openChat('global'); // mantém o canal ouvindo para os badges
        startInboxListener();
        startDmInboxListener();
        startAmbientVibes();
        initEconomy().then(() => oblivionBootstrap()).then(claimGifts).then(() => claimArenaSettlements());
        if (unlocked) showUnlockedScreen();
    } else {
        currentUser = null;
        void adminPreviewVisibility.atualizar(null);
        currentUserProfile = {};
        feedInitialLoad = true;
        inboxInitialLoad = true;
        dmInitialLoad = true;
        if (chatUnsubscribe) { chatUnsubscribe(); chatUnsubscribe = null; }
        if (commentsUnsubscribe) { commentsUnsubscribe(); commentsUnsubscribe = null; }
        if (inboxUnsubscribe) { inboxUnsubscribe(); inboxUnsubscribe = null; }
        if (dmUnsubscribe) { dmUnsubscribe(); dmUnsubscribe = null; }
        stopAmbientVibes();
        feedPostsCache = [];
        feedDocsCache = [];
        feedLoaded = false;
        stopEconomyTicker();
        stopOblivionTick();
        obvUnwatchInbox();
        if (obvRegistryUnsub) { obvRegistryUnsub(); obvRegistryUnsub = null; }
        obvRegistry = undefined;
        clipUnwatch();
        clipRegistry = undefined;
        economyState = null;
        relock();
    }
});

/* ================= INICIALIZAÇÃO ================= */
renderHomeIcons();
renderNotificationsList();
updateNotifPermissionButton();
tickClock();
setInterval(tickClock, 1000);

/* Tema salvo → toggle sincronizado */
(() => {
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    const toggle = $('#dark-mode-toggle');
    if (toggle) toggle.checked = theme === 'dark';
})();

/* ================= ATUALIZAÇÃO DO APP (NOVA VERSÃO) ================= */
// ATENÇÃO: subir junto com version.json/sw.js em CADA release — se ficar pra
// trás, o app acha que há atualização pra sempre e o aviso não some.
const APP_VERSION = '12.5.5';
const appVersionEl = $('#app-version');
if (appVersionEl) appVersionEl.textContent = `Good Vibes 🌊 · O Refúgio · v${APP_VERSION}`;
let swRegistration = null;
let userRequestedUpdate = false;
/* Versão remota vista por último nesta sessão (preenchida por checkVersionFile) —
   assim o aviso do SW e o do version.json são tratados como o MESMO aviso. */
let pendingRemoteVersion = null;

const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignora */ } };

/* O usuário já dispensou o aviso desta versão? (persiste entre sessões) */
const isUpdateDismissed = (version) => {
    if (!version) return false;
    return lsGet('gv_update_dismissed_for') === version;
};

/* Exibe a "barrinha" de nova versão */
let lastNotifiedVersion = null;
function showUpdateBanner(notes, version) {
    const banner = $('#update-banner');
    if (!banner) return;
    lastNotifiedVersion = version ?? pendingRemoteVersion ?? null;
    $('#update-banner-notes').textContent = notes || 'Melhorias e correções esperando por você.';
    const alreadyVisible = !banner.hidden;
    banner.hidden = false;
    if (!alreadyVisible) vibrate([10, 40, 10]);
}
function hideUpdateBanner() {
    const banner = $('#update-banner');
    if (banner) banner.hidden = true;
    // Dispensa SÓ esta versão — um deploy novo volta a avisar (e uma versão
    // que o usuário já viu/dispensou não fica martelando pra sempre)
    const v = lastNotifiedVersion ?? pendingRemoteVersion;
    if (v) lsSet('gv_update_dismissed_for', v);
}

/* Aplica a atualização quando o usuário toca em "Atualizar" */
async function applyUpdate() {
    const btn = $('#update-banner-btn');
    if (btn) { btn.textContent = '⏳ Atualizando…'; btn.disabled = true; }
    userRequestedUpdate = true;
    try { localStorage.removeItem('gv_update_dismissed_for'); } catch { /* ignora */ }
    try { sessionStorage.removeItem('gv_update_dismissed'); } catch { /* ignora */ }

    // Garante que o botão nunca fica preso em "Atualizando…":
    // se nada mudar em 4s, recarrega mesmo assim (a navegação é network-first)
    const safety = setTimeout(() => window.location.reload(), 4000);

    // Caminho ideal: existe um Service Worker novo esperando → ativa e recarrega
    if (swRegistration?.waiting) {
        swRegistration.waiting.postMessage('SKIP_WAITING');
        return; // o handler de controllerchange recarrega a página
    }
    // Sem SW esperando: pede pro browser baixar a versão nova e,
    // em paralelo, limpa o cache do app shell e recarrega da rede
    try { await swRegistration?.update(); } catch { /* ignora */ }
    try {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.includes('good-vibes')).map((k) => caches.delete(k)));
    } catch { /* sem cache API */ }
    clearTimeout(safety);
    window.location.reload();
}

/* Confirma a versão remota via version.json (independente do SW) */
async function checkVersionFile() {
    if (typeof fetch !== 'function') return;
    try {
        const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const remote = data?.version;
        if (!remote) return;
        if (remote === APP_VERSION) {
            // App atualizado: limpa a dispensa antiga pra um deploy futuro avisar normalmente
            if (lsGet('gv_update_dismissed_for')) lsSet('gv_update_dismissed_for', '');
            pendingRemoteVersion = null;
            lastNotifiedVersion = null;
            const banner = $('#update-banner');
            if (banner) banner.hidden = true; // aviso antigo perdeu o sentido: você já está na versão nova
            return;
        }
        pendingRemoteVersion = remote;
        if (isUpdateDismissed(remote)) return;
        showUpdateBanner(data?.notes, remote);
    } catch { /* offline: sem avisos */ }
}

$('#update-banner-btn')?.addEventListener('click', applyUpdate);
$('#update-banner-close')?.addEventListener('click', hideUpdateBanner);

/* Service Worker (PWA offline) + detecção de nova versão */
if ('serviceWorker' in navigator) {
    // Só recarrega automaticamente se o usuário PEDIU a atualização
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (userRequestedUpdate) window.location.reload();
    });

    window.addEventListener('load', async () => {
        try {
            swRegistration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });

            // Confirma a versão remota primeiro — ela alimenta o aviso do SW
            await checkVersionFile();

            // Já existe versão nova baixando/esperando? (mesmo aviso, mesma dispensa)
            if (swRegistration.waiting && navigator.serviceWorker.controller && !isUpdateDismissed(pendingRemoteVersion)) {
                showUpdateBanner('Versão baixada! Toque em Atualizar para aplicar.', pendingRemoteVersion);
            }
            swRegistration.addEventListener('updatefound', () => {
                const newWorker = swRegistration.installing;
                if (!newWorker) return;
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller && !isUpdateDismissed(pendingRemoteVersion)) {
                        showUpdateBanner('Versão baixada! Toque em Atualizar para aplicar.', pendingRemoteVersion);
                    }
                });
            });

            // Verifica se há deploy novo a cada 2 minutos…
            setInterval(() => swRegistration.update().catch(() => {}), 2 * 60 * 1000);
            // …e sempre que o usuário volta para o app
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) {
                    swRegistration.update().catch(() => {});
                    void checkVersionFile();
                }
            });
        } catch (err) {
            console.warn('SW não registrado:', err);
            checkVersionFile(); // garante o aviso mesmo sem o SW
        }
        setInterval(checkVersionFile, 5 * 60 * 1000);
    });
} else {
    checkVersionFile();
    setInterval(checkVersionFile, 5 * 60 * 1000);
}

/* ============ VITRINE DE ITENS NA LOJA 🎒 (mercado dos jogadores) ============ */
function renderShopItems() {
    const list = $('#shop-items-list');
    if (!list) return;
    const others = marketListings.filter((l) => l.seller !== currentUser?.uid);
    list.innerHTML = others.length
        ? others.map(marketCardHTML).join('')
        : '<p class="inv-empty">Ninguém vendendo nada agora… Seja a primeira pessoa a anunciar no Mercado 🛒</p>';
}
$('#shop-items-refresh')?.addEventListener('click', async () => {
    await fetchMarket();
    renderShopItems();
    showToast('Vitrine atualizada 🔄', 'info');
});

/* ============ PERFIL DE OUTRO USUÁRIO 👤 (posts dele, estilo TikTok) ============ */
const upmState = { uid: null, name: '', posts: [], raw: [], user: {}, shown: 10, pageSize: 10 };

async function openUserProfile(uid) {
    if (!uid) return;
    if (uid === currentUser?.uid) { openApp('profile'); return; }
    upmState.uid = uid;
    upmState.name = 'Usuário';
    upmState.posts = [];
    upmState.shown = upmState.pageSize;

    const cover = $('#user-profile-cover');
    if (cover) cover.setAttribute('style', 'background:linear-gradient(135deg,#f43f5e,#8b5cf6,#06b6d4)');
    const nameEl = $('#user-profile-name'); if (nameEl) nameEl.textContent = 'Carregando…';
    const flair = $('#user-profile-flair'); if (flair) flair.innerHTML = '';
    const stats = $('#user-profile-stats'); if (stats) stats.textContent = '';
    const avatarEl = $('#user-profile-avatar'); if (avatarEl) avatarEl.innerHTML = '<span class="avatar-initials">…</span>';
    const ofEl = $('#user-profile-posts-of'); if (ofEl) ofEl.textContent = '…';
    const box = $('#user-profile-posts'); if (box) box.innerHTML = '<p class="muted">Carregando posts…</p>';
    const more = $('#user-profile-load-more'); if (more) more.hidden = true;
    openModal('user-profile-modal');

    let u = {};
    let postDocs = [];
    try {
        const [userSnap, postsSnap] = await Promise.allSettled([
            getDoc(doc(db, 'users', uid)),
            getDocs(query(collection(db, 'posts'), where('userId', '==', uid)))
        ]);
        if (userSnap.status === 'fulfilled' && userSnap.value?.exists()) u = userSnap.value.data();
        if (postsSnap.status === 'fulfilled') {
            postDocs = postsSnap.value.docs
                .slice()
                .sort((a, b) => (b.data().timestamp?.toMillis?.() || 0) - (a.data().timestamp?.toMillis?.() || 0));
        }
    } catch (err) {
        console.warn('Não consegui carregar o perfil:', err?.message);
    }
    upmState.user = u;
    upmState.raw = postDocs;
    paintUserProfile();
}
function paintUserProfile() {
    const uid = upmState.uid;
    if (!uid) return;
    const u = upmState.user || {};
    const il = obvIllusionOf(uid);                      // 6h: a ilusão troca nome, foto, posts e a vitrine
    const isClock = uid === OBV.LEAK_FEED_UID;          // 4h: quem assina os vazamentos
    const postDocs = il ? obvIllusionDocs(uid, il) : (upmState.raw || []);
    upmState.posts = postDocs;
    const latestData = postDocs[0]?.data() || {};
    const cosMap = (il || isClock || !postDocs.length) ? {} : cosmicMapOf(latestData);
    const name = il ? (il.name || 'Usuário') : (isClock ? OBV.LEAK_FEED_NAME : ((typeof u.name === 'string' && u.name.trim()) ? u.name.trim() : (latestData.authorName || 'Usuário')));
    upmState.name = name;
    const cover = $('#user-profile-cover');
    const nameEl = $('#user-profile-name');
    const flair = $('#user-profile-flair');
    const stats = $('#user-profile-stats');
    const avatarEl = $('#user-profile-avatar');
    const ofEl = $('#user-profile-posts-of');
    const dmBtn = $('#user-profile-dm-btn');
    const showcase = $('#user-profile-showcase');
    if (cover && cosMap.fundo) cover.setAttribute('style', `background:linear-gradient(135deg, ${safeCssColor(cosMap.fundo.c1)}, ${safeCssColor(cosMap.fundo.c2, '#8b5cf6')})`);
    const initials = escapeHtml(name.trim().substring(0, 2).toUpperCase() || 'GV');
    const avatarUrl = sanitizeUrl((il ? il.avatarUrl : u.avatarUrl) || ((il || isClock) ? '' : latestData.authorAvatar) || '');
    const raw = isClock ? '<span class="avatar-initials" aria-hidden="true">⏱️</span>'
        : `<span class="avatar-initials" aria-hidden="true">${initials}</span>` + (avatarUrl ? `<img src="${escapeHtml(avatarUrl)}" alt="" onerror="this.remove()">` : '');
    const cosFramed = !!(cosMap.moldura || cosMap.aura);
    if (avatarEl) avatarEl.innerHTML = cosFramed ? cosAvatarHTML(cosMap.moldura, cosMap.aura, raw) : raw;
    if (nameEl) nameEl.innerHTML = nameHtmlFor(name, cosMap.nome);
    if (flair) flair.innerHTML = [renderAuthorFlair(cosMap.emblema), renderAuthorFlair(cosMap.titulo)].filter(Boolean).join(' ');
    if (stats) stats.textContent = `${postDocs.length} post${postDocs.length === 1 ? '' : 's'} no Refúgio`;
    if (ofEl) ofEl.textContent = name.split(' ')[0];
    if (dmBtn) dmBtn.hidden = isClock;
    if (showcase) {
        const inv = il && il.inv && typeof il.inv === 'object' ? il.inv : {};
        const mats = il && ECO ? ECO.ALL_MATERIALS.filter((m) => (inv[m.id] || 0) > 0).map((m) => `<span class="upm-chip">${m.emoji || ''} ${escapeHtml(m.name)} ×${Math.floor(Number(inv[m.id]) || 0)}</span>`).join('') : '';
        showcase.innerHTML = il ? `<div class="upm-gold">💰 <b>${escapeHtml(fmtGold(il.gold || 0))}</b></div><div class="upm-chips">${mats || '<span class="upm-chip">Baú vazio</span>'}</div>` : '';
        showcase.hidden = !il;
    }
    renderUserProfilePosts();
}

function renderUserProfilePosts() {
    const box = $('#user-profile-posts');
    if (!box) return;
    const { posts } = upmState;
    const more = $('#user-profile-load-more');
    if (!posts.length) {
        box.innerHTML = '<p class="muted">Ainda não publicou nada por aqui 🌊</p>';
        if (more) more.hidden = true;
        return;
    }
    const visible = posts.slice(0, upmState.shown);
    box.innerHTML = visible.map((d) => postCardHTML(d, { readonly: !!d.data().obvIllusion })).join('');
    if (more) more.hidden = visible.length >= posts.length;
}

$('#user-profile-load-more')?.addEventListener('click', () => {
    upmState.shown += upmState.pageSize;
    renderUserProfilePosts();
});
$('#user-profile-dm-btn')?.addEventListener('click', () => {
    if (!upmState.uid) return;
    const { uid, name } = upmState;
    closeModal('user-profile-modal');
    openApp('chat');
    window.startPrivateChat(uid, name || 'Usuário');
});

/* ============ WIRING: CRAFT 🛠️ + COLETA ⛏️ ============ */
$('#craft-tray')?.addEventListener('pointerdown', craftPointerDown);
$('#craft-grid')?.addEventListener('click', craftCellClick);
$('#craft-do-btn')?.addEventListener('click', () => { void craftNow(); });
$('#craft-clear-btn')?.addEventListener('click', clearCraftGrid);
$('#mash-btn')?.addEventListener('click', mashTap);
$('#gather-done-btn')?.addEventListener('click', () => closeGatherGame(false));
$('#gather-quit-btn')?.addEventListener('click', () => closeGatherGame(true));

/* =====================================================================
   RELÓGIO DE BOLSO ⏱️ (v11.0.1)
   Item único (arma_relogio_de_bolso). O app "Relógio" só existe para quem
   está no registro de unicidade (oblivion_weapons) como portador — é esse
   registro que as regras do Firestore (v6.0.0) usam para dar ao portador
   os poderes que atingem outras contas.
   Regras puras em js/oblivion-data.js (window.GV_OBLIVION).
   Cada hora do mostrador é um poder. A 12h (Rejuvenescer) segura a idade:
   1 ano por minuto com o app aberto; aos 60, o portador perde tudo.
   Toda mudança de estado passa por oblivionLock (fila): nada se perde.
   ===================================================================== */
const obvClamp = (n, a, b) => Math.max(a, Math.min(b, n));
const obvFmtTime = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const obvMs = (v) => (v?.toMillis?.() ?? (typeof v === 'number' ? v : 0)) || 0;   // Timestamp | número → ms
const obvAppOpen = () => $('#app-oblivion')?.classList.contains('active') === true;

let obvRegistryUnsub = null;

const obvUI = { selected: 12, dragging: false, popupHour: null, popTarget: '', popInv: null, popData: null, lastTarget: {}, users: null, tick: null, ticking: false, fresh: true, sig: '', eyes: [], shared: [], keys: [], myChannels: [], channels: [], inboxReady: false, inboxTimer: null, openChan: null, openEyes: null, chanEnding: null, marks: [], myMark: null, replica: null, popupSource: 'holder', illusions: {}, myIllusion: null, myIllusions: [], blackmails: [], myBlackmail: null, leaking: false, illusionDismissed: false, leakRetryAt: {}, sweptAt: 0, impostor: null, impostorKey: null, impostorSeen: new Set(), machines: null, mcDraft: null };

let oblivionQueue = Promise.resolve();
function oblivionLock(fn) {
    const run = oblivionQueue.then(fn, fn);
    oblivionQueue = run.catch((err) => { console.warn('Relógio:', err?.message || err); });
    return oblivionQueue;   // nunca rejeita
}
/* Salva só o estado do Relógio (sem re-renderizar o app inteiro). */
async function oblivionSave(next = oblivionNow()) {
    if (!currentUser || !economyState || !next) return;
    economyState = { ...economyState, oblivion: next };
    try { await obvSetDoc(ecoUserRef(), { oblivion: next }, { merge: true }); }
    catch (err) { console.warn('Relógio: não consegui salvar', err?.message); }
}

/* ---------- carga, troca de mãos e forja ---------- */
function oblivionBootstrap() {
    return oblivionLock(async () => {
        if (!OBV || !currentUser) return;
        obvWatchInbox();
        obvWatchPause();
        obvWatchRegistry();
        clipWatchRegistry();
        if (obvRegistry === undefined) {   // primeira leitura agora (o resto chega pelo ouvinte)
            try { const snap = await getDoc(obvRegistryRef()); obvRegistry = snap.exists() ? (snap.data() || {}) : null; }
            catch (err) { console.warn('Relógio: registro indisponível', err?.message); obvRegistry = undefined; }
        }
        if (clipRegistry === undefined) {   // primeira leitura agora (o resto chega pelo ouvinte)
            try { const snap = await getDoc(clipRegistryRef()); if (clipRegistry === undefined) clipRegistry = snap.exists() ? (snap.data() || {}) : null; }
            catch (err) { console.warn('Presilha: registro indisponível', err?.message); }
        }
        await obvOnRegistry();
        await clipOnRegistry();
        startOblivionTick();
    });
}
function obvWatchRegistry() {
    if (obvRegistryUnsub || !currentUser) return;
    try {
        obvRegistryUnsub = onSnapshot(obvRegistryRef(), (snap) => {
            obvRegistry = snap.exists() ? (snap.data() || {}) : null;
            void oblivionLock(obvOnRegistry);
        }, (err) => {
            console.warn('Relógio: registro indisponível', err?.message);
            obvRegistry = undefined;
            renderHomeIcons();
        });
    } catch (err) { console.warn('Relógio: registro indisponível', err?.message); }
}
/* O registro mudou (ou chegou a primeira leitura): abre ou fecha o app. */
async function obvOnRegistry() {
    renderHomeIcons();
    if (!currentUser || !economyState) return;
    if (obvIsHolder()) {
        const cur = economyState.oblivion;
        if (!cur || cur.v !== OBV.STATE_VERSION || cur.holder !== currentUser.uid) {
            await oblivionSave(OBV.normalizeState(cur, currentUser.uid, currentUserProfile?.name || '', Date.now()));
        } else if (obvUI.fresh) {   // primeira carga da sessão: o tempo com o app fechado não conta
            OBV.reopenClock(cur, Date.now());
            await oblivionSave(cur);
        }
        obvUI.fresh = false;
        if (economyState.inv?.[OBV.WEAPON_ID] !== 1) await saveEconomy({ inv: { ...(economyState.inv || {}), [OBV.WEAPON_ID]: 1 } });   // o item acompanha o registro
        startOblivionTick();
        if (obvAppOpen()) renderOblivion();
    } else {
        obvUI.fresh = true;
        if (obvAppOpen()) closeApp();
        const root = $('#oblivion-root');
        if (root) root.innerHTML = '';
        if (economyState.oblivion) economyState = { ...economyState, oblivion: null };
        // O registro é a verdade: quem não é portador não fica com o item no baú.
        if (obvRegistry !== undefined && economyState.inv?.[OBV.WEAPON_ID]) {
            const inv = { ...economyState.inv };
            delete inv[OBV.WEAPON_ID];
            await saveEconomy({ inv });
        }
    }
}
/* O tempo só corre com o app aberto: ao voltar para a aba, o relógio recomeça. */
document.addEventListener('visibilitychange', () => {
    const s = oblivionNow();
    if (!s) return;
    if (document.visibilityState === 'visible') OBV.reopenClock(s, Date.now());
    void oblivionSave(s);
});

/* Entrega o Relógio: o registro muda de mãos na mesma transação do presente. */
async function oblivionGiftTo(uid, name) {
    if (!obvIsHolder() || !oblivionNow() || !uid || uid === currentUser.uid) return;
    if (clipRegistry?.holder === uid) { showToast('Quem está com a Presilha não pode receber o Relógio.', 'warn'); return; }
    const ok = await gvConfirm({ emoji: '⏱️', title: 'Entregar o Relógio?', message: `${name} vai receber o Relógio de Bolso. Você perde o aplicativo e os poderes. A idade e a energia não vão junto: ${name} começa aos ${OBV.AGE_START} anos.`, okLabel: 'Entregar' });
    if (!ok) return;
    await obvCleanupPowers();   // encerra os olhos e desfaz os espaços antes de entregar
    try {
        await obvRunTransaction(db, async (tx) => {
            const rref = obvRegistryRef();
            const r = (await tx.get(rref)).data() || {};
            if (r.holder !== currentUser.uid) throw new Error('O Relógio não está mais com você.');
            const ref = ecoUserRef();
            const d = (await tx.get(ref)).data() || {};
            const inv = { ...(d.inv || {}) };
            delete inv[OBV.WEAPON_ID];
            tx.set(ref, { inv, oblivion: null }, { merge: true });
            tx.set(doc(collection(db, 'gifts')), { from: currentUser.uid, fromName: currentUserProfile.name || 'Alguém', to: uid, status: 'pending', createdAt: serverTimestamp(), materialId: OBV.WEAPON_ID, materialQty: 1 });
            tx.update(rref, { holder: uid, holderName: name || '' });
        });
        obvRegistry = { ...(obvRegistry || {}), holder: uid, holderName: name || '' };
        await reloadEconomyFromServer();
        await obvOnRegistry();
        showToast(`⏱️ Relógio entregue a ${name}. O app sumiu da sua tela.`, 'info', 6000);
    } catch (err) { showToast(err?.message || 'Não consegui entregar o Relógio.', 'error'); }
}
/* Guardar: o portador abre mão do Relógio sem perder a conta. O registro fica sem portador
   e quem tiver o código do dono forja de novo (as regras já deixam o portador esvaziar o registro). */
async function oblivionStore() {
    if (!obvIsHolder() || !oblivionNow()) return;
    const ok = await gvConfirm({ emoji: '⏱️', title: 'Guardar o Relógio?', message: 'Você fica sem o Relógio e sem os poderes, e a sua conta continua como está. Quem tiver o código do dono pode forjar o Relógio de novo.', okLabel: 'Guardar' });
    if (!ok) return;
    await obvCleanupPowers();   // encerra os olhos, desfaz os espaços e a pausa, tira as marcas, a Réplica, os ultimatos, as ilusões e as máquinas
    try {
        await obvRunTransaction(db, async (tx) => {
            const rref = obvRegistryRef();
            const r = (await tx.get(rref)).data() || {};
            if (r.holder !== currentUser.uid) throw new Error('O Relógio não está mais com você.');
            const ref = ecoUserRef();
            const d = (await tx.get(ref)).data() || {};
            const inv = { ...(d.inv || {}) };
            delete inv[OBV.WEAPON_ID];
            tx.set(ref, { inv, oblivion: null }, { merge: true });
            tx.update(rref, { holder: '', holderName: '' });
        });
        obvRegistry = { ...(obvRegistry || {}), holder: '', holderName: '' };
        await reloadEconomyFromServer();
        await obvOnRegistry();
        showToast('⏱️ Relógio guardado. Quem tiver o código do dono pode forjá-lo de novo.', 'info', 6000);
    } catch (err) { showToast(err?.message || 'Não consegui guardar o Relógio.', 'error'); }
}
/* Forja (Ajustes → Relógio de Bolso): só passa quem tem o código do dono.
   O código não fica no app: o aparelho manda só o resumo (SHA-256) e quem
   confere é a regra do Firestore. Sem as regras v6.0.0 publicadas, não forja. */
async function oblivionForge() {
    const say = (t) => { const el = $('#oblivion-forge-msg'); if (el) el.textContent = t; };
    if (!currentUser || !economyState) return;
    if (!OBV) { say('O arquivo do Relógio não carregou. Atualize a página e tente de novo.'); return; }
    if (clipIsHolder()) { say('Quem está com a Presilha não pode forjar o Relógio: quem tem uma arma do Oblívio não tem a outra.'); return; }
    const code = OBV.normForgeCode($('#oblivion-code')?.value || '');
    if (!code) { say('Digite o código do dono.'); return; }
    say('Conferindo…');
    try {
        const reg = await getDoc(obvRegistryRef());
        const cur = reg.exists() ? (reg.data() || {}) : null;
        if (cur && cur.holder) {
            say(cur.holder === currentUser.uid ? 'O Relógio de Bolso já está com você.' : `O Relógio de Bolso já existe — está com ${cur.holderName || 'alguém'}.`);
            return;
        }
        const data = { holder: currentUser.uid, holderName: currentUserProfile.name || '', forgedAt: serverTimestamp(), codeHash: OBV.sha256Hex(code) };
        if (cur) await obvUpdateDoc(obvRegistryRef(), data); else await obvSetDoc(obvRegistryRef(), data);
        obvRegistry = { ...data };
        await saveEconomy({ inv: { ...economyState.inv, [OBV.WEAPON_ID]: 1 }, oblivion: OBV.freshState(currentUser.uid, currentUserProfile.name || '', Date.now()) });
        const input = $('#oblivion-code');
        if (input) input.value = '';
        say('O Relógio de Bolso foi forjado e está com você. O app Relógio apareceu na tela inicial.');
        showToast('⏱️ Relógio de Bolso forjado!', 'success', 6000);
        await obvOnRegistry();
    } catch (err) {
        console.warn('Forja:', err?.message);
        say('O código não passou — ou as regras novas (v6.0.0) ainda não foram publicadas no Console do Firebase.');
    }
}
/* Aos 60: perde tudo, inclusive os poderes. O Relógio fica guardado para uma nova forja. */
async function oblivionExpire() {
    const uid = currentUser?.uid;
    if (!uid || !oblivionNow()) return;
    showToast(`⏱️ ${OBV.AGE_LIMIT} anos. O Relógio se desfez — e levou tudo com ele.`, 'error', 12000);
    await obvCleanupPowers();
    try {
        const mine = await getDocs(query(collection(db, 'posts'), where('userId', '==', uid)));
        for (const d of mine.docs) { try { await obvDeleteDoc(d.ref); } catch (err) { console.warn('Relógio: não consegui apagar um post', err?.message); } }
        const wipe = { gold: 0, inv: {}, oblivion: null };   // posts, gold, itens do Baú, o Relógio e os poderes; o resto da conta fica
        await obvSetDoc(ecoUserRef(), wipe, { merge: true });
        economyState = normalizeEconomy({ ...economyState, ...wipe });
        await obvUpdateDoc(obvRegistryRef(), { holder: '', holderName: '' });
        obvRegistry = { ...(obvRegistry || {}), holder: '', holderName: '' };
    } catch (err) { console.warn('Relógio: falhou ao desfazer', err?.message); }
    await obvOnRegistry();
    refreshEconomyUI();
}

/* ---------- dados para os seletores ---------- */
async function oblivionLoadUsers(force = false) {
    if (obvUI.users && !force) return obvUI.users;
    try {
        const snap = await getDocs(query(collection(db, 'users'), limit(1000)));
        obvUI.users = snap.docs.map((d) => ({ uid: d.id, name: d.data()?.name || 'Usuário', doc: d.data() || {} })).filter((u) => u.uid !== currentUser?.uid).sort((a, b) => a.name.localeCompare(b.name));
    } catch (err) { console.warn('Relógio: pessoas indisponíveis', err?.message); obvUI.users = []; }
    return obvUI.users;
}

/* ---------- as 12 horas: o que cada uma faz ---------- */
const OBV_HANDLERS = {
    1: obvDoImpostor,
    2: obvDoOlhos,
    3: obvDoRepassar,
    4: obvDoChantagem,
    5: obvDoPausa,
    6: obvDoIlusao,
    7: obvDoPirataria,
    8: obvDoTeletransporte,
    9: obvDoMecanismo,
    10: obvDoReplica,
    11: obvDoComunicacao,
    12: obvDoRejuvenescer
};
async function obvDoRejuvenescer() {
    const s = oblivionNow();
    const years = OBV.rejuvenate(s);
    return { ok: true, text: years > 0 ? `⏱️ Você rejuvenesceu ${years} ano${years > 1 ? 's' : ''} — agora tem ${s.age}.` : `⏱️ Você já está no auge: ${s.age} anos.` };
}

/* ---------- 2h: Olhos em você ---------- */
const obvEyesRef = (target) => doc(db, 'oblivion_eyes', target);
const obvEyesMine = () => (obvUI.eyes || []).filter((e) => OBV.eyesOpen(e));
const obvEyesShared = () => (obvUI.shared || []).filter((e) => OBV.eyesOpen(e));
async function obvDoOlhos(sel) {
    const target = sel.userUid || '';
    const companion = sel.userUid2 || '';
    const users = obvUI.users || [];
    const t = users.find((u) => u.uid === target);
    const c = users.find((u) => u.uid === companion);
    if (!t) return { ok: false, text: 'Escolha a pessoa.' };
    if (companion && !c) return { ok: false, text: 'Quem vai olhar com você não existe mais.' };
    if (companion === target) return { ok: false, text: 'Quem olha com você não pode ser a própria pessoa.' };
    if (await obvReplicaAnnul(target, 2)) return { ok: false, text: obvAnnulText(2) };
    const eyesMs = clipFx('eyesMs') || OBV.EYES_MS;   // a Presilha: 1 h, 2 h ou 3 h, conforme as joias encaixadas
    const data = { target, targetName: t.name, holder: currentUser.uid, companion, companionName: c ? c.name : '', untilMs: Date.now() + eyesMs, rooms: [], createdAt: serverTimestamp() };
    try {   // as salas de conversa da pessoa, para quem vai olhar junto
        const snap = await getDocs(query(collection(db, 'dms'), where('members', 'array-contains', target), limit(20)));
        data.rooms = snap.docs.map((d) => d.id);
    } catch (err) { console.warn('Relógio: não consegui listar as conversas da pessoa', err?.message); }
    await obvSetDoc(obvEyesRef(target), data);
    return { ok: true, text: `👁️ Olhos em você: por ${Math.round(eyesMs / 3600000)} h você${c ? ` e ${c.name}` : ''} vê tudo de ${t.name}.`, trail: { col: 'oblivion_eyes', id: target, untilMs: data.untilMs } };
}
async function obvEyesEnd(target) {
    if (!target || !(obvUI.eyes || []).some((e) => e.target === target)) return;   // quem abriu o olhar: o portador ou quem tem a 2h emprestada
    try {
        await obvDeleteDoc(obvEyesRef(target));
        if (obvUI.openEyes === target) { obvUI.openEyes = null; closeModal('obv-eyes-modal'); }
        showToast('👁️ Olhos encerrados.', 'info');
    } catch (err) { showToast(err?.message || 'Não consegui encerrar.', 'error'); }
}
const obvCut = (t, n = 300) => { const s = String(t ?? ''); return s.length > n ? `${s.slice(0, n)}…` : s; };
/* Posts e mensagens de uma pessoa, dos mais novos para os mais velhos.
   O Firestore só ordena isso no servidor com um índice composto (userId +
   timestamp); sem o índice a consulta é recusada. Então: tenta com o índice e,
   se ele não existe, lê por igualdade em páginas e ordena aqui. Assim os Olhos
   funcionam de qualquer jeito (com índice: só as últimas N linhas). */
async function obvLatestByUser(colName, uid, n) {
    const base = collection(db, colName);
    try {
        const snap = await getDocs(query(base, where('userId', '==', uid), orderBy('timestamp', 'desc'), limit(n)));
        return snap.docs;
    } catch (err) {
        if (err?.code !== 'failed-precondition' && !/index|índice|indice/i.test(String(err?.message))) throw err;
        let docs = [];
        let cursor = null;
        for (let page = 0; page < 5; page++) {
            const parts = [where('userId', '==', uid), limit(500)];
            if (cursor) parts.push(startAfter(cursor));
            const snap = await getDocs(query(base, ...parts));
            docs = docs.concat(snap.docs);
            if (snap.docs.length < 500) break;
            cursor = snap.docs[snap.docs.length - 1];
        }
        return docs.sort((a, b) => obvMs((b.data() || {}).timestamp) - obvMs((a.data() || {}).timestamp)).slice(0, n);
    }
}
const obvWhen = (ts) => { const ms = obvMs(ts); return ms ? obvFmtTime(ms) : ''; };
/* As últimas mensagens das conversas privadas da pessoa. O portador lista as
   salas dela direto; quem tem a 4h emprestada não consegue (as regras só
   provam essa consulta para o portador), então procura sala por sala — o nome
   da sala é dm_{uidA}_{uidB}, com os dois uids em ordem. */
async function obvLeakDms(target) {
    const last = (room) => getDocs(query(collection(db, room), orderBy('timestamp', 'desc'), limit(10))).then((s) => s.docs, () => []);
    let rooms;
    try { rooms = (await getDocs(query(collection(db, 'dms'), where('members', 'array-contains', target), limit(20)))).docs.map((r) => r.id); }
    catch (err) { rooms = (await oblivionLoadUsers()).map((u) => `dm_${[target, u.uid].sort().join('_')}`); }
    const out = [];
    for (let i = 0; i < rooms.length && out.length < 100; i += 25) {
        const part = await Promise.all(rooms.slice(i, i + 25).map(last));
        for (const docs of part) out.push(...docs);
    }
    return out;
}
/* O que os olhos veem: gold e baú, posts, extrato e mensagens (inclusive as privadas). */
async function obvEyesOpen(target) {
    const eyes = [...obvEyesMine(), ...obvEyesShared()].find((e) => e.target === target);
    if (!eyes) { showToast('Esse olhar já acabou.', 'info'); return; }
    const box = $('#obv-eyes-body');
    const title = $('#obv-eyes-title');
    const sub = $('#obv-eyes-sub');
    const who = eyes.targetName || 'alguém';
    if (title) title.textContent = `👁️ Olhos em você — ${who}`;
    if (sub) sub.textContent = `Tudo de ${who} até ${obvFmtTime(eyes.untilMs)}. Ela não sabe.`;
    if (box) box.innerHTML = '<p class="obv-line">Olhando…</p>';
    obvUI.openEyes = target;
    openModal('obv-eyes-modal');
    const mine = eyes.holder === currentUser.uid;
    try {
        const [uSnap, postsSnap, ledgerSnap, globalSnap, groupSnap] = await Promise.all([
            getDoc(doc(db, 'users', target)),
            obvLatestByUser('posts', target, 30),
            getDocs(query(collection(db, `users/${target}/ledger`), orderBy('at', 'desc'), limit(40))),
            obvLatestByUser('chats_global', target, 40),
            obvLatestByUser('chats_groups', target, 40)
        ]);
        let rooms = Array.isArray(eyes.rooms) ? eyes.rooms.slice(0, 20) : [];
        const readRoom = (room) => getDocs(query(collection(db, room), orderBy('timestamp', 'desc'), limit(30))).then((s) => s.docs, () => []);
        let dms;
        if (mine) {   // quem abriu o olhar mantém a lista de conversas em dia para quem olha junto
            const before = rooms.join('|');
            let listed = true;
            try {
                rooms = (await getDocs(query(collection(db, 'dms'), where('members', 'array-contains', target), limit(20)))).docs.map((d) => d.id);
            } catch (err) {
                /* A Presilha já gastou o fragmento da 2h (e quem entregou o Relógio já não é portador): as regras
                   não provam essa lista para quem não é o portador. Procura sala por sala — o nome da sala é
                   dm_{uidA}_{uidB}, com os dois uids em ordem (a da própria portadora com a pessoa olhada
                   vem primeiro) — e fica com as que têm mensagens. No máximo 40 salas, para o aparelho
                   não disparar uma consulta por pessoa cadastrada. */
                listed = false;
                console.info('Olhos: lista de conversas indisponível, procurando sala por sala', err?.message || '');
                rooms = [currentUser.uid, ...(await oblivionLoadUsers()).map((u) => u.uid)].filter((u) => u && u !== target).slice(0, 40).map((u) => `dm_${[target, u].sort().join('_')}`);
            }
            dms = await Promise.all(rooms.map(readRoom));
            if (!listed) rooms = rooms.filter((room, i) => dms[i].length);
            if (rooms.join('|') !== before) { try { await obvUpdateDoc(obvEyesRef(target), { rooms: rooms.slice(0, 20) }); } catch { /* segue: a lista fica a que já estava */ } }
        } else dms = await Promise.all(rooms.map(readRoom));
        const u = uSnap.exists() ? (uSnap.data() || {}) : {};
        const inv = u.inv && typeof u.inv === 'object' ? u.inv : {};
        const mats = ECO ? ECO.ALL_MATERIALS.filter((m) => (inv[m.id] || 0) > 0).map((m) => `${m.emoji} ${escapeHtml(m.name)} ×${inv[m.id]}`) : [];
        const section = (t, lines) => `<h3 class="eco-h3">${t}</h3>${lines.length ? lines.map((l) => `<p class="obv-line">${l}</p>`).join('') : '<p class="obv-line">Nada por aqui.</p>'}`;
        const posts = postsSnap.map((d) => { const p = d.data() || {}; return `<b>${escapeHtml(obvWhen(p.timestamp))}</b> — ${escapeHtml(obvCut(p.text))}`; });
        const ledger = ledgerSnap.docs.map((d) => { const l = d.data() || {}; const n = Number(l.delta) || 0; return `<b>${escapeHtml(obvWhen(l.at))}</b> — ${escapeHtml(l.label)} (${n > 0 ? '+' : ''}${n})`; });
        const msgLine = (d, where) => { const x = d.data() || {}; let txt = ''; try { txt = decrypt(x.text || ''); } catch { txt = ''; } return `<b>${escapeHtml(obvWhen(x.timestamp))}</b> <small>${where}</small> — ${escapeHtml(obvCut(txt))}`; };
        const msgs = [...globalSnap.map((d) => msgLine(d, 'global')), ...groupSnap.map((d) => msgLine(d, 'grupo')), ...dms.flatMap((docs) => docs.map((d) => msgLine(d, 'privada')))];
        if (box) box.innerHTML = section('💰 Gold e baú', [`<b>${escapeHtml(fmtGold(u.gold || 0))}</b>`, ...mats]) + section('📝 Posts', posts) + section('🧾 Extrato', ledger) + section('💬 Mensagens', msgs);
        void obvMarkSection(target, box);   // 3h: a marca do Relógio, se houver, e o enigma para quebrá-la
    } catch (err) {
        console.warn('Olhos:', err);
        if (box) box.innerHTML = `<p class="obv-pop-warn">${escapeHtml(firestorePermissionMsg(err))}</p>`;
    }
}

/* ---------- 7h: Pirataria ---------- */
async function obvDoPirataria(sel) {
    const target = sel.userUid || '';
    const t = (obvUI.users || []).find((u) => u.uid === target);
    if (!t) return { ok: false, text: 'Escolha a pessoa.' };
    if (await obvReplicaAnnul(target, 7)) return { ok: false, text: obvAnnulText(7) };
    const snap = await getDoc(doc(db, 'users', target));
    if (!snap.exists()) return { ok: false, text: 'Não achei o baú dessa pessoa.' };
    const max = clipFx('piracyMax') || OBV.PIRACY_MAX;   // a Presilha: 2, 3 ou 5 itens, conforme as joias encaixadas
    const raw = snap.data()?.inv;
    const targetInv = raw && typeof raw === 'object' ? raw : {};
    const check = OBV.planPiracy(targetInv, sel.picks, {}, max);
    if (!check.ok) return check;
    await obvRunTransaction(db, async (tx) => {
        const ref = ecoUserRef();
        const u = (await tx.get(ref)).data() || {};
        const plan = OBV.planPiracy(targetInv, sel.picks, u.inv && typeof u.inv === 'object' ? u.inv : {}, max);
        if (!plan.ok) throw new Error(plan.text);
        tx.set(ref, { inv: plan.inv }, { merge: true });
    });
    await reloadEconomyFromServer();
    const names = check.items.map((it) => `${ECO?.MATERIAL_BY_ID?.[it.id]?.name || it.id} ×${it.qty}`).join(', ');
    return { ok: true, text: `🏴‍☠️ Copiado do baú de ${t.name}: ${names}.`, trail: { col: 'users', id: target, instant: true } };
}

/* ---------- 11h: Comunicação ---------- */
async function obvChanPost(id, from, text) {
    await obvAddDoc(collection(db, 'oblivion_channels', id, 'messages'), { from, text, at: serverTimestamp() });
    await obvUpdateDoc(doc(db, 'oblivion_channels', id), { lastAt: serverTimestamp(), lastFrom: from });
}
async function obvDoComunicacao(sel) {
    const target = sel.userUid || '';
    const t = (obvUI.users || []).find((u) => u.uid === target);
    if (!t) return { ok: false, text: 'Escolha a pessoa.' };
    if ((obvUI.myChannels || []).some((c) => c.target === target)) return { ok: false, text: `Já existe um espaço aberto com ${t.name}. Abra pelo painel.` };
    if (await obvReplicaAnnul(target, 11)) return { ok: false, text: obvAnnulText(11) };
    const maxLen = clipFx('channelMax') || OBV.CHANNEL_TEXT_MAX;   // a Presilha: o espaço aceita mensagens menores (nível 1 ou 2)
    const id = doc(collection(db, 'oblivion_channels')).id;
    await obvSetDoc(doc(db, 'oblivion_channel_keys', id), { holder: currentUser.uid });
    try {
        await obvSetDoc(doc(db, 'oblivion_channels', id), { target, targetName: t.name, open: true, createdAt: serverTimestamp(), lastAt: serverTimestamp(), lastFrom: 'holder', maxLen });
    } catch (err) {
        try { await obvDeleteDoc(doc(db, 'oblivion_channel_keys', id)); } catch { /* segue */ }
        throw err;
    }
    const text = String(sel.text || '').trim().slice(0, maxLen);
    if (text) await obvChanPost(id, 'holder', text);
    const entry = { id, target, targetName: t.name };
    obvUI.myChannels = [...(obvUI.myChannels || []), entry];
    if (obvAppOpen()) renderOblivionPanels();
    return { ok: true, text: `💬 Espaço reservado aberto com ${t.name}.`, trail: { col: 'oblivion_channels', id, untilMs: null } };
}
async function obvSyncMyChannels() {
    const keys = (obvUI.keys || []).map((k) => k.id);
    const known = new Map((obvUI.myChannels || []).filter((c) => keys.includes(c.id)).map((c) => [c.id, c]));
    for (const id of keys) {
        if (known.has(id)) continue;
        try {
            const s = await getDoc(doc(db, 'oblivion_channels', id));
            if (s.exists()) { const d = s.data() || {}; known.set(id, { id, target: d.target, targetName: d.targetName || 'alguém' }); }
        } catch (err) { console.warn('Relógio: espaço indisponível', err?.message); }
    }
    obvUI.myChannels = [...known.values()];
    if (obvAppOpen()) renderOblivionPanels();
}
let obvChanUnsub = null;
let obvChanDocUnsub = null;
function obvChanCloseModal() {
    if (obvChanUnsub) { obvChanUnsub(); obvChanUnsub = null; }
    if (obvChanDocUnsub) { obvChanDocUnsub(); obvChanDocUnsub = null; }
    obvUI.openChan = null;
    closeModal('obv-chan-modal');
}
function obvChanOpen(id) {
    const mine = (obvUI.keys || []).some((k) => k.id === id);
    const ch = mine ? (obvUI.myChannels || []).find((c) => c.id === id) : (obvUI.channels || []).find((c) => c.id === id);
    if (!ch) { showToast('Esse espaço não existe mais.', 'info'); return; }
    obvChanCloseModal();
    obvUI.openChan = { id, mine, targetName: ch.targetName || 'alguém' };
    const sub = $('#obv-chan-sub');
    if (sub) sub.textContent = mine ? `Só você e ${obvUI.openChan.targetName} veem. Ela não sabe quem você é.` : 'Alguém com o Relógio de Bolso abriu este espaço com você. Você não sabe quem é.';
    const acts = $('#obv-chan-actions');
    if (acts) acts.hidden = !mine;
    const endBtn = $('#obv-chan-end');
    if (endBtn) endBtn.dataset.obvChanEnd = id;
    const box = $('#obv-chan-msgs');
    if (box) box.innerHTML = '<p class="obv-line">Carregando…</p>';
    const input = $('#obv-chan-text');
    if (input) input.value = '';
    openModal('obv-chan-modal');
    obvChanDocUnsub = onSnapshot(doc(db, 'oblivion_channels', id), (s) => {
        if (s.exists()) {   // o tamanho da mensagem que o espaço aceita (a Presilha pode ter aberto com menos)
            const max = Math.min(OBV.CHANNEL_TEXT_MAX, Math.max(1, Math.floor(Number((s.data() || {}).maxLen) || OBV.CHANNEL_TEXT_MAX)));
            obvUI.openChan.maxLen = max;
            const inp = $('#obv-chan-text');
            if (inp) inp.maxLength = max;
            return;
        }
        const ending = obvUI.chanEnding === id;
        obvChanCloseModal();
        if (!ending) showToast('⏱️ O espaço foi desfeito e apagado.', 'info', 6000);
    }, () => {});
    obvChanUnsub = onSnapshot(query(collection(db, 'oblivion_channels', id, 'messages'), orderBy('at', 'asc')), (s) => obvChanRender(s.docs.map((d) => d.data() || {})), (err) => {
        if (box) box.innerHTML = `<p class="obv-pop-warn">${escapeHtml(firestorePermissionMsg(err))}</p>`;
    });
}
function obvChanRender(msgs) {
    const box = $('#obv-chan-msgs');
    const o = obvUI.openChan;
    if (!box || !o) return;
    box.innerHTML = msgs.length
        ? msgs.map((m) => `<div class="obv-msg ${m.from === 'holder' ? 'from-clock' : 'from-person'}"><small>${m.from === 'holder' ? '⏱️ Relógio de Bolso' : (o.mine ? escapeHtml(o.targetName) : 'você')}</small><p>${escapeHtml(m.text || '')}</p></div>`).join('')
        : '<p class="obv-line">Nenhuma mensagem ainda.</p>';
    box.scrollTop = box.scrollHeight;
}
async function obvChanSend() {
    const o = obvUI.openChan;
    const input = $('#obv-chan-text');
    if (!o) return;
    const max = Math.min(OBV.CHANNEL_TEXT_MAX, Math.max(1, Math.floor(Number(o.maxLen) || OBV.CHANNEL_TEXT_MAX)));
    const text = String(input?.value || '').trim();
    if (!text) return;
    if (text.length > max) { showToast(`Este espaço aceita mensagens de até ${max} caracteres.`, 'warn'); return; }
    if (input) input.value = '';
    try { await obvChanPost(o.id, o.mine ? 'holder' : 'target', text); }
    catch (err) { showToast(err?.message || 'Não consegui enviar.', 'error'); }
}
async function obvChanWipe(id) {
    const msgs = await getDocs(query(collection(db, 'oblivion_channels', id, 'messages')));
    for (const d of msgs.docs) await obvDeleteDoc(d.ref);
    await obvDeleteDoc(doc(db, 'oblivion_channels', id));
    await obvDeleteDoc(doc(db, 'oblivion_channel_keys', id));
}
async function obvChanEnd(id) {
    if (!(obvIsHolder() || clipIsHolder()) || !(obvUI.keys || []).some((k) => k.id === id)) return;
    const ok = await gvConfirm({ emoji: '💬', title: 'Desfazer o espaço?', message: 'As mensagens são apagadas para você e para a outra pessoa. Não dá para recuperar.', okLabel: 'Desfazer e apagar' });
    if (!ok) return;
    obvUI.chanEnding = id;
    try { await obvChanWipe(id); showToast('💬 Espaço desfeito e apagado para os dois.', 'info'); }
    catch (err) { showToast(err?.message || 'Não consegui desfazer.', 'error'); }
    finally { obvUI.chanEnding = null; }
}
/* ---------- 8h: Teletransporte ---------- */
const AUTHOR_KEYS = ['userId', 'authorName', 'authorAvatar', 'authorCosmetics', 'authorCosmetic'];
/* Como o autor aparece nos posts e nas mensagens de uma conta. */
function obvAuthorFields(uid, u = {}) {
    const map = u.equippedCosmetics && typeof u.equippedCosmetics === 'object' ? u.equippedCosmetics : {};
    const all = {};
    for (const cat of EQUIP_SLOT_ORDER) { const c = map[cat] ? ECO?.COSMETIC_BY_ID?.[map[cat]] : null; if (c) all[cat] = cosSummary(c); }
    return {
        userId: uid,
        authorName: String(u.name || 'Usuário').slice(0, 60),
        authorAvatar: u.avatarUrl || '',
        authorCosmetics: Object.keys(all).length ? all : null,
        authorCosmetic: EQUIP_SLOT_ORDER.map((k) => all[k]).find(Boolean) || null
    };
}
/* Move gold e itens de uma conta para outra (8h e 5h). Os dois lados são lidos
   na mesma transação: se a origem não tiver o que foi pedido, nada se move. */
async function obvTransfer(fromUid, toUid, gold, picks, maxItems = 0) {
    if (!fromUid || !toUid || fromUid === toUid) throw new Error('Escolha duas contas diferentes.');
    const fromRef = doc(db, 'users', fromUid);
    const toRef = doc(db, 'users', toUid);
    let moved = null;
    await obvRunTransaction(db, async (tx) => {
        const f = (await tx.get(fromRef)).data() || {};
        const t = (await tx.get(toRef)).data() || {};
        const plan = OBV.planTransfer({ gold: f.gold, inv: f.inv }, { gold: t.gold, inv: t.inv }, gold, picks, { maxItems });
        if (!plan.ok) throw new Error(plan.text);
        tx.set(fromRef, { gold: plan.from.gold, inv: plan.from.inv }, { merge: true });
        tx.set(toRef, { gold: plan.to.gold, inv: plan.to.inv }, { merge: true });
        moved = plan;
    });
    if (fromUid === currentUser.uid || toUid === currentUser.uid) await reloadEconomyFromServer();
    return moved;
}
/* Depois que mensagens entram ou saem de uma conversa privada, o resumo
   (dms/{sala}) precisa refletir a última mensagem que sobrou. */
async function obvDmRefresh(room) {
    const latest = await getDocs(query(collection(db, room), orderBy('timestamp', 'desc'), limit(1)));
    const ref = doc(db, 'dms', room);
    if (latest.empty) { await obvDeleteDoc(ref); return; }
    const m = latest.docs[0].data() || {};
    await obvSetDoc(ref, {
        members: room.replace(/^dm_/, '').split('_').slice(0, 2),
        lastText: m.text || '',
        lastSenderId: m.userId || '',
        lastSenderName: m.authorName || '',
        updatedAt: m.timestamp || serverTimestamp()
    }, { merge: true });
}
/* Uma mensagem privada muda de autor e de sala: sai da conversa da origem e
   entra na conversa entre o destino e o outro lado. Se o destino já era o
   outro lado, não há para onde levar: fica onde está. */
async function obvMoveDm(fromUid, room, id, destUid, author) {
    const other = room.replace(/^dm_/, '').split('_').slice(0, 2).find((m) => m !== fromUid);
    if (!other || other === destUid) return null;
    const snap = await getDoc(doc(db, room, id));
    if (!snap.exists() || (snap.data() || {}).userId !== fromUid) return null;   // já não é da origem
    const pair = [destUid, other].sort();
    const destRoom = `dm_${pair.join('_')}`;
    const data = { ...(snap.data() || {}), ...author };
    await obvSetDoc(doc(db, 'dms', destRoom), { members: pair }, { merge: true });
    await obvSetDoc(doc(collection(db, destRoom)), data);
    await obvDeleteDoc(doc(db, room, id));
    return { from: room, to: destRoom };
}
/* O que a conta de origem tem para escolher: gold, baú, posts e mensagens. */
async function obvLoadOriginData(uid, lim = {}) {
    obvUI.popData = null;
    if (!uid) return;
    const maxPosts = lim.posts || OBV.TELEPORT_POSTS_MAX, maxMsgs = lim.msgs || OBV.TELEPORT_MSGS_MAX, maxDm = lim.dm || OBV.TELEPORT_DM_MAX;
    try {
        const [uSnap, posts, globals, groups, roomsSnap] = await Promise.all([
            getDoc(doc(db, 'users', uid)),
            obvLatestByUser('posts', uid, maxPosts),
            obvLatestByUser('chats_global', uid, maxMsgs),
            obvLatestByUser('chats_groups', uid, maxMsgs),
            getDocs(query(collection(db, 'dms'), where('members', 'array-contains', uid), limit(20)))
        ]);
        const u = uSnap.exists() ? (uSnap.data() || {}) : {};
        const dms = await Promise.all(roomsSnap.docs.map((r) => obvLatestByUser(r.id, uid, maxDm).then((docs) => docs.map((d) => ({ col: r.id, id: d.id, ...(d.data() || {}) })), () => [])));
        if (obvUI.popTarget !== uid) return;   // a origem mudou enquanto carregava
        const line = (x, where) => { let txt = ''; try { txt = decrypt(x.text || ''); } catch { txt = ''; } return { where, at: x.timestamp, text: txt }; };
        obvUI.popData = {
            gold: Math.max(0, Math.floor(Number(u.gold) || 0)),
            inv: u.inv && typeof u.inv === 'object' ? u.inv : {},
            posts: posts.map((d) => { const p = d.data() || {}; return { id: d.id, at: p.timestamp, text: p.text || '' }; }),
            msgs: [...globals.map((d) => ({ col: 'chats_global', id: d.id, ...line(d.data() || {}, 'global') })), ...groups.map((d) => ({ col: 'chats_groups', id: d.id, ...line(d.data() || {}, 'grupo') })), ...dms.flat().map((x) => ({ col: x.col, id: x.id, ...line(x, 'privada') }))]
        };
    } catch (err) {
        console.warn('Relógio: conta indisponível', err?.message);
        obvUI.popData = { gold: 0, inv: {}, posts: [], msgs: [], failed: true };
    }
}
async function obvDoTeletransporte(sel) {
    const origin = sel.userUid || '';
    const dest = sel.userUid2 || '';
    const o = (obvUI.users || []).find((u) => u.uid === origin);
    if (!o) return { ok: false, text: 'Escolha a conta de origem.' };
    if (!dest) return { ok: false, text: 'Escolha a conta de destino.' };
    if (dest === origin) return { ok: false, text: 'A origem e o destino precisam ser contas diferentes.' };
    if (await obvReplicaAnnul(origin, 8)) return { ok: false, text: obvAnnulText(8) };
    const tp = clipFx('teleport') || { posts: OBV.TELEPORT_POSTS_MAX, msgs: OBV.TELEPORT_MSGS_MAX, dm: OBV.TELEPORT_DM_MAX };   // a Presilha: menos (nível 1) ou mais (nível 3)
    const gold = Math.floor(Number(sel.gold) || 0);
    const picks = Array.isArray(sel.picks) ? sel.picks : [];
    const postIds = [...new Set(sel.posts || [])].slice(0, tp.posts);
    const msgs = (sel.msgs || []).slice(0, tp.msgs);
    if (gold <= 0 && !picks.length && !postIds.length && !msgs.length) return { ok: false, text: 'Escolha o que levar: gold, itens, posts ou mensagens.' };
    const destSnap = await getDoc(doc(db, 'users', dest));
    if (!destSnap.exists()) return { ok: false, text: 'Não achei a conta de destino.' };
    const author = obvAuthorFields(dest, destSnap.data() || {});
    const parts = [];
    let movedPosts = 0;
    let movedMsgs = 0;
    let stayed = 0;
    let firstErr = null;
    if (gold > 0 || picks.length) {   // se a origem não tiver o que foi pedido, nada se move
        const plan = await obvTransfer(origin, dest, gold, picks);
        if (plan.gold) parts.push(fmtGold(plan.gold));
        if (plan.items.length) parts.push(`${plan.items.length} ite${plan.items.length > 1 ? 'ns' : 'm'}`);
    }
    for (const id of postIds) {
        try {
            const s = await getDoc(doc(db, 'posts', id));
            if (!s.exists() || (s.data() || {}).userId !== origin) continue;   // já não é da origem
            await obvUpdateDoc(doc(db, 'posts', id), author);
            movedPosts++;
        } catch (err) { firstErr = firstErr || err; }
    }
    if (movedPosts) parts.push(`${movedPosts} post${movedPosts > 1 ? 's' : ''}`);
    const rooms = new Set();
    for (const raw of msgs) {
        const [col, id] = String(raw).split('|');
        if (!col || !id) continue;
        try {
            if (col.startsWith('dm_')) {
                const r = await obvMoveDm(origin, col, id, dest, author);
                if (r) { rooms.add(r.from); rooms.add(r.to); movedMsgs++; } else stayed++;
            } else if (col === 'chats_global' || col === 'chats_groups') {
                const s = await getDoc(doc(db, col, id));
                if (!s.exists() || (s.data() || {}).userId !== origin) continue;
                await obvUpdateDoc(doc(db, col, id), author);
                movedMsgs++;
            }
        } catch (err) { firstErr = firstErr || err; }
    }
    for (const room of rooms) { try { await obvDmRefresh(room); } catch (err) { firstErr = firstErr || err; } }
    if (movedMsgs) parts.push(`${movedMsgs} mensage${movedMsgs > 1 ? 'ns' : 'm'}`);
    if (!parts.length) return { ok: false, text: firstErr ? (firestorePermissionMsg(firstErr) || 'Não consegui mover nada.') : 'Não havia nada para mover.' };
    const destName = dest === currentUser.uid ? 'você' : (String((destSnap.data() || {}).name || '') || 'outra conta');
    const tail = stayed ? ` ${stayed} mensagem${stayed > 1 ? 'ns' : ''} privada${stayed > 1 ? 's' : ''} ficou${stayed > 1 ? 'ram' : ''} onde estava.` : '';
    return { ok: true, text: `🌀 Teletransporte de ${o.name} para ${destName}: ${parts.join(', ')}.${tail}`, trail: { col: 'users', id: origin, instant: true } };
}

/* ---------- 5h: Pausa ---------- */
const obvPauseRef = () => doc(db, 'oblivion_pause', 'current');
const obvPauseLive = (p, now = Date.now()) => !!p && obvMs(p.untilMs) > now;
function obvIsFrozen() { return !!obvUI.frozen; }   // (declaração de função: precisa existir antes do bloco da economia)
const obvFmtClock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let obvPauseUnsub = null;
async function obvDoPausa() {
    if (obvPauseLive(obvUI.pause)) return { ok: false, text: 'A pausa já está valendo.' };
    const victim = obvIsHolder() ? currentUser.uid : (obvRegistry?.holder || '');   // a Pausa também pegaria quem está com o Relógio
    if (await obvReplicaAnnul(victim, 5)) return { ok: false, text: obvAnnulText(5) };
    const now = Date.now();
    const pauseMs = clipFx('pauseMs') || OBV.PAUSE_MS;   // a Presilha: 3, 5 ou 8 min, conforme as joias encaixadas
    const data = { holder: currentUser.uid, holderName: currentUserProfile?.name || '', startedAt: now, untilMs: now + pauseMs };
    await obvSetDoc(obvPauseRef(), data);
    obvUI.pause = data;
    return { ok: true, text: `⏸️ Pausa: por ${Math.round(pauseMs / 60000)} min o app congela para todo mundo, menos para você. Transfira pelo painel.`, trail: { col: 'oblivion_pause', id: 'current', untilMs: data.untilMs } };
}
/* Todo mundo escuta a pausa: quem não é o portador congela na hora. */
function obvWatchPause() {
    if (!OBV || !currentUser || obvPauseUnsub) return;
    const quiet = (err) => console.info('Relógio: pausa indisponível (regras v6.2.0 publicadas?)', err?.message || '');
    try { obvPauseUnsub = onSnapshot(obvPauseRef(), (s) => obvOnPause(s.exists() ? (s.data() || {}) : null), quiet); }
    catch (err) { quiet(err); }
}
function obvUnwatchPause() {
    if (obvPauseUnsub) { try { obvPauseUnsub(); } catch { /* segue */ } obvPauseUnsub = null; }
    obvOnPause(null, true);
}
function obvOnPause(p, silent = false) {
    const uid = currentUser?.uid;
    const mine = !!p && p.holder === uid;
    const live = obvPauseLive(p);
    obvUI.pause = live ? p : null;
    const over = $('#obv-freeze');
    const chip = $('#obv-pause-chip');
    if (live && !mine) {
        if (!obvUI.frozen) {
            obvUI.frozen = { startedAt: obvMs(p.startedAt), untilMs: obvMs(p.untilMs) };
            stopEconomyTicker();
            void obvPauseResume(p);   // o que já passou da pausa não conta (em memória; nada é escrito agora)
            if (over) over.hidden = false;
            document.body.classList.add('obv-frozen');
            if (!obvUI.freezeTimer) obvUI.freezeTimer = setInterval(obvPauseTickOnce, 1000);
        }
        obvPauseTickOnce();
        return;
    }
    let ended = p && !mine ? p : null;
    if (obvUI.frozen) {   // a pausa acabou para mim
        ended = ended || { startedAt: obvUI.frozen.startedAt, untilMs: obvUI.frozen.untilMs, holder: '' };
        obvUI.frozen = null;
        if (obvUI.freezeTimer) { clearInterval(obvUI.freezeTimer); obvUI.freezeTimer = null; }
        if (over) over.hidden = true;
        document.body.classList.remove('obv-frozen');
        if (economyState) startEconomyTicker();
        if (!silent) showToast('O app voltou.', 'info', 4000);
    }
    if (chip) chip.hidden = !(live && mine);
    if (live && mine) obvPauseTickOnce();
    if (!silent && ended && economyState) void obvPauseResume(ended);   // os meus tempos andaram
    if (!silent && ended) void obvBlackmailFreeze(ended);   // 4h: o prazo dos ultimatos que eu mandei congelou junto
    if (uid && obvIsHolder() && obvAppOpen()) renderOblivionPanels();
    if ($('#obv-mark-chip')) obvRenderMarkChip();
}
/* Uma vez por segundo: o tempo que falta na tela congelada e no selo do portador. */
function obvPauseTickOnce() {
    const p = obvUI.pause;
    const now = Date.now();
    if (obvUI.frozen) {
        const left = obvUI.frozen.untilMs - now;
        if (left <= 0) { obvOnPause(p); return; }
        const el = $('#obv-freeze-left');
        if (el) el.textContent = obvFmtClock(left);
        return;
    }
    if (!obvPauseLive(p, now)) { if (p) obvOnPause(p); return; }   // acabou: esconde o selo e atualiza o painel
    if (p.holder === currentUser?.uid) {
        const txt = obvFmtClock(p.untilMs - now);
        const a = $('#obv-pause-left');
        if (a) a.textContent = txt;
        const b = $('#obv-pause-chip-left');
        if (b) b.textContent = txt;
    }
}
/* A pausa acabou: o que estava contando (trabalho, coleta, plantações, fornalha)
   continua de onde parou. Vale uma vez por pausa — inclusive para quem só
   abriu o app depois. */
async function obvPauseResume(p) {
    if (!currentUser || !economyState || !p || p.holder === currentUser.uid) return;
    const from = Math.max(obvMs(p.startedAt), Number(economyState.pauseApplied) || 0);   // o que já foi descontado não conta de novo
    const untilMs = Math.min(obvMs(p.untilMs), Date.now());
    if (!(untilMs > from)) return;
    const s = OBV.shiftTimers(economyState, from, untilMs, { growMs: (plot) => farmGrowMsNow(plot.crop), collectCapMs: COLLECT_CAP_MINUTES * 60000 });
    await saveEconomy({ lastCollectAt: s.lastCollectAt, staminaAt: s.staminaAt, jobCd: s.jobCd, gatherCd: s.gatherCd, farm: s.farm, oven: s.oven, buffs: s.buffs, pauseApplied: untilMs });
}
/* Na carga da conta: se houve uma pausa que eu não vivi (app fechado), ela é
   descontada dos meus tempos antes de qualquer conta. */
async function obvPauseSettle() {
    if (!currentUser || !economyState) return;
    let p = obvUI.pause;
    if (!p) {
        try { const snap = await getDoc(obvPauseRef()); p = snap.exists() ? (snap.data() || {}) : null; }
        catch { return; }   // regras v6.2.0 ainda não publicadas
    }
    if (p && !obvPauseLive(p)) await obvPauseResume(p);
}
/* Painel do portador durante a pausa: tirar e colocar gold e itens entre contas. */
let obvPzFrom = '';
const obvPzSay = (t, ok = false) => { const el = $('#obv-pz-msg'); if (el) { el.textContent = t; el.hidden = !t; el.className = ok ? 'obv-pop-note' : 'obv-pop-warn'; } };
async function obvPauseOpen() {
    const p = obvUI.pause;
    if (!obvPauseLive(p) || p.holder !== currentUser?.uid) { showToast('A pausa já acabou.', 'info'); return; }
    await oblivionLoadUsers(true);
    const opts = [{ uid: currentUser.uid, name: 'Eu' }, ...(obvUI.users || [])];
    const fill = (id, cur) => { const el = $(id); if (el) el.innerHTML = opts.map((u) => `<option value="${escapeHtml(u.uid)}"${u.uid === cur ? ' selected' : ''}>${escapeHtml(u.name)}</option>`).join(''); };
    obvPzFrom = opts.some((u) => u.uid === obvPzFrom) ? obvPzFrom : currentUser.uid;
    fill('#obv-pz-from', obvPzFrom);
    fill('#obv-pz-to', currentUser.uid);
    const g = $('#obv-pz-gold');
    if (g) g.value = '0';
    obvPzSay('');
    if (clipIsHolder()) obvPzSay(`Presilha: cada transferência gasta todas as joias da 8h encaixadas na grade (você tem ${clipLevelNow(8)}).`, true);
    openModal('obv-pause-modal');
    await obvPauseLoadFrom();
}
async function obvPauseLoadFrom() {
    const from = $('#obv-pz-from')?.value || '';
    const box = $('#obv-pz-items');
    const info = $('#obv-pz-info');
    obvPzFrom = from;
    if (box) box.innerHTML = '<p class="obv-line">Carregando o baú…</p>';
    let u = {};
    try { const s = await getDoc(doc(db, 'users', from)); u = s.exists() ? (s.data() || {}) : {}; } catch { /* segue */ }
    if (obvPzFrom !== from) return;   // trocou de conta enquanto carregava
    const inv = u.inv && typeof u.inv === 'object' ? u.inv : {};
    const items = ECO ? ECO.ALL_MATERIALS.filter((m) => (inv[m.id] || 0) > 0 && !OBV.isUnique(m.id) && !m.unique) : [];
    const gold = Math.max(0, Math.floor(Number(u.gold) || 0));
    if (info) info.textContent = `${from === currentUser.uid ? 'Você' : (u.name || 'Essa conta')} tem ${fmtGold(gold)}.`;
    const g = $('#obv-pz-gold');
    if (g) g.max = String(gold);
    if (box) box.innerHTML = items.length
        ? items.map((m) => `<label class="obv-pick"><span>${m.emoji} ${escapeHtml(m.name)} <small>(tem ${inv[m.id]})</small></span><input type="number" min="0" max="${inv[m.id]}" value="0" inputmode="numeric" data-obv-pick="${escapeHtml(m.id)}"></label>`).join('')
        : '<p class="obv-line">Baú vazio (ou só com itens únicos).</p>';
}
async function obvPauseTransfer() {
    const p = obvUI.pause;
    if (!obvPauseLive(p) || p.holder !== currentUser?.uid) { showToast('A pausa já acabou.', 'info'); return; }
    const byClip = clipIsHolder();   // a Presilha: cada transferência é um uso da 8h (gasta as joias encaixadas)
    if (byClip && clipLevelNow(8) < 1) { obvPzSay('A Presilha só transfere durante a pausa com pelo menos 1 joia da 8h encaixada na grade.'); return; }
    const from = $('#obv-pz-from')?.value || '';
    const to = $('#obv-pz-to')?.value || '';
    const gold = Math.floor(Number($('#obv-pz-gold')?.value) || 0);
    const picks = $$('#obv-pz-items [data-obv-pick]').map((el) => ({ id: el.dataset.obvPick, qty: Math.floor(Number(el.value) || 0) })).filter((x) => x.qty > 0);
    if (from === to) { obvPzSay('Escolha duas contas diferentes.'); return; }
    try {
        const plan = await obvTransfer(from, to, gold, picks);
        const name = (uid) => (uid === currentUser.uid ? 'você' : ((obvUI.users || []).find((u) => u.uid === uid)?.name || 'alguém'));
        const parts = [];
        if (plan.gold) parts.push(fmtGold(plan.gold));
        if (plan.items.length) parts.push(`${plan.items.length} ite${plan.items.length > 1 ? 'ns' : 'm'}`);
        const cost = byClip && !(await clipSpend([8])) ? ' (não consegui gastar as joias da 8h)' : '';
        obvPzSay(`Transferido de ${name(from)} para ${name(to)}: ${parts.join(', ')}.${cost}`, true);
        const g = $('#obv-pz-gold');
        if (g) g.value = '0';
        await obvPauseLoadFrom();
    } catch (err) { obvPzSay(err?.message || 'Não consegui transferir.'); }
}
/* ---------- 9h: Mecanismo ---------- */
const obvMachineRef = (uid = currentUser?.uid) => doc(db, 'oblivion_machines', uid);
const obvMachineLive = (m, now = Date.now()) => !!m && obvMs(m.untilMs) > now;
const obvMachinesOf = (d = obvUI.machines) => (Array.isArray(d?.machines) ? d.machines : []).filter((m) => m && Array.isArray(m.steps));
const obvMachinesLive = (now = Date.now()) => obvMachinesOf().filter((m) => obvMachineLive(m, now));
/* A Presilha monta máquina com joia da 9h encaixada — e continua mexendo nas que já montou (elas valem por 6 h). */
const obvMachineHasHour = () => obvIsHolder() || obvUI.myMark?.hour === 9 || (clipIsHolder() && (clipLevelNow(9) >= 1 || obvMachinesLive().length > 0));
/* Quantas máquinas e quantos passos por máquina quem está montando pode usar (a Presilha: conforme o nível). */
const obvMachineLimits = () => clipFx('machines') || { max: OBV.MACHINE_MAX, steps: OBV.MACHINE_MAX_STEPS };
const obvMachineEveryMin = (m) => Math.max(1, Math.round((Number(m?.everyMs) || 0) / 60000));
const obvMachineEveryMs = (m) => Math.max(OBV.MACHINE_MIN_EVERY_MS, Number(m?.everyMs) || OBV.MACHINE_MIN_EVERY_MS);
const OBV_MACHINE_ACTIONS = {
    trabalhar: { label: 'Trabalhar', arg: 'job' },
    coletar: { label: 'Coletar a renda' },
    colher: { label: 'Colher a horta' },
    plantar: { label: 'Plantar', arg: 'crop' },
    regar: { label: 'Regar a horta' },
    forno: { label: 'Tirar do forno' },
    comer: { label: 'Comer um prato', arg: 'dish' },
    publicar: { label: 'Publicar um post', arg: 'text' },
    mensagem: { label: 'Mandar mensagem no chat', arg: 'text' },
    curtir: { label: 'Curtir o post mais recente' }
};
const obvMachineDefaultArg = (action) => {
    if (action === 'trabalhar') return ECO?.JOBS?.[0]?.id || '';
    if (action === 'plantar') return KIN?.FARM_CROPS?.[0]?.id || '';
    if (action === 'comer') return Object.entries(economyState?.dishes || {}).find(([, n]) => n > 0)?.[0] || '';
    return '';
};
let obvMachineSeq = 0;
let obvMachineBusy = false;
let obvMachineHold = { id: '', until: 0 };   // um ciclo que não consegui gravar não se repete antes da hora
let obvMachineGoneAt = 0;
let obvMachineGen = 0;   // sobe quando as máquinas são desfeitas por fora (marca temporal, Relógio entregue): um ciclo que já estava rodando não acontece

/* Montar: o que ainda pode ser emprestado — os baús de todo mundo e o meu, menos o que as máquinas vivas já pegaram e o que o rascunho escolheu. */
function obvMachineDraft() {
    if (!obvUI.mcDraft) obvUI.mcDraft = { steps: [], everyMin: 5, name: '', owner: '', item: '' };
    return obvUI.mcDraft;
}
function obvMachinePool() {
    const taken = {};
    const count = (uid, item) => { const k = `${uid}|${item}`; taken[k] = (taken[k] || 0) + 1; };
    for (const m of obvMachinesLive()) for (const st of m.steps) count(st.from, st.item);
    for (const st of obvMachineDraft().steps) count(st.from, st.item);
    const mats = (ECO?.ALL_MATERIALS || []).filter((m) => !OBV.isUnique(m.id) && !m.unique);
    const owners = [{ uid: currentUser?.uid, name: 'Meu baú', inv: economyState?.inv || {} }, ...(obvUI.users || []).map((u) => ({ uid: u.uid, name: u.name, inv: u.doc?.inv || {} }))];
    return owners.map((o) => ({
        uid: o.uid,
        name: o.name,
        items: mats.map((m) => ({ id: m.id, name: m.name, emoji: m.emoji || '', qty: Math.floor(Number(o.inv?.[m.id]) || 0) - (taken[`${o.uid}|${m.id}`] || 0) })).filter((x) => x.qty > 0)
    })).filter((o) => o.uid && o.items.length);
}
function obvMachineArgHTML(i, st) {
    const kind = OBV_MACHINE_ACTIONS[st.action]?.arg;
    const opt = (v, label, cur) => `<option value="${escapeHtml(String(v))}"${String(v) === String(cur) ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    if (kind === 'job') return `<select class="obv-select" data-obv-mc-arg="${i}">${(ECO?.JOBS || []).map((j) => opt(j.id, `${j.emoji || ''} ${j.name}`.trim(), st.arg)).join('')}</select>`;
    if (kind === 'crop') return `<select class="obv-select" data-obv-mc-arg="${i}">${(KIN?.FARM_CROPS || []).map((c) => opt(c.id, `${c.emoji || ''} ${c.name}`.trim(), st.arg)).join('')}</select>`;
    if (kind === 'dish') {
        const dishes = Object.entries(economyState?.dishes || {}).filter(([, n]) => n > 0);
        if (!dishes.length) return '<span class="obv-pop-warn">Nenhum prato pronto na cozinha.</span>';
        return `<select class="obv-select" data-obv-mc-arg="${i}">${dishes.map(([k, n]) => { const { id, q } = parseFoodKey(k); return opt(k, `${KIN?.KITCHEN_DISH_BY_ID?.[id]?.name || id} ${starStr(q)} (×${n})`, st.arg); }).join('')}</select>`;
    }
    if (kind === 'text') return `<input type="text" class="obv-text" data-obv-mc-arg="${i}" maxlength="500" value="${escapeHtml(st.arg || '')}" placeholder="${st.action === 'publicar' ? 'O que a máquina vai postar…' : 'O que a máquina vai dizer no chat…'}">`;
    return '';
}
function obvMachineBuilderHTML() {
    const d = obvMachineDraft();
    const pool = obvMachinePool();
    const owner = pool.find((o) => o.uid === d.owner) || pool[0] || null;
    if (owner) d.owner = owner.uid;
    const item = owner?.items.find((x) => x.id === d.item) || owner?.items[0] || null;
    if (item) d.item = item.id;
    const lim = obvMachineLimits();
    const max = lim.steps;
    const live = obvMachinesLive().length;
    const esc = escapeHtml;
    const rows = d.steps.map((st, i) => `<div class="obv-pick obv-mc-step"><span>${i + 1}. ${esc(st.emoji || '')} ${esc(st.name || st.item)} <small>(de ${esc(st.fromName || 'alguém')})</small></span><select class="obv-select" data-obv-mc-action="${i}">${Object.entries(OBV_MACHINE_ACTIONS).map(([id, a]) => `<option value="${id}"${id === st.action ? ' selected' : ''}>${esc(a.label)}</option>`).join('')}</select>${obvMachineArgHTML(i, st)}<button class="chip-btn" data-obv-mc-del="${i}" aria-label="Tirar este item">✕</button></div>`).join('');
    return `<p class="obv-pop-note">Os itens não saem dos baús: cada item emprestado dá uma ação à máquina (até ${max}). Ela age em seu nome, neste aparelho, e só trabalha com o app aberto. Em 6 h ela se desfaz e os itens ficam onde estão.</p>`
        + (live ? `<p class="obv-pop-warn">Você já tem ${live} de ${lim.max} máquinas funcionando.</p>` : '')
        + '<h4 class="obv-h4">Itens emprestados</h4>'
        + (pool.length
            ? `<label class="obv-label">De quem<select class="obv-select" id="obv-mc-owner">${pool.map((o) => `<option value="${esc(o.uid)}"${o.uid === owner?.uid ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`
                + `<label class="obv-label">Item<select class="obv-select" id="obv-mc-item">${(owner?.items || []).map((x) => `<option value="${esc(x.id)}"${x.id === item?.id ? ' selected' : ''}>${esc(x.emoji || '')} ${esc(x.name)} (${x.qty} para emprestar)</option>`).join('')}</select></label>`
                + `<div class="obv-actions"><button class="chip-btn" id="obv-mc-add"${d.steps.length >= max ? ' disabled' : ''}>Adicionar ao programa</button></div>`
            : '<p class="obv-pop-warn">Não há itens para emprestar nos baús (fora os itens únicos).</p>')
        + `<h4 class="obv-h4">Programa (${d.steps.length} de ${max})</h4><div class="obv-picks obv-mc-steps">${rows || '<p class="obv-pop-note">Nenhum item ainda: escolha um baú e um item e adicione.</p>'}</div>`
        + `<label class="obv-label">Repetir a cada (minutos, no mínimo 1)<input type="number" id="obv-mc-every" class="obv-number" min="1" max="360" value="${Math.max(1, Math.floor(Number(d.everyMin) || 5))}" inputmode="numeric"></label>`
        + `<label class="obv-label">Nome da máquina (opcional)<input type="text" id="obv-mc-name" class="obv-text" maxlength="30" value="${esc(d.name || '')}" placeholder="Ex.: Colheita automática"></label>`
        + '<p class="obv-pop-note" id="obv-mc-count"></p>';
}
function obvBindMachine() {
    const d = obvMachineDraft();
    const box = $('#obv-pop-options');
    const ok = $('#obv-pop-ok');
    const count = $('#obv-mc-count');
    const lim = obvMachineLimits();
    const refresh = () => {
        if (ok) ok.disabled = d.steps.length === 0 || d.steps.length > lim.steps || obvMachinesLive().length >= lim.max;
        if (count) count.textContent = d.steps.length ? `${d.steps.length} ${d.steps.length === 1 ? 'ação programada' : 'ações programadas'}.` : '';
    };
    $('#obv-mc-owner')?.addEventListener('change', (e) => { d.owner = e.target.value; d.item = ''; void obvRenderOptions(9); });
    $('#obv-mc-item')?.addEventListener('change', (e) => { d.item = e.target.value; });
    $('#obv-mc-add')?.addEventListener('click', () => {
        const pool = obvMachinePool();
        const owner = pool.find((o) => o.uid === d.owner) || pool[0];
        const item = owner?.items.find((x) => x.id === d.item) || owner?.items[0];
        if (!item || d.steps.length >= lim.steps) { refresh(); return; }
        d.steps.push({ item: item.id, name: item.name, emoji: item.emoji, from: owner.uid, fromName: owner.uid === currentUser?.uid ? 'você' : owner.name, action: 'trabalhar', arg: obvMachineDefaultArg('trabalhar') });
        void obvRenderOptions(9);
    });
    box?.querySelectorAll('[data-obv-mc-action]').forEach((el) => el.addEventListener('change', () => {
        const st = d.steps[Number(el.dataset.obvMcAction)];
        if (!st) return;
        st.action = el.value;
        st.arg = obvMachineDefaultArg(st.action);
        void obvRenderOptions(9);
    }));
    box?.querySelectorAll('[data-obv-mc-arg]').forEach((el) => { const on = () => { const st = d.steps[Number(el.dataset.obvMcArg)]; if (st) st.arg = el.value; }; el.addEventListener('input', on); el.addEventListener('change', on); });
    box?.querySelectorAll('[data-obv-mc-del]').forEach((el) => el.addEventListener('click', () => { d.steps.splice(Number(el.dataset.obvMcDel), 1); void obvRenderOptions(9); }));
    $('#obv-mc-every')?.addEventListener('input', (e) => { d.everyMin = Math.floor(Number(e.target.value) || 0); });
    $('#obv-mc-name')?.addEventListener('input', (e) => { d.name = e.target.value; });
    refresh();
}
async function obvDoMecanismo(sel) {
    if (!obvMachineHasHour()) return { ok: false, text: 'A 9h só funciona com o Relógio ou com a 9h emprestada.' };
    if (clipIsHolder() && !obvIsHolder() && clipLevelNow(9) < 1) return { ok: false, text: 'Você não tem joia da 9h encaixada na grade para montar uma máquina.' };
    const now = Date.now();
    const lim = obvMachineLimits();
    const steps = (sel.mcSteps || []).slice(0, lim.steps).filter((st) => st && OBV_MACHINE_ACTIONS[st.action] && st.item && st.from && !OBV.isUnique(st.item));
    if (!steps.length) return { ok: false, text: 'Escolha pelo menos um item para a máquina.' };
    let cur = obvUI.machines;   // o documento como está no banco agora: outro aparelho pode ter montado uma máquina que este ainda não ouviu
    try { const snap = await getDoc(obvMachineRef()); cur = snap.exists() ? (snap.data() || {}) : null; } catch { /* sem leitura: fica o que o app já ouviu */ }
    const live = obvMachinesOf(cur).filter((m) => obvMachineLive(m, now));
    if (live.length >= lim.max) return { ok: false, text: `Você já tem ${lim.max} ${lim.max === 1 ? 'máquina funcionando' : 'máquinas funcionando'}.` };
    const taken = {};
    for (const m of live) for (const st of m.steps) { const k = `${st.from}|${st.item}`; taken[k] = (taken[k] || 0) + 1; }
    const lenders = await obvMachineLenders(steps);   // os itens continuam nos baús: confere que cada um ainda está lá
    for (const st of steps) {
        const k = `${st.from}|${st.item}`;
        taken[k] = (taken[k] || 0) + 1;
        const lender = lenders[st.from] || { name: 'alguém', inv: {} };
        if ((Math.floor(Number(lender.inv[st.item]) || 0)) < taken[k]) return { ok: false, text: `Não há ${ECO?.MATERIAL_BY_ID?.[st.item]?.name || st.item} suficiente no baú de ${lender.name} para emprestar.` };
        st.fromName = st.from === currentUser.uid ? 'você' : lender.name;
        st.name = ECO?.MATERIAL_BY_ID?.[st.item]?.name || st.name || st.item;
    }
    const everyMs = Math.max(OBV.MACHINE_MIN_EVERY_MS, (Math.floor(Number(sel.mcEveryMin)) || 5) * 60000);
    const machine = {
        id: `m${now.toString(36)}${(++obvMachineSeq).toString(36)}`,
        name: String(sel.mcName || '').trim().slice(0, 30),
        builtAt: now,
        untilMs: now + OBV.MACHINE_MS,
        everyMs,
        nextAt: now + everyMs,
        runs: 0,
        last: '',
        liked: [],
        steps: steps.map((st) => ({ item: st.item, name: st.name, from: st.from, fromName: st.fromName, action: st.action, arg: String(st.arg || '').slice(0, 500) }))
    };
    const data = { holder: currentUser.uid, holderName: currentUserProfile?.name || '', startedAt: now, untilMs: now + OBV.MACHINE_MS, machines: [...live, machine] };
    await obvSetDoc(obvMachineRef(), data);
    obvUI.machines = data;
    obvUI.mcDraft = null;
    const n = steps.length;
    return { ok: true, text: `⚙️ Máquina montada: ${n} ${n === 1 ? 'ação' : 'ações'} a cada ${Math.round(everyMs / 60000)} min, por 6 h. Os itens continuam nos baús.`, trail: { col: 'oblivion_machines', id: currentUser.uid, untilMs: data.untilMs } };
}
/* Os baús de quem emprestou, como estão agora (o meu vem da memória). */
async function obvMachineLenders(steps) {
    const out = {};
    if (currentUser) out[currentUser.uid] = { name: 'você', inv: economyState?.inv || {} };
    const uids = [...new Set((steps || []).map((st) => st.from).filter((u) => u && u !== currentUser?.uid))];
    await Promise.all(uids.map(async (uid) => {
        try {
            const s = await getDoc(doc(db, 'users', uid));
            const d = s.exists() ? (s.data() || {}) : {};
            out[uid] = { name: d.name || 'alguém', inv: d.inv && typeof d.inv === 'object' ? d.inv : {} };
        } catch { out[uid] = { name: 'alguém', inv: {} }; }
    }));
    return out;
}
/* Uma ação da máquina, em nome de quem a montou. Devolve um resumo curto. */
async function obvMachineAct(st, liked) {
    switch (st.action) {
        case 'trabalhar': {
            const job = ECO?.JOBS?.find((j) => j.id === st.arg);
            if (!job) return 'trabalho: escolha o serviço';
            if ((economyState.jobCd?.[job.id] || 0) > Date.now()) return `${job.name}: esperando o intervalo`;
            const before = economyState.gold;
            await doJob(job.id, true);
            return `${job.name}: +${fmtGold(Math.max(0, economyState.gold - before))}`;
        }
        case 'coletar': {
            if (pendingGain() <= 0) return 'renda: nada para coletar';
            const before = economyState.gold;
            await collectIncome(true);
            return `renda: +${fmtGold(Math.max(0, economyState.gold - before))}`;
        }
        case 'colher': {
            const f = farmStateOf();
            const ripe = f.plots.slice(0, f.unlocked).filter((p) => p && KIN?.FARM_CROP_BY_ID?.[p.crop] && Date.now() >= p.plantedAt + farmGrowMsNow(KIN.FARM_CROP_BY_ID[p.crop])).length;
            if (!ripe) return 'colheita: nada maduro';
            await farmHarvestAll(true);
            return `colheita: ${ripe} ${ripe === 1 ? 'canteiro' : 'canteiros'}`;
        }
        case 'plantar': {
            const crop = KIN?.FARM_CROP_BY_ID?.[st.arg];
            if (!crop) return 'plantio: escolha a cultura';
            const f = farmStateOf();
            let n = 0;
            for (let i = 0; i < f.unlocked; i++) if (!f.plots[i]) { f.plots[i] = { crop: crop.id, plantedAt: Date.now(), water: 0 }; n++; }
            if (!n) return 'plantio: sem canteiro vazio';
            await saveEconomy({ farm: f });
            return `plantio: ${n} ${n === 1 ? 'canteiro' : 'canteiros'} de ${crop.name}`;
        }
        case 'regar': {
            const f = farmStateOf();
            let can = wateringCanOf();
            let n = 0;
            for (let i = 0; i < f.unlocked; i++) {
                const p = f.plots[i];
                const crop = p ? KIN?.FARM_CROP_BY_ID?.[p.crop] : null;
                if (!crop || Date.now() >= p.plantedAt + farmGrowMsNow(crop) || (Number(p.water) || 0) >= FARM_MAX_WATER) continue;
                if (can.water <= 0) break;
                f.plots[i] = { ...p, water: (Number(p.water) || 0) + 1 };
                can = { ...can, water: can.water - 1 };
                n++;
            }
            if (!n) return wateringCanOf().water <= 0 ? 'rega: regador vazio' : 'rega: nada para regar';
            await saveEconomy({ farm: f, wateringCan: can });
            return `rega: ${n} ${n === 1 ? 'canteiro' : 'canteiros'}`;
        }
        case 'forno': {
            const n = await ovenCollect(true, true);
            return n ? `forno: ${n} ${n === 1 ? 'prato' : 'pratos'}` : 'forno: nada pronto';
        }
        case 'comer': {
            const { id, q } = parseFoodKey(st.arg);
            const dish = KIN?.KITCHEN_DISH_BY_ID?.[id];
            if (!dish) return 'cozinha: escolha o prato';
            if (dishCount(id, q) <= 0) return `${dish.name}: não tem mais`;
            await eatDish(id, q, true);
            return `comeu ${dish.name}`;
        }
        case 'publicar': {
            const text = String(st.arg || '').trim().slice(0, OBV.POST_TEXT_MAX);
            if (!text) return 'post: sem texto';
            await obvAddDoc(collection(db, 'posts'), {
                userId: currentUser.uid,
                authorName: obvImpostorAs()?.name || currentUserProfile.name || 'Usuário',
                authorAvatar: obvImpostorAs()?.avatarUrl || currentUserProfile.avatarUrl || '',
                authorCosmetics: equippedCosmeticsSummary(),
                authorCosmetic: cosWritePrimary(),
                text,
                isNsfw: false,
                mediaUrl: '',
                timestamp: serverTimestamp(),
                likes: 0,
                dislikes: 0
            });
            return 'publicou um post';
        }
        case 'mensagem': {
            const text = String(st.arg || '').trim().slice(0, 800);
            if (!text) return 'chat: sem texto';
            await sendChatMessageText(text, 'global');
            return 'mandou mensagem no chat';
        }
        case 'curtir': {
            const snap = await getDocs(query(collection(db, 'posts'), orderBy('timestamp', 'desc'), limit(20)));
            const p = snap.docs.find((d) => { const x = d.data() || {}; return x.userId && x.userId !== currentUser.uid && !liked.includes(d.id); });
            if (!p) return 'curtida: nada novo no feed';
            await obvUpdateDoc(p.ref, { likes: increment(1) });
            liked.push(p.id);
            return `curtiu o post de ${(p.data() || {}).authorName || 'alguém'}`;
        }
        default: return 'ação desconhecida';
    }
}
/* Um ciclo: cada passo usa um item emprestado (que continua no baú) e faz a sua ação. */
async function obvMachineRun(m, live, now, gen = obvMachineGen) {
    const lenders = await obvMachineLenders(m.steps);
    const used = {};
    const out = [];
    const liked = Array.isArray(m.liked) ? m.liked.slice(-30) : [];
    for (const st of m.steps) {
        if (gen !== obvMachineGen) return;   // as máquinas se desfizeram enquanto o ciclo rodava: ele não acontece
        const k = `${st.from}|${st.item}`;
        used[k] = (used[k] || 0) + 1;
        const inv = lenders[st.from]?.inv || {};
        if ((Math.floor(Number(inv[st.item]) || 0)) < used[k]) { out.push(`${st.name || st.item}: o item não está mais no baú`); continue; }
        try { out.push(await obvMachineAct(st, liked)); }
        catch (err) { out.push(`${OBV_MACHINE_ACTIONS[st.action]?.label || st.action}: falhou (${obvCut(err?.message || 'erro', 60)})`); }
    }
    if (gen !== obvMachineGen) return;
    const everyMs = obvMachineEveryMs(m);
    const next = { ...m, runs: (Number(m.runs) || 0) + 1, nextAt: now + everyMs, last: out.join(' · ').slice(0, 300), liked };
    const list = live.map((x) => (x.id === m.id ? next : x));
    obvMachineHold = { id: m.id, until: now + everyMs };
    obvUI.machines = { ...(obvUI.machines || {}), machines: list };
    try { await obvUpdateDoc(obvMachineRef(), { machines: list }); }   // update, não set: um documento apagado por fora não renasce
    catch (err) {
        if (/permission|insufficient|not-found|no document/i.test(`${err?.code || ''} ${err?.message || ''}`)) {   // a 9h acabou, o documento venceu ou não existe mais: a máquina para
            obvMachineHold = { id: '', until: 0 };
            console.warn('Relógio: a máquina parou', err?.message);
            await obvMachineDissolve(false, 0);
            return;
        }
        console.warn('Relógio: não consegui gravar o ciclo da máquina', err?.message);
    }
    showToast(`⚙️ ${m.name ? `${m.name}: ` : ''}ciclo ${next.runs} — ${next.last || 'nada a fazer'}`, 'info', 4500);
    if (obvAppOpen()) renderOblivionPanels();
}
/* As máquinas se desfazem: o documento some e os itens ficam nos baús. */
async function obvMachineDissolve(ended, now = Date.now()) {
    if (now < obvMachineGoneAt) return;
    try { await obvDeleteDoc(obvMachineRef()); }
    catch (err) { obvMachineGoneAt = now + 30000; console.warn('Relógio: não consegui desmontar as máquinas', err?.message); return; }
    obvUI.machines = null;
    showToast(ended ? '⚙️ As máquinas se desfizeram. Os itens continuam nos baús.' : '⚙️ Sem a 9h, as máquinas se desfizeram.', 'info', 5000);
    if (obvAppOpen()) renderOblivionPanels();
}
/* Uma vez por segundo, com o app aberto: a máquina que chegou a hora trabalha. */
async function obvMachineTick() {
    if (obvMachineBusy || !currentUser || !economyState || obvIsFrozen()) return;
    const d = obvUI.machines;
    if (!d) return;
    const now = Date.now();
    const gen = obvMachineGen;
    const all = obvMachinesOf(d);
    const live = all.filter((m) => obvMachineLive(m, now));
    if (!live.length || !obvMachineHasHour()) { await obvMachineDissolve(!live.length, now); return; }
    if (live.length !== all.length && now >= obvMachineGoneAt) {   // tira do documento as que já acabaram
        obvMachineGoneAt = now + 30000;
        try { await obvUpdateDoc(obvMachineRef(), { machines: live }); obvUI.machines = { ...d, machines: live }; }
        catch (err) { if (/not-found|no document/i.test(`${err?.code || ''} ${err?.message || ''}`)) obvUI.machines = null; else console.warn('Relógio: não consegui limpar as máquinas', err?.message); }
        return;
    }
    const due = live.filter((m) => obvMs(m.nextAt) <= now && !(obvMachineHold.id === m.id && now < obvMachineHold.until)).sort((a, b) => obvMs(a.nextAt) - obvMs(b.nextAt))[0];
    if (!due) return;
    obvMachineBusy = true;
    try { await obvMachineRun(due, live, now, gen); }
    catch (err) { console.warn('Relógio: a máquina falhou', err?.message); }
    finally { obvMachineBusy = false; }
}
function obvMachinePanelTick() {
    const now = Date.now();
    const list = obvMachinesOf();
    for (const el of $$('[data-obv-mc-next]')) { const m = list.find((x) => x.id === el.dataset.obvMcNext); if (m) el.textContent = obvFmtClock(obvMs(m.nextAt) - now); }
    for (const el of $$('[data-obv-mc-left]')) { const m = list.find((x) => x.id === el.dataset.obvMcLeft); if (m) el.textContent = obvFmtClock(obvMs(m.untilMs) - now); }
}

/* ---------- 3h: Repassar (marca) e 10h: Réplica ---------- */
const obvMarkRef = (uid) => doc(db, 'oblivion_marks', uid);
const obvReplicaRef = (uid) => doc(db, 'oblivion_replica', uid);
const obvReplicaLive = (r, now = Date.now()) => !!r && obvMs(r.untilMs) > now;
/* A energia de uma marca emprestada, no formato do estado do Relógio. */
function obvMarkState(m, now = Date.now()) {
    return { ...OBV.freshState(m.target, m.targetName || '', now), energy: Math.max(0, Math.min(OBV.ENERGY_MAX, Math.floor(Number(m.energy) || 0))), energyAt: Number(m.energyAt) || now };
}
async function obvMarkSave(m, s) {
    try { await obvUpdateDoc(obvMarkRef(m.target), { energy: s.energy, energyAt: s.energyAt }); }
    catch (err) { console.warn('Relógio: não consegui salvar a energia da marca', err?.message); }
}
async function obvDoRepassar(sel) {
    const target = sel.userUid || '';
    const hour = Math.floor(Number(sel.hour) || 0);
    const t = (obvUI.users || []).find((u) => u.uid === target);
    if (!t) return { ok: false, text: 'Escolha a pessoa.' };
    if (!OBV.isLendable(hour) || !OBV_HANDLERS[hour]) return { ok: false, text: 'Escolha uma hora que possa ser repassada.' };
    if ((obvUI.marks || []).some((m) => m.target === target)) return { ok: false, text: `Já existe uma marca em ${t.name}. Desfaça antes de pôr outra.` };
    if (await obvReplicaAnnul(target, 3)) return { ok: false, text: obvAnnulText(3) };
    const now = Date.now();
    const data = { target, targetName: t.name, holder: currentUser.uid, holderName: currentUserProfile?.name || '', hour, energy: OBV.ENERGY_MAX, energyAt: now, createdAt: serverTimestamp() };
    await obvSetDoc(obvMarkRef(target), data);
    return { ok: true, text: `🤝 ${t.name} recebeu a ${hour}h (${OBV.MECHANISM_BY_HOUR[hour].name}), com ${OBV.ENERGY_MAX} de energia própria.`, trail: { col: 'oblivion_marks', id: target, untilMs: null } };
}
async function obvMarkEnd(target) {
    if (!obvIsHolder() || !(obvUI.marks || []).some((m) => m.target === target)) return;
    const ok = await gvConfirm({ emoji: '🤝', title: 'Desfazer a marca?', message: 'A pessoa perde a hora emprestada e a energia que sobrou nela.', okLabel: 'Desfazer' });
    if (!ok) return;
    try {
        try { await obvDeleteDoc(obvReplicaRef(target)); } catch { /* sem Réplica emprestada */ }   // a Réplica de quem usou a 10h emprestada
        try { await obvDeleteDoc(obvMachineRef(target)); } catch { /* sem máquinas */ }   // as máquinas de quem usou a 9h emprestada
        await obvDeleteDoc(obvMarkRef(target)); showToast('🤝 Marca desfeita.', 'info');
    }
    catch (err) { showToast(err?.message || 'Não consegui desfazer.', 'error'); }
}
/* O enigma de quem olha: a marca quebra se a resposta for o último item do baú. */
async function obvMarkSection(target, box) {
    if (!OBV || !box || !currentUser || target === currentUser.uid) return;
    let mark = null;
    try { const s = await getDoc(obvMarkRef(target)); mark = s.exists() ? (s.data() || {}) : null; } catch { return; }
    if (!mark || obvUI.openEyes !== target) return;
    const mech = OBV.MECHANISM_BY_HOUR[mark.hour];
    const head = `<div class="obv-mark-box"><h3 class="eco-h3">🧩 Marca do Relógio</h3><p class="obv-line">Esta pessoa recebeu a ${mark.hour}h (${escapeHtml(mech?.name || '')}) de alguém com o Relógio de Bolso.</p>`;
    if (mark.holder === currentUser.uid) { box.insertAdjacentHTML('beforeend', `${head}<p class="obv-line">A marca é sua: para tirá-la, use <b>Desfazer</b> no painel do Relógio.</p></div>`); return; }
    if (obvUI.myMark) { box.insertAdjacentHTML('beforeend', `${head}<p class="obv-line">Você também tem uma marca: só quem não tem marca pode quebrá-la.</p></div>`); return; }
    const opts = (ECO?.ALL_MATERIALS || []).map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`).join('');
    box.insertAdjacentHTML('beforeend', `${head}<p class="obv-line">Para quebrá-la, responda: <b>qual é o último item do baú dela?</b> (o da última linha da lista do baú, acima)</p><div class="obv-actions"><select class="obv-select" id="obv-break-answer"><option value="">Escolha…</option>${opts}</select><button class="chip-btn accent" data-obv-mark-break="${escapeHtml(target)}">Quebrar a marca</button></div></div>`);
}
async function obvMarkBreak(target) {
    const answer = $('#obv-break-answer')?.value || '';
    if (!answer || !target) return;
    try {
        const [mSnap, uSnap] = await Promise.all([getDoc(obvMarkRef(target)), getDoc(doc(db, 'users', target))]);
        if (!mSnap.exists()) { showToast('A marca já não existe.', 'info'); return; }
        const raw = uSnap.exists() ? uSnap.data()?.inv : null;
        const inv = raw && typeof raw === 'object' ? raw : {};
        const last = (ECO?.ALL_MATERIALS || []).filter((m) => (inv[m.id] || 0) > 0).pop();
        if (!last || last.id !== answer) { showToast('Resposta errada — a marca continua.', 'warn'); return; }
        await obvDeleteDoc(obvMarkRef(target));
        try { await obvDeleteDoc(obvReplicaRef(target)); } catch { /* sem Réplica emprestada */ }
        showToast('🧩 Marca quebrada! O poder emprestado acabou.', 'success', 5000);
        $('#obv-eyes-body')?.querySelectorAll('.obv-mark-box').forEach((el) => el.remove());
    } catch (err) { showToast(err?.message || 'Não consegui quebrar a marca.', 'error'); }
}
/* 10h: quem vai usar um poder contra alguém confere antes se essa pessoa está
   com a Réplica valendo. Se estiver, o poder é anulado e fica uma cópia com ela. */
const obvAnnulText = (hour) => `🛡️ A Réplica anulou a ${hour}h. O poder não aconteceu — e ficou guardado, para um uso grátis, com quem se protegeu.`;
async function obvReplicaAnnul(targetUid, hour) {
    if (!targetUid || targetUid === currentUser?.uid) return false;
    try {
        const s = await getDoc(obvReplicaRef(targetUid));
        if (!s.exists()) return false;
        const r = s.data() || {};
        if (!obvReplicaLive(r)) return false;
        await obvUpdateDoc(obvReplicaRef(targetUid), { copy: { hour, from: currentUser.uid, fromName: currentUserProfile?.name || '', at: serverTimestamp() } });
        return true;
    } catch (err) { console.warn('Relógio: réplica indisponível', err?.message); return false; }
}
async function obvDoReplica(sel, s, source = 'holder') {
    if (obvReplicaLive(obvUI.replica)) return { ok: false, text: 'A Réplica já está valendo.' };
    const now = Date.now();
    const replicaMs = clipFx('replicaMs') || OBV.REPLICA_MS;   // a Presilha: 30 min, 1 h ou 2 h, conforme as joias encaixadas
    const ref = obvReplicaRef(currentUser.uid);
    const base = { holder: currentUser.uid, holderName: currentUserProfile?.name || '', untilMs: now + replicaMs, viaMark: source === 'mark' };
    const snap = await getDoc(ref);   // a cópia guardada (se houver) fica; só a validade é renovada
    if (snap.exists()) await obvUpdateDoc(ref, base); else await obvSetDoc(ref, { ...base, copy: null });
    obvUI.replica = { ...(snap.exists() ? (snap.data() || {}) : { copy: null }), ...base };
    return { ok: true, text: `🛡️ Réplica: por ${Math.round(replicaMs / 60000)} min, o último poder usado contra você é anulado e fica guardado para um uso grátis.`, trail: { col: 'oblivion_replica', id: currentUser.uid, untilMs: base.untilMs } };
}
/* ---------- 4h: Chantagem ---------- */
/* A pessoa lê o ultimato (preço e prazo) sem nunca ver quem mandou: quem
   mandou fica em oblivion_blackmail_keys, que só o próprio lê. O gold pago
   fica em custódia (escrow) no ultimato até o app de quem mandou abrir. */
const obvBlackmailRef = (uid) => doc(db, 'oblivion_blackmail', uid);
const obvBlackmailKeyRef = (uid) => doc(db, 'oblivion_blackmail_keys', uid);
const obvBlackmailOpen = (b, now = Date.now()) => !!b && b.status === 'open' && obvMs(b.untilMs) > now;
const obvBlackmailDue = (b, now = Date.now()) => !!b && obvMs(b.untilMs) <= now && (b.status === 'open' || (b.status === 'publishing' && obvMs(b.claimAt) < now - 120000));
async function obvDoChantagem(sel) {
    const target = sel.userUid || '';
    const t = (obvUI.users || []).find((u) => u.uid === target);
    if (!t) return { ok: false, text: 'Escolha a pessoa.' };
    const plan = OBV.planChantagem(sel.price, sel.minutes, Date.now(), clipFx('chantMaxMs') || OBV.CHANT_MAX_MS);   // a Presilha: prazo máximo de 6 h, 12 h ou 24 h
    if (!plan.ok) return plan;
    if ((obvUI.blackmails || []).some((b) => b.target === target && b.status !== 'paid')) return { ok: false, text: `Já existe um ultimato para ${t.name}.` };
    if (await obvReplicaAnnul(target, 4)) return { ok: false, text: obvAnnulText(4) };
    const exists = `Já existe um ultimato para ${t.name}.`;
    const busy = 'O ultimato anterior ainda está sendo recebido. Tente de novo em instantes.';
    /* O que já existe para essa pessoa? Só consigo ler se fui eu quem mandou ou se tenho o Relógio. */
    const cur = await getDoc(obvBlackmailRef(target)).then((s) => (s.exists() ? (s.data() || {}) : null), () => null);
    if (cur && cur.status !== 'paid') return { ok: false, text: exists };
    if (cur && (Number(cur.escrow) || 0) > 0) return { ok: false, text: busy };   // o gold pago ainda está guardado para quem mandou
    const key = { holder: currentUser.uid, holderName: currentUserProfile?.name || '', target, targetName: t.name };
    try { await obvSetDoc(obvBlackmailKeyRef(target), key); }
    catch (err) {   // a chave é de outro envio e não consegui ler o ultimato (4h emprestada)
        const s = await getDoc(obvBlackmailRef(target)).catch(() => null);
        const other = s?.exists() ? (s.data() || {}) : null;
        if (other) return { ok: false, text: other.status === 'paid' ? busy : exists };
        try { await obvDeleteDoc(obvBlackmailKeyRef(target)); }   // chave esquecida
        catch { return { ok: false, text: exists }; }
        await obvSetDoc(obvBlackmailKeyRef(target), key);
    }
    try {
        await obvSetDoc(obvBlackmailRef(target), { target, price: plan.price, untilMs: plan.untilMs, status: 'open', createdAt: serverTimestamp() });
    } catch (err) {
        if (!cur) { try { await obvDeleteDoc(obvBlackmailKeyRef(target)); } catch { /* segue */ } }   // não existed nada: desfaz a chave também
        throw err;
    }
    return { ok: true, text: `🕵️ Ultimato enviado a ${t.name}: ${fmtGold(plan.price)} até ${obvFmtTime(plan.untilMs)}. Se não pagar, tudo dela será publicado no feed.`, trail: { col: 'oblivion_blackmail', id: target, untilMs: plan.untilMs } };
}
/* A pessoa paga: o gold sai na hora e fica guardado; ela não descobre quem mandou. */
async function obvBlackmailPay() {
    const bm = obvUI.myBlackmail;
    if (!obvBlackmailOpen(bm)) { showToast('Esse ultimato já acabou.', 'info'); return; }
    try {
        const price = await obvRunTransaction(db, async (tx) => {
            const [bSnap, mSnap] = await Promise.all([tx.get(obvBlackmailRef(bm.target)), tx.get(ecoUserRef())]);
            if (!bSnap.exists()) throw new Error('O ultimato não existe mais.');
            const b = bSnap.data() || {};
            if (!obvBlackmailOpen(b)) throw new Error('O prazo já passou.');
            const mine = mSnap.data() || {};
            if ((Number(mine.gold) || 0) < b.price) throw new Error('Você não tem gold suficiente.');
            tx.update(ecoUserRef(), { gold: (Number(mine.gold) || 0) - b.price });
            tx.update(obvBlackmailRef(bm.target), { status: 'paid', escrow: b.price, paidAt: serverTimestamp() });
            return b.price;
        });
        await reloadEconomyFromServer();
        showToast(`💸 Pago: ${fmtGold(price)}. O ultimato acabou — ninguém vai publicar nada.`, 'success', 6000);
    } catch (err) { showToast(err?.message || 'Não consegui pagar.', 'error'); }
}
/* Quem mandou recebe o gold que estava guardado. */
async function obvBlackmailCollect(target) {
    const got = await obvRunTransaction(db, async (tx) => {
        const [bSnap, mSnap] = await Promise.all([tx.get(obvBlackmailRef(target)), tx.get(ecoUserRef())]);
        if (!bSnap.exists()) return 0;
        const b = bSnap.data() || {};
        const escrow = Math.floor(Number(b.escrow) || 0);
        if (b.status !== 'paid' || escrow <= 0) return 0;
        tx.update(ecoUserRef(), { gold: (Number((mSnap.data() || {}).gold) || 0) + escrow });
        tx.update(obvBlackmailRef(target), { escrow: 0 });
        return escrow;
    });
    if (got > 0) { await reloadEconomyFromServer(); showToast(`💰 Recebido: ${fmtGold(got)} — ultimato pago.`, 'success', 6000); }
    return got;
}
async function obvBlackmailEnd(target) {
    const b = (obvUI.blackmails || []).find((x) => x.target === target);
    if (!obvBlackmailOpen(b)) { showToast('O prazo já passou: não dá mais para cancelar.', 'info'); return; }
    const ok = await gvConfirm({ emoji: '🕵️', title: 'Cancelar o ultimato?', message: `${b.targetName || 'A pessoa'} não vai mais receber a cobrança nem o vazamento.`, okLabel: 'Cancelar ultimato' });
    if (!ok) return;
    try {
        await obvDeleteDoc(obvBlackmailRef(target));
        try { await obvDeleteDoc(obvBlackmailKeyRef(target)); } catch { /* segue */ }
        showToast('🕵️ Ultimato cancelado.', 'info');
    } catch (err) { showToast(err?.message || 'Não consegui cancelar.', 'error'); }
}
/* Lê tudo da pessoa: gold, baú, posts, extrato e mensagens (inclusive as privadas). */
async function obvLeakParts(target) {
    const none = { docs: [] };
    const [uSnap, postsSnap, ledgerSnap, globalSnap, groupSnap, dms] = await Promise.all([
        getDoc(doc(db, 'users', target)),
        obvLatestByUser('posts', target, 10),
        getDocs(query(collection(db, `users/${target}/ledger`), orderBy('at', 'desc'), limit(10))).catch(() => none),
        obvLatestByUser('chats_global', target, 10),
        obvLatestByUser('chats_groups', target, 10),
        obvLeakDms(target)
    ]);
    const line = (d, where) => { const x = d.data() || {}; let txt = ''; try { txt = decrypt(x.text || ''); } catch { txt = ''; } return { where, text: obvCut(txt, 120) }; };
    const u = uSnap.exists() ? (uSnap.data() || {}) : {};
    const inv = u.inv && typeof u.inv === 'object' ? u.inv : {};
    return {
        gold: Number(u.gold) || 0,
        chest: ECO ? ECO.ALL_MATERIALS.filter((m) => (inv[m.id] || 0) > 0).map((m) => `${m.name} ×${inv[m.id]}`) : Object.keys(inv).filter((id) => inv[id] > 0).map((id) => `${id} ×${inv[id]}`),
        posts: postsSnap.map((d) => obvCut((d.data() || {}).text, 120)),
        ledger: ledgerSnap.docs.map((d) => { const l = d.data() || {}; return { label: String(l.label || l.type || 'movimento'), delta: Number(l.delta) || 0 }; }),
        msgs: [...dms.map((d) => line(d, 'privada')), ...globalSnap.map((d) => line(d, 'global')), ...groupSnap.map((d) => line(d, 'grupo'))].slice(0, 20)   // as privadas vêm primeiro
    };
}
/* O prazo passou sem pagamento: publica tudo no feed, em nome do Relógio de Bolso.
   Quem manda é o app de quem enviou o ultimato; se ele travar no meio, o
   ultimato fica 'publishing' e outro aparelho refaz depois de 2 min. */
async function obvBlackmailPublish(target, targetName) {
    const ref = obvBlackmailRef(target);
    const b = await obvRunTransaction(db, async (tx) => {
        const s = await tx.get(ref);
        if (!s.exists()) return null;
        const cur = s.data() || {};
        if (!obvBlackmailDue(cur)) return null;
        tx.update(ref, { status: 'publishing', claimAt: Date.now() });
        return cur;
    });
    if (!b) return false;
    const name = targetName || (obvUI.users || []).find((u) => u.uid === target)?.name || 'alguém';
    const texts = OBV.leakTexts(name, await obvLeakParts(target));
    for (const text of texts) {
        await obvAddDoc(collection(db, 'posts'), { userId: OBV.LEAK_FEED_UID, authorName: OBV.LEAK_FEED_NAME, authorAvatar: '', text, timestamp: serverTimestamp(), likes: 0, dislikes: 0, leakOf: target });
    }
    await obvDeleteDoc(ref);
    try { await obvDeleteDoc(obvBlackmailKeyRef(target)); } catch { /* segue */ }
    showToast(`🔓 ${name} não pagou: o vazamento foi publicado no feed.`, 'error', 9000);
    return true;
}
/* 5h × 4h: o prazo do ultimato congela enquanto a pessoa está congelada pela
   Pausa. Quem mandou empurra o prazo pelo tempo de pausa que ela perdeu (uma
   vez por pausa); as regras conferem que é só isso. */
let obvFreezeChain = Promise.resolve();   // uma tentativa de cada vez: duas ao mesmo tempo empurrariam o prazo duas vezes
function obvBlackmailFreeze(p) {
    const run = obvFreezeChain.then(() => obvBlackmailFreezeNow(p), () => obvBlackmailFreezeNow(p));
    obvFreezeChain = run.catch(() => {});
    return run;
}
async function obvBlackmailFreezeNow(p) {
    if (!p || !currentUser || !(obvUI.blackmails || []).length) return;
    const startedAt = obvMs(p.startedAt), untilMs = obvMs(p.untilMs);
    if (!(untilMs > startedAt)) return;
    for (const b of obvUI.blackmails.slice()) {
        if (b.status !== 'open' || b.pauseAt === startedAt || p.holder === b.target) continue;
        try {
            const snap = await getDoc(obvBlackmailRef(b.target));   // vale o que está no banco (outro aparelho pode ter mudado)
            if (!snap.exists()) continue;
            const cur = snap.data() || {};
            if (cur.status !== 'open' || cur.pauseAt === startedAt) continue;
            const createdAt = obvMs(cur.createdAt);
            if (createdAt >= untilMs) continue;   // só os que já existiam quando a pausa acabou
            const shift = untilMs - Math.max(startedAt, createdAt);
            if (!(shift > 0)) continue;
            await obvUpdateDoc(obvBlackmailRef(b.target), { untilMs: obvMs(cur.untilMs) + shift, pauseAt: startedAt });
        } catch (err) { console.warn('Relógio: não consegui congelar o prazo do ultimato', err?.message); }
    }
}
/* Ao chegar um ultimato (ou ao abrir o app): a última pausa pode ter congelado um prazo que eu não vi. */
async function obvLastPauseFreeze() {
    let p = obvUI.pause;
    if (!p) { try { const snap = await getDoc(obvPauseRef()); p = snap.exists() ? (snap.data() || {}) : null; } catch { return; } }
    await obvBlackmailFreeze(p);
}
async function obvBlackmailSweep() {
    const now = Date.now();
    if (!OBV || !currentUser || obvUI.leaking || now - (obvUI.sweptAt || 0) < 5000) return;
    obvUI.sweptAt = now;
    const pz = obvUI.pause;
    if (pz && pz.holder === currentUser.uid && obvPauseLive(pz, now)) await obvBlackmailFreeze(pz);   // a pausa é minha: quem recebeu ultimato meu perde esse tempo
    for (const b of (obvUI.blackmails || []).slice()) {
        if (!obvBlackmailDue(b) || (obvUI.leakRetryAt[b.target] || 0) > now) continue;
        obvUI.leaking = true;
        try { await obvBlackmailPublish(b.target, b.targetName); }
        catch (err) { obvUI.leakRetryAt[b.target] = now + 60000; console.warn('Relógio: não consegui publicar o vazamento', err?.message); }
        finally { obvUI.leaking = false; }
    }
}
/* Um ultimato que EU mandei mudou (ou sumiu). */
function obvOnBlackmail(b) {
    const i = obvUI.blackmails.findIndex((x) => x.target === b.target);
    const before = i >= 0 ? obvUI.blackmails[i] : null;
    if (i >= 0) obvUI.blackmails[i] = b; else obvUI.blackmails.push(b);
    if (b.status === 'paid' && before?.status !== 'paid') showToast(`💰 ${b.targetName || 'A pessoa'} pagou o ultimato: ${fmtGold(b.price)}.`, 'success', 7000);
    if (b.status === 'open' && !b.pauseAt) void obvLastPauseFreeze();   // a última pausa pode ter congelado esse prazo
    if (obvAppOpen()) renderOblivionPanels();
    obvRenderInbox();
    if (b.status === 'paid' && (Number(b.escrow) || 0) > 0) void obvBlackmailCollect(b.target).catch((err) => console.warn('Relógio: não consegui receber o gold do ultimato', err?.message));
    else void obvBlackmailSweep();
}
const obvBmUnsubs = new Map();   // alvo → quem escuta o ultimato que eu mandei
function obvOnBlackmailKeys(s, quiet) {
    const keys = new Map(s.docs.map((d) => [d.id, d.data() || {}]));
    for (const [target, unsub] of [...obvBmUnsubs]) {
        if (keys.has(target)) continue;
        try { unsub(); } catch { /* segue */ }
        obvBmUnsubs.delete(target);
        obvUI.blackmails = obvUI.blackmails.filter((b) => b.target !== target);
    }
    for (const [target, k] of keys) {
        if (obvBmUnsubs.has(target)) continue;
        try {
            obvBmUnsubs.set(target, onSnapshot(obvBlackmailRef(target), (bs) => {
                if (!bs.exists()) { obvUI.blackmails = obvUI.blackmails.filter((b) => b.target !== target); if (obvAppOpen()) renderOblivionPanels(); obvRenderInbox(); return; }
                obvOnBlackmail({ ...(bs.data() || {}), target, targetName: k.targetName || '' });
            }, quiet('ultimatos')));
        } catch (err) { quiet('ultimatos')(err); }
    }
    if (obvAppOpen()) renderOblivionPanels();
    obvRenderInbox();
}

/* ---------- 1h: Impostor (marca temporal) ---------- */
/* Uma marca por vez (oblivion_impostor/current; a chave de quem a abriu fica
   em oblivion_impostor_keys/current). Enquanto ela está aberta, o app inteiro
   anota o que muda; ao consumir, o portador devolve tudo ao que era. */
const obvImpostorRef = () => doc(db, 'oblivion_impostor', 'current');
const obvImpostorKeyRef = () => doc(db, 'oblivion_impostor_keys', 'current');
const obvImpostorLive = () => (obvUI.impostor && obvUI.impostor.status === 'open' ? obvUI.impostor : null);
const obvImpostorMine = () => (obvUI.impostor && obvUI.impostorKey && currentUser && obvUI.impostorKey.id === obvUI.impostor.id && obvUI.impostorKey.holder === currentUser.uid ? obvUI.impostor : null);
const obvMarkIsOpen = () => { const m = obvImpostorLive(); return !!m && !!obvImpostorMine(); };
/* De quem a pessoa está se passando: a marcada escolhe no cartão dela (a escolha fica na marca);
   quem abriu a marca também escolhe, no cartão dele (a escolha fica no estado do Relógio, na conta dele). */
const obvHolderAs = () => { const m = obvImpostorMine(); const h = oblivionNow()?.asHolder; return m && m.status === 'open' && h && h.markId === m.id && h.uid && h.name ? h : null; };
const obvImpostorAs = () => { const m = obvImpostorLive(); if (!m || !currentUser) return null; return m.target === currentUser.uid ? (m.as || null) : obvHolderAs(); };   // de quem a pessoa está se passando
async function obvDoImpostor(sel) {
    const target = sel.userUid || '';
    const t = (obvUI.users || []).find((u) => u.uid === target);
    if (!t) return { ok: false, text: 'Escolha a pessoa.' };
    try { if ((await getDoc(obvImpostorRef())).exists()) return { ok: false, text: 'Já existe uma marca temporal aberta. Consuma a que está aberta antes de abrir outra.' }; }
    catch { /* segue: quem decide é a regra */ }
    if (await obvReplicaAnnul(target, 1)) return { ok: false, text: obvAnnulText(1) };
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const openedAt = Date.now();
    try {
        try { await deleteDoc(obvImpostorKeyRef()); } catch { /* sem chave de uma marca que não chegou a abrir */ }
        await setDoc(obvImpostorKeyRef(), { id, holder: currentUser.uid });
        try { await setDoc(obvImpostorRef(), { id, target, targetName: t.name, openedAt, status: 'open', as: null }); }
        catch (err) { try { await deleteDoc(obvImpostorKeyRef()); } catch { /* fica para a próxima */ } throw err; }
    } catch (err) { return { ok: false, text: err?.message || 'Não consegui abrir a marca temporal.' }; }
    obvUI.impostor = { id, target, targetName: t.name, openedAt, status: 'open', as: null };   // o diário já vale: o que o portador mudar a partir daqui é anotado
    obvUI.impostorSeen = new Set();
    return { ok: true, text: `⏱️ Marca temporal aberta em ${t.name}. Tudo o que mudar até você consumir a marca volta ao que era. Até lá, você também pode se passar por outra pessoa.`, trail: { col: 'oblivion_impostor', id: 'current', untilMs: null } };
}
/* A pessoa marcada escolhe de quem se passar (nome e foto) enquanto a marca existe. */
async function obvImpostorSetAs(uid) {
    const m = obvImpostorLive();
    if (!m || !currentUser || m.target !== currentUser.uid) return;
    let as = null;
    if (uid) {
        const t = (await oblivionLoadUsers()).find((u) => u.uid === uid);
        if (!t) return;
        as = { uid: t.uid, name: String(t.name || 'Usuário').slice(0, 60), avatarUrl: String(t.doc?.avatarUrl || '').slice(0, 300) };
    }
    try { await updateDoc(obvImpostorRef(), { as }); }
    catch (err) { showToast(err?.message || 'Não consegui trocar.', 'error'); }
}
/* Quem abriu a marca também escolhe de quem se passar enquanto ela está aberta. A escolha fica no
   estado do Relógio (na própria conta), então não depende das regras do banco. */
async function obvImpostorSetAsHolder(uid) {
    const m = obvImpostorMine();
    const s = oblivionNow();
    if (!m || m.status !== 'open' || !s || !currentUser) return;
    let as = null;
    if (uid) {
        const t = (await oblivionLoadUsers()).find((u) => u.uid === uid);
        if (!t) return;
        as = { markId: m.id, uid: t.uid, name: String(t.name || 'Usuário').slice(0, 60), avatarUrl: String(t.doc?.avatarUrl || '').slice(0, 300) };
    }
    s.asHolder = as;
    await oblivionSave(s);
}
/* O diário da marca: cada documento que mudou, com o estado em que estava. */
const OBV_IMPOSTOR_COLLS = ['users', 'posts', 'loans', 'jobs', 'gifts', 'market', 'chats_global', 'chats_groups', 'dms', 'cards', 'arena_matches', 'inbox',
    'oblivion_eyes', 'oblivion_channels', 'oblivion_channel_keys', 'oblivion_pause', 'oblivion_marks', 'oblivion_replica', 'oblivion_blackmail', 'oblivion_blackmail_keys', 'oblivion_illusion', 'oblivion_illusion_private', 'oblivion_machines'];
const OBV_IMPOSTOR_SUBS = { users: ['ledger'], posts: ['comments'], oblivion_channels: ['messages'] };
/* As salas de conversa com anotações: cada uma tem um marcador em current/dm/{sala}. */
/* A lista do diário. Com strict (a volta no tempo), se uma leitura falhar a lista não vale: é melhor
   tentar de novo do que apagar o diário com documentos de fora. Sem strict (cancelar a marca), o que
   não der para ler fica de fora. */
async function obvImpostorRooms(strict = true) {
    try { return (await getDocs(collection(db, 'oblivion_impostor_log', 'current', 'dm'))).docs.map((d) => d.id); }
    catch (err) { if (strict) throw err; console.warn('Relógio: diário das conversas indisponível', err?.message); return []; }
}
async function obvImpostorEntries(strict = true) {   // { segs: caminho do documento, log: caminho da anotação, before, markId }
    const out = [];
    for (const coll of OBV_IMPOSTOR_COLLS) {
        let snap;
        try { snap = await getDocs(collection(db, 'oblivion_impostor_log', 'current', coll)); }
        catch (err) { if (strict) throw err; console.warn('Relógio: diário indisponível', coll, err?.message); continue; }
        for (const d of snap.docs) {
            out.push({ segs: [coll, d.id], log: [coll, d.id], before: d.data()?.before ?? null, markId: d.data()?.markId || '' });
            for (const sub of OBV_IMPOSTOR_SUBS[coll] || []) {
                let subSnap;
                try { subSnap = await getDocs(collection(db, 'oblivion_impostor_log', 'current', coll, d.id, sub)); }
                catch (err) { if (strict) throw err; console.warn('Relógio: diário indisponível', `${coll}/${d.id}/${sub}`, err?.message); continue; }
                for (const x of subSnap.docs) out.push({ segs: [coll, d.id, sub, x.id], log: [coll, d.id, sub, x.id], before: x.data()?.before ?? null, markId: x.data()?.markId || '' });
            }
        }
    }
    const rooms = await obvImpostorRooms(strict);
    for (const room of rooms) {   // mensagens de conversa: current/dm/{sala}/messages/{id}
        let snap;
        try { snap = await getDocs(collection(db, 'oblivion_impostor_log', 'current', 'dm', room, 'messages')); }
        catch (err) { if (strict) throw err; console.warn('Relógio: diário indisponível', room, err?.message); continue; }
        for (const x of snap.docs) out.push({ segs: [room, x.id], log: ['dm', room, 'messages', x.id], before: x.data()?.before ?? null, markId: x.data()?.markId || '' });
    }
    return out;
}
/* Compara dois estados de um documento (a ordem das chaves não importa). */
const obvStable = (v) => {
    if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
    if (Array.isArray(v)) return `[${v.map(obvStable).join(',')}]`;
    if (typeof v.toMillis === 'function') return `T${v.toMillis()}`;
    if (typeof v.path === 'string' && typeof v.id === 'string') return `R${v.path}`;
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${obvStable(v[k])}`).join(',')}}`;
};
/* Devolve um documento ao que era. Diz se precisou mexer nele. */
async function obvImpostorRestore(e, holder) {
    const ref = doc(db, ...e.segs);
    let cur = null, read = true;
    try { cur = (await getDoc(ref)).data() || null; } catch { read = false; }   // sem leitura: devolve assim mesmo
    if (e.before == null) {   // criado durante a marca
        if (read && cur === null) return false;   // já não existe: nada a fazer
        await deleteDoc(ref);
        return true;
    }
    if (e.segs.length === 2 && e.segs[0] === 'users' && e.segs[1] === holder) {
        const keep = cur?.oblivion !== undefined ? cur.oblivion : (oblivionNow() || null);   // idade e energia do Relógio não voltam
        const want = { ...e.before, oblivion: keep };   // todo o resto volta (o que foi acrescentado no intervalo sai)
        if (read && cur && obvStable(cur) === obvStable(want)) return false;   // a conta não mudou no intervalo: não há o que devolver
        await setDoc(ref, want);
        return true;
    }
    if (read && cur && obvStable(cur) === obvStable(e.before)) return false;   // já está como era
    await setDoc(ref, e.before);
    return true;
}
/* Devolve cada documento do diário ao que era. Diz quantos não voltaram e quantos precisaram mudar. */
async function obvImpostorRollback(markId) {
    obvMachineGen++; obvUI.machines = null;   // 9h: as máquinas voltam ao que eram; um ciclo que já estava rodando não acontece
    const holder = currentUser.uid;
    const fresh = new Set();   // contas criadas durante a marca: não são apagadas
    const jobs = [];
    for (const e of await obvImpostorEntries()) {   // 'users' vem primeiro: a conta nova é reconhecida antes do que ela fez
        if (e.markId !== markId) continue;   // anotação de outra marca (sobrou de uma marca que não chegou a ser limpa)
        if (e.segs[0] !== 'users') { jobs.push(e); continue; }
        if (e.segs.length === 2 && e.before == null) fresh.add(e.segs[1]);
        else if (!fresh.has(e.segs[1])) jobs.push(e);
    }
    let done = 0;
    let left = jobs;
    for (let attempt = 0; attempt < 3 && left.length; attempt++) {   // o que falha (rede, aparelho) é tentado de novo antes de desistir
        if (attempt) await new Promise((r) => setTimeout(r, 1500));
        const again = [];
        for (let i = 0; i < left.length; i += 20) {
            const res = await Promise.allSettled(left.slice(i, i + 20).map((e) => obvImpostorRestore(e, holder)));
            res.forEach((r, k) => { if (r.status === 'rejected') { again.push(left[i + k]); console.warn('Relógio: não consegui voltar', r.reason?.message); } else if (r.value) done++; });
        }
        left = again;
    }
    return { failed: left.length, done };
}
/* Apaga o diário, a marca e a chave. */
async function obvImpostorClear(strict = true) {
    const entries = await obvImpostorEntries(strict);
    const rooms = await obvImpostorRooms(strict);
    let failed = 0;
    for (let i = 0; i < entries.length; i += 20) {
        const res = await Promise.allSettled(entries.slice(i, i + 20).map((e) => deleteDoc(doc(db, 'oblivion_impostor_log', 'current', ...e.log))));
        for (const r of res) if (r.status === 'rejected') failed++;
    }
    if (!failed) for (const room of rooms) { try { await deleteDoc(doc(db, 'oblivion_impostor_log', 'current', 'dm', room)); } catch { failed++; } }   // os marcadores, por último
    if (failed) throw new Error('Não consegui apagar o diário da marca. Tente de novo.');
    await deleteDoc(obvImpostorRef());
    try { await deleteDoc(obvImpostorKeyRef()); } catch { /* já não existe */ }
    obvUI.impostor = null; obvUI.impostorKey = null; obvUI.impostorSeen = new Set();   // a marca acabou: o que vier depois não é anotado
    const s = oblivionNow();   // a escolha de quem se passar era só desta marca
    if (s?.asHolder) { s.asHolder = null; await oblivionSave(s); }
    obvRenderMarkChip();
}
let obvImpostorBusy = false;
/* O portador consome a marca: o app inteiro volta ao momento em que ela foi aberta.
   A volta não tem prazo. Se for interrompida (aba fechada, internet caiu), a marca fica "voltando" e o
   app de quem a abriu termina sozinho assim que puder. O diário só é apagado depois que tudo voltou:
   nada do que foi feito durante a marca fica para trás. */
async function obvImpostorConsume(force = false, ask = true) {
    const m = force ? obvUI.impostor : obvImpostorMine();   // force: a Presilha desfaz a marca de qualquer um
    if (!m || obvImpostorBusy || (m.status !== 'open' && m.status !== 'closing')) return false;
    if (m.status === 'open' && ask) {
        const ok = await gvConfirm({ emoji: '⏱️', title: 'Consumir a marca temporal?', message: `O app inteiro volta ao que era quando a marca foi aberta em ${m.targetName || 'alguém'} — inclusive o que outras pessoas fizeram. Não tem volta.`, okLabel: 'Consumir a marca' });
        if (!ok) return false;
    }
    obvImpostorBusy = true;
    showToast('⏱️ Voltando no tempo…', 'info', 4000);
    try {
        if (m.status === 'open') {
            try { await updateDoc(obvImpostorRef(), { status: 'closing', closingAt: Date.now() }); }
            catch (err) {   // outro aparelho já começou: a marca já está voltando
                const s = await getDoc(obvImpostorRef());
                const cur = s.exists() ? (s.data() || {}) : null;
                if (!cur || cur.status !== 'closing' || cur.id !== m.id) throw err;
            }
        }
        const back = await obvImpostorRollback(m.id);
        if (back.failed) { showToast(`Voltou quase tudo, mas faltaram ${back.failed} documentos. Vou tentar de novo em instantes.`, 'warn', 8000); return false; }
        await obvImpostorClear();
        await reloadEconomyFromServer();   // a conta pode ter voltado: o que o app tem em memória também precisa voltar
        const what = back.done ? `Voltaram ${back.done} ${back.done === 1 ? 'documento' : 'documentos'} ao que eram.` : 'Nada tinha mudado nesse intervalo, então não havia o que voltar.';
        showToast(`⏱️ A marca foi consumida. ${what}`, 'success', 7000);
        return true;
    } catch (err) { showToast(err?.message || 'Não consegui consumir a marca. Tente de novo.', 'error'); return false; }
    finally { obvImpostorBusy = false; }
}
/* A volta que ficou pela metade continua sozinha: quem abriu a marca (a chave) termina o que falta. */
function obvImpostorResume() {
    const m = obvUI.impostor;
    if (!m || m.status !== 'closing' || obvImpostorBusy || !obvImpostorMine() || Date.now() < (obvUI.impostorRetryAt || 0)) return;
    obvUI.impostorRetryAt = Date.now() + 30000;   // se falhar de novo, tenta de novo em 30 s (o botão Retomar tenta na hora)
    void obvImpostorConsume(false, false);
}

/* ---------- 6h: Ilusão ---------- */
/* A parte pública (oblivion_illusion) todos leem: nome, foto, posts e a
   vitrine de gold e baú. A parte particular (oblivion_illusion_private) só
   a própria pessoa lê: as mensagens e o app falso inteiro. */
const obvIllusionRef = (uid) => doc(db, 'oblivion_illusion', uid);
const obvIllusionPrivRef = (uid) => doc(db, 'oblivion_illusion_private', uid);
const obvIllusionOf = (uid) => (uid ? (obvUI.illusions || {})[uid] || null : null);
async function obvDoIlusao(sel) {
    const target = sel.userUid || '';
    const t = (obvUI.users || []).find((u) => u.uid === target);
    if (!t) return { ok: false, text: 'Escolha a pessoa.' };
    if (obvIllusionOf(target)) return { ok: false, text: `Já existe uma ilusão em ${t.name}. Desfaça antes de montar outra.` };
    const plan = OBV.planIllusion({ name: sel.ilName, avatarUrl: sel.ilAvatar, gold: sel.ilGold, picks: sel.picks, posts: sel.ilPosts, msgs: sel.ilMsgs }, Date.now(), clipFx('illusionMax') || OBV.ILLUSION_POSTS_MAX);   // a Presilha: 3, 5 ou 8 posts e mensagens
    if (!plan.ok) return plan;
    if (await obvReplicaAnnul(target, 6)) return { ok: false, text: obvAnnulText(6) };
    try {   // uma ilusão por pessoa (as regras também não deixam criar por cima)
        if ((await getDoc(obvIllusionRef(target))).exists()) return { ok: false, text: `Já existe uma ilusão em ${t.name}. Desfaça antes de montar outra.` };
    } catch { /* segue: quem decide é a regra */ }
    const d = plan.data;
    await obvSetDoc(obvIllusionPrivRef(target), { target, targetName: t.name, holder: currentUser.uid, messages: d.messages, createdAt: serverTimestamp() });
    try {
        await obvSetDoc(obvIllusionRef(target), { target, targetName: t.name, name: d.name, avatarUrl: d.avatarUrl, gold: d.gold, inv: d.inv, posts: d.posts, createdAt: serverTimestamp() });
    } catch (err) {
        try { await obvDeleteDoc(obvIllusionPrivRef(target)); } catch { /* segue */ }
        throw err;
    }
    return { ok: true, text: `🪄 Ilusão montada para ${t.name}: todos veem "${d.name}". Dura até você desfazer ou até ela tentar usar algo da ilusão.`, trail: { col: 'oblivion_illusion', id: target, untilMs: null } };
}
async function obvIllusionWipe(target) {
    await obvDeleteDoc(obvIllusionRef(target));
    try { await obvDeleteDoc(obvIllusionPrivRef(target)); } catch { /* já não existe */ }
}
async function obvIllusionEnd(target) {
    if (!(obvUI.myIllusions || []).some((i) => i.target === target)) return;
    const ok = await gvConfirm({ emoji: '🪄', title: 'Desfazer a ilusão?', message: 'O app dela volta ao normal para todo mundo.', okLabel: 'Desfazer' });
    if (!ok) return;
    try { await obvIllusionWipe(target); showToast('🪄 Ilusão desfeita.', 'info'); }
    catch (err) { showToast(err?.message || 'Não consegui desfazer.', 'error'); }
}
/* Ela tentou usar algo que a ilusão mostra: a ilusão se desfaz. */
async function obvIllusionBreak() {
    if (!currentUser || !obvIllusionOf(currentUser.uid)) { obvIllusionHide(); return; }
    obvIllusionHide();
    try { await obvIllusionWipe(currentUser.uid); showToast('🪄 A ilusão se desfez.', 'info', 5000); }
    catch (err) { console.warn('Relógio: não consegui desfazer a ilusão', err?.message); }
}
/* Os posts falsos da ilusão, no formato que o feed e o perfil sabem desenhar. */
function obvIllusionDocs(uid, il) {
    const posts = Array.isArray(il?.posts) ? il.posts : [];
    return posts.map((p, i) => {
        const at = Number(p?.at) || 0;
        return { id: `ill_${uid}_${i}`, data: () => ({ userId: uid, authorName: il.name || 'Usuário', authorAvatar: il.avatarUrl || '', text: String(p?.text || ''), timestamp: { toMillis: () => at }, likes: 0, dislikes: 0, obvIllusion: true }) };
    });
}
function feedDocsWithIllusions(docs) {
    const list = [];
    for (const d of docs) if (!obvIllusionOf((d.data() || {}).userId)) list.push(d);   // a ilusão troca os posts da pessoa
    for (const [uid, il] of Object.entries(obvUI.illusions || {})) list.push(...obvIllusionDocs(uid, il));
    return list.sort((a, b) => obvMs((b.data() || {}).timestamp) - obvMs((a.data() || {}).timestamp));
}
function renderFeedNow() {
    const feed = $('#feed-container');
    if (!feed || !feedLoaded) return;
    const docs = feedDocsWithIllusions(feedDocsCache || []);
    feed.innerHTML = docs.length ? docs.map((d) => postCardHTML(d, { readonly: !!d.data().obvIllusion })).join('')
        : `<div class="empty-state"><span class="empty-emoji">🌊</span><strong>Nada por aqui ainda…</strong><p>Seja a primeira pessoa a espalhar boas vibrações!</p></div>`;
}
/* O app falso que só ela vê (com as mensagens da parte particular). */
function obvIllusionRender() {
    const root = $('#obv-illusion-app');
    const il = obvIllusionOf(currentUser?.uid);
    if (!root) return;
    if (!il) { root.hidden = true; return; }
    const name = il.name || 'Usuário';
    const avatar = sanitizeUrl(il.avatarUrl || '');
    const initials = escapeHtml(name.trim().substring(0, 2).toUpperCase() || 'GV');
    const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
    set('#obv-fake-avatar', `<span class="avatar-initials" aria-hidden="true">${initials}</span>` + (avatar ? `<img src="${escapeHtml(avatar)}" alt="" onerror="this.remove()">` : ''));
    const nm = $('#obv-fake-name'); if (nm) nm.textContent = name;
    const gd = $('#obv-fake-gold'); if (gd) gd.textContent = fmtGold(il.gold || 0);
    const inv = il.inv && typeof il.inv === 'object' ? il.inv : {};
    const mats = ECO ? ECO.ALL_MATERIALS.filter((m) => (inv[m.id] || 0) > 0) : [];
    set('#obv-fake-inv', mats.length ? mats.map((m) => `<button class="obv-fake-item" type="button"><span class="obv-fake-emoji">${m.emoji || '📦'}</span><span>${escapeHtml(m.name)}</span><b>×${Math.floor(Number(inv[m.id]) || 0)}</b></button>`).join('') : '<p class="obv-fake-empty">Baú vazio.</p>');
    const posts = Array.isArray(il.posts) ? il.posts : [];
    set('#obv-fake-posts', posts.length ? posts.map((p) => `<button class="obv-fake-post" type="button"><small>${escapeHtml(obvWhen(p?.at))}</small><span>${escapeHtml(p?.text || '')}</span></button>`).join('') : '<p class="obv-fake-empty">Nenhum post.</p>');
    const msgs = Array.isArray(obvUI.myIllusion?.messages) ? obvUI.myIllusion.messages : [];
    set('#obv-fake-msgs', msgs.length ? msgs.map((m) => `<button class="obv-fake-msg" type="button"><b>${escapeHtml(m?.from || 'Alguém')}</b><span>${escapeHtml(m?.text || '')}</span></button>`).join('') : '<p class="obv-fake-empty">Nenhuma mensagem.</p>');
}
function obvIllusionShow() {
    const root = $('#obv-illusion-app');
    if (!root) return;
    if (!currentUser || !obvIllusionOf(currentUser.uid) || obvUI.illusionDismissed) { root.hidden = true; return; }
    obvIllusionRender();
    root.hidden = false;
}
function obvIllusionHide() { const root = $('#obv-illusion-app'); if (root) root.hidden = true; }
/* Ao perder o Relógio (entrega ou 60 anos): encerra os olhos, desfaz os espaços e a pausa, tira as marcas, a Réplica, os ultimatos, as ilusões e as máquinas. */
async function obvCleanupPowers() {
    if (!currentUser) return;
    try {   // 1h: a marca que já estava voltando termina de voltar; a marca aberta, sem quem a consuma, é cancelada (o que mudou fica)
        const keys = await getDocs(query(collection(db, 'oblivion_impostor_keys'), where('holder', '==', currentUser.uid)));
        if (!keys.empty) {
            const s = await getDoc(obvImpostorRef());
            const m = s.exists() ? (s.data() || {}) : null;
            if (m && m.status === 'closing') {
                obvUI.impostor = m; obvUI.impostorKey = { id: keys.docs[0].id, ...(keys.docs[0].data() || {}) };
                if (!(await obvImpostorConsume(false, false))) console.warn('Relógio: a marca ficou voltando; ela termina quando o app abrir de novo');
            } else await obvImpostorClear(false);
        }
    } catch (err) { console.warn('Relógio: não consegui cancelar a marca temporal', err?.message); }
    try {
        const eyes = await getDocs(query(collection(db, 'oblivion_eyes'), where('holder', '==', currentUser.uid)));
        for (const d of eyes.docs) await obvDeleteDoc(d.ref);
    } catch (err) { console.warn('Relógio: não consegui encerrar os olhos', err?.message); }
    try {
        const keys = await getDocs(query(collection(db, 'oblivion_channel_keys'), where('holder', '==', currentUser.uid)));
        for (const k of keys.docs) await obvChanWipe(k.id);
    } catch (err) { console.warn('Relógio: não consegui desfazer os espaços', err?.message); }
    try { if (obvUI.pause && obvUI.pause.holder === currentUser.uid) await obvDeleteDoc(obvPauseRef()); } catch (err) { console.warn('Relógio: não consegui encerrar a pausa', err?.message); }
    try {
        const marks = await getDocs(query(collection(db, 'oblivion_marks'), where('holder', '==', currentUser.uid)));
        for (const d of marks.docs) {
            try { await obvDeleteDoc(obvReplicaRef(d.id)); } catch { /* sem Réplica emprestada */ }   // a Réplica de quem usou a 10h emprestada
            await obvDeleteDoc(d.ref);
        }
    } catch (err) { console.warn('Relógio: não consegui tirar as marcas', err?.message); }
    try { await obvDeleteDoc(obvReplicaRef(currentUser.uid)); } catch (err) { console.warn('Relógio: não consegui encerrar a Réplica', err?.message); }
    try {
        const bms = await getDocs(query(collection(db, 'oblivion_blackmail_keys'), where('holder', '==', currentUser.uid)));
        for (const k of bms.docs) {
            const s = await getDoc(obvBlackmailRef(k.id));
            const b = s.exists() ? (s.data() || {}) : null;
            if (b && !obvBlackmailOpen(b)) continue;   // pago ou com o prazo vencido: o destino já está decidido
            try { await obvDeleteDoc(obvBlackmailRef(k.id)); } catch { /* segue */ }
            try { await obvDeleteDoc(k.ref); } catch { /* segue */ }
        }
    } catch (err) { console.warn('Relógio: não consegui cancelar os ultimatos', err?.message); }
    try {
        const ils = await getDocs(query(collection(db, 'oblivion_illusion_private'), where('holder', '==', currentUser.uid)));
        for (const d of ils.docs) await obvIllusionWipe(d.id);
    } catch (err) { console.warn('Relógio: não consegui desfazer as ilusões', err?.message); }
    obvMachineGen++;   // 9h: um ciclo que já estava rodando não acontece
    try { await obvDeleteDoc(obvMachineRef()); obvUI.machines = null; } catch (err) { console.warn('Relógio: não consegui desmontar as máquinas', err?.message); }   // 9h
}

/* ---------- o que chega para quem NÃO é o portador: espaço reservado e olhar compartilhado ---------- */
let obvInboxUnsubs = [];
function obvWatchInbox() {
    if (!OBV || !currentUser || obvInboxUnsubs.length) return;
    const uid = currentUser.uid;
    const quiet = (what) => (err) => { console.info(`Relógio: ${what} indisponível (regras v6.1.0 publicadas?)`, err?.message || ''); };
    const watch = (q, cb, what) => { try { obvInboxUnsubs.push(onSnapshot(q, cb, quiet(what))); } catch (err) { quiet(what)(err); } };
    watch(query(collection(db, 'oblivion_channels'), where('target', '==', uid), where('open', '==', true)), (s) => obvOnChannels(s), 'espaços reservados');
    watch(query(collection(db, 'oblivion_eyes'), where('companion', '==', uid)), (s) => { obvUI.shared = s.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })); obvRenderInbox(); }, 'olhar compartilhado');
    watch(query(collection(db, 'oblivion_eyes'), where('holder', '==', uid)), (s) => { obvUI.eyes = s.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })); if (obvAppOpen()) renderOblivionPanels(); }, 'olhos');
    watch(query(collection(db, 'oblivion_channel_keys'), where('holder', '==', uid)), (s) => { obvUI.keys = s.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })); void obvSyncMyChannels(); }, 'espaços');
    watch(query(collection(db, 'oblivion_marks'), where('holder', '==', uid)), (s) => { obvUI.marks = s.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })); if (obvAppOpen()) renderOblivionPanels(); }, 'marcas');
    watch(obvMarkRef(uid), (s) => { obvUI.myMark = s.exists() ? { id: s.id, ...(s.data() || {}) } : null; obvRenderInbox(); }, 'minha marca');
    watch(collection(db, 'oblivion_illusion'), (s) => {
        obvUI.illusions = Object.fromEntries(s.docs.map((d) => [d.id, d.data() || {}]));
        renderFeedNow();
        if ($('#user-profile-modal')?.classList.contains('active')) paintUserProfile();
        if (obvAppOpen()) renderOblivionPanels();
        obvIllusionShow();
    }, 'ilusões');
    watch(obvIllusionPrivRef(uid), (s) => { obvUI.myIllusion = s.exists() ? (s.data() || {}) : null; obvIllusionShow(); }, 'minha ilusão');
    watch(query(collection(db, 'oblivion_illusion_private'), where('holder', '==', uid)), (s) => { obvUI.myIllusions = s.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })); if (obvAppOpen()) renderOblivionPanels(); }, 'minhas ilusões');
    watch(query(collection(db, 'oblivion_blackmail_keys'), where('holder', '==', uid)), (s) => obvOnBlackmailKeys(s, quiet), 'chaves dos ultimatos');
    watch(obvBlackmailRef(uid), (s) => { obvUI.myBlackmail = s.exists() ? { id: s.id, ...(s.data() || {}) } : null; obvRenderInbox(); }, 'meu ultimato');
    watch(obvReplicaRef(uid), (s) => { obvUI.replica = s.exists() ? (s.data() || {}) : null; obvRenderInbox(); if (obvAppOpen()) renderOblivionPanels(); }, 'réplica');
    watch(obvMachineRef(uid), (s) => { obvUI.machines = s.exists() ? (s.data() || {}) : null; obvRenderInbox(); if (obvAppOpen()) renderOblivionPanels(); }, 'máquinas');   // 9h
    watch(obvImpostorRef(), (s) => {   // 1h: a marca temporal (vale para todas as contas)
        const m = s.exists() ? (s.data() || {}) : null;
        if ((m?.id || '') !== (obvUI.impostor?.id || '')) obvUI.impostorSeen = new Set();
        if (obvUI.impostor && !m) void reloadEconomyFromServer();   // a marca sumiu: o portador pode ter devolvido o que este app tinha em memória
        obvUI.impostor = m;
        obvImpostorResume();
        obvRenderInbox();
        if (obvAppOpen()) renderOblivionPanels();
    }, 'marca temporal');
    watch(query(collection(db, 'oblivion_impostor_keys'), where('holder', '==', uid)), (s) => { obvUI.impostorKey = s.docs[0] ? { id: s.docs[0].id, ...(s.docs[0].data() || {}) } : null; obvImpostorResume(); obvRenderInbox(); if (obvAppOpen()) renderOblivionPanels(); }, 'chave da marca');   // 1h: o cartão e o selo não dependem de qual aviso chega primeiro
    obvUI.inboxTimer = setInterval(() => {   // o que já venceu some da tela
        obvImpostorResume();   // 1h: a volta que ficou pela metade continua sozinha
        if (obvEyesShared().length !== (obvUI.shared || []).length) obvRenderInbox();
        if (obvAppOpen() && ((obvUI.eyes || []).length || (obvUI.blackmails || []).length || (obvUI.myIllusions || []).length)) renderOblivionPanels();
        if (obvUI.myBlackmail || (obvUI.blackmails || []).length || (obvUI.myIllusions || []).length || obvMachinesLive().length) obvRenderInbox();
        void obvBlackmailSweep();   // 4h: o prazo passou sem pagamento?
    }, 30000);
}
function obvUnwatchInbox() {
    obvInboxUnsubs.forEach((u) => { try { u(); } catch { /* segue */ } });
    obvInboxUnsubs = [];
    if (obvUI.inboxTimer) { clearInterval(obvUI.inboxTimer); obvUI.inboxTimer = null; }
    obvUI.eyes = []; obvUI.shared = []; obvUI.keys = []; obvUI.myChannels = []; obvUI.channels = []; obvUI.inboxReady = false; obvUI.openEyes = null;
    obvUI.marks = []; obvUI.myMark = null; obvUI.replica = null; obvUI.popupSource = 'holder';
    obvUI.users = null; obvUI.lastTarget = {}; obvUI.popTarget = ''; obvUI.popInv = null; obvUI.popData = null;   // a lista de pessoas é de quem está na conta
    obvUI.illusions = {}; obvUI.myIllusion = null; obvUI.myIllusions = []; obvUI.blackmails = []; obvUI.myBlackmail = null; obvUI.leaking = false; obvUI.illusionDismissed = false;
    obvUI.leakRetryAt = {}; obvUI.sweptAt = 0; obvUI.impostor = null; obvUI.impostorKey = null; obvUI.impostorSeen = new Set();
    obvUI.machines = null; obvUI.mcDraft = null;
    const chip = $('#obv-mark-chip');
    if (chip) chip.hidden = true;
    for (const u of obvBmUnsubs.values()) { try { u(); } catch { /* segue */ } }
    obvBmUnsubs.clear();
    obvIllusionHide();
    obvChanCloseModal();
    closeModal('obv-eyes-modal');
    closeModal('obv-pause-modal');
    obvUnwatchPause();
    obvRenderInbox();
}
function obvOnChannels(s) {
    const before = new Set((obvUI.channels || []).map((c) => c.id));
    obvUI.channels = s.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
    if (obvUI.inboxReady) { for (const c of obvUI.channels) if (!before.has(c.id)) showToast('⏱️ Alguém com o Relógio de Bolso abriu um espaço reservado com você.', 'info', 8000); }
    obvUI.inboxReady = true;
    obvRenderInbox();
}
/* O selo da marca temporal: fica no topo, em qualquer tela, para quem abriu a marca e para quem a recebeu. */
function obvRenderMarkChip() {
    const chip = $('#obv-mark-chip');
    if (!chip) return;
    const m = obvUI.impostor;
    const mine = obvImpostorMine();
    const onMe = !!m && !!currentUser && m.target === currentUser.uid;
    const show = !!m && (!!mine || onMe);
    chip.hidden = !show;
    if (!show) return;
    const txt = $('#obv-mark-chip-text');
    if (txt) txt.textContent = mine ? '⏱️ Sua marca temporal está aberta' : '⏱️ Uma marca temporal está aberta em você';
    chip.classList.toggle('low', !$('#obv-pause-chip')?.hidden);   // o selo da pausa fica em cima
}
function obvRenderInbox() {
    const box = $('#obv-inbox');
    if (!box) return;
    if (!currentUser) { box.innerHTML = ''; return; }
    const cards = [];
    const imp = obvImpostorLive();
    if (imp && imp.target === currentUser.uid) {   // 1h: a marca temporal aberta em mim
        if (!obvUI.users) void oblivionLoadUsers().then(obvRenderInbox);
        const opts = (obvUI.users || []).map((u) => `<option value="${escapeHtml(u.uid)}"${imp.as?.uid === u.uid ? ' selected' : ''}>${escapeHtml(u.name)}</option>`).join('');
        cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>⏱️ Marca temporal</strong><small>Alguém abriu uma marca no tempo: o app vai voltar ao que era quando ela foi aberta. Enquanto isso, você pode se passar por outra pessoa — posts, comentários e mensagens saem com o nome e a foto dela.</small></div><select class="obv-select" id="obv-imp-as"><option value="">Meu nome de verdade</option>${opts}</select></div>`);
    }
    const mine = obvImpostorMine();
    if (mine && mine.status === 'open') {   // 1h: quem abriu a marca também pode se passar por outra
        if (!obvUI.users) void oblivionLoadUsers().then(obvRenderInbox);
        const cur = obvHolderAs();
        const opts = (obvUI.users || []).map((u) => `<option value="${escapeHtml(u.uid)}"${cur?.uid === u.uid ? ' selected' : ''}>${escapeHtml(u.name)}</option>`).join('');
        cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>⏱️ Sua marca temporal${mine.targetName ? ` — em ${escapeHtml(mine.targetName)}` : ''}</strong><small>Tudo o que mudar até você consumir volta ao que era quando ela foi aberta. Você também pode se passar por outra pessoa: posts, comentários e mensagens saem com o nome e a foto dela.</small><div><button class="chip-btn accent" data-obv-imp-end>Consumir a marca</button></div></div><select class="obv-select" id="obv-imp-as-holder"><option value="">Meu nome de verdade</option>${opts}</select></div>`);
    }
    for (const c of obvUI.channels || []) cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>⏱️ Espaço reservado</strong><small>Alguém com o Relógio de Bolso quer falar com você. Só vocês dois veem.</small></div><button class="chip-btn accent" data-obv-chan-open="${escapeHtml(c.id)}">Abrir</button></div>`);
    const mk = obvUI.myMark;
    if (mk) {
        const mech = OBV.MECHANISM_BY_HOUR[mk.hour];
        const have = OBV.energyNow(obvMarkState(mk)).energy;
        cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>⏱️ Poder emprestado — ${mk.hour}h ${escapeHtml(mech?.name || '')}</strong><small>Alguém com o Relógio de Bolso deixou esta hora com você. Energia: ${have} de ${OBV.ENERGY_MAX} — é a sua, e volta 1 a cada 6 min.</small></div><button class="chip-btn accent" data-obv-mark-use>Usar</button></div>`);
    }
    if (!obvIsHolder()) for (const m of obvMachinesLive()) cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>⚙️ Sua máquina${m.name ? ` — ${escapeHtml(m.name)}` : ''}</strong><small>${m.steps.length} ${m.steps.length === 1 ? 'ação' : 'ações'} a cada ${obvMachineEveryMin(m)} min · próxima ${escapeHtml(obvFmtTime(obvMs(m.nextAt)))} · acaba ${escapeHtml(obvFmtTime(obvMs(m.untilMs)))}.${m.last ? ` Último ciclo: ${escapeHtml(obvCut(m.last, 160))}` : ''}</small></div></div>`);   // 9h: quem montou com a hora emprestada
    const copy = obvUI.replica?.copy;
    if (copy && OBV.MECHANISM_BY_HOUR[copy.hour]) cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>🛡️ Réplica — cópia guardada</strong><small>${copy.hour}h ${escapeHtml(OBV.MECHANISM_BY_HOUR[copy.hour].name)}${copy.fromName ? ` (de ${escapeHtml(copy.fromName)})` : ''}. Um uso, de graça.</small></div><button class="chip-btn accent" data-obv-copy-use>Usar</button></div>`);
    const bm = obvUI.myBlackmail;
    if (obvBlackmailOpen(bm)) {
        const enough = (Number(economyState?.gold) || 0) >= bm.price;
        cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>⏱️ Ultimato do Relógio de Bolso</strong><small>Pague ${escapeHtml(fmtGold(bm.price))} até ${escapeHtml(obvFmtTime(bm.untilMs))} ou tudo de você será publicado no feed: mensagens, extrato, posts e baú. Você não sabe quem mandou.${enough ? '' : ' Você não tem gold suficiente.'}</small></div><button class="chip-btn accent" data-obv-bm-pay${enough ? '' : ' disabled'}>Pagar</button></div>`);
    }
    if (!obvIsHolder()) {   // quem montou com uma hora emprestada cuida daqui
        for (const b of obvUI.blackmails || []) {
            if (b.status === 'paid') cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>🕵️ Ultimato pago — ${escapeHtml(b.targetName || 'alguém')}</strong><small>${escapeHtml(fmtGold(b.price))}${(Number(b.escrow) || 0) > 0 ? ' — guardado até o app abrir' : ' — já recebido'}</small></div></div>`);
            else if (obvBlackmailOpen(b)) cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>🕵️ Seu ultimato — ${escapeHtml(b.targetName || 'alguém')}</strong><small>${escapeHtml(fmtGold(b.price))} até ${escapeHtml(obvFmtTime(b.untilMs))}</small></div><button class="chip-btn" data-obv-bm-end="${escapeHtml(b.target)}">Cancelar</button></div>`);
        }
        for (const il of obvUI.myIllusions || []) cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>🪄 Sua ilusão — ${escapeHtml(il.targetName || 'alguém')}</strong><small>como "${escapeHtml(obvIllusionOf(il.target)?.name || '…')}"</small></div><button class="chip-btn" data-obv-il-end="${escapeHtml(il.target)}">Desfazer</button></div>`);
    }
    for (const e of obvEyesShared()) cards.push(`<div class="obv-card"><div class="obv-card-main"><strong>👁️ Olhos em você</strong><small>Você pode ver tudo de ${escapeHtml(e.targetName || 'alguém')} até ${escapeHtml(obvFmtTime(e.untilMs))}.</small></div><button class="chip-btn accent" data-obv-eyes-open="${escapeHtml(e.target)}">Ver</button></div>`);
    box.innerHTML = cards.join('');
    obvRenderMarkChip();
}

/* Confere, cobra e salva. O custo só é gasto se o efeito aconteceu. */
async function oblivionUse(hour, sel = {}, source = 'holder') {
    const mech = OBV?.MECHANISM_BY_HOUR[hour];
    if (!mech) return;
    if (source === 'clip') { await clipUse(hour, sel); return; }
    let s = oblivionNow();
    const viaMark = source === 'mark' || (!s && !!obvUI.myMark);   // a cópia guardada por quem usou a Réplica emprestada
    if (source === 'mark') {
        if (obvUI.myMark?.hour !== hour) { showToast('Esse poder não está mais com você.', 'info'); return; }
        s = obvMarkState(obvUI.myMark);
    } else if (source === 'copy') {
        if (obvUI.replica?.copy?.hour !== hour) { showToast('A cópia não está mais guardada.', 'info'); return; }
        if (!s && obvUI.myMark) s = obvMarkState(obvUI.myMark);
    }
    if (!s) return;
    const now = Date.now();
    const free = source === 'copy';   // a cópia guardada não gasta energia
    OBV.refreshEnergy(s, now);
    const chk = free ? { ok: Number(s.age) < OBV.AGE_LIMIT, text: 'Você chegou aos 60 anos.' } : OBV.canUse(s, hour, now, { markOpen: obvMarkIsOpen() });
    if (!chk.ok) { showToast(chk.text, 'warn'); return; }
    const handler = OBV_HANDLERS[hour];
    if (!handler) { showToast('Esta hora ainda não foi construída.', 'info'); return; }
    await oblivionLoadUsers();   // a lista de pessoas (já vem do aviso; aqui é a rede de segurança)
    let res;
    try { res = await handler(sel, s, source); }
    catch (err) { console.warn('Relógio:', err); showToast(err?.message || 'Não consegui usar esta hora.', 'error'); return; }
    if (!res || res.ok === false) { if (res?.text) showToast(res.text, 'warn'); return; }
    if (mech.cost > 0 && !free && !OBV.spend(s, hour, Date.now())) { showToast('Faltou energia na hora de gastar.', 'warn'); return; }
    if (viaMark) await obvMarkSave(obvUI.myMark, s); else await oblivionSave(s);
    if (!free && res.trail) await obvWriteTrail(hour, res.trail);   // a magia que acabou de acontecer deixa um rastro para a Presilha
    if (free) { try { await obvUpdateDoc(obvReplicaRef(currentUser.uid), { copy: null }); } catch (err) { console.warn('Relógio: não consegui gastar a cópia', err?.message); } }
    closeModal('oblivion-popup');
    if (res.text) showToast(res.text, 'success', 5000);
    if (obvAppOpen()) { renderOblivionStatus(true); renderOblivionPanels(); oblivionRenderHands(); }
}

/* ---------- mostrador ---------- */
const obvDialHTML = () => {
    const nums = Array.from({ length: 12 }, (_, i) => { const h = i === 0 ? 12 : i; const a = (h % 12) * 30 * Math.PI / 180; return `<text x="${(100 + 74 * Math.sin(a)).toFixed(1)}" y="${(104 - 74 * Math.cos(a)).toFixed(1)}" class="obv-num">${h}</text>`; }).join('');
    const ticks = Array.from({ length: 60 }, (_, i) => { const a = i * 6 * Math.PI / 180; const r1 = i % 5 === 0 ? 88 : 92; return `<line x1="${(100 + r1 * Math.sin(a)).toFixed(1)}" y1="${(100 - r1 * Math.cos(a)).toFixed(1)}" x2="${(100 + 96 * Math.sin(a)).toFixed(1)}" y2="${(100 + 96 * Math.cos(a)).toFixed(1)}" class="${i % 5 === 0 ? 'obv-tick obv-tick-h' : 'obv-tick'}"/>`; }).join('');
    return `<svg id="obv-dial" viewBox="0 0 200 200" role="application" aria-label="Mostrador do Relógio de Bolso">
        <circle cx="100" cy="100" r="98" class="obv-face"/>${ticks}${nums}
        <line id="obv-hand-h" x1="100" y1="108" x2="100" y2="52" class="obv-hand obv-hand-h"/>
        <line id="obv-hand-m" x1="100" y1="110" x2="100" y2="26" class="obv-hand obv-hand-m"/>
        <line id="obv-hand-s" x1="100" y1="116" x2="100" y2="20" class="obv-hand obv-hand-s"/>
        <circle id="obv-center" cx="100" cy="100" r="13" class="obv-center" role="button" aria-label="Usar a hora escolhida"/>
    </svg>`;
};
function oblivionRenderHands() {
    const s = oblivionNow();
    if (!s) return;
    const now = Date.now();
    const set = (id, deg) => { const el = $(id); if (el) el.setAttribute('transform', `rotate(${deg.toFixed(1)} 100 100)`); };
    set('#obv-hand-h', OBV.hourHandAngle(s, now));
    set('#obv-hand-m', (obvUI.selected % 12) * 30);
    set('#obv-hand-s', OBV.turnProgress(s, now) * 360);
}
function oblivionSelect(hour, open) {
    obvUI.selected = hour;
    oblivionRenderHands();
    renderOblivionStatus();
    if (open) void openOblivionPopup(hour);
}
function renderOblivion() {
    const root = $('#oblivion-root');
    const s = oblivionNow();
    if (!root || !s) return;
    root.innerHTML = `<div class="obv-dial-wrap">${obvDialHTML()}<p class="obv-hint">Arraste o ponteiro dos <b>minutos</b> para escolher a hora. Ela só é usada quando você confirma no aviso. Os <b>segundos</b> mostram o ano passando; as <b>horas</b>, a energia gasta.</p></div><div id="obv-status"></div><div id="obv-panels"></div>`;
    const svg = $('#obv-dial');
    const pick = (ev) => { const r = svg.getBoundingClientRect(); const x = ev.clientX - (r.left + r.width / 2); const y = ev.clientY - (r.top + r.height / 2); let a = Math.atan2(x, -y) * 180 / Math.PI; if (a < 0) a += 360; return (Math.round(a / 30) % 12) || 12; };
    svg.addEventListener('pointerdown', (ev) => { if (ev.target.id === 'obv-center') return; obvUI.dragging = true; try { svg.setPointerCapture(ev.pointerId); } catch { /* ignora */ } oblivionSelect(pick(ev), false); });
    svg.addEventListener('pointermove', (ev) => { if (obvUI.dragging) oblivionSelect(pick(ev), false); });
    const end = (ev) => { if (!obvUI.dragging) return; obvUI.dragging = false; oblivionSelect(pick(ev), true); };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', () => { obvUI.dragging = false; });
    $('#obv-center').addEventListener('click', () => { void openOblivionPopup(obvUI.selected); });
    renderOblivionStatus(true);
    renderOblivionPanels();
    oblivionRenderHands();
}
function stopOblivionTick() {
    if (obvUI.tick) { clearInterval(obvUI.tick); obvUI.tick = null; }
    obvUI.lastTick = 0;
}
function startOblivionTick() {
    if (obvUI.tick) return;
    obvUI.tick = setInterval(() => {
        if (obvUI.ticking) return;
        obvUI.ticking = true;
        oblivionLock(oblivionTickOnce).finally(() => { obvUI.ticking = false; });
    }, 1000);
}
/* Uma vez por segundo, com o app aberto: regenera a energia e soma 1 ano
   por minuto. Aos 60, desfeito. */
async function oblivionTickOnce() {
    if (!OBV || !currentUser || document.visibilityState !== 'visible') return;   // app fechado: o tempo congela
    void obvBlackmailSweep();   // 4h: o prazo passou sem pagamento? (vale para qualquer conta, não só para o portador)
    void obvMachineTick();   // 9h: as máquinas de quem tem a 9h (o portador, quem a recebeu emprestada ou a Presilha) trabalham com o app aberto
    clipTickOnce();   // Presilha: redesenha o app quando algo muda
    const s = oblivionNow();
    if (!s) return;
    const now = Date.now();
    const gap = now - (obvUI.lastTick || now);
    obvUI.lastTick = now;
    if (gap > 15000) {   // o app ficou parado (aba escondida, aparelho dormindo): esse tempo não conta
        OBV.reopenClock(s, now);
        await oblivionSave(s);
        return;
    }
    const before = s.energy;
    const prevAge = s.age;
    OBV.refreshEnergy(s, now);
    const aged = OBV.ageTick(s, now);
    if (aged > 0 || s.energy !== before) await oblivionSave(s);
    if (aged > 0) obvAgeAlerts(s, prevAge);
    if (s.age >= OBV.AGE_LIMIT) { await oblivionExpire(); return; }
    obvPauseTickOnce();
    if (obvAppOpen()) obvMachinePanelTick();   // 9h: quanto falta para a próxima volta e para o fim
    const rl = obvReplicaLive(obvUI.replica);
    if (obvUI.replicaWasLive && !rl && obvAppOpen()) renderOblivionPanels();   // a Réplica acabou
    obvUI.replicaWasLive = rl;
    if (obvAppOpen()) { renderOblivionStatus(); oblivionRenderHands(); }
}
function obvAgeAlerts(s, prevAge) {
    if (prevAge < OBV.AGE_WARN && s.age >= OBV.AGE_WARN) showToast(`⏱️ Você tem ${s.age} anos. Faltam ${OBV.AGE_LIMIT - s.age} minutos de app aberto.`, 'warn', 8000);
    if (prevAge < OBV.AGE_DANGER && s.age >= OBV.AGE_DANGER) {
        showToast(`⏱️ ${s.age} anos! Rejuvenesça (12h) agora ou você perde tudo em ${OBV.AGE_LIMIT - s.age} min.`, 'error', 12000);
        vibrate([40, 60, 40, 60, 40]);
    }
}

/* ---------- painéis ---------- */
function renderOblivionStatus(force = false) {
    const box = $('#obv-status');
    const s = oblivionNow();
    if (!box || !s) return;
    const now = Date.now();
    const energy = OBV.energyNow(s, now).energy;
    const mech = OBV.MECHANISM_BY_HOUR[obvUI.selected];
    const level = s.age >= OBV.AGE_DANGER ? 'danger' : (s.age >= OBV.AGE_WARN ? 'warn' : '');
    const sig = `${s.age}|${energy}|${mech.hour}|${level}|${obvMarkIsOpen()}`;
    if (!force && sig === obvUI.sig) return;   // só redesenha quando algo muda (o ponteiro dos segundos é desenhado à parte)
    obvUI.sig = sig;
    const pct = Math.round(((s.age - OBV.AGE_START) / (OBV.AGE_LIMIT - OBV.AGE_START)) * 100);
    const pips = Array.from({ length: OBV.ENERGY_MAX }, (_, i) => `<i class="${i < energy ? 'on' : ''}"></i>`).join('');
    box.innerHTML = `<div class="obv-stats">
        <div class="obv-stat ${level}"><span>Idade</span><strong id="obv-age">${s.age}</strong><small>de ${OBV.AGE_LIMIT} · 1 ano por minuto</small><div class="obv-bar"><b style="width:${pct}%"></b></div></div>
        <div class="obv-stat"><span>Energia</span><strong id="obv-energy">${energy}</strong><small>de ${OBV.ENERGY_MAX} · +1 a cada 6 min</small><div class="obv-pips">${pips}</div></div>
    </div>
    ${level === 'danger' ? `<p class="obv-warn danger">Você tem ${s.age} anos. Aos ${OBV.AGE_LIMIT} você perde tudo, inclusive os poderes. Use o Rejuvenescer (12h).</p>` : (level === 'warn' ? `<p class="obv-warn">O tempo é curto: ${OBV.AGE_LIMIT - s.age} min de app aberto até os ${OBV.AGE_LIMIT}.</p>` : '')}
    <div class="obv-picked"><div class="obv-picked-head"><strong>${mech.hour}h · ${mech.name}</strong><span class="obv-cost">${mech.cost ? `custa ${mech.cost}` : 'grátis'}</span></div><p>${escapeHtml(mech.text)}</p><button class="primary-btn compact" id="obv-use-picked">Usar ${mech.hour}h</button></div>`;
    $('#obv-use-picked')?.addEventListener('click', () => { void openOblivionPopup(obvUI.selected); });
}
/* Tudo o que está ativo e pode ser encerrado pelo portador (marcas, poderes repassados, ilusões…). */
function obvActiveHTML() {
    const rows = [];
    for (const e of obvEyesMine()) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>👁️ Olhos em você — ${escapeHtml(e.targetName || 'alguém')}</strong><small>até ${escapeHtml(obvFmtTime(e.untilMs))}${e.companion ? ` · com ${escapeHtml(e.companionName || 'alguém')}` : ' · só você'}</small></div><button class="chip-btn" data-obv-eyes-open="${escapeHtml(e.target)}">Ver</button><button class="chip-btn" data-obv-eyes-end="${escapeHtml(e.target)}">Encerrar</button></div>`);
    for (const m of obvUI.marks || []) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>🤝 Repassar — ${m.hour}h para ${escapeHtml(m.targetName || 'alguém')}</strong><small>energia dela: ${OBV.energyNow(obvMarkState(m)).energy} de ${OBV.ENERGY_MAX}</small></div><button class="chip-btn" data-obv-mark-end="${escapeHtml(m.target)}">Desfazer</button></div>`);
    const imp = obvImpostorMine();
    if (imp) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>⏱️ Impostor — ${escapeHtml(imp.targetName || 'alguém')}</strong><small>${imp.status === 'closing' ? 'voltando no tempo…' : `marca aberta em ${escapeHtml(obvFmtTime(imp.openedAt))}`}</small></div><button class="chip-btn" data-obv-imp-end>${imp.status === 'closing' ? 'Retomar' : 'Consumir'}</button></div>`);
    for (const m of obvMachinesLive()) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>⚙️ Máquina${m.name ? ` — ${escapeHtml(m.name)}` : ''}</strong><small>${m.steps.length} ${m.steps.length === 1 ? 'ação' : 'ações'} · a cada ${obvMachineEveryMin(m)} min · próxima em <span data-obv-mc-next="${escapeHtml(m.id)}">${obvFmtClock(obvMs(m.nextAt) - Date.now())}</span> · acaba em <span data-obv-mc-left="${escapeHtml(m.id)}">${obvFmtClock(obvMs(m.untilMs) - Date.now())}</span></small>${m.last ? `<small>último ciclo: ${escapeHtml(obvCut(m.last, 160))}</small>` : ''}</div></div>`);   // 9h
    const rp = obvUI.replica;
    if (rp && rp.holder === currentUser.uid) {
        const copy = rp.copy && OBV.MECHANISM_BY_HOUR[rp.copy.hour] ? rp.copy : null;
        const when = obvReplicaLive(rp) ? `ativa até ${escapeHtml(obvFmtTime(rp.untilMs))}` : 'encerrada';
        rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>🛡️ Réplica — ${when}</strong><small>${copy ? `cópia guardada: ${copy.hour}h ${escapeHtml(OBV.MECHANISM_BY_HOUR[copy.hour].name)}${copy.fromName ? ` (de ${escapeHtml(copy.fromName)})` : ''}` : 'nenhuma cópia guardada'}</small></div>${copy ? '<button class="chip-btn" data-obv-copy-use>Usar cópia</button>' : ''}</div>`);
    }
    for (const b of obvUI.blackmails || []) {
        if (obvBlackmailOpen(b)) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>🕵️ Chantagem — ${escapeHtml(b.targetName || 'alguém')}</strong><small>${escapeHtml(fmtGold(b.price))} até ${escapeHtml(obvFmtTime(b.untilMs))}</small></div><button class="chip-btn" data-obv-bm-end="${escapeHtml(b.target)}">Cancelar</button></div>`);
        else if (b.status === 'paid') rows.push(`<div class="obv-row obv-row-off"><div class="obv-row-main"><strong>🕵️ Chantagem — ${escapeHtml(b.targetName || 'alguém')}</strong><small>pago: ${escapeHtml(fmtGold(b.price))}${(Number(b.escrow) || 0) > 0 ? ' (guardado)' : ''}</small></div></div>`);
        else rows.push(`<div class="obv-row obv-row-off"><div class="obv-row-main"><strong>🕵️ Chantagem — ${escapeHtml(b.targetName || 'alguém')}</strong><small>prazo vencido — publicando o vazamento…</small></div></div>`);
    }
    for (const il of obvUI.myIllusions || []) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>🪄 Ilusão — ${escapeHtml(il.targetName || 'alguém')}</strong><small>como "${escapeHtml(obvIllusionOf(il.target)?.name || '…')}"</small></div><button class="chip-btn" data-obv-il-end="${escapeHtml(il.target)}">Desfazer</button></div>`);
    if (obvPauseLive(obvUI.pause) && obvUI.pause.holder === currentUser.uid) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>⏸️ Pausa</strong><small>o app está congelado para os outros · acaba em <span id="obv-pause-left">${obvFmtClock(obvUI.pause.untilMs - Date.now())}</span></small></div><button class="chip-btn" data-obv-pause-open>Transferir</button></div>`);
    for (const c of obvUI.myChannels || []) rows.push(`<div class="obv-row"><div class="obv-row-main"><strong>💬 Comunicação — ${escapeHtml(c.targetName)}</strong><small>espaço reservado</small></div><button class="chip-btn" data-obv-chan-open="${escapeHtml(c.id)}">Abrir</button><button class="chip-btn" data-obv-chan-end="${escapeHtml(c.id)}">Desfazer</button></div>`);
    return rows.length ? `<h3 class="eco-h3">Ativos agora</h3>${rows.join('')}` : '';
}
function renderOblivionPanels() {
    const box = $('#obv-panels');
    const s = oblivionNow();
    if (!box || !s) return;
    const rows = OBV.MECHANISMS.map((m) => {
        const ready = !!OBV_HANDLERS[m.hour];
        return `<div class="obv-row${ready ? '' : ' obv-row-off'}"><div class="obv-row-main"><strong>${m.hour}h · ${m.name}</strong> <span class="obv-cost">${m.cost ? `custa ${m.cost}` : 'grátis'}</span><small>${escapeHtml(m.who)}</small></div><button class="chip-btn" data-obv-use="${m.hour}"${ready ? '' : ' disabled'}>${ready ? 'Usar' : 'em breve'}</button></div>`;
    }).join('');
    const users = (obvUI.users || []).map((u) => `<option value="${escapeHtml(u.uid)}">${escapeHtml(u.name)}</option>`).join('');
    box.innerHTML = `
        ${obvActiveHTML()}
        <h3 class="eco-h3">🕛 As 12 horas</h3>${rows}
        <h3 class="eco-h3">🤝 Passar o Relógio adiante</h3>
        <p class="obv-line">O Relógio é um item único. Quem ficar com ele abre o aplicativo; você perde o app e os poderes. A idade e a energia não vão junto: quem recebe começa aos ${OBV.AGE_START} anos.</p>
        <div class="obv-actions"><button class="secondary-btn" id="obv-gift-btn">Presentear</button></div>
        <div class="obv-gift" id="obv-gift-box" hidden><select class="obv-select" id="obv-gift-user">${users || '<option value="">Ninguém para presentear</option>'}</select><button class="primary-btn compact" id="obv-gift-go">Entregar</button></div>
        <p class="obv-line">Guardar é abrir mão do Relógio sem entregar a ninguém: você fica sem o app e sem os poderes, a sua conta continua como está, e quem tiver o código do dono pode forjá-lo de novo.</p>
        <div class="obv-actions"><button class="secondary-btn" id="obv-store-btn">Guardar o Relógio</button></div>`;
    $('#obv-gift-btn')?.addEventListener('click', async () => {
        await oblivionLoadUsers();
        const g = $('#obv-gift-box');
        const sel = $('#obv-gift-user');
        if (!g || !sel) return;
        g.hidden = false;
        sel.innerHTML = (obvUI.users || []).length ? obvUI.users.map((u) => `<option value="${escapeHtml(u.uid)}">${escapeHtml(u.name)}</option>`).join('') : '<option value="">Ninguém para presentear</option>';
    });
    $('#obv-gift-go')?.addEventListener('click', () => { const uid = $('#obv-gift-user')?.value; const u = (obvUI.users || []).find((x) => x.uid === uid); if (uid && u) void oblivionGiftTo(uid, u.name); });
    $('#obv-store-btn')?.addEventListener('click', () => { void oblivionStore(); });
}

/* ---------- aviso (popup) da hora escolhida ---------- */
function obvCostLine(hour, source = 'holder') {
    const m = OBV.MECHANISM_BY_HOUR[hour];
    if (source === 'clip') {
        const c = clipState();
        const pair = obvUI.pair;
        const n = OBV.clipLevel(c, hour);
        const all = pair ? pair.steps.map((h) => `${OBV.clipLevel(c, h)} da ${h}h`).join(' + ') : `${n} ${n === 1 ? 'joia encaixada' : 'joias encaixadas'} da ${hour}h`;
        return `Gasta ${all} · nível ${n}: ${OBV.clipLevelText(hour, n)}`;
    }
    if (source === 'copy') return 'Grátis — é a cópia guardada';
    if (source === 'mark') {
        const have = obvUI.myMark ? OBV.energyNow(obvMarkState(obvUI.myMark)).energy : 0;
        return m.cost ? `Custa ${m.cost} da sua energia emprestada · você tem ${have}` : 'Grátis';
    }
    const s = oblivionNow();
    const have = s ? OBV.energyNow(s).energy : 0;
    return m.cost ? `Custa ${m.cost} de energia · você tem ${have}` : 'Grátis';
}
function obvOptionsHTML(hour) {
    const s = oblivionNow();
    const mech = OBV.MECHANISM_BY_HOUR[hour];
    const note = (t) => `<p class="obv-pop-note">${escapeHtml(t)}</p>`;
    const sel = (id, items, cur, label) => `<label class="obv-label">${label}<select class="obv-select" id="${id}">${items.map((o) => `<option value="${escapeHtml(String(o.value))}"${String(o.value) === String(cur) ? ' selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}</select></label>`;
    const users = obvUI.users || [];
    let html = '';
    if (hour === 12) {
        html += note(`Você tem ${s.age} anos. Vai para ${Math.max(OBV.AGE_START, s.age - OBV.REJUVENATE_YEARS)}.`);
        if (obvMarkIsOpen()) html += '<p class="obv-pop-warn">A marca temporal está aberta: você não pode se rejuvenecer.</p>';
        return html;
    }
    if (!OBV_HANDLERS[hour]) return html + note('Esta hora ainda não foi construída.');
    if (mech.target) {
        const target = users.some((u) => u.uid === obvUI.popTarget) ? obvUI.popTarget : '';
        html += sel('obv-user', [{ value: '', label: 'Escolha a pessoa…' }, ...users.map((u) => ({ value: u.uid, label: u.name }))], target, 'Em quem');
        if (!users.length) html += note('Ninguém para mirar agora.');
    }
    if (mech.undo === 'none') html += '<p class="obv-pop-warn">⚠️ Não tem volta.</p>';
    return html + (obvExtraOptions(hour) || '');
}
/* Campos extras de cada hora (o destino do Teletransporte, o valor da Chantagem…). */
function obvExtraOptions(hour) {
    const note = (t) => `<p class="obv-pop-note">${escapeHtml(t)}</p>`;
    const users = obvUI.users || [];
    const fx = (key, std) => clipFx(key) || std;   // a Presilha: o nível das joias encaixadas muda os limites
    if (hour === 9) return obvMachineBuilderHTML();
    if (hour === 1) return note('Abre uma marca temporal na pessoa escolhida: o app inteiro volta a este momento quando você consumir a marca — inclusive o que outras pessoas fizeram. Enquanto a marca estiver aberta, você não pode se rejuvenecer. Ela escolhe de quem vai se passar enquanto isso.');
    if (hour === 2) {
        return `<label class="obv-label">Quem vai olhar com você<select class="obv-select" id="obv-user2"><option value="">Ninguém — só eu</option>${users.map((u) => `<option value="${escapeHtml(u.uid)}">${escapeHtml(u.name)}</option>`).join('')}</select></label>` + note(`Por ${Math.round(fx('eyesMs', OBV.EYES_MS) / 3600000)} h. A pessoa não fica sabendo. Você pode encerrar antes.`);
    }
    if (hour === 7) {
        if (!obvUI.popTarget) return note('Escolha a pessoa para ver o baú.');
        if (!obvUI.popInv) return note('Carregando o baú…');
        const items = ECO ? ECO.ALL_MATERIALS.filter((m) => (obvUI.popInv[m.id] || 0) > 0 && !OBV.isUnique(m.id) && !m.unique) : [];
        if (!items.length) return note('O baú está vazio (ou só tem itens únicos).');
        return `<div class="obv-picks">${items.map((m) => `<label class="obv-pick"><span>${m.emoji} ${escapeHtml(m.name)} <small>(tem ${obvUI.popInv[m.id]})</small></span><input type="number" min="0" max="${obvUI.popInv[m.id]}" value="0" inputmode="numeric" data-obv-pick="${escapeHtml(m.id)}"></label>`).join('')}</div><p class="obv-pop-note" id="obv-pick-count"></p>` + note(`Até ${fx('piracyMax', OBV.PIRACY_MAX)} itens. A quantidade é por sua conta. Ela não fica sabendo.`);
    }
    if (hour === 11) return `<label class="obv-label">Primeira mensagem (opcional)<textarea id="obv-first-text" class="obv-textarea" maxlength="${fx('channelMax', OBV.CHANNEL_TEXT_MAX)}" rows="2" placeholder="Escreva…"></textarea></label>` + note('Ela não sabe quem você é. Ao desfazer, tudo é apagado para os dois.');
    if (hour === 3 && obvUI.popupSource === 'clip') {   // a 3h da Presilha não empresta horas: ela desfaz a marca de quem recebeu uma
        const marks = clipActive(3);
        return note('A 3h da Presilha não empresta horas: ela desfaz a marca de quem recebeu uma hora emprestada.')
            + (marks.length
                ? `<label class="obv-label">Qual marca<select class="obv-select" id="obv-clip-undo">${marks.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.label)}</option>`).join('')}</select></label>`
                : '<p class="obv-pop-warn">Não há nenhuma marca para desfazer agora.</p>');
    }
    if (hour === 3) {
        const hours = OBV.LENDABLE_HOURS.filter((h) => OBV_HANDLERS[h]);
        return `<label class="obv-label">Qual hora<select class="obv-select" id="obv-hour"><option value="">Escolha…</option>${hours.map((h) => `<option value="${h}">${h}h — ${escapeHtml(OBV.MECHANISM_BY_HOUR[h].name)}</option>`).join('')}</select></label>` + note('A pessoa usa por conta própria, gastando a energia dela (10, +1 a cada 6 min). Você pode desfazer; alguém sem marca quebra com o Olhos em você.');
    }
    if (hour === 10) {
        if (obvReplicaLive(obvUI.replica)) return '<p class="obv-pop-warn">A Réplica já está valendo.</p>';
        return note(`Por ${Math.round(fx('replicaMs', OBV.REPLICA_MS) / 60000)} min, o último poder usado contra você é anulado e fica guardado para um uso grátis. Uma cópia por vez.`);
    }
    if (hour === 4) {
        return `<label class="obv-label">Preço (gold)<input type="number" id="obv-bm-price" class="obv-number" min="1" max="${OBV.CHANT_MAX_GOLD}" value="500" inputmode="numeric"></label>`
            + `<label class="obv-label">Prazo em minutos (de 5 a ${Math.round(fx('chantMaxMs', OBV.CHANT_MAX_MS) / 60000)})<input type="number" id="obv-bm-min" class="obv-number" min="5" max="${Math.round(fx('chantMaxMs', OBV.CHANT_MAX_MS) / 60000)}" value="60" inputmode="numeric"></label>`
            + note('Ela recebe um ultimato sem saber quem mandou. Se pagar, está resolvido e o gold fica guardado para você (cai na sua conta assim que o app abrir). Se não pagar até o prazo, mensagens, extrato, posts e baú dela são publicados no feed em nome do Relógio de Bolso. Você pode cancelar antes do prazo.');
    }
    if (hour === 6) {
        if (!obvUI.popTarget) return note('Escolha a pessoa que vai ver o app falso.');
        const t = (obvUI.users || []).find((u) => u.uid === obvUI.popTarget);
        const items = ECO ? ECO.ALL_MATERIALS.filter((m) => !OBV.isUnique(m.id) && !m.unique) : [];
        return `<label class="obv-label">Nome que a ilusão mostra<input type="text" id="obv-il-name" class="obv-text" maxlength="${OBV.ILLUSION_NAME_MAX}" value="${escapeHtml(t?.name || '')}"></label>`
            + `<label class="obv-label">Foto (link, opcional)<input type="text" id="obv-il-avatar" class="obv-text" maxlength="300" placeholder="https://…"></label>`
            + `<label class="obv-label">Gold<input type="number" id="obv-il-gold" class="obv-number" min="0" value="0" inputmode="numeric"></label>`
            + `<h4 class="obv-h4">Baú</h4><div class="obv-picks obv-il-inv">${items.map((m) => `<label class="obv-pick"><span>${m.emoji} ${escapeHtml(m.name)}</span><input type="number" min="0" max="${OBV.ILLUSION_QTY_MAX}" value="0" inputmode="numeric" data-obv-pick="${escapeHtml(m.id)}"></label>`).join('')}</div>`
            + `<label class="obv-label">Posts (um por linha)<textarea id="obv-il-posts" class="obv-textarea" rows="3" maxlength="1500" placeholder="O que a ilusão mostra que ela postou…"></textarea></label>`
            + `<label class="obv-label">Mensagens (uma por linha, "quem: texto")<textarea id="obv-il-msgs" class="obv-textarea" rows="3" maxlength="1500" placeholder="Bia: adorei seu post!"></textarea></label>`
            + note('Todos veem a ilusão, inclusive ela: nome, foto, posts e uma vitrine de gold e baú no perfil; as mensagens e o app inteiro só ela vê. Não tem prazo: dura até você desfazer ou até ela tentar usar algo que a ilusão mostra.');
    }
    if (hour === 5) {
        if (obvPauseLive(obvUI.pause)) return '<p class="obv-pop-warn">A pausa já está valendo.</p>';
        return note(`Por ${Math.round(fx('pauseMs', OBV.PAUSE_MS) / 60000)} min o app congela para todo mundo, menos para você. Enquanto isso, transfira gold e itens entre as contas pelo painel de transferências. Ninguém fica sabendo quem foi.`);
    }
    if (hour === 8) {
        if (!obvUI.popTarget) return note('Escolha a conta de origem.');
        const d = obvUI.popData;
        if (!d) return note('Carregando a conta…');
        if (d.failed) return '<p class="obv-pop-warn">Não consegui ler essa conta (regras v6.2.0 publicadas?).</p>';
        const dests = [{ uid: currentUser.uid, name: 'Eu' }, ...users.filter((u) => u.uid !== obvUI.popTarget)];
        const items = ECO ? ECO.ALL_MATERIALS.filter((m) => (d.inv[m.id] || 0) > 0 && !OBV.isUnique(m.id) && !m.unique) : [];
        const list = (title, rows) => `<h4 class="obv-h4">${title}</h4>${rows.length ? `<div class="obv-tp-list">${rows.join('')}</div>` : '<p class="obv-pop-note">Nada por aqui.</p>'}`;
        const posts = d.posts.map((p) => `<label class="obv-check"><input type="checkbox" data-obv-tp-post="${escapeHtml(p.id)}"><span><b>${escapeHtml(obvWhen(p.at))}</b> — ${escapeHtml(obvCut(p.text, 90))}</span></label>`);
        const msgs = d.msgs.map((m) => `<label class="obv-check"><input type="checkbox" data-obv-tp-msg="${escapeHtml(`${m.col}|${m.id}`)}"><span><b>${escapeHtml(obvWhen(m.at))}</b> <small>${escapeHtml(m.where)}</small> — ${escapeHtml(obvCut(m.text, 90))}</span></label>`);
        return `<label class="obv-label">Para onde<select class="obv-select" id="obv-user2">${dests.map((u) => `<option value="${escapeHtml(u.uid)}">${escapeHtml(u.name)}</option>`).join('')}</select></label>`
            + `<label class="obv-label">Gold <small>(a origem tem ${escapeHtml(fmtGold(d.gold))})</small><input type="number" id="obv-tp-gold" class="obv-number" min="0" max="${d.gold}" value="0" inputmode="numeric"></label>`
            + (items.length ? `<div class="obv-picks">${items.map((m) => `<label class="obv-pick"><span>${m.emoji} ${escapeHtml(m.name)} <small>(tem ${d.inv[m.id]})</small></span><input type="number" min="0" max="${d.inv[m.id]}" value="0" inputmode="numeric" data-obv-pick="${escapeHtml(m.id)}"></label>`).join('')}</div>` : '<p class="obv-pop-note">Baú vazio (ou só com itens únicos).</p>')
            + list(`Posts (${posts.length})`, posts) + list(`Mensagens (${msgs.length})`, msgs)
            + '<p class="obv-pop-note" id="obv-pick-count"></p>' + note('O que for escolhido muda de dono e some da origem. Ela não fica sabendo.');
    }
    return '';
}
function obvReadSelection() {
    const v = (id) => $(id)?.value;
    return {
        userUid: v('#obv-user') || '',
        userUid2: v('#obv-user2') || '',
        price: Math.floor(Number(v('#obv-bm-price')) || 0),
        minutes: Math.floor(Number(v('#obv-bm-min')) || 0),
        ilName: v('#obv-il-name') || '',
        ilAvatar: v('#obv-il-avatar') || '',
        ilGold: Math.floor(Number(v('#obv-il-gold')) || 0),
        ilPosts: v('#obv-il-posts') || '',
        ilMsgs: v('#obv-il-msgs') || '',
        hour: Math.floor(Number(v('#obv-hour')) || 0),
        undoTarget: v('#obv-clip-undo') || '',   // 3h da Presilha: qual marca desfazer
        text: v('#obv-first-text') || '',
        picks: $$('[data-obv-pick]').map((el) => ({ id: el.dataset.obvPick, qty: Math.floor(Number(el.value) || 0) })).filter((p) => p.qty > 0),
        gold: Math.floor(Number(v('#obv-tp-gold')) || 0),
        posts: $$('[data-obv-tp-post]:checked').map((el) => el.dataset.obvTpPost),
        msgs: $$('[data-obv-tp-msg]:checked').map((el) => el.dataset.obvTpMsg),
        mcSteps: obvMachineDraft().steps.map((st) => ({ item: st.item, name: st.name || '', emoji: st.emoji || '', from: st.from, fromName: st.fromName || '', action: st.action, arg: String(st.arg || '') })),   // 9h
        mcEveryMin: Math.floor(Number(v('#obv-mc-every')) || 0),
        mcName: v('#obv-mc-name') || ''
    };
}
async function obvLoadTargetInv(uid) {
    obvUI.popInv = null;
    if (!uid) return;
    try {
        const s = await getDoc(doc(db, 'users', uid));
        const inv = s.exists() ? s.data()?.inv : null;
        obvUI.popInv = inv && typeof inv === 'object' ? inv : {};
    } catch (err) { console.warn('Relógio: baú indisponível', err?.message); obvUI.popInv = {}; }
}
function obvBindTeleport() {
    const ok = $('#obv-pop-ok');
    const count = $('#obv-pick-count');
    const update = () => {
        const gold = Math.floor(Number($('#obv-tp-gold')?.value) || 0);
        const items = $$('[data-obv-pick]').filter((el) => Math.floor(Number(el.value) || 0) > 0).length;
        const posts = $$('[data-obv-tp-post]:checked').length;
        const msgs = $$('[data-obv-tp-msg]:checked').length;
        const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
        if (count) count.textContent = `${fmtGold(gold)} · ${plural(items, 'item', 'itens')} · ${plural(posts, 'post', 'posts')} · ${plural(msgs, 'mensagem', 'mensagens')}.`;
        if (ok) ok.disabled = gold <= 0 && !items && !posts && !msgs;
    };
    $$('#obv-pop-options input').forEach((el) => el.addEventListener('input', update));
    update();
}
function obvBindPicks() {
    const ok = $('#obv-pop-ok');
    const count = $('#obv-pick-count');
    const update = () => {
        const max = clipFx('piracyMax') || OBV.PIRACY_MAX;
        const n = $$('[data-obv-pick]').filter((el) => Math.floor(Number(el.value) || 0) > 0).length;
        if (count) count.textContent = `${n} de ${max} itens escolhidos.`;
        if (ok) ok.disabled = n === 0 || n > max;
    };
    $$('[data-obv-pick]').forEach((el) => el.addEventListener('input', update));
    update();
}
async function obvRenderOptions(hour) {
    clipRun.level = obvUI.popupSource === 'clip' ? clipLevelNow(hour) : 0;   // a Presilha desenha a hora no nível das joias encaixadas
    const tp = clipFx('teleport') || { posts: OBV.TELEPORT_POSTS_MAX, msgs: OBV.TELEPORT_MSGS_MAX, dm: OBV.TELEPORT_DM_MAX };
    if (hour === 7) await obvLoadTargetInv(obvUI.popTarget);
    if (hour === 8) await obvLoadOriginData(obvUI.popTarget, tp);
    const box = $('#obv-pop-options');
    if (box) { box.classList.toggle('obv-pop-scroll', hour === 8 || hour === 6 || hour === 9); box.innerHTML = obvOptionsHTML(hour); }
    const cost = $('#obv-pop-cost');
    if (cost) cost.textContent = obvCostLine(hour, obvUI.popupSource);
    const ok = $('#obv-pop-ok');
    if (ok) ok.disabled = obvUI.popupSource === 'clip' && hour === 3 ? !clipActive(3).length : !OBV_HANDLERS[hour];
    if (hour === 9) obvBindMachine();
    $('#obv-user')?.addEventListener('change', (e) => { obvUI.popTarget = e.target.value; void obvRenderOptions(hour); });
    if (hour === 7 && obvUI.popTarget && obvUI.popInv) obvBindPicks();
    if (hour === 8 && obvUI.popTarget && obvUI.popData) obvBindTeleport();
}
async function openOblivionPopup(hour, source = 'holder') {
    const mech = OBV?.MECHANISM_BY_HOUR[hour];
    if (!mech) return;
    if (source === 'mark' && obvUI.myMark?.hour !== hour) { showToast('Esse poder não está mais com você.', 'info'); return; }
    if (source === 'copy' && obvUI.replica?.copy?.hour !== hour) { showToast('A cópia não está mais guardada.', 'info'); return; }
    if (source === 'holder' && !oblivionNow()) return;
    if (source === 'clip' && !OBV.clipCanUse(clipState(), hour)) { showToast('Essa skill está bloqueada: encaixe pelo menos 1 joia dessa hora na grade.', 'warn'); return; }
    obvUI.pair = null;
    obvUI.popupHour = hour;
    obvUI.popupSource = source;
    obvUI.popTarget = obvUI.lastTarget[hour] || '';
    obvUI.popInv = null;
    obvUI.popData = null;
    if (hour === 9) { obvUI.mcDraft = null; await oblivionLoadUsers(true); }   // 9h: os baús de todo mundo, como estão agora
    await oblivionLoadUsers();
    const title = $('#obv-pop-title');
    if (title) title.textContent = `${hour}h — ${mech.name}${source === 'mark' ? ' (emprestada)' : (source === 'copy' ? ' (cópia grátis)' : (source === 'clip' ? ` (Presilha · nível ${clipLevelNow(hour)})` : ''))}`;
    const text = $('#obv-pop-text');
    if (text) text.textContent = mech.text;
    const okBtn = $('#obv-pop-ok');
    if (okBtn) okBtn.textContent = 'Confirmar';
    const back = $('#obv-pop-back');
    if (back) back.hidden = true;
    await obvRenderOptions(hour);
    openModal('oblivion-popup');
}

/* ---------- wiring ---------- */
document.addEventListener('click', (e) => {
    const t = e.target;
    const use = t.closest?.('[data-obv-use]');
    if (use && !use.disabled) { oblivionSelect(Number(use.dataset.obvUse), true); return; }
    const eyesOpenBtn = t.closest?.('[data-obv-eyes-open]');
    if (eyesOpenBtn) { void obvEyesOpen(eyesOpenBtn.dataset.obvEyesOpen); return; }
    const eyesEndBtn = t.closest?.('[data-obv-eyes-end]');
    if (eyesEndBtn) { void obvEyesEnd(eyesEndBtn.dataset.obvEyesEnd); return; }
    const chanOpenBtn = t.closest?.('[data-obv-chan-open]');
    if (chanOpenBtn) { void obvChanOpen(chanOpenBtn.dataset.obvChanOpen); return; }
    const chanEndBtn = t.closest?.('[data-obv-chan-end]');
    if (chanEndBtn) { void obvChanEnd(chanEndBtn.dataset.obvChanEnd); return; }
    if (t.closest?.('[data-close-modal="obv-chan-modal"]')) obvChanCloseModal();
    if (t.closest?.('[data-obv-pause-open]')) { void obvPauseOpen(); return; }
    if (t.closest?.('[data-obv-bm-pay]')) { void obvBlackmailPay(); return; }
    const bmEndBtn = t.closest?.('[data-obv-bm-end]');
    if (bmEndBtn) { void obvBlackmailEnd(bmEndBtn.dataset.obvBmEnd); return; }
    const ilEndBtn = t.closest?.('[data-obv-il-end]');
    if (ilEndBtn) { void obvIllusionEnd(ilEndBtn.dataset.obvIlEnd); return; }
    if (t.closest?.('#obv-fake-close')) { obvUI.illusionDismissed = true; obvIllusionHide(); return; }   // 6h: fechar não é usar
    if (t.closest?.('#obv-illusion-app')) { void obvIllusionBreak(); return; }   // 6h: ela tentou usar algo da ilusão
    if (t.closest?.('[data-obv-imp-end]')) { void obvImpostorConsume(); return; }   // 1h: consumir a marca
    const fakePost = t.closest?.('[data-obv-fake-post]');
    if (fakePost && fakePost.dataset.obvFakePost === currentUser?.uid) void obvIllusionBreak();   // 6h: ela tocou num post da ilusão
    if (t.closest?.('[data-obv-mark-use]')) { if (obvUI.myMark) void openOblivionPopup(obvUI.myMark.hour, 'mark'); return; }
    if (t.closest?.('[data-obv-copy-use]')) { const c = obvUI.replica?.copy; if (c) void openOblivionPopup(c.hour, 'copy'); return; }
    const markEndBtn = t.closest?.('[data-obv-mark-end]');
    if (markEndBtn) { void obvMarkEnd(markEndBtn.dataset.obvMarkEnd); return; }
    const markBreakBtn = t.closest?.('[data-obv-mark-break]');
    if (markBreakBtn) { void obvMarkBreak(markBreakBtn.dataset.obvMarkBreak); return; }
});
$('#obv-pz-from')?.addEventListener('change', () => { void obvPauseLoadFrom(); });
document.addEventListener('change', (e) => { if (e.target?.id === 'obv-imp-as') void obvImpostorSetAs(e.target.value); else if (e.target?.id === 'obv-imp-as-holder') void obvImpostorSetAsHolder(e.target.value); });   // 1h: de quem a pessoa marcada — e o portador — vão se passar
$('#obv-pz-go')?.addEventListener('click', () => { void obvPauseTransfer(); });
$('#obv-chan-send')?.addEventListener('click', () => { void obvChanSend(); });
$('#obv-chan-text')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void obvChanSend(); } });
$('#obv-pop-ok')?.addEventListener('click', () => {
    const hour = obvUI.popupHour;
    if (!hour) return;
    const sel = obvReadSelection(hour);
    if (sel.userUid && obvUI.popupSource !== 'copy') obvUI.lastTarget[hour] = sel.userUid;
    if (obvUI.pair) { void clipPairNext(sel); return; }   // skill combinada: primeiro a outra joia; no fim, as duas
    void oblivionUse(hour, sel, obvUI.popupSource);
});
$('#obv-pop-back')?.addEventListener('click', () => { const p = obvUI.pair; if (p && p.i > 0) { p.i--; void clipPairShowStep(); } });
document.addEventListener('click', (e) => { if (e.target?.closest?.('[data-close-modal="oblivion-popup"]')) { obvUI.pair = null; clipRun.level = 0; } });
$('#oblivion-forge-btn')?.addEventListener('click', () => { void oblivionForge(); });

/* =====================================================================
   PRESILHA 🧷 (v12.0) — a segunda arma do Oblívio: joias numa grade
   Existe uma só no mundo. Não tem energia nem idade. Cada hora usada no
   app (por quem a tem) deixa um rastro; cada rastro coletado dá 1 joia
   da hora, que fica na caixa. A grade tem 12 encaixes: quantas joias do
   mesmo tipo estão encaixadas é o nível da skill (1 a 3). Usar a skill
   gasta todas as joias encaixadas daquele tipo; as da caixa são reserva.
   Duas joias diferentes lado a lado formam uma skill combinada: as duas
   horas em um só procedimento, cada uma no seu nível, gastando as joias
   dos dois tipos.
   Quem tem uma arma do Oblívio não tem a outra. O registro de unicidade
   é oblivion_weapons/arma_presilha (regras v6.9.0): holder = quem está
   com ela; '' = guardada; frags = joias soltas na caixa; slots = a grade.
   ===================================================================== */
const clipAppOpen = () => $('#app-clip')?.classList.contains('active') === true;
const clipFreshWorld = () => ({ trails: [], eyes: [], marks: [], blackmails: [], illusions: [], machines: [], replicas: [], channels: [] });
const clipUI = { world: clipFreshWorld(), sig: '', collecting: '', pick: null, busy: false, seq: false, quiet: false, migrateFailed: false };
let clipRegistryUnsub = null;
let clipWorldUnsubs = [];
const clipName = (uid) => (uid === currentUser?.uid ? 'você' : ((obvUI.users || []).find((u) => u.uid === uid)?.name || 'alguém'));
/* A skill da Presilha roda no nível das joias encaixadas: as horas leem daqui enquanto ela acontece. */
const clipRun = { level: 0 };
const clipLv = () => clipRun.level;
const clipFx = (key) => (clipRun.level >= 1 ? OBV.clipEffect(key, clipRun.level) : null);
const clipLevelNow = (hour) => (OBV && clipIsHolder() ? OBV.clipLevel(clipState(), hour) : 0);

/* ---------- o registro: quem está com ela ---------- */
function clipWatchRegistry() {
    if (clipRegistryUnsub || !currentUser || !OBV) return;
    try {
        clipRegistryUnsub = onSnapshot(clipRegistryRef(), (snap) => {
            clipRegistry = snap.exists() ? (snap.data() || {}) : null;
            void oblivionLock(clipOnRegistry);
        }, (err) => {
            console.warn('Presilha: registro indisponível', err?.message);
            clipRegistry = undefined;
            clipUnwatchWorld();
            renderHomeIcons();
        });
    } catch (err) { console.warn('Presilha: registro indisponível', err?.message); }
}
/* Registro antigo (v11.2: usos por hora, sem grade): vira joias — até 3 de cada hora na caixa, grade vazia. */
async function clipMigrate() {
    if (!OBV || !clipIsHolder() || clipUI.migrateFailed || !OBV.clipNeedsMigrate(clipRegistry)) return false;
    try {
        const next = await obvRunTransaction(db, async (tx) => {
            const ref = clipRegistryRef();
            const d = (await tx.get(ref)).data() || {};
            if (d.holder !== currentUser.uid) throw new Error('A Presilha não está com você.');
            const c = OBV.clipNormalize(d);   // o que passa de 3 fica de fora
            if (OBV.clipNeedsMigrate(d)) await tx.update(ref, { frags: c.frags, slots: c.slots });
            return c;
        });
        clipRegistry = { ...(clipRegistry || {}), frags: next.frags, slots: next.slots };
        showToast('🧷 Presilha atualizada: seus usos viraram joias na caixa (no máximo 3 de cada hora).', 'info', 7000);
        return true;
    } catch (err) {
        console.warn('Presilha: não consegui atualizar o registro', err?.message);
        clipUI.migrateFailed = true;   // sem as regras novas o registro antigo não aceita a grade; tenta de novo na próxima carga
        showToast('A Presilha ainda está no formato antigo: publique as regras novas (v6.9.0) no Console do Firebase para ela virar joias.', 'warn', 9000);
        return false;
    }
}
/* O registro mudou (ou chegou a primeira leitura): abre ou fecha o app. */
async function clipOnRegistry() {
    renderHomeIcons();
    if (!currentUser || !economyState) return;
    if (clipIsHolder()) {
        if (OBV.clipNeedsMigrate(clipRegistry)) await clipMigrate();
        if (economyState.inv?.[OBV.CLIP_ID] !== 1) {
            try { await saveEconomy({ inv: { ...(economyState.inv || {}), [OBV.CLIP_ID]: 1 } }); }   // o item acompanha o registro
            catch (err) { console.warn('Presilha: não consegui guardar o item no baú', err?.message); }
        }
        clipWatchWorld();
        if (clipAppOpen()) renderClip();
    } else {
        clipUnwatchWorld();
        if (clipAppOpen()) closeApp();
        const root = $('#clip-root');
        if (root) root.innerHTML = '';
        // O registro é a verdade: quem não está com ela não fica com o item no baú.
        if (clipRegistry !== undefined && economyState.inv?.[OBV.CLIP_ID]) {
            const inv = { ...economyState.inv };
            delete inv[OBV.CLIP_ID];
            try { await saveEconomy({ inv }); } catch (err) { console.warn('Presilha: não consegui tirar o item do baú', err?.message); }
        }
    }
}
function clipUnwatch() {
    if (clipRegistryUnsub) { try { clipRegistryUnsub(); } catch { /* segue */ } clipRegistryUnsub = null; }
    clipUnwatchWorld();
    clipUI.sig = '';
    clipUI.collecting = '';
    clipUI.pick = null;
    clipUI.busy = false;
    clipUI.seq = false;
    clipUI.quiet = false;
    clipUI.migrateFailed = false;
}
/* Quem está com a Presilha enxerga a magia do mundo inteiro (é o que ela desfaz) e os rastros. */
function clipWatchWorld() {
    if (clipWorldUnsubs.length || !currentUser || !OBV) return;
    const quiet = (what) => (err) => { console.info(`Presilha: ${what} indisponível (regras v6.9.0 publicadas?)`, err?.message || ''); };
    const watch = (col, key, what) => {
        try {
            clipWorldUnsubs.push(onSnapshot(collection(db, col), (s) => { clipUI.world[key] = s.docs.map((d) => ({ id: d.id, ...(d.data() || {}) })); clipRenderSoon(); }, quiet(what)));
        } catch (err) { quiet(what)(err); }
    };
    watch('oblivion_trails', 'trails', 'rastros');
    watch('oblivion_eyes', 'eyes', 'olhos');
    watch('oblivion_marks', 'marks', 'marcas');
    watch('oblivion_blackmail', 'blackmails', 'ultimatos');
    watch('oblivion_illusion', 'illusions', 'ilusões');
    watch('oblivion_machines', 'machines', 'máquinas');
    watch('oblivion_replica', 'replicas', 'réplicas');
    watch('oblivion_channels', 'channels', 'espaços');
}
function clipUnwatchWorld() {
    clipWorldUnsubs.forEach((u) => { try { u(); } catch { /* segue */ } });
    clipWorldUnsubs = [];
    clipUI.world = clipFreshWorld();
}
function clipRenderSoon() { clipUI.sig = ''; clipTickOnce(); }
/* Uma vez por segundo, com o app aberto: redesenha só se algo mudou. */
function clipTickOnce() {
    // O item acompanha o registro: se o baú ficou sem ele (a conta voltou no tempo, ou a Pausa congelou a escrita), repõe.
    if (clipIsHolder() && economyState && economyState.inv?.[OBV.CLIP_ID] !== 1 && !obvIsFrozen() && Date.now() >= (clipUI.itemRetryAt || 0)) {
        clipUI.itemRetryAt = Date.now() + 10000;
        void clipOnRegistry();
    }
    if (!clipAppOpen()) return;
    const sig = clipSig();
    if (sig === clipUI.sig) return;
    clipUI.sig = sig;
    renderClipPanels();
}
const clipSig = () => {
    const c = clipState();
    if (!c || !clipIsHolder()) return 'none';
    const w = clipUI.world;
    return JSON.stringify([c.frags, c.slots, c.lastTrail, clipUI.pick, clipUI.busy, w.trails.map((t) => `${t.id}:${t.collectedBy || ''}`), w.eyes.length, w.marks.length, w.blackmails.length, w.illusions.length, w.machines.length, w.replicas.length, w.channels.length, obvUI.pause?.untilMs || 0, obvUI.impostor?.id || '', obvUI.impostor?.status || '', obvIsFrozen(), clipUI.collecting]);
};

/* ---------- Mesa de Trabalho: criar (ou assumir) a Presilha ---------- */
/* Por que não dá para criar agora ('' = pode). */
function clipCraftBlock() {
    if (!OBV || !currentUser || !economyState) return 'o app ainda não carregou';
    if (obvIsHolder()) return 'quem está com o Relógio de Bolso não pode criar a Presilha (quem tem uma arma do Oblívio não tem a outra)';
    if (clipRegistry && clipRegistry.holder === currentUser.uid) return 'ela já está com você';
    if (clipRegistry && clipRegistry.holder) return `ela já existe e está com ${clipRegistry.holderName || 'alguém'}`;
    return '';
}
/* O registro é a verdade: cria se não existe, assume se está guardada. Diz se acabou de nascer. */
async function clipClaim() {
    if (!OBV || !currentUser) return null;
    let claim;
    try {
        claim = await obvRunTransaction(db, async (tx) => {
            const ref = clipRegistryRef();
            const snap = await tx.get(ref);
            const name = String(currentUserProfile?.name || '').slice(0, 60);
            if (!snap.exists()) {
                await tx.set(ref, { holder: currentUser.uid, holderName: name, createdAt: serverTimestamp(), ...OBV.clipFresh() });
                return { created: true };
            }
            const d = snap.data() || {};
            if (d.holder) throw new Error(d.holder === currentUser.uid ? 'A Presilha já está com você.' : 'A Presilha já está com outra pessoa.');
            await tx.update(ref, { holder: currentUser.uid, holderName: name });
            return { created: false };
        });
    } catch (err) { console.warn('Presilha: não consegui criar', err?.message); return null; }
    try {   // o registro como ficou no servidor (com o instante do nascimento resolvido)
        const s = await getDoc(clipRegistryRef());
        clipRegistry = s.exists() ? (s.data() || {}) : null;
    } catch (err) { console.warn('Presilha: registro indisponível', err?.message); }
    return claim;
}
/* O passado: a magia que estava ATIVA quando a Presilha nasceu entra como rastro ('birth_...'),
   com a idade que tinha. Cada efeito entra uma vez só (o id é fixo). */
async function clipBirthTrails() {
    if (!OBV || !currentUser) return 0;
    let born = 0;
    try {
        const s = await getDoc(clipRegistryRef());
        const d = s.exists() ? (s.data() || {}) : {};
        if (d.holder !== currentUser.uid) return 0;
        born = obvMs(d.createdAt);
    } catch (err) { console.warn('Presilha: registro indisponível', err?.message); return 0; }
    if (!born) return 0;
    const list = async (col) => {
        try { return (await getDocs(collection(db, col))).docs.map((d) => ({ id: d.id, ...(d.data() || {}) })); }
        catch (err) { console.warn(`Presilha: ${col} indisponível`, err?.message); return []; }
    };
    const one = async (ref) => { try { const s = await getDoc(ref); return s.exists() ? (s.data() || {}) : null; } catch { return null; } };
    const jobs = [];
    const add = (hour, col, id, at, untilMs = null) => {
        const a = obvMs(at);
        const u = untilMs == null ? null : obvMs(untilMs);
        if (!(a > 0) || a > born || (u !== null && u <= born)) return;   // só o que estava ativo no nascimento
        jobs.push({ hour: String(hour), at: a, untilMs: u, src: { col, id } });
    };
    const imp = await one(obvImpostorRef());
    if (imp && imp.status === 'open') add(1, 'oblivion_impostor', 'current', imp.openedAt);
    for (const e of await list('oblivion_eyes')) add(2, 'oblivion_eyes', e.id, e.createdAt, e.untilMs);
    for (const m of await list('oblivion_marks')) add(3, 'oblivion_marks', m.id, m.createdAt);
    for (const b of await list('oblivion_blackmail')) if (b.status === 'open') add(4, 'oblivion_blackmail', b.id, b.createdAt, b.untilMs);
    const p = await one(obvPauseRef());
    if (p) add(5, 'oblivion_pause', 'current', p.startedAt, p.untilMs);
    for (const il of await list('oblivion_illusion')) add(6, 'oblivion_illusion', il.id, il.createdAt);
    for (const mc of await list('oblivion_machines')) add(9, 'oblivion_machines', mc.id, mc.startedAt, mc.untilMs);
    for (const r of await list('oblivion_replica')) add(10, 'oblivion_replica', r.id, obvMs(r.untilMs) - OBV.REPLICA_MS, r.untilMs);   // a Réplica não guarda quando abriu: vale a duração dela
    for (const ch of await list('oblivion_channels')) add(11, 'oblivion_channels', ch.id, ch.createdAt);
    let n = 0;
    for (const j of jobs) {
        try { await setDoc(doc(db, 'oblivion_trails', `birth_${j.src.col}_${j.src.id}`), { ...j, collectedBy: null, gained: null }); n++; }
        catch (err) { console.warn('Presilha: não consegui registrar a magia que já existia', j.src.col, j.src.id, err?.message); }
    }
    return n;
}

/* ---------- o rastro que cada uso deixa (escrito pelo app de quem usou a hora) ---------- */
async function obvWriteTrail(hour, tr) {
    if (!OBV || !currentUser || !tr) return;
    const at = Date.now();
    const data = { hour: String(hour), at, untilMs: tr.instant ? at : (tr.untilMs ?? null), src: { col: tr.col, id: tr.id }, collectedBy: null, gained: null };
    try { await addDoc(collection(db, 'oblivion_trails'), data); }
    catch (err) { console.warn('Presilha: não consegui deixar o rastro', err?.message); }   // sem as regras v6.9.0 o rastro não entra; a hora funcionou
}

/* ---------- usar a hora como se fosse o portador ---------- */
const clipBlocked = () => 'Essa skill está bloqueada: encaixe pelo menos 1 joia dessa hora na grade.';
/* Roda a hora no nível das joias encaixadas. Devolve { ok, text } — sem gastar nada. */
async function clipRunHour(hour, sel = {}) {
    const handler = OBV_HANDLERS[hour];
    if (!handler) return { ok: false, text: 'Esta hora não é da Presilha.' };
    if (obvIsFrozen()) { showToast('O app está congelado pela Pausa.', 'warn'); return { ok: false, text: '' }; }
    await oblivionLoadUsers();
    const lv = clipLevelNow(hour);
    if (lv < 1) { showToast(clipBlocked(), 'warn'); return { ok: false, text: '' }; }
    clipRun.level = lv;
    try {
        const res = await handler(sel, null, 'clip');
        if (!res || res.ok === false) { if (res?.text) showToast(res.text, 'warn'); return { ok: false, text: res?.text || '' }; }
        return { ok: true, text: res.text || '' };
    } catch (err) { console.warn('Presilha:', err); showToast(err?.message || 'Não consegui usar esta hora.', 'error'); return { ok: false, text: '' }; }
    finally { clipRun.level = 0; }
}
async function clipUse(hour, sel = {}) {
    if (!OBV || !clipIsHolder()) { showToast('A Presilha não está com você.', 'warn'); return false; }
    if (!OBV.clipCanUse(clipState(), hour)) { showToast(clipBlocked(), 'warn'); return false; }
    const res = await clipRunHour(hour, sel);
    if (!res.ok) return false;
    const spent = await clipSpend([hour]);   // as joias só são gastas se o efeito aconteceu
    closeModal('oblivion-popup');
    if (res.text) showToast(`${res.text}${spent ? '' : ' (não consegui gastar as joias)'}`, 'success', 5000);
    clipRenderSoon();
    return true;
}
/* Gasta todas as joias encaixadas das horas (o registro confere). */
async function clipSpend(hours) {
    const keys = [...new Set((Array.isArray(hours) ? hours : [hours]).map((h) => OBV.clipKey(h)))];
    try {
        const slots = await obvRunTransaction(db, async (tx) => {
            const ref = clipRegistryRef();
            const d = (await tx.get(ref)).data() || {};
            const c = OBV.clipNormalize(d);
            if (d.holder !== currentUser.uid || !keys.every((k) => OBV.clipLevel(c, k) >= 1)) throw new Error('Sem joia encaixada para gastar.');
            const next = c.slots.map((x) => (keys.includes(x) ? '' : x));
            await tx.update(ref, { slots: next });
            return next;
        });
        clipRegistry = { ...(clipRegistry || {}), slots };   // o app já sabe: um segundo clique não gasta duas vezes
        return true;
    } catch (err) { console.warn('Presilha: não consegui gastar as joias', err?.message); return false; }
}

/* ---------- skill combinada: as duas horas em um só procedimento ---------- */
/* A 1h age por último: assim o que a outra joia fez não cai dentro da marca temporal (e não volta com ela). */
const clipPairOrder = (a, b) => [Number(a), Number(b)].sort((x, y) => (x === 1 ? 1 : (y === 1 ? -1 : x - y)));
async function openClipPair(a, b) {
    const c = clipState();
    if (!OBV || !c || !clipIsHolder()) return;
    if (!OBV.clipAdjacent(c, a, b)) { showToast('Essas joias não estão lado a lado na grade.', 'warn'); return; }
    if (obvIsFrozen()) { showToast('O app está congelado pela Pausa.', 'warn'); return; }
    const steps = clipPairOrder(a, b);
    if (steps.includes(3) && !clipActive(3).length) { showToast('A 3h só desfaz: não há nenhuma marca para desfazer agora.', 'info'); return; }
    await oblivionLoadUsers();
    obvUI.pair = { steps, i: 0, sels: {} };
    obvUI.popupSource = 'clip';
    await clipPairShowStep();
    openModal('oblivion-popup');
}
async function clipPairShowStep() {
    const pair = obvUI.pair;
    if (!pair) return;
    const hour = pair.steps[pair.i];
    obvUI.popupHour = hour;
    obvUI.popTarget = obvUI.lastTarget[hour] || '';
    obvUI.popInv = null;
    obvUI.popData = null;
    if (hour === 9) { obvUI.mcDraft = null; await oblivionLoadUsers(true); }   // 9h: os baús de todo mundo, como estão agora
    const gems = pair.steps.map((h) => OBV.CLIP_GEM_BY_HOUR[h]);
    const title = $('#obv-pop-title');
    if (title) title.textContent = `${gems.map((g) => `${g.emoji} ${g.name}`).join(' + ')} — passo ${pair.i + 1} de ${pair.steps.length}`;
    const text = $('#obv-pop-text');
    if (text) text.textContent = `${hour}h · ${OBV.MECHANISM_BY_HOUR[hour].name} (nível ${clipLevelNow(hour)})`;
    await obvRenderOptions(hour);
    const ok = $('#obv-pop-ok');
    if (ok) ok.textContent = pair.i === pair.steps.length - 1 ? 'Usar as duas' : 'Próxima joia →';
    const back = $('#obv-pop-back');
    if (back) back.hidden = pair.i === 0;
}
async function clipPairNext(sel) {
    const pair = obvUI.pair;
    if (!pair) return;
    pair.sels[pair.steps[pair.i]] = sel;
    if (pair.i < pair.steps.length - 1) { pair.i++; await clipPairShowStep(); return; }
    const { steps, sels } = pair;
    obvUI.pair = null;
    clipRun.level = 0;
    closeModal('oblivion-popup');
    await clipPairRun(steps, sels);
}
/* Cada joia só é gasta se a sua parte aconteceu (a Réplica anulou? a pausa já estava valendo? então ela fica). */
async function clipPairRun(steps, sels) {
    if (!OBV || !clipIsHolder()) return;
    const done = [];
    for (const hour of steps) {
        if (hour === 3) {   // a 3h não se usa: desfaz a marca escolhida
            const target = sels[3]?.undoTarget || '';
            const what = clipActive(3).find((a) => a.id === target);
            if (!what) { showToast('Essa marca já não existe.', 'info'); continue; }
            try { await clipUndoRun(3, target); showToast(`🧷 Desfeito: ${what.label}.`, 'info', 4000); done.push(3); }
            catch (err) { showToast(err?.message || 'Não consegui desfazer a marca.', 'error'); }
            continue;
        }
        const res = await clipRunHour(hour, sels[hour] || {});
        if (res.ok) { done.push(hour); if (res.text) showToast(res.text, 'success', 5000); }
    }
    if (done.length && !(await clipSpend(done))) showToast('Não consegui gastar as joias.', 'warn');
    clipRenderSoon();
}

/* ---------- desfazer a magia em andamento ---------- */
/* O que está ativo no mundo e pode ser desfeito pela Presilha em cada hora. */
function clipActive(hour) {
    const w = clipUI.world;
    const now = Date.now();
    const out = [];
    if (hour === 1) {   // só a marca aberta: a que já está voltando termina sozinha (com quem a abriu)
        const m = obvUI.impostor;
        if (m && m.status === 'open') out.push({ id: 'current', label: `a marca temporal${m.targetName ? ` em ${m.targetName}` : ''}` });
    } else if (hour === 2) {
        for (const e of w.eyes) if (OBV.eyesOpen(e, now)) out.push({ id: e.id, label: `os olhos em ${e.targetName || clipName(e.id)}` });
    } else if (hour === 3) {
        for (const m of w.marks) out.push({ id: m.id, label: `a marca da ${m.hour}h em ${m.targetName || clipName(m.id)}` });
    } else if (hour === 4) {
        for (const b of w.blackmails) {
            if (obvBlackmailOpen(b, now)) out.push({ id: b.id, label: `o ultimato para ${clipName(b.id)} (${fmtGold(b.price)})` });
            else if (b.status === 'paid' && (Number(b.escrow) || 0) === 0) out.push({ id: b.id, label: `o ultimato pago para ${clipName(b.id)}` });
        }
    } else if (hour === 5) {
        const p = obvUI.pause;
        if (obvPauseLive(p, now)) out.push({ id: 'current', label: p.holder === currentUser?.uid ? 'a pausa que você abriu' : `a pausa de ${clipName(p.holder)}`, transfer: p.holder === currentUser?.uid && clipLevelNow(8) >= 1 });
    } else if (hour === 6) {
        for (const il of w.illusions) out.push({ id: il.id, label: `a ilusão em ${il.targetName || clipName(il.id)}` });
    } else if (hour === 9) {
        for (const d of w.machines) if (obvMachinesOf(d).some((m) => obvMachineLive(m, now))) out.push({ id: d.id, label: `as máquinas de ${d.holderName || clipName(d.id)}` });
    } else if (hour === 10) {
        for (const r of w.replicas) if (obvReplicaLive(r, now)) out.push({ id: r.id, label: `a Réplica de ${r.holderName || clipName(r.id)}` });
    } else if (hour === 11) {
        for (const ch of w.channels) out.push({ id: ch.id, label: `o espaço com ${ch.targetName || clipName(ch.target)}` });
    }
    return out;
}
async function clipUndo(hour, target) {
    if (!OBV || !clipIsHolder()) return;
    if (!OBV.clipCanUndo(clipState(), hour)) { showToast(clipBlocked(), 'warn'); return; }
    if (hour !== 5 && obvIsFrozen()) { showToast('O app está congelado pela Pausa.', 'warn'); return; }
    const what = clipActive(hour).find((a) => a.id === target);
    if (!what) { showToast('Essa magia já não existe.', 'info'); return; }
    const n = clipLevelNow(hour);
    const ok = await gvConfirm({ emoji: '🧷', title: 'Desfazer com a Presilha?', message: `A Presilha desfaz ${what.label}. Gasta ${n === 1 ? 'a joia encaixada' : `as ${n} joias encaixadas`} da ${hour}h.`, okLabel: 'Desfazer' });
    if (!ok) return;
    try { await clipUndoRun(hour, target); }
    catch (err) { showToast(err?.message || 'Não consegui desfazer.', 'error'); return; }
    const spent = await clipSpend([hour]);
    if (hour !== 1) showToast(`🧷 Desfeito: ${what.label}.${spent ? '' : ' (não consegui gastar as joias)'}`, 'info', 5000);   // a 1h já avisa o que voltou
    clipRenderSoon();
}
async function clipUndoRun(hour, target) {
    if (hour === 1) {   // a marca aberta de qualquer um: o app inteiro volta ao que era quando ela foi aberta
        if (obvUI.impostor?.status !== 'open') throw new Error('Essa marca já está voltando no tempo.');
        if (!(await obvImpostorConsume(true, false))) throw new Error('Não consegui consumir a marca temporal.');
        return;
    }
    if (hour === 2) { await obvDeleteDoc(obvEyesRef(target)); return; }
    if (hour === 3) {
        try { await obvDeleteDoc(obvReplicaRef(target)); } catch { /* sem Réplica emprestada */ }
        try { await obvDeleteDoc(obvMachineRef(target)); } catch { /* sem máquinas */ }
        await obvDeleteDoc(obvMarkRef(target));
        return;
    }
    if (hour === 4) {
        await obvDeleteDoc(obvBlackmailRef(target));
        try { await obvDeleteDoc(obvBlackmailKeyRef(target)); } catch { /* já não existe */ }
        return;
    }
    if (hour === 5) { await obvDeleteDoc(obvPauseRef()); return; }
    if (hour === 6) { await obvIllusionWipe(target); return; }
    if (hour === 9) {
        await obvDeleteDoc(obvMachineRef(target));
        if (target === currentUser.uid) { obvMachineGen++; obvUI.machines = null; }   // um ciclo que já estava rodando não acontece
        return;
    }
    if (hour === 10) { await obvDeleteDoc(obvReplicaRef(target)); return; }
    if (hour === 11) {
        obvUI.chanEnding = target;
        try { await obvChanWipe(target); } finally { obvUI.chanEnding = null; }
        return;
    }
    throw new Error('Essa hora não pode ser desfeita.');
}

/* ---------- coletar os rastros: cada um dá 1 joia da hora ---------- */
async function clipCollect(trailId) {
    if (!OBV || !clipIsHolder() || !trailId || clipUI.collecting) return;
    clipUI.collecting = trailId;
    clipRenderSoon();
    try {
        const got = await obvRunTransaction(db, async (tx) => {
            const tref = doc(db, 'oblivion_trails', trailId);
            const cref = clipRegistryRef();
            const [ts, cs] = await Promise.all([tx.get(tref), tx.get(cref)]);
            if (!ts.exists()) throw new Error('Esse rastro não existe mais.');
            const t = ts.data() || {};
            if (t.collectedBy) throw new Error('Esse rastro já foi coletado.');
            const d = cs.data() || {};
            if (d.holder !== currentUser.uid) throw new Error('A Presilha não está com você.');
            const c = OBV.clipNormalize(d);
            const worth = OBV.clipTrailWorth(t, obvMs(d.createdAt));
            if (worth < 1) throw new Error('Esse rastro não vale nada: a magia já tinha acabado quando a Presilha nasceu.');
            if (OBV.clipAtMax(c, t.hour)) throw new Error('Você já tem 3 joias dessa hora (na caixa e na grade).');
            const next = OBV.clipGain(c, t.hour, worth);
            await tx.update(tref, { collectedBy: currentUser.uid, collectedAt: serverTimestamp(), gained: worth });
            await tx.update(cref, { frags: next.frags, lastTrail: trailId });
            return { hour: OBV.clipKey(t.hour), worth, frags: next.frags };
        });
        clipRegistry = { ...(clipRegistry || {}), frags: got.frags, lastTrail: trailId };
        const local = clipUI.world.trails.find((t) => t.id === trailId);
        if (local) local.collectedBy = currentUser.uid;
        const gem = OBV.CLIP_GEM_BY_HOUR[Number(got.hour)];
        const mech = OBV.MECHANISM_BY_HOUR[Number(got.hour)];
        showToast(`✨ +${got.worth} ${gem.name} ${gem.emoji} (${got.hour}h${mech ? ` · ${mech.name}` : ''}) — ${OBV.clipTotal(clipState(), got.hour)} de ${OBV.CLIP_MAX_LEVEL}`, 'success', 4000);
    } catch (err) { showToast(err?.message || 'Não consegui coletar o rastro.', 'error'); }
    finally { clipUI.collecting = ''; clipRenderSoon(); }
}
async function clipCollectAll() {
    if (clipUI.collecting) return;
    const born = clipBornMs();
    const ids = clipUI.world.trails.filter((t) => !t.collectedBy && OBV.clipTrailWorth(t, born) >= 1).map((t) => t.id);
    for (const id of ids) {
        const t = clipUI.world.trails.find((x) => x.id === id);
        if (!t || OBV.clipAtMax(clipState(), t.hour)) continue;   // a caixa dessa hora já está cheia
        await clipCollect(id);
    }
}

/* ---------- a grade: encaixar, devolver, mover ---------- */
async function clipGridOp(fn) {
    if (!OBV || !clipIsHolder() || clipUI.busy) return;   // (numa sequência, quem segura é clipGridSeq)
    clipUI.busy = true;
    if (!clipUI.quiet) clipRenderSoon();
    try {
        const next = await obvRunTransaction(db, async (tx) => {
            const ref = clipRegistryRef();
            const d = (await tx.get(ref)).data() || {};
            if (d.holder !== currentUser.uid) throw new Error('A Presilha não está com você.');
            const c = OBV.clipNormalize(d);
            const out = fn(c);
            if (!out) throw new Error('Não dá para fazer isso.');
            const patch = {};
            if (JSON.stringify(out.frags) !== JSON.stringify(c.frags)) patch.frags = out.frags;
            if (JSON.stringify(out.slots) !== JSON.stringify(c.slots)) patch.slots = out.slots;
            if (Object.keys(patch).length) await tx.update(ref, patch);
            return out;
        });
        clipRegistry = { ...(clipRegistry || {}), frags: next.frags, slots: next.slots };
    } catch (err) { showToast(err?.message || 'Não consegui mexer na grade.', 'warn'); }
    finally { clipUI.busy = false; if (!clipUI.quiet) clipRenderSoon(); }
}
const clipSocketAt = (i, hour) => clipGridOp((c) => OBV.clipSocket(c, i, hour));
const clipUnsocketAt = (i) => clipGridOp((c) => OBV.clipUnsocket(c, i));
const clipReplaceAt = (i, hour) => clipGridOp((c) => OBV.clipReplace(c, i, hour));
/* Uma sequência de trocas na grade, sem redesenhar no meio: cada passo é uma troca conferida pelas regras. */
async function clipGridSeq(steps) {
    if (!OBV || !clipIsHolder() || clipUI.busy || clipUI.seq) return;
    clipUI.seq = true;
    clipUI.quiet = true;
    clipRenderSoon();
    try { for (const step of steps) { if (clipIsHolder()) await step(); } }
    finally { clipUI.seq = false; clipUI.quiet = false; clipRenderSoon(); }
}
/* Devolver tudo: um encaixe de cada vez (os que estiverem vazios são pulados, sem aviso). */
const clipReturnAll = () => clipGridSeq(Array.from({ length: OBV?.CLIP_SLOTS || 0 }, (_, i) => () => (OBV.clipIsGem(clipState()?.slots[i]) ? clipGridOp((c) => OBV.clipUnsocket(c, i)) : null)));
/* Mover para um encaixe vazio (2 passos) ou trocar duas joias de lugar (3 passos). */
function clipMoveTo(from, to) {
    const a = clipState()?.slots[from], b = clipState()?.slots[to];
    if (from === to || !OBV.clipIsGem(a)) return;
    return clipGridSeq([
        () => clipGridOp((c) => OBV.clipUnsocket(c, from)),                         // a joia volta para a caixa
        () => (OBV.clipIsGem(b) ? clipGridOp((c) => OBV.clipReplace(c, to, a)) : null),   // a que estava lá sai; a nossa entra
        () => clipGridOp((c) => (OBV.clipIsGem(b) ? OBV.clipSocket(c, from, b) : OBV.clipSocket(c, to, a)))   // (encaixe vazio: só encaixa)
    ]);
}
/* Toque num encaixe: depende do que está escolhido (uma joia da caixa ou uma joia já encaixada). */
async function clipSlotTap(i) {
    const c = clipState();
    if (!c || clipUI.busy || clipUI.seq || !(i >= 0 && i < OBV.CLIP_SLOTS)) return;
    const pick = clipUI.pick;
    const here = c.slots[i];
    if (pick?.type === 'box') {
        clipUI.pick = null;
        if (!here) await clipSocketAt(i, pick.hour);
        else if (here !== pick.hour) await clipReplaceAt(i, pick.hour);
    } else if (pick?.type === 'slot') {
        clipUI.pick = null;
        if (pick.i !== i) await clipMoveTo(pick.i, i);
    } else if (OBV.clipIsGem(here)) clipUI.pick = { type: 'slot', i };
    clipRenderSoon();
}
/* Toque numa joia da caixa: escolhe (ou solta) a joia. */
function clipGemTap(hour) {
    const c = clipState();
    if (!c || clipUI.seq || !OBV.clipIsGem(hour)) return;
    const pick = clipUI.pick;
    if (pick?.type === 'box' && pick.hour === hour) { clipUI.pick = null; clipRenderSoon(); return; }
    if (OBV.clipBox(c, hour) < 1) {
        showToast(OBV.clipLevel(c, hour) >= OBV.CLIP_MAX_LEVEL ? 'Todas as joias desse tipo já estão na grade.' : 'Você não tem essa joia na caixa: colete um rastro da hora.', 'info');
        return;
    }
    clipUI.pick = { type: 'box', hour };
    clipRenderSoon();
}

/* ---------- trocar de mãos ---------- */
async function clipGiftTo(uid, name) {
    if (!clipIsHolder() || !uid || uid === currentUser.uid) return;
    if (obvRegistry?.holder === uid) { showToast('Quem está com o Relógio não pode receber a Presilha.', 'warn'); return; }
    const ok = await gvConfirm({ emoji: '🧷', title: 'Entregar a Presilha?', message: `${name} vai receber a Presilha. Você perde o aplicativo e os poderes; as joias e a grade vão junto.`, okLabel: 'Entregar' });
    if (!ok) return;
    await obvCleanupPowers();   // encerra o que estava ativo em seu nome antes de entregar
    try {
        await obvRunTransaction(db, async (tx) => {
            const cref = clipRegistryRef();
            const c = (await tx.get(cref)).data() || {};
            if (c.holder !== currentUser.uid) throw new Error('A Presilha não está mais com você.');
            const ref = ecoUserRef();
            const d = (await tx.get(ref)).data() || {};
            const inv = { ...(d.inv || {}) };
            delete inv[OBV.CLIP_ID];
            await tx.update(ref, { inv });
            await tx.set(doc(collection(db, 'gifts')), { from: currentUser.uid, fromName: currentUserProfile.name || 'Alguém', to: uid, status: 'pending', createdAt: serverTimestamp(), materialId: OBV.CLIP_ID, materialQty: 1 });
            await tx.update(cref, { holder: uid, holderName: String(name || '').slice(0, 60) });
        });
        clipRegistry = { ...(clipRegistry || {}), holder: uid, holderName: name || '' };
        await reloadEconomyFromServer();
        await clipOnRegistry();
        showToast(`🧷 Presilha entregue a ${name}. O app sumiu da sua tela.`, 'info', 6000);
    } catch (err) { showToast(err?.message || 'Não consegui entregar a Presilha.', 'error'); }
}
/* Guardar: quem está com ela abre mão sem entregar a ninguém. O registro fica sem portador
   e quem montar a receita na Mesa de Trabalho fica com ela (as joias continuam lá). */
async function clipStore() {
    if (!clipIsHolder()) return;
    const ok = await gvConfirm({ emoji: '🧷', title: 'Guardar a Presilha?', message: 'Você fica sem a Presilha e sem os poderes, e a sua conta continua como está. Qualquer pessoa pode criar a Presilha de novo na Mesa de Trabalho: quem montar a receita fica com ela.', okLabel: 'Guardar' });
    if (!ok) return;
    await obvCleanupPowers();
    try {
        await obvRunTransaction(db, async (tx) => {
            const cref = clipRegistryRef();
            const c = (await tx.get(cref)).data() || {};
            if (c.holder !== currentUser.uid) throw new Error('A Presilha não está mais com você.');
            const ref = ecoUserRef();
            const d = (await tx.get(ref)).data() || {};
            const inv = { ...(d.inv || {}) };
            delete inv[OBV.CLIP_ID];
            await tx.update(ref, { inv });
            await tx.update(cref, { holder: '', holderName: '' });
        });
        clipRegistry = { ...(clipRegistry || {}), holder: '', holderName: '' };
        await reloadEconomyFromServer();
        await clipOnRegistry();
        showToast('🧷 Presilha guardada. Quem montar a receita na Mesa de Trabalho fica com ela.', 'info', 6000);
    } catch (err) { showToast(err?.message || 'Não consegui guardar a Presilha.', 'error'); }
}

/* ---------- o app ---------- */
function renderClip() {
    const root = $('#clip-root');
    if (!root) return;
    if (!clipIsHolder()) { root.innerHTML = ''; return; }
    root.innerHTML = `<div id="clip-status"></div><div id="clip-panels"></div>
        <h3 class="eco-h3">🤝 Passar a Presilha adiante</h3>
        <p class="obv-line">A Presilha é um item único: existe uma só no mundo. Quem ficar com ela abre o aplicativo; você perde o app e os poderes. As joias e a grade vão junto.</p>
        <div class="obv-actions"><button class="secondary-btn" id="clip-gift-btn">Presentear</button></div>
        <div class="obv-gift" id="clip-gift-box" hidden><select class="obv-select" id="clip-gift-user"></select><button class="primary-btn compact" id="clip-gift-go">Entregar</button></div>
        <p class="obv-line">Guardar é abrir mão da Presilha sem entregar a ninguém: a sua conta continua como está, e quem montar a receita na Mesa de Trabalho fica com ela.</p>
        <div class="obv-actions"><button class="secondary-btn" id="clip-store-btn">Guardar a Presilha</button></div>`;
    $('#clip-gift-btn')?.addEventListener('click', async () => {
        await oblivionLoadUsers();
        const g = $('#clip-gift-box');
        const sel = $('#clip-gift-user');
        if (!g || !sel) return;
        g.hidden = false;
        sel.innerHTML = (obvUI.users || []).length ? obvUI.users.map((u) => `<option value="${escapeHtml(u.uid)}">${escapeHtml(u.name)}</option>`).join('') : '<option value="">Ninguém para presentear</option>';
    });
    $('#clip-gift-go')?.addEventListener('click', () => { const uid = $('#clip-gift-user')?.value; const u = (obvUI.users || []).find((x) => x.uid === uid); if (uid && u) void clipGiftTo(uid, u.name); });
    $('#clip-store-btn')?.addEventListener('click', () => { void clipStore(); });
    clipUI.sig = '';
    renderClipPanels();
    void oblivionLoadUsers().then(clipRenderSoon);
}
function renderClipPanels() {
    const status = $('#clip-status');
    const box = $('#clip-panels');
    const c = clipState();
    if (!status || !box || !c || !clipIsHolder()) return;
    const born = clipBornMs();
    const esc = escapeHtml;
    const mechOf = (h) => OBV.MECHANISM_BY_HOUR[Number(h)];
    const gemOf = (h) => OBV.CLIP_GEM_BY_HOUR[Number(h)];
    const gemStyle = (g) => `--gem:${g.color};--gem-light:${g.light}`;
    const pick = clipUI.pick;
    const pickGem = pick ? gemOf(pick.type === 'box' ? pick.hour : c.slots[pick.i]) : null;
    const pending = clipUI.world.trails
        .map((t) => ({ t, worth: OBV.clipTrailWorth(t, born) }))
        .filter((x) => !x.t.collectedBy && x.worth >= 1)
        .sort((a, b) => obvMs(b.t.at) - obvMs(a.t.at));
    const inBox = OBV.CLIP_FRAG_KEYS.reduce((n, k) => n + OBV.clipBox(c, k), 0);
    const inGrid = c.slots.filter((x) => OBV.clipIsGem(x)).length;
    status.innerHTML = `<div class="obv-stats">
        <div class="obv-stat"><span>Na caixa</span><strong id="clip-box-count">${inBox}</strong><small>${inBox === 1 ? 'joia solta' : 'joias soltas'}</small></div>
        <div class="obv-stat"><span>Na grade</span><strong id="clip-grid-count">${inGrid}</strong><small>de ${OBV.CLIP_SLOTS} encaixes</small></div>
    </div>
    <p class="obv-line" id="clip-status-text">Cada rastro coletado dá <b>1 joia</b> da hora. Quantas joias do mesmo tipo estão <b>encaixadas na grade</b> é o nível da skill (1 a 3); as da caixa são reserva. Usar a skill gasta todas as joias encaixadas dela.</p>`;
    // a grade
    const slotsHTML = c.slots.map((x, i) => {
        const g = OBV.clipIsGem(x) ? gemOf(x) : null;
        const linked = !!g && OBV.clipNeighbors(i).some((j) => OBV.clipIsGem(c.slots[j]) && c.slots[j] !== x);
        const picked = pick?.type === 'slot' && pick.i === i;
        const canDrop = pick?.type === 'box' && x !== pick.hour;
        return `<button class="clip-slot${g ? ' filled' : ''}${linked ? ' linked' : ''}${picked ? ' picked' : ''}${canDrop ? ' can-drop' : ''}" data-clip-slot="${i}"${g ? ` style="${gemStyle(g)}"` : ''} aria-label="Encaixe ${i + 1}: ${g ? `${g.name} (${x}h)` : 'vazio'}">${g ? `${g.emoji}<small>${x}h</small>` : ''}</button>`;
    }).join('');
    const hint = !pick ? 'Toque numa joia da caixa e depois num encaixe vazio. Toque numa joia encaixada para pegá-la.'
        : pick.type === 'box' ? `${pickGem.emoji} ${esc(pickGem.name)} escolhida: toque num encaixe vazio para encaixar (ou numa joia encaixada para trocar).`
        : `${pickGem.emoji} ${esc(pickGem.name)} pega: toque em outro encaixe para mover ou trocar de lugar — ou devolva à caixa.`;
    // a caixa
    const boxHTML = OBV.CLIP_GEMS.map((g) => {
        const k = String(g.hour);
        const n = OBV.clipBox(c, k), lv = OBV.clipLevel(c, k);
        const picked = pick?.type === 'box' && pick.hour === k;
        return `<button class="clip-gem${picked ? ' picked' : ''}${n < 1 ? ' empty' : ''}" data-clip-gem="${k}" style="${gemStyle(g)}" aria-label="${esc(g.name)}: ${n} na caixa, ${lv} na grade"><span class="clip-gem-emoji">${g.emoji}</span><span class="clip-gem-qty">×${n}</span><span class="clip-gem-name">${esc(g.name)}</span><small>${k}h · ${esc(mechOf(k)?.name || '?')}</small><span class="clip-pips">${Array.from({ length: OBV.CLIP_MAX_LEVEL }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span></button>`;
    }).join('');
    // os rastros
    const trailRows = pending.map(({ t, worth }) => {
        const mech = mechOf(t.hour), g = gemOf(t.hour);
        const old = born > 0 && obvMs(t.at) <= born;
        const full = OBV.clipAtMax(c, t.hour);
        return `<div class="obv-row"><div class="obv-row-main"><strong>${g.emoji} ${esc(g.name)} · ${esc(String(mech?.hour ?? t.hour))}h · ${esc(mech?.name || '?')}</strong><small>${esc(obvFmtTime(obvMs(t.at)))} · ${old ? 'magia que já estava no mundo' : 'uso novo'}${full ? ' · você já tem 3 dessa' : ''}</small></div><span class="obv-cost">+${worth}</span><button class="chip-btn accent" data-clip-collect="${esc(t.id)}"${clipUI.collecting || full ? ' disabled' : ''}>${full ? 'Cheia' : 'Coletar'}</button></div>`;
    }).join('');
    // as skills
    const skillRows = OBV.CLIP_FRAG_KEYS.map((k) => {
        const mech = mechOf(k), g = gemOf(k);
        const lv = OBV.clipLevel(c, k);
        const usable = OBV.CLIP_USE_HOURS.includes(Number(k));
        const what = usable ? `Nível ${Math.max(1, lv)}: ${OBV.clipLevelText(k, Math.max(1, lv))}` : 'A 3h não se usa: a Presilha só desfaz a marca de quem recebeu uma hora emprestada.';
        return `<div class="obv-row${lv >= 1 ? '' : ' obv-row-off'}"><div class="obv-row-main"><strong>${g.emoji} ${esc(g.name)} · ${k}h ${esc(mech?.name || '?')}</strong> <span class="obv-cost">${lv >= 1 ? `nível ${lv}` : 'sem joia encaixada'}</span><small>${esc(what)}</small></div>${usable ? `<button class="chip-btn" data-clip-use="${k}"${lv >= 1 ? '' : ' disabled'}>Usar</button>` : ''}</div>`;
    }).join('');
    // as skills combinadas: cada par de joias diferentes lado a lado
    const marks3 = clipActive(3);
    const pairRows = OBV.clipPairs(c).map((p) => {
        const ga = gemOf(p.a), gb = gemOf(p.b);
        const blocked = (p.a === '3' || p.b === '3') && !marks3.length;
        const what = p.a === '3' ? 'desfazer a marca' : mechOf(p.a)?.name || '?';
        const what2 = p.b === '3' ? 'desfazer a marca' : mechOf(p.b)?.name || '?';
        return `<div class="obv-row"><div class="obv-row-main"><strong>${ga.emoji} ${esc(ga.name)} + ${gb.emoji} ${esc(gb.name)}</strong><small>${esc(what)} + ${esc(what2)} · níveis ${p.la} e ${p.lb}${blocked ? ' · a 3h só desfaz: não há marca agora' : ''}</small></div><button class="chip-btn accent" data-clip-pair="${p.a}-${p.b}"${blocked ? ' disabled' : ''}>Usar as duas</button></div>`;
    }).join('');
    // desfazer
    const undoRows = [];
    for (const h of OBV.CLIP_UNDO_HOURS) {
        if (!OBV.clipCanUndo(c, h)) continue;
        for (const a of clipActive(h)) undoRows.push(`<div class="obv-row"><div class="obv-row-main"><strong>${gemOf(h).emoji} ${h}h · ${esc(mechOf(h)?.name || '?')}</strong><small>${esc(a.label)}</small></div>${a.transfer ? '<button class="chip-btn" data-obv-pause-open>Transferir</button>' : ''}<button class="chip-btn" data-clip-undo="${h}" data-clip-target="${esc(a.id)}">Desfazer</button></div>`);
    }
    box.innerHTML = `
        <h3 class="eco-h3">💎 A grade da Presilha</h3>
        <div class="clip-grid" id="clip-grid">${slotsHTML}</div>
        <p class="obv-line" id="clip-hint">${hint}</p>
        <div class="obv-actions">${pick?.type === 'slot' ? '<button class="chip-btn" id="clip-unsocket">Devolver à caixa</button>' : ''}<button class="chip-btn" id="clip-return-all"${inGrid ? '' : ' disabled'}>Devolver tudo</button></div>
        <h3 class="eco-h3">📦 Caixa de joias</h3>
        <div class="clip-box" id="clip-box">${boxHTML}</div>
        <h3 class="eco-h3">✨ Rastros para coletar (${pending.length})</h3>
        ${pending.length ? `${pending.length > 1 ? `<div class="obv-actions"><button class="secondary-btn" id="clip-collect-all"${clipUI.collecting ? ' disabled' : ''}>Coletar todos</button></div>` : ''}${trailRows}` : '<p class="obv-line">Nenhum rastro agora. Cada hora usada no app — por você ou por qualquer outra pessoa — deixa um rastro aqui.</p>'}
        <h3 class="eco-h3">✨ Skills</h3>${skillRows}
        <h3 class="eco-h3">🔗 Skills combinadas</h3>
        ${pairRows.length ? `<p class="obv-line">Duas joias diferentes lado a lado formam uma skill combinada: as duas horas em um só procedimento, cada uma no seu nível. Gasta as joias encaixadas dos dois tipos.</p>${pairRows}` : '<p class="obv-line">Nenhuma ainda: coloque duas joias diferentes lado a lado na grade.</p>'}
        <h3 class="eco-h3">↩️ Desfazer a magia</h3>
        ${undoRows.length ? undoRows.join('') : '<p class="obv-line">Nada para desfazer agora (ou não há joia encaixada da hora).</p>'}
        <p class="obv-line">A 12h (Rejuvenescer) é a idade do próprio Relógio: não é da Presilha.</p>`;
    $('#clip-collect-all')?.addEventListener('click', () => { void clipCollectAll(); });
    $('#clip-return-all')?.addEventListener('click', () => { clipUI.pick = null; void clipReturnAll(); });
    $('#clip-unsocket')?.addEventListener('click', () => { const i = clipUI.pick?.i; clipUI.pick = null; if (Number.isInteger(i)) void clipUnsocketAt(i); });
}

/* ---------- wiring ---------- */
document.addEventListener('click', (e) => {
    const t = e.target;
    const slot = t.closest?.('[data-clip-slot]');
    if (slot) { void clipSlotTap(Number(slot.dataset.clipSlot)); return; }
    const gem = t.closest?.('[data-clip-gem]');
    if (gem) { clipGemTap(gem.dataset.clipGem); return; }
    const use = t.closest?.('[data-clip-use]');
    if (use && !use.disabled) { void openOblivionPopup(Number(use.dataset.clipUse), 'clip'); return; }
    const pair = t.closest?.('[data-clip-pair]');
    if (pair && !pair.disabled) { const [a, b] = String(pair.dataset.clipPair).split('-'); void openClipPair(a, b); return; }
    const undo = t.closest?.('[data-clip-undo]');
    if (undo && !undo.disabled) { void clipUndo(Number(undo.dataset.clipUndo), undo.dataset.clipTarget || ''); return; }
    const col = t.closest?.('[data-clip-collect]');
    if (col && !col.disabled) { void clipCollect(col.dataset.clipCollect); return; }
});
