/* Probe v16 (v11.0.0 · etapa 4) — RELÓGIO DE BOLSO: a base + 2h, 3h, 5h, 7h, 8h, 10h e 11h
   base: forja por código (conferida pelas regras), registro de unicidade, mostrador,
   energia 10 (+10 por hora), idade 20→60 (1 ano por minuto só com o app aberto),
   Rejuvenescer grátis, perda de tudo aos 60 e entrega do Relógio;
   2h Olhos em você, 7h Pirataria, 11h Comunicação (regras v6.1.0 em miniatura);
   8h Teletransporte e 5h Pausa (regras v6.2.0 em miniatura: o portador move
   gold, itens, posts e mensagens entre contas; com a pausa, os outros não
   escrevem e os tempos deles param);
   3h Repassar e 10h Réplica (regras v6.3.0 em miniatura: a pessoa marcada usa
   a hora com energia própria, que as regras não deixam encher; a Réplica
   anula o poder usado contra ela e guarda uma cópia grátis).

   O código do dono NÃO fica no repositório. Para testar a forja com o código
   certo, o probe lê de OBV_FORGE_CODE, de OBV_FORGE_CODE_FILE ou do arquivo
   local /home/user/codigo-da-forja.txt. Sem ele, a parte do app é pulada. */
import { JSDOM } from 'jsdom';
import { readFileSync, existsSync } from 'fs';
import assert from 'assert';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(`${root}/index.html`, 'utf8');
let js = readFileSync(`${root}/js/app.js`, 'utf8');
const rules = readFileSync(`${root}/firestore.rules`, 'utf8');
const css = readFileSync(`${root}/css/style.css`, 'utf8');
const sw = readFileSync(`${root}/sw.js`, 'utf8');

const codeFile = process.env.OBV_FORGE_CODE_FILE || '/home/user/codigo-da-forja.txt';
const FORGE_CODE = (process.env.OBV_FORGE_CODE || (existsSync(codeFile) ? (readFileSync(codeFile, 'utf8').match(/[a-z0-9]{5}(?:-[a-z0-9]{5}){3}/i) || [''])[0] : '')).trim();
const sha = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
const normCode = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const hashInRules = (rules.match(/codeHash == '([0-9a-f]{64})'/) || [])[1] || '';

// ---------- Firestore de mentira (em memória) ----------
// Obs.: em código avaliado com eval, só declarações de FUNÇÃO ficam globais
// (let/const ficam no escopo do eval). Por isso o teste só chama funções.
// As regras v6.0.0, v6.1.0, v6.2.0 e v6.3.0 estão aqui em miniatura: leitura e escrita
// passam pelo mesmo crivo do arquivo firestore.rules (coleções do Relógio,
// extrato, conversas privadas, presentes, perfis, posts, chats e a pausa).
const W = 'arma_relogio_de_bolso';
const store = { users: {}, gifts: {}, market: {}, arena_matches: {}, oblivion_weapons: {}, posts: {}, chats_global: {}, chats_groups: {}, dms: {}, oblivion_eyes: {}, oblivion_channels: {}, oblivion_channel_keys: {}, oblivion_pause: {}, oblivion_marks: {}, oblivion_replica: {} };
let rulesPublished = false;   // regras v6.0.0 publicadas? (sem elas, o registro não existe para o app)
let rulesV61 = false;         // regras v6.1.0 publicadas? (Olhos em você, Comunicação)
let rulesV62 = false;         // regras v6.2.0 publicadas? (Teletransporte, Pausa)
let rulesV63 = false;         // regras v6.3.0 publicadas? (Repassar, Réplica)
const tms = (ms) => ({ toMillis: () => Date.now() + ms });
js = js
  .replace(/import \{ initializeApp \}[^;]+;/, `const initializeApp = () => ({});`)
  .replace(/import \{ getAuth[^;]+;/, `const getAuth = () => ({});
const signInWithEmailAndPassword = async () => { throw new Error('stub'); };
const createUserWithEmailAndPassword = async () => ({ user: { uid: 'u123' } });
const signOut = async () => {};
const onAuthStateChanged = (auth, cb) => { globalThis.__authCb = cb; };
const deleteUser = async () => {};
const updatePassword = async () => {};
const sendPasswordResetEmail = async () => {};`)
  .replace(/import \{ getFirestore[^;]+;/, `const getFirestore = () => ({});
const collection = (db, ...segs) => ({ col: segs.join('/') });
const doc = (db, col, id) => (typeof db === 'object' && db.col ? { col: db.col, id: id || 'id' + (++globalThis.__seq) } : { col, id: id || 'id' + (++globalThis.__seq) });   // doc(collection(db, 'x')) = documento novo; doc(db, 'x', id) = documento existente
const docsOf = (col) => Object.entries(globalThis.__store[col] || {}).map(([id, d]) => ({ id, data: () => d, ref: { col, id } }));
const snapOf = (ref) => { const d = globalThis.__store[ref.col]?.[ref.id]; return { exists: () => d !== undefined, data: () => d, id: ref.id, ref }; };
const deny = () => { throw new Error('Missing or insufficient permissions.'); };
const S = () => globalThis.__store;
const UID = () => globalThis.__uid;
const V61 = () => globalThis.__rulesV61;
const V62 = () => globalThis.__rulesV62;
const V63 = () => globalThis.__rulesV63;
const pauseNow = () => S().oblivion_pause.current;
const frozen = () => { const p = pauseNow(); return V62() && !!p && p.untilMs > Date.now() && p.holder !== UID(); };
const FAKE_AUTHOR_KEYS = ['userId', 'authorName', 'authorAvatar', 'authorCosmetics', 'authorCosmetic'];
const holderNow = () => (S().oblivion_weapons.arma_relogio_de_bolso || {}).holder === UID();
const eyesOpen = (t) => { const e = S().oblivion_eyes[t]; return !!e && e.untilMs > Date.now(); };
const eyesCompanion = (t) => { const e = S().oblivion_eyes[t]; return !!e && e.companion === UID(); };
const keyHolder = (id) => { const k = S().oblivion_channel_keys[id]; return !!k && k.holder === UID(); };
/* ---- v6.3.0: Repassar (marca) e Réplica ---- */
const markOf = (uid) => S().oblivion_marks[uid];
const lent = (hour) => V63() && !!markOf(UID()) && markOf(UID()).hour === hour;
const hasHour = (hour) => (V63() ? (holderNow() || (lent(hour) && !frozen())) : holderNow());
const canTeleport = () => hasHour(8);
const canReadAll = () => (V63() ? (holderNow() || lent(2) || lent(8)) : holderNow());
const canAnnul = () => V63() && (holderNow() || ((lent(2) || lent(3) || lent(7) || lent(8) || lent(11)) && !frozen()));
const only = (obj, allowed) => Object.keys(obj).every((k) => allowed.includes(k));
/* ---- leitura (regras v6.1.0) ---- */
const canRead = (col, d, id) => {
  const uid = UID();
  if (col === 'oblivion_pause') return V62();
  if (col.startsWith('users/') && col.endsWith('/ledger')) { const owner = col.split('/')[1]; return owner === uid || (V61() && (canReadAll() || (eyesOpen(owner) && eyesCompanion(owner)))); }
  if (col === 'oblivion_eyes') return V61() && (d.holder === uid || d.companion === uid);
  if (col === 'oblivion_channels') return V61() && (d.target === uid || keyHolder(id));
  if (col === 'oblivion_channel_keys') return V61() && d.holder === uid;
  if (col.startsWith('oblivion_channels/') && col.endsWith('/messages')) { const cid = col.split('/')[1]; const ch = S().oblivion_channels[cid]; return V61() && !!ch && (ch.target === uid || keyHolder(cid)); }
  if (col === 'dms') return d.members.includes(uid) || (V61() && canReadAll());
  if (col.startsWith('dm_')) { if (col.includes(uid)) return true; if (V61() && canReadAll()) return true; const room = S().dms[col]; return V61() && !!room && room.members.some((m) => eyesOpen(m) && eyesCompanion(m)); }
  if (col === 'oblivion_marks') return V63() && (id === uid || d.holder === uid || (eyesOpen(id) && eyesCompanion(id) && !markOf(uid)));
  if (col === 'oblivion_replica') return V63() && (id === uid || canAnnul());
  return true;   // perfis, posts e chats de canal: qualquer pessoa logada
};
/* A consulta só passa se as regras conseguem prová-la: o que depende do
   documento precisa estar nos filtros da consulta; o que depende só do
   caminho, do uid e de get() é avaliado aqui (como faz o Firestore). */
const hasFilter = (q, field, value) => q.filters.some((f) => f[0] === field && f[1] === '==' && f[2] === value);
const queryAllowed = (q) => {
  const uid = UID();
  const col = q.col;
  const isNew = col === 'oblivion_eyes' || col === 'oblivion_channels' || col === 'oblivion_channel_keys' || col === 'oblivion_pause' || col === 'oblivion_marks' || col === 'oblivion_replica' || col.startsWith('oblivion_channels/');
  if (!V61()) {
    if (isNew) return false;
    if (col.startsWith('users/') && col.endsWith('/ledger')) return col.split('/')[1] === uid;
    if (col === 'dms') return q.filters.some((f) => f[0] === 'members' && f[1] === 'array-contains' && f[2] === uid);
    if (col.startsWith('dm_')) return col.includes(uid);
    return true;
  }
  if (col.startsWith('users/') && col.endsWith('/ledger')) { const owner = col.split('/')[1]; return owner === uid || canReadAll() || (eyesOpen(owner) && eyesCompanion(owner)); }
  if (col.startsWith('dm_')) { if (col.includes(uid) || canReadAll()) return true; const room = S().dms[col]; return !!room && room.members.some((m) => eyesOpen(m) && eyesCompanion(m)); }
  if (col === 'dms') return canReadAll() || q.filters.some((f) => f[0] === 'members' && f[1] === 'array-contains' && f[2] === uid);
  if (col === 'oblivion_marks') return V63() && hasFilter(q, 'holder', uid);
  if (col === 'oblivion_replica') return false;
  if (col === 'oblivion_pause') return V62();
  if (col === 'oblivion_eyes') return hasFilter(q, 'holder', uid) || hasFilter(q, 'companion', uid);
  if (col === 'oblivion_channels') return hasFilter(q, 'target', uid);
  if (col === 'oblivion_channel_keys') return hasFilter(q, 'holder', uid);
  if (col.startsWith('oblivion_channels/') && col.endsWith('/messages')) { const cid = col.split('/')[1]; const ch = S().oblivion_channels[cid]; return !!ch && (ch.target === uid || keyHolder(cid)); }
  return true;
};
const msOf = (v) => v?.toMillis?.() ?? (typeof v === 'number' ? v : 0);
const runQuery = (q) => {
  if (!queryAllowed(q)) deny();
  let docs = docsOf(q.col);
  for (const f of q.filters) docs = docs.filter((x) => (f[1] === 'array-contains' ? (x.data()[f[0]] || []).includes(f[2]) : x.data()[f[0]] === f[2]));
  if (q.order) {
    const [field, dir] = q.order;
    const eq = q.filters.find((f) => f[1] === '==' && f[0] === field);
    // como no Firestore: filtro de igualdade num campo + ordem noutro campo
    // só roda com índice composto; sem ele a consulta é recusada.
    if (!eq && q.filters.length && !globalThis.__indexes[q.col + '|' + q.filters[0][0] + '|' + field]) {
      const e = new Error('The query requires an index. You can create it here: https://console.firebase.google.com/project/good-vibes/firestore/indexes?create_composite=abc');
      e.code = 'failed-precondition';
      throw e;
    }
    docs = docs.slice().sort((a, b) => (dir === 'desc' ? msOf(b.data()[field]) - msOf(a.data()[field]) : msOf(a.data()[field]) - msOf(b.data()[field])));
  }
  if (q.after) docs = docs.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).filter((d) => d.id > q.after);   // ordem por id (a padrão do Firestore)
  if (q.limit) docs = docs.slice(0, q.limit);
  return { empty: docs.length === 0, docs, size: docs.length, forEach: (fn) => docs.forEach(fn), docChanges: () => [] };
};
/* ---- escrita: oblivion_weapons e gifts (v6.0.0) ---- */
const ALLOWED = ['holder', 'holderName', 'forgedAt', 'codeHash'];
const GIFT_KEYS = ['from', 'fromName', 'to', 'status', 'createdAt', 'gold', 'materialId', 'materialQty', 'type', 'jobId', 'marketId'];
const checkWeapons = (op, ref, patch) => {
  if (!globalThis.__rulesPublished) deny();
  const cur = S().oblivion_weapons[ref.id];
  const uid = UID();
  if (op === 'create') {
    if (cur !== undefined) deny();
    if (patch.holder !== uid || typeof patch.holderName !== 'string' || patch.codeHash !== globalThis.__hash || !only(patch, ALLOWED)) deny();
    return;
  }
  if (cur === undefined) deny();
  const merged = { ...cur, ...patch };
  const forge = cur.holder === '' && merged.holder === uid && typeof merged.holderName === 'string' && merged.codeHash === globalThis.__hash && only(merged, ALLOWED);
  const move = cur.holder === uid && typeof merged.holder === 'string' && merged.holder !== uid && typeof merged.holderName === 'string' && only(patch, ['holder', 'holderName']);
  if (!forge && !move) deny();
};
const checkGift = (d) => {
  if (d.from !== UID() || d.to === UID() || d.status !== 'pending') deny();
  if (!only(d, GIFT_KEYS)) deny();
  if (!(typeof d.gold === 'number' || typeof d.materialId === 'string')) deny();
  if (d.materialId === 'arma_relogio_de_bolso' && (S().oblivion_weapons.arma_relogio_de_bolso || {}).holder !== UID()) deny();
};
const checkGiftUpdate = (ref, patch) => {   // só o destinatário marca como 'claimed'
  const cur = S().gifts[ref.id];
  if (!cur || cur.to !== UID()) deny();
  if (!only(patch, ['status', 'claimedAt']) || patch.status !== 'claimed') deny();
};
/* ---- escrita: Olhos em você e Comunicação (v6.1.0) ---- */
const checkEyes = (op, ref, patch) => {
  const cur = S().oblivion_eyes[ref.id];
  if (op === 'delete') { if (!V61() || !(V63() ? (holderNow() || (!!cur && cur.holder === UID())) : holderNow())) deny(); return; }
  if (!V61() || !hasHour(2)) deny();
  const m = { ...(S().oblivion_eyes[ref.id] || {}), ...patch };
  if (m.target !== ref.id || m.holder !== UID() || typeof m.companion !== 'string' || m.companion === UID() || m.companion === ref.id) deny();
  if (typeof m.untilMs !== 'number' || !(m.untilMs > Date.now()) || !Array.isArray(m.rooms) || m.rooms.length > 20) deny();
  if (!only(m, ['target', 'targetName', 'holder', 'companion', 'companionName', 'untilMs', 'rooms', 'createdAt'])) deny();
};
const checkChannel = (op, ref, patch) => {
  const cur = S().oblivion_channels[ref.id];
  const uid = UID();
  if (!V61()) deny();
  if (op === 'create') {
    if (cur !== undefined || !hasHour(11) || typeof patch.target !== 'string' || patch.target === uid || patch.open !== true) deny();
    if (!only(patch, ['target', 'targetName', 'open', 'createdAt', 'lastAt', 'lastFrom'])) deny();
    return;
  }
  if (!cur) deny();
  if (op === 'delete') { if (!keyHolder(ref.id)) deny(); return; }
  if (!(cur.target === uid || keyHolder(ref.id))) deny();
  if ((patch.target !== undefined && patch.target !== cur.target) || !only(patch, ['lastAt', 'lastFrom'])) deny();
};
const checkMessage = (op, col, id, data) => {
  const cid = col.split('/')[1];
  const ch = S().oblivion_channels[cid];
  if (!V61() || !ch || op === 'update') deny();
  if (op === 'delete') { if (!keyHolder(cid)) deny(); return; }
  if (!['holder', 'target'].includes(data.from) || typeof data.text !== 'string' || !data.text.length || data.text.length > 2000) deny();
  if (!only(data, ['from', 'text', 'at'])) deny();
  if (data.from === 'holder' ? !keyHolder(cid) : ch.target !== UID()) deny();
};
const checkKey = (op, ref, patch) => {
  const cur = S().oblivion_channel_keys[ref.id];
  if (!V61()) deny();
  if (op === 'create') { if (cur !== undefined || !hasHour(11) || patch.holder !== UID() || !only(patch, ['holder'])) deny(); return; }
  if (!cur || cur.holder !== UID() || op !== 'delete') deny();
};
/* ---- escrita: Teletransporte e Pausa (v6.2.0) ---- */
const checkUser = (op, ref, patch) => {
  const uid = UID();
  if (op === 'update' && V62() && canTeleport() && only(patch, ['gold', 'inv'])) return;   // o portador (ou quem tem a 8h emprestada) move gold e itens
  if (ref.id !== uid) deny();
  if (V62() && frozen()) deny();
};
const checkPost = (op, ref, patch) => {
  const uid = UID();
  const cur = S().posts[ref.id];
  if (op === 'update') {
    if (V62() && canTeleport() && only(patch, FAKE_AUTHOR_KEYS)) return;   // o post muda de autor
    if (!only(patch, ['likes', 'dislikes', 'enquete', 'reactions'])) deny();
    if (V62() && frozen()) deny();
    return;
  }
  if (op === 'create') {
    if (patch.userId !== uid || typeof patch.authorName !== 'string' || typeof patch.text !== 'string' || patch.text.length > 1000) deny();
    if (V62() && frozen()) deny();
    return;
  }
  if (!cur || cur.userId !== uid) deny();
  if (V62() && frozen()) deny();
};
const checkChat = (op, ref, patch) => {
  const uid = UID();
  if (op === 'update') { if (!(V62() && canTeleport() && only(patch, FAKE_AUTHOR_KEYS))) deny(); return; }
  if (op !== 'create') deny();
  if (patch.userId !== uid || typeof patch.text !== 'string' || patch.text.length > 4000) deny();
  if (V62() && frozen()) deny();
};
const checkDms = (op, ref, patch) => {
  const uid = UID();
  const cur = S().dms[ref.id];
  const m = { ...(cur || {}), ...patch };
  if (!Array.isArray(m.members) || m.members.length !== 2) deny();
  const member = m.members.includes(uid);
  if (op === 'create') { if (cur !== undefined || !(member || (V62() && canTeleport()))) deny(); if (member && V62() && frozen()) deny(); return; }
  if (!cur) deny();
  if (V62() && canTeleport()) return;
  if (!member || (V62() && frozen())) deny();
  if (op === 'delete') return;
  if (JSON.stringify(m.members) !== JSON.stringify(cur.members) || m.lastSenderId !== uid) deny();
  if (!only(patch, ['members', 'lastText', 'lastSenderId', 'lastSenderName', 'updatedAt'])) deny();
};
const checkDm = (op, ref, patch) => {
  const uid = UID();
  const room = S().dms[ref.col];
  if (op === 'update') deny();
  if (op === 'delete') { if (!(V62() && canTeleport())) deny(); return; }
  if (patch.userId !== uid) {   // o portador leva a mensagem para a conversa do novo autor
    if (!(V62() && canTeleport() && room && room.members.includes(patch.userId))) deny();
    return;
  }
  if (!ref.col.includes(uid) || typeof patch.text !== 'string' || patch.text.length > 4000) deny();
  if (V62() && frozen()) deny();
};
const checkPause = (op, ref, patch) => {
  if (!V62() || !holderNow() || ref.id !== 'current') deny();
  if (op === 'delete') return;
  if (!only(patch, ['holder', 'holderName', 'startedAt', 'untilMs'])) deny();
  if (patch.holder !== UID() || typeof patch.startedAt !== 'number' || typeof patch.untilMs !== 'number' || !(patch.untilMs > Date.now())) deny();
};
/* ---- escrita: Repassar e Réplica (v6.3.0) ---- */
const MARK_KEYS = ['target', 'targetName', 'holder', 'holderName', 'hour', 'energy', 'energyAt', 'createdAt'];
const linearEnergy = (d) => d.energy + (Date.now() - d.energyAt) / 360000;
const checkMark = (op, ref, patch) => {
  if (!V63()) deny();
  const uid = UID();
  const cur = S().oblivion_marks[ref.id];
  if (op === 'create') {
    if (cur !== undefined || !holderNow() || ref.id === uid) deny();
    if (patch.target !== ref.id || patch.holder !== uid || typeof patch.holderName !== 'string' || typeof patch.targetName !== 'string') deny();
    if (![2, 4, 6, 7, 8, 9, 10, 11].includes(patch.hour) || patch.energy !== 10 || typeof patch.energyAt !== 'number' || patch.energyAt > Date.now() + 60000) deny();
    if (!only(patch, MARK_KEYS)) deny();
    return;
  }
  if (!cur) deny();
  if (op === 'update') {
    if (ref.id !== uid || !only(patch, ['energy', 'energyAt'])) deny();
    const m = { ...cur, ...patch };
    if (!Number.isInteger(m.energy) || m.energy < 0 || m.energy > 10 || typeof m.energyAt !== 'number' || m.energyAt > Date.now() + 60000) deny();
    if (!(linearEnergy(m) <= linearEnergy(cur))) deny();
    return;
  }
  if (!(holderNow() || cur.holder === uid || (eyesOpen(ref.id) && eyesCompanion(ref.id) && !markOf(uid)))) deny();
};
const REPLICA_KEYS = ['holder', 'holderName', 'untilMs', 'copy', 'viaMark'];
const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const checkReplica = (op, ref, patch) => {
  if (!V63()) deny();
  const uid = UID();
  const cur = S().oblivion_replica[ref.id];
  const now = Date.now();
  if (op === 'create') {
    if (cur !== undefined || ref.id !== uid || !hasHour(10)) deny();
    if (patch.holder !== uid || typeof patch.holderName !== 'string' || typeof patch.untilMs !== 'number' || !(patch.untilMs > now) || typeof patch.viaMark !== 'boolean') deny();
    if (!(patch.copy === null || isMap(patch.copy)) || !only(patch, REPLICA_KEYS)) deny();
    return;
  }
  if (!cur) deny();
  if (op === 'delete') {
    const m = markOf(ref.id);
    if (!(ref.id === uid || holderNow() || (cur.viaMark === true && !m) || (cur.viaMark === true && !!m && m.holder === uid))) deny();
    return;
  }
  const useCopy = ref.id === uid && only(patch, ['copy']) && patch.copy === null;
  const rearm = ref.id === uid && hasHour(10) && only(patch, ['holder', 'holderName', 'untilMs', 'viaMark']) && patch.holder === uid && patch.untilMs > now && typeof patch.viaMark === 'boolean';
  const store = canAnnul() && cur.untilMs > now && only(patch, ['copy']) && isMap(patch.copy) && typeof patch.copy.hour === 'number' && patch.copy.from === uid && only(patch.copy, ['hour', 'from', 'fromName', 'at']);
  if (!useCopy && !rearm && !store) deny();
};
const checkWrite = (op, ref, patch) => {
  if (ref.col === 'oblivion_marks') return checkMark(op, ref, patch);
  if (ref.col === 'oblivion_replica') return checkReplica(op, ref, patch);
  if (ref.col === 'users') return checkUser(op, ref, patch);
  if (ref.col === 'posts') return checkPost(op, ref, patch);
  if (ref.col === 'chats_global' || ref.col === 'chats_groups') return checkChat(op, ref, patch);
  if (ref.col === 'dms') return checkDms(op, ref, patch);
  if (ref.col === 'oblivion_pause') return checkPause(op, ref, patch);
  if (ref.col.startsWith('dm_')) return checkDm(op, ref, patch);
  if (ref.col === 'oblivion_weapons') return checkWeapons(op, ref, patch);
  if (ref.col === 'gifts') return op === 'create' ? checkGift(patch) : checkGiftUpdate(ref, patch);
  if (ref.col === 'oblivion_eyes') return checkEyes(op, ref, patch);
  if (ref.col === 'oblivion_channels') return checkChannel(op, ref, patch);
  if (ref.col === 'oblivion_channel_keys') return checkKey(op, ref, patch);
  if (ref.col.startsWith('oblivion_channels/')) return checkMessage(op, ref.col, ref.id, patch);
};
const exists = (ref) => S()[ref.col]?.[ref.id] !== undefined;
const touch = () => setTimeout(emitAll, 0);
const getDoc = async (ref) => {
  if (ref.col === 'oblivion_weapons' && !globalThis.__rulesPublished) deny();
  const d = S()[ref.col]?.[ref.id];
  if (d !== undefined && !canRead(ref.col, d, ref.id)) deny();
  return snapOf(ref);
};
const getDocs = async (q) => runQuery(q);
const addDoc = async (colRef, data) => {
  if (colRef.col === 'gifts') checkGift(data);
  if (colRef.col.startsWith('oblivion_channels/')) checkMessage('create', colRef.col, null, data);
  const id = 'id' + (++globalThis.__seq); const m = S()[colRef.col] = S()[colRef.col] || {}; m[id] = { ...data }; touch(); return { id };
};
const setDoc = async (ref, patch) => {
  checkWrite(exists(ref) ? 'update' : 'create', ref, patch);
  const m = S()[ref.col] = S()[ref.col] || {}; m[ref.id] = { ...(m[ref.id] || {}), ...patch }; touch();
};
const updateDoc = async (ref, patch) => {
  if (!exists(ref)) deny();
  checkWrite('update', ref, patch);
  const m = S()[ref.col]; m[ref.id] = { ...m[ref.id], ...patch }; touch();
};
const deleteDoc = async (ref) => { if (exists(ref)) checkWrite('delete', ref, {}); const m = S()[ref.col]; if (m) delete m[ref.id]; touch(); };
const query = (colRef, ...rest) => ({
  col: colRef.col,
  filters: rest.filter((r) => Array.isArray(r)),
  order: (rest.find((r) => r && r.order) || {}).order,
  limit: (rest.find((r) => r && r.limit) || {}).limit,
  after: (rest.find((r) => r && r.after) || {}).after
});
const where = (f, op, v) => [f, op, v];
const orderBy = (f, dir) => ({ order: [f, dir || 'asc'] });
const limit = (n) => ({ limit: n });
const startAfter = (d) => ({ after: d.id });
globalThis.__indexes = {};   // índices compostos publicados (col|igualdade|ordem)
const feedSnap = () => { const docs = docsOf('posts').sort((a, b) => (b.data().timestamp?.toMillis?.() || 0) - (a.data().timestamp?.toMillis?.() || 0)); return { docs, empty: docs.length === 0, docChanges: () => [] }; };
const emitAll = () => {
  for (const l of globalThis.__listeners.slice()) {
    const q = l.q;
    try {
      if (q.id !== undefined && !q.filters) {   // ouvinte de documento
        if (q.col === 'oblivion_weapons' && !globalThis.__rulesPublished) { if (l.err) l.err(new Error('Missing or insufficient permissions.')); continue; }
        const d = S()[q.col]?.[q.id];
        if (d !== undefined && !canRead(q.col, d, q.id)) { if (l.err) l.err(new Error('Missing or insufficient permissions.')); continue; }
        l.cb(snapOf(q));
        continue;
      }
      l.cb(runQuery(q));
    } catch (e) { if (l.err) l.err(e); }
  }
};
globalThis.__emitAll = emitAll;
globalThis.__fake = { getDoc, getDocs, setDoc, updateDoc, addDoc, deleteDoc };
const onSnapshot = (q, cb, err) => {
  if (q.col === 'posts') { setTimeout(() => cb(feedSnap()), 0); return () => {}; }
  const l = { q, cb, err };
  globalThis.__listeners.push(l);
  setTimeout(emitAll, 0);
  return () => { const i = globalThis.__listeners.indexOf(l); if (i >= 0) globalThis.__listeners.splice(i, 1); };
};
const serverTimestamp = () => ({ toMillis: () => Date.now() });
const increment = (n) => n;
const runTransaction = async (db, fn) => fn({ get: async (ref) => snapOf(ref), set: async (ref, patch) => setDoc(ref, patch), update: async (ref, patch) => updateDoc(ref, patch) });`);

const dom = new JSDOM(html, { url: 'https://good-vibes.example/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
window.CryptoJS = { AES: { encrypt: (t) => `enc(${t})`, decrypt: (c) => ({ toString: () => String(c).replace(/^enc\((.*)\)$/, '$1') }) }, enc: { Utf8: 'utf8' } };
window.scrollTo = () => {};
window.Element.prototype.scrollIntoView = () => {};
Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { get() { return 100; } });
window.addEventListener('error', (e) => console.error('WINDOW ERROR:', e.message));
window.__store = store;
window.__seq = 0;
window.__uid = 'u123';
window.__hash = hashInRules;
window.__listeners = [];
// Relógio de verdade: o app cria um intervalo de 1 s. Aqui nenhum intervalo roda
// sozinho — o teste avança o relógio e chama oblivionTickOnce().
let clock = Date.now();
window.Date.now = () => clock;
window.__intervals = [];
window.__intSeq = 0;
window.setInterval = (fn, ms) => { const id = ++window.__intSeq; window.__intervals.push({ id, fn, ms }); return id; };
window.clearInterval = (id) => { const i = window.__intervals.findIndex((x) => x.id === id); if (i >= 0) window.__intervals.splice(i, 1); };
let vis = 'visible';
Object.defineProperty(window.document, 'visibilityState', { configurable: true, get: () => vis });
window.Math.random = () => 0.5;   // determinístico
Object.defineProperty(window, '__rulesPublished', { get: () => rulesPublished });
Object.defineProperty(window, '__rulesV61', { get: () => rulesV61 });
Object.defineProperty(window, '__rulesV62', { get: () => rulesV62 });
Object.defineProperty(window, '__rulesV63', { get: () => rulesV63 });

try {
  window.eval(readFileSync(`${root}/js/economy-data.js`, 'utf8'));
  window.eval(readFileSync(`${root}/js/oblivion-data.js`, 'utf8'));
  window.eval(readFileSync(`${root}/js/kitchen-data.js`, 'utf8'));
  window.eval(js);
  console.log('✓ app.js executou sem lançar exceção');
} catch (e) { console.error('✗ app.js lançou:', e); process.exit(1); }

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => [...window.document.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = (code) => window.eval(code);
const me = () => store.users.u123;
const obv = () => me().oblivion;
const reg = () => store.oblivion_weapons[W];
const MIN = 60 * 1000;
const reload = () => ev('reloadEconomyFromServer()');
const setObv = async (patch) => { me().oblivion = { ...me().oblivion, ...patch }; await reload(); };
const setEco = async (patch) => { Object.assign(me(), patch); await reload(); };
const tick = () => ev('oblivionTickOnce()');
const runSeconds = async (n) => { for (let i = 0; i < n; i++) { clock += 1000; await tick(); } };
const toasts = () => $$('#toast-container .toast-text').map((t) => t.textContent);
const clearToasts = () => { $('#toast-container').innerHTML = ''; };
const icon = () => $('#app-grid [data-open-app="oblivion"]');
const click = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const login = async (uid) => { window.__uid = uid; ev(`globalThis.__authCb && globalThis.__authCb({ uid: "${uid}", metadata: { creationTime: "2025-01-01T00:00:00Z" } })`); await sleep(500); };
const logout = async () => { ev('globalThis.__authCb(null)'); await sleep(120); $('#unlock-btn').click(); await sleep(50); };

// =====================================================================
// 1) DADOS PUROS: as regras do Relógio
// =====================================================================
const data = ev(`(() => {
  const O = window.GV_OBLIVION;
  const out = {};
  out.version = O.VERSION;
  out.hours = O.MECHANISMS.map((m) => m.hour).sort((a, b) => a - b);
  out.bad = O.MECHANISMS.filter((m) => !m.name || !m.text || !(m.cost >= 0) || typeof m.target !== 'boolean' || !m.who || !m.undo).map((m) => m.hour);
  out.names = O.MECHANISMS.map((m) => m.name);
  out.costs = Object.fromEntries(O.MECHANISMS.map((m) => [m.hour, m.cost]));
  out.targets = O.MECHANISMS.filter((m) => m.target).map((m) => m.hour);
  out.undo = Object.fromEntries(O.MECHANISMS.map((m) => [m.hour, m.undo]));
  out.lendable = O.LENDABLE_HOURS;
  out.consts = [O.ENERGY_MAX, O.ENERGY_REGEN_MS, O.AGE_START, O.AGE_LIMIT, O.AGE_MS, O.AGE_WARN, O.AGE_DANGER, O.REJUVENATE_YEARS, O.EYES_MS, O.PAUSE_MS, O.MACHINE_MS, O.REPLICA_MS, O.PIRACY_MAX];
  out.unique = [O.isUnique(O.WEAPON_ID), O.isUnique('madeira')];
  const f = O.freshState('u1', 'Ana', 1000);
  out.fresh = { v: f.v, age: f.age, energy: f.energy, holder: f.holder, name: f.holderName };
  out.normV10 = O.normalizeState({ v: 1, age: 49, energy: 12, cycles: 3, mech: { 1: {} }, wounds: [] }, 'u2', 'Bia', 500);
  out.norm = (() => { const n = O.normalizeState({ v: 2, age: 99, energy: 999, energyAt: 1e15, ageAt: 1e15, since: -5 }, 'u2', 'Bia', 500); return [n.age, n.energy, n.energyAt, n.ageAt, n.since, n.holder, n.holderName]; })();
  out.normGarbage = [O.normalizeState(null, 'u2', 'Bia', 5).age, O.normalizeState('x', 'u2', 'Bia', 5).age, O.normalizeState({ v: 2, age: 'x', energy: 'y' }, 'u2', 'Bia', 5).age];
  // energia: +1 a cada 6 min, teto 10
  const e = (energy, dt) => O.energyNow({ energy, energyAt: 1000 }, 1000 + dt);
  out.regen = [e(3, 0).energy, e(3, 6 * 60000 - 1).energy, e(3, 6 * 60000).energy, e(3, 6 * 60000).energyAt, e(3, 36 * 60000).energy, e(3, 36 * 60000).energyAt, e(10, 0).energyAt, e(0, 3600000).energy];
  const s = { ...f, energy: 3, energyAt: 1000 };
  out.refresh = (() => { const v = O.refreshEnergy(s, 1000 + 12 * 60000); return [v, s.energy, s.energyAt]; })();
  out.can = [O.canUse({ ...f, energy: 3 }, 1, 1000).code, O.canUse({ ...f, energy: 3 }, 2, 1000).code, O.canUse({ ...f, energy: 3 }, 12, 1000).code, O.canUse({ ...f }, 12, 1000, { markOpen: true }).code, O.canUse({ ...f, age: 60 }, 12, 1000).code, O.canUse(null, 1, 1000).code, O.canUse(f, 13, 1000).code];
  out.spend = (() => { const x = { ...f, energy: 6, energyAt: 1000 }; return [O.spend(x, 1, 1000), x.energy, O.spend(x, 1, 1000), x.energy, O.spend(x, 4, 1000), x.energy, O.spend(x, 12, 1000), x.energy, O.spend(x, 11, 1000), x.energy]; })();
  // idade: 1 ano por minuto; teto 60; o tempo com o app fechado não conta
  const a = O.freshState('u1', 'Ana', 0);
  out.age = [O.ageTick(a, 59000), a.age, O.ageTick(a, 60000), a.age, a.ageAt, O.ageTick(a, 60000 + 125000), a.age, a.ageAt];
  out.ageCap = (() => { const c = { ...f, age: 59, ageAt: 0 }; const y = O.ageTick(c, 10 * 60000); return [y, c.age]; })();
  out.reopen = (() => { const c = { ...f, age: 30, ageAt: 0 }; O.reopenClock(c, 5000); return [c.ageAt, O.ageTick(c, 59000), c.age]; })();
  out.rej = [O.rejuvenate({ ...f, age: 59 }), O.rejuvenate({ ...f, age: 25 }), O.rejuvenate({ ...f }), O.rejuvenate({ ...f, age: 59 })];
  out.young = [O.isYoung({ age: 59 }), O.isYoung({ age: 60 }), O.yearsLeft({ age: 59 }), O.yearsLeft({ age: 60 })];
  // ponteiros
  out.hand = [O.hourHandAngle({ ...f, energy: 10 }, 1000), O.hourHandAngle({ ...f, energy: 5 }, 1000), O.hourHandAngle({ ...f, energy: 0 }, 1000)];
  out.turn = [O.turnProgress({ ...f, ageAt: 1000 }, 1000), O.turnProgress({ ...f, ageAt: 1000 }, 1000 + 30000), O.turnProgress({ ...f, ageAt: 1000 }, 1000 + 60000)];
  // código da forja
  out.normCode = [O.normForgeCode(' AB-cd 12\\n'), O.normForgeCode(''), O.normForgeCode('OLÁ-ÇÃÕ')];
  out.shaIn = ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'olá çãõ 🕛', 'jOBTsVBCK2pnEY7c-G5v', 'x'.repeat(1000)];
  out.sha = out.shaIn.map((t) => O.sha256Hex(t));
  return out;
})()`);
assert.equal(data.version, '11.0.0', 'versão dos dados');
assert.deepEqual(data.hours, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'um poder por hora do mostrador');
assert.deepEqual(data.bad, [], 'toda hora tem nome, texto, custo, alvo e volta');
assert.deepEqual(data.names, ['Impostor', 'Olhos em você', 'Repassar', 'Chantagem', 'Pausa', 'Ilusão', 'Pirataria', 'Teletransporte', 'Mecanismo', 'Réplica', 'Comunicação', 'Rejuvenescer'], 'os nomes das 12 horas');
assert.deepEqual(data.costs, { 1: 6, 2: 2, 3: 4, 4: 3, 5: 6, 6: 3, 7: 3, 8: 5, 9: 5, 10: 4, 11: 1, 12: 0 }, 'custos da tabela');
assert.deepEqual(data.targets, [1, 2, 3, 4, 6, 7, 8, 11], 'as horas que pedem uma pessoa');
assert.deepEqual(data.undo, { 1: 'holder', 2: 'holder', 3: 'holder', 4: 'holder', 5: 'self', 6: 'holder', 7: 'none', 8: 'none', 9: 'self', 10: 'self', 11: 'holder', 12: 'none' }, 'como cada hora termina');
assert.deepEqual(data.lendable, [2, 4, 6, 7, 8, 9, 10, 11], 'as horas que o Repassar pode emprestar');
assert.deepEqual(data.consts, [10, 360000, 20, 60, 60000, 50, 58, 8, 2 * 3600000, 300000, 6 * 3600000, 3600000, 3], 'energia 10 (+1 a cada 6 min); idade 20→60; durações');
assert.deepEqual(data.unique, [true, false], 'só o Relógio é item único');
assert.deepEqual(data.fresh, { v: 2, age: 20, energy: 10, holder: 'u1', name: 'Ana' }, 'relógio novo: 20 anos, 10 de energia');
assert.deepEqual(data.normV10, ev(`window.GV_OBLIVION.freshState('u2', 'Bia', 500)`), 'estado da v10 vira relógio novo (20 anos)');
assert.deepEqual(data.norm, [60, 10, 500, 500, 0, 'u2', 'Bia'], 'normalização: limites e datas no passado');
assert.deepEqual(data.normGarbage, [20, 20, 20], 'estado inválido vira relógio novo');
assert.deepEqual(data.regen, [3, 3, 4, 361000, 9, 2161000, 1000, 10], 'energia: +1 a cada 6 min, teto 10 (10 por hora)');
assert.deepEqual(data.refresh, [5, 5, 721000], 'regeneração aplicada no estado');
assert.deepEqual(data.can, ['energy', 'ok', 'ok', 'blocked', 'old', 'noClock', 'unknown'], 'regras de uso: sem energia, marca aberta, 60 anos');
assert.deepEqual(data.spend, [true, 0, false, 0, false, 0, true, 0, false, 0], 'gastar: cobra o custo, não cobra sem energia, grátis não gasta');
assert.deepEqual(data.age, [0, 20, 1, 21, 60000, 2, 23, 180000], 'idade: 1 ano por minuto, sem perder segundos');
assert.deepEqual(data.ageCap, [10, 60], 'a idade não passa dos 60');
assert.deepEqual(data.reopen, [5000, 0, 30], 'reabrir: o tempo parado não conta');
assert.deepEqual(data.rej, [8, 5, 0, 8], 'Rejuvenescer: 8 anos a menos, mínimo 20');
assert.deepEqual(data.young, [true, false, 1, 0], 'jovem enquanto não chega aos 60');
assert.deepEqual(data.hand, [0, 180, 360], 'ponteiro das horas = energia gasta');
assert.deepEqual(data.turn, [0, 0.5, 0], 'ponteiro dos segundos = o ano que está passando');
assert.deepEqual(data.normCode, ['abcd12', '', 'ol'], 'código normalizado: só letras e números, minúsculas');
assert.deepEqual(data.sha, data.shaIn.map(sha), 'SHA-256 em JS puro bate com o do Node');
const piracy = ev(`(() => {
  const O = window.GV_OBLIVION;
  const t = { a: 5, b: 2, c: 1, d: 1, [O.WEAPON_ID]: 1 };
  const r = (picks, own = {}) => { const p = O.planPiracy(t, picks, own); return [p.ok, p.code, p.items || [], p.inv || null]; };
  return { empty: r([]), one: r([{ id: 'a', qty: 2 }]), three: r([{ id: 'a', qty: 5 }, { id: 'b', qty: 1 }, { id: 'a', qty: 0 }]), four: r([{ id: 'a', qty: 1 }, { id: 'b', qty: 1 }, { id: 'c', qty: 1 }, { id: 'd', qty: 1 }]), unique: r([{ id: O.WEAPON_ID, qty: 1 }]), missing: r([{ id: 'zz', qty: 1 }]), over: r([{ id: 'b', qty: 3 }]), dup: r([{ id: 'a', qty: 1 }, { id: 'a', qty: 2 }]), own: r([{ id: 'a', qty: 2 }], { a: 10, z: 1 }), eyes: [O.eyesOpen({ untilMs: 2000 }, 1999), O.eyesOpen({ untilMs: 2000 }, 2000), O.eyesOpen(null, 1)] };
})()`);
assert.deepEqual(piracy.empty, [false, 'empty', [], null], 'Pirataria sem item não copia');
assert.deepEqual(piracy.one, [true, 'ok', [{ id: 'a', qty: 2 }], { a: 2 }], 'Pirataria: copia a quantidade escolhida');
assert.deepEqual([piracy.three[0], piracy.three[2]], [true, [{ id: 'a', qty: 5 }, { id: 'b', qty: 1 }]], 'Pirataria: três itens; quantidade zero não conta');
assert.deepEqual(piracy.four.slice(0, 2), [false, 'max'], 'Pirataria: no máximo 3 itens');
assert.deepEqual(piracy.unique.slice(0, 2), [false, 'unique'], 'Pirataria: item único não se copia');
assert.deepEqual(piracy.missing.slice(0, 2), [false, 'missing'], 'Pirataria: item que a pessoa não tem');
assert.deepEqual(piracy.over.slice(0, 2), [false, 'qty'], 'Pirataria: mais do que a pessoa tem');
assert.deepEqual(piracy.dup.slice(0, 2), [false, 'dup'], 'Pirataria: o mesmo item duas vezes');
assert.deepEqual(piracy.own, [true, 'ok', [{ id: 'a', qty: 2 }], { a: 12, z: 1 }], 'Pirataria: soma no que já tenho');
assert.deepEqual(piracy.eyes, [true, false, false], 'Olhos em você: aberto até untilMs');
const transfer = ev(`(() => {
  const O = window.GV_OBLIVION;
  const f = { gold: 100, inv: { a: 5, b: 2, c: 1, d: 1, [O.WEAPON_ID]: 1 } };
  const t = { gold: 7, inv: { a: 1, z: 3 } };
  const r = (gold, picks, opts) => { const p = O.planTransfer(f, t, gold, picks, opts); return [p.ok, p.code, p.gold, p.items || [], p.from || null, p.to || null]; };
  return {
    ok: r(30, [{ id: 'a', qty: 2 }]), all: r(0, [{ id: 'a', qty: 5 }]), none: r(0, []), over: r(101, []), neg: r(-1, []),
    unique: r(0, [{ id: O.WEAPON_ID, qty: 1 }]), missing: r(0, [{ id: 'zz', qty: 1 }]), tooMany: r(0, [{ id: 'b', qty: 3 }]),
    dup: r(0, [{ id: 'a', qty: 1 }, { id: 'a', qty: 1 }]), max: r(0, [{ id: 'a', qty: 1 }, { id: 'b', qty: 1 }, { id: 'c', qty: 1 }, { id: 'd', qty: 1 }], { maxItems: 3 }),
    pause: [O.pauseActive({ holder: 'a', untilMs: 5 }, 4, 'b'), O.pauseActive({ holder: 'a', untilMs: 5 }, 5, 'b'), O.pauseActive({ holder: 'a', untilMs: 5 }, 4, 'a'), O.pauseActive(null, 4, 'b')],
    shift: O.shiftTimers({ lastCollectAt: 1000, staminaAt: 1000, jobCd: { j: 3000, k: 500 }, gatherCd: { g: 2500 }, farm: { plots: [{ plantedAt: 500, crop: { growSec: 10 } }, { plantedAt: 500, crop: { growSec: 1 } }, null] }, oven: [{ readyAt: 2200 }], buffs: [{ expiresAt: 4000 }, { expiresAt: 900 }] }, 2000, 3000, { growMs: (p) => p.crop.growSec * 1000, collectCapMs: 5000 }),
    capped: O.shiftTimers({ lastCollectAt: 100 }, 2000, 3000, { collectCapMs: 500 }).lastCollectAt,
    noSpan: O.shiftTimers({ jobCd: { j: 3000 } }, 3000, 2000).jobCd.j
  };
})()`);
assert.deepEqual(transfer.ok, [true, 'ok', 30, [{ id: 'a', qty: 2 }], { gold: 70, inv: { a: 3, b: 2, c: 1, d: 1, arma_relogio_de_bolso: 1 } }, { gold: 37, inv: { a: 3, z: 3 } }], 'transferência: gold e itens saem de uma conta e entram na outra');
assert.deepEqual([transfer.all[0], transfer.all[4].inv.a, transfer.all[5].inv.a], [true, undefined, 6], 'transferência: zera o item na origem e soma no destino');
assert.deepEqual([transfer.none[0], transfer.none[1]], [false, 'empty'], 'transferência vazia não passa');
assert.deepEqual([transfer.over[0], transfer.over[1]], [false, 'gold'], 'não move mais gold do que a origem tem');
assert.deepEqual([transfer.neg[0], transfer.neg[1]], [false, 'gold'], 'valor negativo não passa');
assert.deepEqual([transfer.unique[0], transfer.unique[1]], [false, 'unique'], 'item único não se move');
assert.deepEqual([transfer.missing[0], transfer.missing[1]], [false, 'missing'], 'item que a origem não tem');
assert.deepEqual([transfer.tooMany[0], transfer.tooMany[1]], [false, 'qty'], 'mais do que a origem tem');
assert.deepEqual([transfer.dup[0], transfer.dup[1]], [false, 'dup'], 'o mesmo item duas vezes');
assert.deepEqual([transfer.max[0], transfer.max[1]], [false, 'max'], 'limite de itens');
assert.deepEqual(transfer.pause, [true, false, false, false], 'pausa: vale para os outros, até untilMs, nunca para quem pausou');
assert.deepEqual(transfer.shift, { lastCollectAt: 2000, staminaAt: 2000, jobCd: { j: 4000, k: 500 }, gatherCd: { g: 3500 }, farm: { plots: [{ plantedAt: 1500, crop: { growSec: 10 } }, { plantedAt: 500, crop: { growSec: 1 } }, null] }, oven: [{ readyAt: 3200 }], buffs: [{ expiresAt: 5000 }, { expiresAt: 900 }] }, 'pausa: o que estava contando anda o tempo parado; o que já tinha acabado ou amadurecido fica');
assert.equal(transfer.capped, 100, 'pausa: renda já no teto não perde tempo');
assert.equal(transfer.noSpan, 3000, 'pausa: sem intervalo, nada muda');
console.log('✓ dados: as 12 horas, custos, energia 10 (+10/h), idade 20→60, Rejuvenescer, código da forja, Pirataria, Olhos em você, Teletransporte e Pausa');

// =====================================================================
// 2) ESTÁTICO: o app e as regras têm o que precisam (e nada da v10)
// =====================================================================
assert.ok(html.includes('<script src="js/oblivion-data.js"></script>'), 'index.html carrega os dados do Relógio');
assert.ok(html.includes('id="app-oblivion"') && html.includes('id="oblivion-popup"'), 'app e modal no HTML');
assert.ok(!html.includes('obv-hit-banner'), 'o aviso de golpe da v10 saiu do HTML');
assert.ok(sw.includes("'./js/oblivion-data.js'") && sw.includes('good-vibes-v11.0.0'), 'service worker: v11 e o arquivo de dados');
assert.ok(css.includes('.tile-oblivion') && css.includes('.obv-picked') && css.includes('.obv-pips') && css.includes('.obv-stat.danger'), 'CSS do Relógio novo');
assert.ok(!css.includes('#obv-penumbra') && !css.includes('.post-obv-tag') && !css.includes('.obv-hit-banner'), 'CSS da v10 saiu');
assert.ok(js.includes("const APP_VERSION = '11.0.0'"), 'versão do app');
const gone = ['oblivionApplyPayload', 'obvApplyHit', 'oblivionRegistryMove', 'oblivionReceiveFrom', 'obvOrderFeed', 'obvPenumbraSync', 'obvHitBannerSync', 'obvConsume', 'normalizeObvHit', 'obvShuffle', 'oblivionCheckLosses', 'obvSenderHoldsWeapon', 'obvPayloadKind', 'oblivionHasWeapon', 'obvSalePct', 'obvBalbucioNow', 'obvDoubleJobNow', 'oblivionArmedNow', 'obvClockNow', 'obvVeilAt', 'oblivionMutedNow', 'OBV.scramble', "buffValue('oblivion_luz')", 'FRAGMENTADO_MODES', 'HIT_TTL_MS', 'obvTraces', 'oblivionLoadCards'];
assert.deepEqual(gone.filter((k) => js.includes(k)), [], 'nenhum resto da v10 no app');
assert.ok(rules.includes('v6.3.0') && /match \/oblivion_weapons\/\{weaponId\}/.test(rules), 'regras v6.3.0: registro de unicidade');
const weaponsRule = rules.slice(rules.indexOf('match /oblivion_weapons/{weaponId}'), rules.indexOf('match /inbox/{notifId}'));
assert.equal((weaponsRule.match(/codeHash == '([0-9a-f]{64})'/g) || []).length, 2, 'regras: a forja confere o resumo do código (criar e forjar de novo)');
assert.ok(weaponsRule.includes("resource.data.holder == ''") && weaponsRule.includes("hasOnly(['holder', 'holderName', 'forgedAt', 'codeHash'])"), 'regras: Relógio guardado pode ser forjado de novo; nada além dos 4 campos');
assert.ok(weaponsRule.includes('allow delete: if false;'), 'regras: o registro não pode ser apagado');
assert.ok(rules.includes("request.resource.data.materialId != 'arma_relogio_de_bolso'"), 'regras: só o portador presenteia o Relógio');
if (FORGE_CODE) {
  assert.equal(hashInRules, sha(normCode(FORGE_CODE)), 'o resumo nas regras é o do código do dono');
  assert.ok(!js.includes(FORGE_CODE) && !rules.toLowerCase().includes(FORGE_CODE.toLowerCase()), 'o código do dono não está no app nem nas regras');
}
assert.ok(/match \/oblivion_eyes\/\{targetUid\}/.test(rules) && /match \/oblivion_channels\/\{channelId\}/.test(rules) && /match \/oblivion_channel_keys\/\{channelId\}/.test(rules), 'regras: coleções da 2h e da 11h');
assert.ok(rules.includes('isClockHolder()') && rules.includes('eyesOpen(') && rules.includes('isChannelHolder('), 'regras: portador, olhar aberto e quem abriu o espaço');
assert.ok(html.includes('id="obv-inbox"') && html.includes('id="obv-eyes-modal"') && html.includes('id="obv-chan-modal"'), 'HTML: recados, Olhos em você e espaço reservado');
assert.ok(css.includes('.obv-card') && css.includes('.obv-msg') && css.includes('.obv-pick'), 'CSS da etapa 2');
assert.ok(/match \/oblivion_pause\/\{docId\}/.test(rules) && rules.includes('function frozen()'), 'regras: a pausa e a função que congela');
const usersRule = rules.slice(rules.indexOf('match /users/{userId}'), rules.indexOf('// ---------- FEED ----------'));
assert.ok(usersRule.includes("hasOnly(['gold', 'inv'])") && usersRule.includes('!frozen()'), 'regras: o portador move gold e itens; com a pausa, o dono não escreve');
for (const col of ['posts', 'comments', 'loans', 'jobs', 'gifts', 'market', 'chats_global', 'chats_groups', 'cards', 'arena_matches', 'inbox']) {
  const a = rules.indexOf(`match /${col}/`);
  const b = rules.indexOf('match /', a + 10);
  assert.ok(rules.slice(a, b < 0 ? undefined : b).includes('!frozen()'), `regras: com a pausa, ninguém escreve em ${col}`);
}
assert.ok(rules.includes("hasOnly(['userId', 'authorName', 'authorAvatar', 'authorCosmetics', 'authorCosmetic'])"), 'regras: o Teletransporte só muda o autor');
assert.ok(html.includes('id="obv-freeze"') && html.includes('id="obv-pause-chip"') && html.includes('id="obv-pause-modal"'), 'HTML: tela congelada, selo do portador e transferências');
assert.ok(css.includes('.obv-freeze') && css.includes('.obv-pause-chip') && css.includes('.obv-tp-list'), 'CSS da etapa 3');
assert.ok(js.includes('planTransfer') && js.includes('shiftTimers') && js.includes('obvDoTeletransporte') && js.includes('obvDoPausa'), 'app: Teletransporte e Pausa');
assert.ok(/match \/oblivion_marks\/\{targetUid\}/.test(rules) && /match \/oblivion_replica\/\{uid\}/.test(rules) && rules.includes('function lent(') && rules.includes('function hasHour('), 'regras: marcas (3h) e Réplica (10h)');
assert.ok(css.includes('.obv-mark-box'), 'CSS da etapa 4');
assert.ok(js.includes('obvDoRepassar') && js.includes('obvDoReplica') && js.includes('obvReplicaAnnul') && js.includes('obvMarkBreak'), 'app: Repassar e Réplica');
console.log('✓ estático: HTML, CSS, service worker e regras v6.3.0; nenhum resto da v10');

// =====================================================================
// 3) SEM O REGISTRO: o app não existe
// =====================================================================
store.users.u123 = { gold: 5000, name: 'Ana' };
store.users.u999 = { name: 'Bia' };
store.posts = {
  p1: { userId: 'other', authorName: 'Bia', text: 'post da bia', timestamp: tms(-30 * MIN), likes: 0, dislikes: 0 },
  p2: { userId: 'u123', authorName: 'Ana', text: 'post da ana', timestamp: tms(-20 * MIN), likes: 3, dislikes: 0 },
  p3: { userId: 'other', authorName: 'Bia', text: 'outro post da bia', timestamp: tms(-10 * MIN), likes: 0, dislikes: 0 }
};
$('#unlock-btn').click();
await sleep(50);
await login('u123');
assert.ok($('#home-screen').classList.contains('active'), 'home visível');
assert.equal(icon(), null, 'sem o registro: nenhum ícone na grade');
ev('openApp("oblivion")');
await sleep(50);
assert.ok(!$('#app-oblivion').classList.contains('active'), 'sem o registro: o app não abre');
assert.ok(toasts().some((t) => t.includes('não está com você')), 'avisa que o Relógio não está com você');
await tick();
const forge = async (code) => { $('#oblivion-code').value = code; $('#oblivion-forge-btn').click(); await sleep(250); return $('#oblivion-forge-msg').textContent; };
assert.ok((await forge(FORGE_CODE || 'qualquer')).includes('regras novas (v6.0.0)'), 'regras não publicadas: a forja não acontece');
assert.deepEqual(store.oblivion_weapons, {}, 'nenhum registro criado');
console.log('✓ sem o registro (regras não publicadas): sem ícone, sem app, sem forja');

if (!FORGE_CODE) {
  console.log('↷ etapas 4 a 10 puladas: o código do dono não está neste ambiente (OBV_FORGE_CODE ou OBV_FORGE_CODE_FILE)');
} else {
  // =====================================================================
  // 4) FORJA: só o dono, pelo código, e só uma vez
  // =====================================================================
  rulesPublished = true;
  window.__emitAll();
  await sleep(80);
  assert.equal(icon(), null, 'regras publicadas, registro vazio: ainda sem ícone');
  assert.ok((await forge('errado-errado-errado-errado')).includes('O código não passou'), 'código errado não forja');
  assert.deepEqual(store.oblivion_weapons, {}, 'nenhum registro com código errado');
  assert.equal(me().inv?.[W] || 0, 0, 'nada no baú');
  assert.equal(icon(), null, 'sem ícone');
  const msg = await forge(FORGE_CODE);
  assert.ok(msg.includes('forjado'), `código certo forja (${msg})`);
  assert.deepEqual(Object.keys(reg()).sort(), ['codeHash', 'forgedAt', 'holder', 'holderName'], 'registro com exatamente os 4 campos');
  assert.deepEqual([reg().holder, reg().holderName, reg().codeHash], ['u123', 'Ana', hashInRules], 'registro: portador, nome e resumo do código');
  const dump = JSON.stringify(store).toLowerCase();
  assert.ok(!dump.includes(FORGE_CODE.toLowerCase()) && !dump.includes(normCode(FORGE_CODE)), 'o código em si não foi parar em lugar nenhum do banco');
  assert.equal(me().inv[W], 1, '1 Relógio de Bolso no baú');
  assert.deepEqual([obv().v, obv().holder, obv().age, obv().energy], [2, 'u123', 20, 10], 'relógio novo: 20 anos, 10 de energia');
  assert.ok(icon(), 'o app Relógio apareceu na grade');
  assert.ok((await forge(FORGE_CODE)).includes('já está com você'), 'forjar de novo não duplica');
  assert.equal(me().inv[W], 1, 'continua 1');
  console.log('✓ forja: código do dono (só o resumo vai ao banco), item único, o app só aparece para o portador');

  // =====================================================================
  // 5) MOSTRADOR: arrastar seleciona, confirmar executa
  // =====================================================================
  click(icon());
  await sleep(250);
  assert.ok($('#app-oblivion').classList.contains('active'), 'app Relógio aberto');
  assert.ok($('#obv-dial') && $('#obv-hand-h') && $('#obv-hand-m') && $('#obv-hand-s') && $('#obv-center'), 'mostrador com 3 ponteiros e centro');
  assert.deepEqual([$('#obv-age').textContent, $('#obv-energy').textContent], ['20', '10'], 'painel: 20 anos, 10 de energia');
  assert.equal($$('#obv-panels .obv-row').length, 12, 'as 12 horas na lista');
  assert.equal($$('#obv-panels .obv-row-off').length, 4, '2h, 3h, 5h, 7h, 8h, 10h, 11h e 12h construídas; 4 horas ainda em breve');
  assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(0.0 100 100)', 'ponteiro das horas em 12 (energia cheia)');
  const fire = (type, x, y) => { $('#obv-dial').dispatchEvent(new window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); };
  const hand = () => $('#obv-hand-m').getAttribute('transform');
  fire('pointerdown', 100, 0); fire('pointermove', 100, 1);
  assert.equal(hand(), 'rotate(90.0 100 100)', 'arrastar o ponteiro dos minutos até as 3h');
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'arrastar não abre nada sozinho');
  fire('pointermove', 1, 100);
  assert.equal(hand(), 'rotate(180.0 100 100)', 'e depois até as 6h');
  fire('pointerup', 1, 100);
  await sleep(200);
  assert.ok($('#oblivion-popup').classList.contains('active'), 'soltar abre o aviso da hora');
  assert.equal($('#obv-pop-title').textContent, '6h — Ilusão', 'aviso da Ilusão');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 3 de energia · você tem 10'), 'aviso mostra o custo');
  assert.equal($('#obv-pop-ok').disabled, true, 'hora ainda não construída: confirmar desativado');
  $('#obv-pop-ok').click();
  await sleep(100);
  assert.equal(obv().energy, 10, 'nada foi gasto');
  assert.ok($('#oblivion-popup').classList.contains('active'), 'o aviso continua aberto');
  $('#oblivion-popup .close-modal').click();
  await sleep(50);
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'aviso fechado no X');
  clearToasts();
  await ev('oblivionUse(6, {})');
  assert.equal(obv().energy, 10, 'hora não construída não gasta energia');
  assert.ok(toasts().some((t) => t.includes('ainda não foi construída')), 'avisa que a hora ainda não foi construída');
  click($('#obv-panels [data-obv-use="12"]'));
  await sleep(200);
  assert.equal($('#obv-pop-title').textContent, '12h — Rejuvenescer', 'aviso do Rejuvenescer');
  assert.equal($('#obv-pop-ok').disabled, false, '12h construída: confirmar ativo');
  assert.equal($('#obv-pop-cost').textContent, 'Grátis', 'Rejuvenescer é grátis');
  assert.ok($('#obv-pop-options').textContent.includes('Você tem 20 anos. Vai para 20.'), 'aviso mostra a idade');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(250);
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'aviso fecha ao confirmar');
  assert.equal(obv().age, 20, 'com 20 anos, não passa disso');
  assert.equal(obv().energy, 10, 'não custou energia');
  assert.ok(toasts().some((t) => t.includes('já está no auge')), 'avisa que já está no auge');
  console.log('✓ mostrador: arrastar só seleciona; soltar abre o aviso; confirmar usa a hora');

  // =====================================================================
  // 5B) ETAPA 2 — 2h (Olhos em você), 7h (Pirataria), 11h (Comunicação)
  // =====================================================================
  rulesV61 = true;   // regras v6.1.0 publicadas
  const ECO = window.GV_ECO;
  const MATS = ECO.ALL_MATERIALS.filter((m) => !m.unique && m.id !== W).slice(0, 4).map((m) => m.id);
  const MNAME = Object.fromEntries(ECO.ALL_MATERIALS.map((m) => [m.id, m.name]));
  store.users.u777 = { name: 'Caio', gold: 100, inv: {} };
  store.users.u999 = { name: 'Bia', gold: 1234, inv: { [MATS[0]]: 5, [MATS[1]]: 2, [MATS[2]]: 7, [MATS[3]]: 1, [W]: 1 } };
  store.posts.b1 = { userId: 'u999', authorName: 'Bia', text: 'post secreto da bia', timestamp: tms(-3 * MIN), likes: 0, dislikes: 0 };
  store['users/u999/ledger'] = { l1: { type: 'presente', label: 'Presente de Ana', delta: 50, at: tms(-60 * MIN) }, l2: { type: 'compra', label: 'Cosmético', delta: -30, at: tms(-30 * MIN) } };
  store.chats_global.g1 = { userId: 'u999', authorName: 'Bia', text: 'enc(oi do global)', timestamp: tms(-4 * MIN) };
  store.chats_groups.gr1 = { userId: 'u999', authorName: 'Bia', text: 'enc(oi do grupo)', timestamp: tms(-5 * MIN) };
  store.dms = {
    dm_u123_u999: { members: ['u123', 'u999'], lastText: 'enc(outro segredo)', lastSenderId: 'u999', lastSenderName: 'Bia', updatedAt: tms(-MIN) },
    dm_u777_u999: { members: ['u777', 'u999'], lastText: 'enc(segredo da bia)', lastSenderId: 'u999', lastSenderName: 'Bia', updatedAt: tms(-2 * MIN) }
  };
  store.dm_u123_u999 = { m2: { userId: 'u999', authorName: 'Bia', text: 'enc(outro segredo)', timestamp: tms(-MIN) } };
  store.dm_u777_u999 = { m1: { userId: 'u999', authorName: 'Bia', text: 'enc(segredo da bia)', timestamp: tms(-2 * MIN) } };
  const targetBefore = JSON.stringify(store.users.u999);
  const asUser = async (uid, fn) => { const prev = window.__uid; window.__uid = uid; try { return await fn(); } finally { window.__uid = prev; } };
  const verdict = (p) => p.then(() => 'ok', () => 'negado');
  const ledgerQ = { col: 'users/u999/ledger', filters: [] };
  const change = (el, value) => { el.value = value; el.dispatchEvent(new window.Event('change', { bubbles: true })); };
  const setPick = (id, qty) => { const el = $(`#obv-pop-options [data-obv-pick="${id}"]`); el.value = String(qty); el.dispatchEvent(new window.Event('input', { bubbles: true })); };
  const openHour = async (h) => { click($(`#obv-panels [data-obv-use="${h}"]`)); await sleep(300); };

  // ---- 2h: Olhos em você ----
  await ev('oblivionLoadUsers(true)');   // a lista de pessoas estava em cache desde a etapa 1
  await openHour(2);
  assert.equal($('#obv-pop-title').textContent, '2h — Olhos em você', 'aviso do Olhos em você');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 2 de energia · você tem 10'), 'custa 2');
  assert.deepEqual([...$('#obv-user').options].map((o) => o.value), ['', 'u999', 'u777'], 'escolhe a pessoa (menos eu)');
  assert.deepEqual([...$('#obv-user2').options].map((o) => o.value), ['', 'u999', 'u777'], 'escolhe quem olha junto');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha a pessoa')), 'sem pessoa, não usa');
  assert.equal(obv().energy, 10, 'e não gasta');
  change($('#obv-user'), 'u999');
  await sleep(150);
  change($('#obv-user2'), 'u777');
  $('#obv-pop-ok').click();
  await sleep(450);
  const eyes = store.oblivion_eyes.u999;
  assert.ok(eyes, 'olhar aberto sobre Bia');
  assert.deepEqual(Object.keys(eyes).sort(), ['companion', 'companionName', 'createdAt', 'holder', 'rooms', 'target', 'targetName', 'untilMs'], 'registro do olhar com exatamente os campos da regra');
  assert.deepEqual([eyes.target, eyes.targetName, eyes.holder, eyes.companion, eyes.companionName], ['u999', 'Bia', 'u123', 'u777', 'Caio'], 'alvo, portador e quem olha junto');
  assert.ok(Math.abs(eyes.untilMs - (clock + 2 * 60 * MIN)) < 5000, 'vale por 2 h');
  assert.deepEqual(eyes.rooms.slice().sort(), ['dm_u123_u999', 'dm_u777_u999'], 'as salas de conversa privada dela');
  assert.equal(obv().energy, 8, 'custou 2');
  assert.ok($('#obv-panels').textContent.includes('Olhos em você — Bia') && $('#obv-panels').textContent.includes('com Caio'), 'painel: olhar ativo, com Caio');
  assert.equal(JSON.stringify(store.users.u999), targetBefore, 'a pessoa olhada não recebe nada na conta');
  assert.deepEqual(store.gifts, {}, 'nem presente, nem aviso');
  // regras: quem pode ler o quê
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDoc({ col: 'oblivion_eyes', id: 'u999' }))), 'negado', 'a pessoa olhada não lê o registro do olhar');
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDoc({ col: 'oblivion_eyes', id: 'u999' }))), 'negado', 'um estranho também não');
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDocs(ledgerQ))), 'negado', 'estranho não lê o extrato');
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDocs({ col: 'dm_u123_u999', filters: [] }))), 'negado', 'estranho não lê conversa privada');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs(ledgerQ))), 'ok', 'quem olha junto lê o extrato');
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDocs(ledgerQ))), 'ok', 'a própria pessoa lê o extrato dela');
  // Muita coisa: os posts e as mensagens mais novos ficam depois da 1ª página
  // (na ordem dos ids), então só aparecem se a leitura passar das 500 linhas.
  for (let i = 0; i < 600; i++) store.posts[`p${String(i).padStart(3, '0')}`] = { userId: 'u999', authorName: 'Bia', text: `arquivo ${i}`, timestamp: tms(-(700 - i) * MIN), likes: 0, dislikes: 0 };
  for (let i = 0; i < 520; i++) store.chats_global[`g${String(i).padStart(3, '0')}`] = { userId: 'u999', authorName: 'Bia', text: `enc(global ${i})`, timestamp: tms(-(900 - i) * MIN) };
  const eyesMustShow = (seen, who) => {
    for (const [what, needle] of [['gold', 'gold'], ['baú', `${MNAME[MATS[0]]} ×5`], ['baú', `${MNAME[MATS[1]]} ×2`], ['post', 'post secreto da bia'], ['extrato', 'Presente de Ana'], ['extrato', '+50'], ['global', 'oi do global'], ['grupo', 'oi do grupo'], ['privada', 'segredo da bia'], ['privada', 'outro segredo'], ['post novo (2ª página)', 'arquivo 599'], ['mensagem nova (2ª página)', 'global 519']]) assert.ok(seen.includes(needle), `${who} vê ${what}: ${needle}`);
    assert.ok(!seen.includes('arquivo 0') && !seen.includes('global 0'), `${who}: só os mais novos (30 posts, 40 mensagens)`);
    assert.ok(seen.indexOf('post secreto da bia') < seen.indexOf('arquivo 599') && seen.indexOf('oi do global') < seen.indexOf('global 519'), `${who}: dos mais novos para os mais velhos`);
  };
  // o portador vê tudo — SEM índice composto publicado (caminho de reserva)
  assert.deepEqual(window.__indexes, {}, 'nenhum índice composto publicado');
  click($('#obv-panels [data-obv-eyes-open="u999"]'));
  await sleep(500);
  assert.ok($('#obv-eyes-modal').classList.contains('active'), 'Olhos em você aberto');
  eyesMustShow($('#obv-eyes-body').textContent, 'o portador (sem índice)');
  $('#obv-eyes-modal .close-modal').click();
  await sleep(80);
  // e COM o índice composto (o Firestore ordena e corta no servidor)
  for (const col of ['posts', 'chats_global', 'chats_groups']) window.__indexes[`${col}|userId|timestamp`] = true;
  click($('#obv-panels [data-obv-eyes-open="u999"]'));
  await sleep(500);
  eyesMustShow($('#obv-eyes-body').textContent, 'o portador (com índice)');
  window.__indexes = {};
  $('#obv-eyes-modal .close-modal').click();
  await sleep(80);
  // quem olha junto (Caio) vê pelo app dele
  await logout();
  await login('u777');
  assert.ok($('#obv-inbox').textContent.includes('Olhos em você') && $('#obv-inbox').textContent.includes('Bia'), 'Caio vê o recado na tela inicial');
  assert.equal(icon(), null, 'Caio não tem o Relógio');
  click($('#obv-inbox [data-obv-eyes-open="u999"]'));
  await sleep(500);
  const seenByCaio = $('#obv-eyes-body').textContent;
  eyesMustShow(seenByCaio, 'Caio (sem índice)');
  $('#obv-eyes-modal .close-modal').click();
  await sleep(80);
  for (const col of ['posts', 'chats_global', 'chats_groups']) window.__indexes[`${col}|userId|timestamp`] = true;
  click($('#obv-inbox [data-obv-eyes-open="u999"]'));
  await sleep(500);
  eyesMustShow($('#obv-eyes-body').textContent, 'Caio (com índice)');
  window.__indexes = {};
  $('#obv-eyes-modal .close-modal').click();
  await sleep(80);
  // as 2 h acabaram: o acesso de Caio cai sozinho
  store.oblivion_eyes.u999.untilMs = clock - 1;
  window.__emitAll();
  await sleep(120);
  assert.equal($('#obv-inbox').textContent, '', 'acabou o tempo: o recado some da tela de Caio');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs(ledgerQ))), 'negado', 'acabou o tempo: Caio não lê mais o extrato');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs({ col: 'dm_u123_u999', filters: [] }))), 'negado', 'acabou o tempo: Caio não lê mais a conversa privada');
  // de volta ao portador: usa de novo e encerra
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  assert.ok(!$('#obv-panels').textContent.includes('Olhos em você — Bia'), 'olhar vencido não aparece no painel');
  await openHour(2);
  change($('#obv-user'), 'u999');
  await sleep(150);
  $('#obv-pop-ok').click();
  await sleep(450);
  assert.equal(obv().energy, 6, 'custou mais 2');
  assert.ok($('#obv-panels').textContent.includes('Olhos em você — Bia') && $('#obv-panels').textContent.includes('só você'), 'painel: olhar ativo, só você');
  click($('#obv-panels [data-obv-eyes-end="u999"]'));
  await sleep(300);
  assert.deepEqual(store.oblivion_eyes, {}, 'encerrar apaga o olhar');
  assert.ok(!$('#obv-panels').textContent.includes('Olhos em você — Bia'), 'painel sem o olhar');
  console.log('✓ 2h Olhos em você: 2 h, alvo + quem olha junto, tudo legível, some sozinho no fim do tempo');

  // ---- 7h: Pirataria ----
  await openHour(7);
  assert.equal($('#obv-pop-title').textContent, '7h — Pirataria', 'aviso da Pirataria');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 3 de energia'), 'custa 3');
  assert.ok($('#obv-pop-options').textContent.includes('Escolha a pessoa'), 'antes de escolher, nada de baú');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha a pessoa')), 'sem pessoa, não usa');
  change($('#obv-user'), 'u999');
  await sleep(300);
  assert.deepEqual($$('#obv-pop-options [data-obv-pick]').map((el) => el.dataset.obvPick), MATS, 'lista o baú da pessoa, sem o item único');
  assert.equal($('#obv-pop-ok').disabled, true, 'sem item escolhido: confirmar desativado');
  for (const id of MATS) setPick(id, 1);
  assert.equal($('#obv-pop-ok').disabled, true, '4 itens: confirmar desativado');
  assert.ok($('#obv-pick-count').textContent.includes('4 de 3'), 'avisa que o máximo é 3');
  setPick(MATS[0], 2); setPick(MATS[1], 1); setPick(MATS[2], 3); setPick(MATS[3], 0);
  assert.equal($('#obv-pop-ok').disabled, false, '3 itens: confirmar ativo');
  clearToasts();
  await ev(`oblivionUse(7, { userUid: 'u999', picks: [{ id: '${MATS[0]}', qty: 99 }] })`);
  assert.ok(toasts().some((t) => t.includes('Só dá para copiar até 5')), 'não copia mais do que a pessoa tem');
  clearToasts();
  await ev(`oblivionUse(7, { userUid: 'u999', picks: [{ id: '${W}', qty: 1 }] })`);
  assert.ok(toasts().some((t) => t.includes('Itens únicos não podem ser copiados')), 'item único não se copia');
  assert.equal(obv().energy, 6, 'tentativas negadas não gastam');
  $('#obv-pop-ok').click();
  await sleep(450);
  assert.deepEqual([me().inv[MATS[0]], me().inv[MATS[1]], me().inv[MATS[2]], me().inv[MATS[3]]], [2, 1, 3, undefined], 'copiou as quantidades escolhidas');
  assert.equal(me().inv[W], 1, 'o Relógio continua 1');
  assert.equal(obv().energy, 3, 'custou 3');
  assert.ok(toasts().some((t) => t.includes('Copiado do baú de Bia')), 'avisa o que copiou');
  assert.equal(JSON.stringify(store.users.u999), targetBefore, 'o baú da pessoa fica intacto');
  assert.deepEqual(store.gifts, {}, 'ela não recebe aviso');
  console.log('✓ 7h Pirataria: até 3 itens, quantidade à escolha, sem item único, ela não sabe');

  // ---- 11h: Comunicação ----
  await openHour(11);
  assert.equal($('#obv-pop-title').textContent, '11h — Comunicação', 'aviso da Comunicação');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 1 de energia'), 'custa 1');
  assert.ok($('#obv-first-text'), 'campo da primeira mensagem');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha a pessoa')), 'sem pessoa, não usa');
  change($('#obv-user'), 'u999');
  await sleep(150);
  $('#obv-first-text').value = 'oi bia, sou o relógio';
  $('#obv-pop-ok').click();
  await sleep(500);
  const chanIds = Object.keys(store.oblivion_channels);
  assert.equal(chanIds.length, 1, 'um espaço aberto');
  const cid = chanIds[0];
  const chan = store.oblivion_channels[cid];
  const msgsCol = `oblivion_channels/${cid}/messages`;
  assert.deepEqual(Object.keys(chan).sort(), ['createdAt', 'lastAt', 'lastFrom', 'open', 'target', 'targetName'], 'espaço com exatamente os campos da regra');
  assert.deepEqual([chan.target, chan.targetName, chan.open], ['u999', 'Bia', true], 'espaço entre o portador e Bia');
  assert.deepEqual(store.oblivion_channel_keys[cid], { holder: 'u123' }, 'a chave do espaço fica só com quem abriu');
  assert.deepEqual(Object.values(store[msgsCol]).map((m) => [m.from, m.text]), [['holder', 'oi bia, sou o relógio']], 'primeira mensagem');
  assert.ok(!JSON.stringify({ chan, msgs: store[msgsCol] }).includes('u123') && !JSON.stringify({ chan, msgs: store[msgsCol] }).includes('Ana'), 'nem o uid nem o nome de quem abriu aparecem no espaço');
  assert.equal(obv().energy, 2, 'custou 1');
  assert.ok($('#obv-panels').textContent.includes('Comunicação — Bia'), 'painel: espaço ativo');
  clearToasts();
  await ev(`oblivionUse(11, { userUid: 'u999', text: 'de novo' })`);
  assert.ok(toasts().some((t) => t.includes('Já existe um espaço aberto')), 'não abre dois espaços com a mesma pessoa');
  assert.equal(Object.keys(store.oblivion_channels).length, 1, 'continua um');
  assert.equal(obv().energy, 2, 'e não cobra de novo');
  click($('#obv-panels [data-obv-chan-open]'));
  await sleep(300);
  assert.ok($('#obv-chan-modal').classList.contains('active'), 'espaço aberto para o portador');
  assert.equal($('#obv-chan-actions').hidden, false, 'o portador pode desfazer');
  assert.ok($('#obv-chan-msgs').textContent.includes('oi bia, sou o relógio') && $('#obv-chan-msgs').textContent.includes('Relógio de Bolso'), 'a mensagem aparece como Relógio de Bolso');
  $('#obv-chan-text').value = 'segunda mensagem';
  $('#obv-chan-send').click();
  await sleep(300);
  assert.equal(Object.keys(store[msgsCol]).length, 2, 'portador enviou a segunda');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs({ col: msgsCol, filters: [] }))), 'negado', 'um terceiro não lê o espaço');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDoc({ col: 'oblivion_channel_keys', id: cid }))), 'negado', 'um terceiro não lê a chave');
  $('#obv-chan-modal .close-modal').click();
  await sleep(80);
  // Bia: recebe o recado, responde, e não sabe quem é
  await logout();
  await login('u999');
  assert.ok($('#obv-inbox').textContent.includes('Espaço reservado'), 'Bia vê o recado na tela inicial');
  click($('#obv-inbox [data-obv-chan-open]'));
  await sleep(300);
  const biaView = $('#obv-chan-modal').textContent;
  assert.ok(biaView.includes('Você não sabe quem é'), 'Bia é avisada de que não sabe quem é');
  assert.ok(biaView.includes('oi bia, sou o relógio') && biaView.includes('segunda mensagem'), 'Bia lê as duas mensagens');
  assert.ok(!biaView.includes('Ana') && !biaView.includes('u123'), 'Bia não vê o nome nem o uid de quem abriu');
  assert.equal($('#obv-chan-actions').hidden, true, 'Bia não pode desfazer');
  $('#obv-chan-text').value = 'oi, quem é você?';
  $('#obv-chan-send').click();
  await sleep(300);
  assert.equal(Object.values(store[msgsCol]).filter((m) => m.from === 'target').length, 1, 'Bia respondeu');
  assert.equal(store.oblivion_channels[cid].lastFrom, 'target', 'o espaço registra a última mensagem');
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDoc({ col: 'oblivion_channel_keys', id: cid }))), 'negado', 'Bia não lê a chave (não descobre quem abriu)');
  $('#obv-chan-modal .close-modal').click();
  await sleep(80);
  // de volta ao portador: lê a resposta e desfaz
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  click($('#obv-panels [data-obv-chan-open]'));
  await sleep(300);
  assert.ok($('#obv-chan-msgs').textContent.includes('oi, quem é você?') && $('#obv-chan-msgs').textContent.includes('Bia'), 'o portador lê a resposta, com o nome de Bia');
  clearToasts();
  $('#obv-chan-end').click();
  await sleep(150);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação antes de apagar');
  $('#confirm-ok-btn').click();
  await sleep(500);
  assert.deepEqual([store.oblivion_channels, store.oblivion_channel_keys, store[msgsCol] || {}], [{}, {}, {}], 'desfazer apaga espaço, chave e mensagens');
  assert.ok(!$('#obv-chan-modal').classList.contains('active'), 'o espaço fechou');
  assert.ok(!$('#obv-panels').textContent.includes('Comunicação — Bia'), 'painel sem o espaço');
  assert.ok(toasts().some((t) => t.includes('apagado para os dois')), 'avisa que apagou para os dois');
  assert.equal(obv().energy, 2, 'desfazer não devolve energia');
  console.log('✓ 11h Comunicação: espaço reservado, ela responde sem saber quem é, ninguém mais lê, desfazer apaga para os dois');

  // 5C) ETAPA 3 — 8h (Teletransporte) e 5h (Pausa)
  rulesV62 = true;   // regras v6.2.0 publicadas
  await setObv({ energy: 10, energyAt: clock, age: 20 });   // a etapa 2 terminou com 2 de energia
  await tick();
  await ev('oblivionLoadUsers(true)');
  const anaBefore = { gold: me().gold, inv: JSON.parse(JSON.stringify(me().inv)) };
  const biaLedger = JSON.stringify(store['users/u999/ledger']);
  store['posts/b1/comments'] = { c1: { userId: 'u999', authorName: 'Bia', text: 'comentário que vai junto', timestamp: tms(-2 * MIN) } };
  const check = (el) => { el.checked = true; el.dispatchEvent(new window.Event('input', { bubbles: true })); };
  const pickMsg = (key) => $$('[data-obv-tp-msg]').find((el) => el.dataset.obvTpMsg === key);
  const pickPost = (id) => $$('[data-obv-tp-post]').find((el) => el.dataset.obvTpPost === id);
  const pickPz = (id) => $(`#obv-pz-items [data-obv-pick="${id}"]`);
  const say = (code) => ev(`oblivionUse(8, ${JSON.stringify(code)})`);

  // ---- 8h: Teletransporte ----
  await openHour(8);
  assert.equal($('#obv-pop-title').textContent, '8h — Teletransporte', 'aviso do Teletransporte');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 5 de energia · você tem 10'), 'custa 5');
  assert.ok($('#obv-pop-options').textContent.includes('Escolha a conta de origem'), 'antes de escolher, nada de conta');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha a conta de origem')), 'sem origem, não usa');
  assert.equal(obv().energy, 10, 'e não gasta');
  change($('#obv-user'), 'u999');
  await sleep(400);
  assert.deepEqual([...$('#obv-user2').options].map((o) => o.value), ['u123', 'u777'], 'destino: eu ou um terceiro, nunca a origem');
  assert.equal($('#obv-tp-gold').max, '1234', 'gold: no máximo o que a origem tem');
  assert.deepEqual($$('#obv-pop-options [data-obv-pick]').map((el) => el.dataset.obvPick), MATS, 'baú da origem, sem o item único');
  assert.equal($$('[data-obv-tp-post]').length, 30, 'os 30 posts mais novos');
  assert.equal($$('[data-obv-tp-post]')[0].dataset.obvTpPost, 'b1', 'do mais novo para o mais velho');
  assert.equal($$('[data-obv-tp-msg]').length, 123, 'mensagens: 120 do global, 1 do grupo, 2 privadas');
  assert.ok(pickMsg('dm_u123_u999|m2') && pickMsg('dm_u777_u999|m1') && pickMsg('chats_groups|gr1'), 'as privadas e a de grupo estão na lista');
  assert.equal($('#obv-pop-ok').disabled, true, 'sem nada escolhido: confirmar desativado');
  clearToasts();
  await say({ userUid: 'u999', userUid2: 'u999', gold: 1, picks: [], posts: [], msgs: [] });
  assert.ok(toasts().some((t) => t.includes('contas diferentes')), 'origem e destino iguais: não usa');
  clearToasts();
  await say({ userUid: 'u999', userUid2: 'u777', gold: 0, picks: [], posts: [], msgs: [] });
  assert.ok(toasts().some((t) => t.includes('Escolha o que levar')), 'sem nada escolhido: não usa');
  clearToasts();
  await say({ userUid: 'u999', userUid2: 'u777', gold: 0, picks: [{ id: W, qty: 1 }], posts: [], msgs: [] });
  assert.ok(toasts().some((t) => t.includes('Itens únicos não podem ser movidos')), 'item único não se move');
  clearToasts();
  await say({ userUid: 'u999', userUid2: 'u777', gold: 5000, picks: [], posts: [], msgs: [] });
  assert.ok(toasts().some((t) => t.includes('só tem 1234 de gold')), 'não move mais gold do que a origem tem');
  assert.equal(obv().energy, 10, 'tentativas negadas não gastam');
  // de Bia para Caio: 200 de gold, 2 itens, 1 post, 4 mensagens
  change($('#obv-user2'), 'u777');
  $('#obv-tp-gold').value = '200';
  $('#obv-tp-gold').dispatchEvent(new window.Event('input', { bubbles: true }));
  setPick(MATS[0], 2);
  for (const el of [pickPost('b1'), pickMsg('chats_global|g1'), pickMsg('chats_groups|gr1'), pickMsg('dm_u123_u999|m2'), pickMsg('dm_u777_u999|m1')]) check(el);
  const resumo = $('#obv-pick-count').textContent;
  assert.ok(resumo.includes('200 gold') && resumo.includes('1 item') && resumo.includes('1 post') && resumo.includes('4 mensagens'), `resumo do que vai (${resumo})`);
  assert.equal($('#obv-pop-ok').disabled, false, 'confirmar ativo');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(900);
  assert.deepEqual([store.users.u999.gold, store.users.u777.gold], [1034, 300], 'gold: saiu de Bia, entrou em Caio');
  assert.deepEqual([store.users.u999.inv[MATS[0]], store.users.u777.inv[MATS[0]]], [3, 2], 'itens: saíram de Bia, entraram em Caio');
  assert.deepEqual([store.posts.b1.userId, store.posts.b1.authorName, store.posts.b1.text], ['u777', 'Caio', 'post secreto da bia'], 'o post mudou de autor');
  assert.deepEqual(Object.values(store['posts/b1/comments']).map((c) => c.text), ['comentário que vai junto'], 'o comentário foi junto');
  assert.deepEqual([store.chats_global.g1.userId, store.chats_global.g1.authorName], ['u777', 'Caio'], 'a mensagem do global mudou de autor');
  assert.deepEqual([store.chats_groups.gr1.userId, store.chats_groups.gr1.authorName], ['u777', 'Caio'], 'a mensagem do grupo mudou de autor');
  assert.equal(store.dm_u123_u999.m2, undefined, 'a privada saiu da conversa de Bia com Ana');
  const moved = Object.values(store.dm_u123_u777 || {});
  assert.deepEqual(moved.map((m) => [m.userId, m.authorName, m.text]), [['u777', 'Caio', 'enc(outro segredo)']], 'e está na conversa de Caio com Ana, com o mesmo texto');
  assert.deepEqual([store.dms.dm_u123_u777.members, store.dms.dm_u123_u777.lastSenderId, store.dms.dm_u123_u777.lastText], [['u123', 'u777'], 'u777', 'enc(outro segredo)'], 'o resumo da conversa nova aponta para a mensagem');
  assert.equal(store.dms.dm_u123_u999, undefined, 'a conversa que ficou vazia não tem mais resumo');
  assert.ok(store.dm_u777_u999.m1 && store.dms.dm_u777_u999, 'a privada entre Bia e Caio ficou: o destino já estava na conversa');
  assert.equal(obv().energy, 5, 'custou 5');
  const tpToast = toasts().find((t) => t.includes('Teletransporte'));
  assert.ok(tpToast && tpToast.includes('de Bia para Caio') && tpToast.includes('1 mensagem privada ficou'), `avisa o que moveu (${tpToast})`);
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'o aviso fechou');
  assert.equal(JSON.stringify(store['users/u999/ledger']), biaLedger, 'o extrato de Bia não muda');
  assert.deepEqual(store.gifts, {}, 'ninguém recebe aviso');
  // regras: só o portador move, e só o que é de movimento
  assert.equal(await asUser('u555', () => verdict(window.__fake.updateDoc({ col: 'users', id: 'u999' }, { gold: 0 }))), 'negado', 'um estranho não mexe no gold de ninguém');
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc({ col: 'users', id: 'u999' }, { name: 'x' }))), 'negado', 'o portador só mexe em gold e itens');
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc({ col: 'posts', id: 'p000' }, { text: 'x' }))), 'negado', 'o portador não reescreve o texto de um post');
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc({ col: 'posts', id: 'p000' }, { authorName: 'Caio' }))), 'ok', 'mas muda o autor');
  store.posts.p000.authorName = 'Bia';
  assert.equal(await asUser('u999', () => verdict(window.__fake.updateDoc({ col: 'chats_global', id: 'g1' }, { userId: 'u999' }))), 'negado', 'Bia não reescreve o autor de uma mensagem');
  assert.equal(await asUser('u999', () => verdict(window.__fake.deleteDoc({ col: 'dm_u777_u999', id: 'm1' }))), 'negado', 'Bia não apaga mensagem privada');
  // de Bia para mim
  await openHour(8);
  await sleep(400);
  assert.equal($('#obv-user').value, 'u999', 'lembra a última origem');
  assert.equal($('#obv-user2').value, 'u123', 'destino padrão: eu');
  $('#obv-tp-gold').value = '34';
  $('#obv-tp-gold').dispatchEvent(new window.Event('input', { bubbles: true }));
  check(pickPost('p599'));
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(900);
  assert.equal(store.users.u999.gold, 1000, 'Bia ficou com 1.000');
  assert.equal(me().gold, anaBefore.gold + 34, 'e eu com 34 a mais');
  assert.deepEqual([store.posts.p599.userId, store.posts.p599.authorName], ['u123', 'Ana'], 'o post agora é meu');
  assert.equal(obv().energy, 0, 'custou 5');
  clearToasts();
  await say({ userUid: 'u999', userUid2: 'u777', gold: 1, picks: [], posts: [], msgs: [] });
  assert.ok(toasts().some((t) => t.includes('Faltam 5 de energia')), 'sem energia, não usa');
  console.log('✓ 8h Teletransporte: gold, itens, posts e mensagens mudam de conta; some da origem; ela não sabe');

  // ---- 5h: Pausa ----
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  await openHour(5);
  assert.equal($('#obv-pop-title').textContent, '5h — Pausa', 'aviso da Pausa');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 6 de energia · você tem 10'), 'custa 6');
  assert.equal($('#obv-user'), null, 'a Pausa não tem alvo: é todo mundo, menos eu');
  assert.ok($('#obv-pop-options').textContent.includes('transfira gold e itens'), 'explica o que dá para fazer');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(500);
  const pz = store.oblivion_pause.current;
  assert.ok(pz, 'pausa registrada');
  assert.deepEqual(Object.keys(pz).sort(), ['holder', 'holderName', 'startedAt', 'untilMs'], 'com exatamente os campos da regra');
  assert.deepEqual([pz.holder, pz.holderName], ['u123', 'Ana'], 'do portador');
  assert.equal(pz.untilMs - pz.startedAt, 5 * MIN, 'vale 5 min');
  assert.equal(obv().energy, 4, 'custou 6');
  assert.ok($('#obv-panels').textContent.includes('Pausa') && $('#obv-panels [data-obv-pause-open]'), 'painel: pausa ativa, com Transferir');
  assert.equal($('#obv-pause-chip').hidden, false, 'selo do portador visível');
  assert.equal($('#obv-freeze').hidden, true, 'o portador não congela');
  assert.ok(toasts().some((t) => t.includes('Pausa')), 'avisa');
  await openHour(5);
  assert.ok($('#obv-pop-options').textContent.includes('já está valendo'), 'não abre duas pausas');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(200);
  assert.equal(obv().energy, 4, 'e não cobra de novo');
  $('#oblivion-popup .close-modal').click();
  await sleep(80);
  // o portador transfere entre as contas
  click($('#obv-panels [data-obv-pause-open]'));
  await sleep(400);
  assert.ok($('#obv-pause-modal').classList.contains('active'), 'painel de transferência aberto');
  assert.deepEqual([...$('#obv-pz-from').options].map((o) => o.value), ['u123', 'u999', 'u777'], 'contas: eu e todo mundo');
  change($('#obv-pz-from'), 'u999');
  await sleep(300);
  assert.ok($('#obv-pz-info').textContent.includes('Bia tem') && $('#obv-pz-info').textContent.includes('gold'), 'mostra o gold da origem');
  assert.deepEqual($$('#obv-pz-items [data-obv-pick]').map((el) => el.dataset.obvPick), MATS, 'baú da origem, sem o item único');
  change($('#obv-pz-to'), 'u999');
  $('#obv-pz-go').click();
  await sleep(300);
  assert.equal($('#obv-pz-msg').textContent, 'Escolha duas contas diferentes.', 'mesma conta: não transfere');
  change($('#obv-pz-to'), 'u777');
  $('#obv-pz-gold').value = '999999';
  $('#obv-pz-go').click();
  await sleep(300);
  assert.ok($('#obv-pz-msg').textContent.includes('só tem 1000 de gold'), 'não tira mais do que a conta tem');
  $('#obv-pz-gold').value = '100';
  const pzPick = pickPz(MATS[1]);
  pzPick.value = '1';
  pzPick.dispatchEvent(new window.Event('input', { bubbles: true }));
  $('#obv-pz-go').click();
  await sleep(500);
  assert.deepEqual([store.users.u999.gold, store.users.u777.gold], [900, 400], 'gold: de Bia para Caio');
  assert.deepEqual([store.users.u999.inv[MATS[1]], store.users.u777.inv[MATS[1]]], [1, 1], 'item: de Bia para Caio');
  assert.ok($('#obv-pz-msg').textContent.includes('Transferido de Bia para Caio'), 'avisa o que transferiu');
  change($('#obv-pz-from'), 'u123');
  await sleep(300);
  $('#obv-pz-gold').value = '50';
  $('#obv-pz-go').click();
  await sleep(500);
  assert.equal(store.users.u777.gold, 450, 'e de mim para Caio');
  assert.equal(me().gold, anaBefore.gold + 34 - 50, 'saiu do meu gold (34 entraram no Teletransporte, 50 saíram na pausa)');
  $('#obv-pause-modal .close-modal').click();
  await sleep(80);
  // regras: com a pausa, os outros não escrevem; o portador sim
  assert.equal(await asUser('u999', () => verdict(window.__fake.updateDoc({ col: 'users', id: 'u999' }, { gold: 0 }))), 'negado', 'com a pausa, Bia não escreve na própria conta');
  assert.equal(await asUser('u999', () => verdict(window.__fake.setDoc({ col: 'posts', id: 'x1' }, { userId: 'u999', authorName: 'Bia', text: 'oi', timestamp: tms(0) }))), 'negado', 'nem posta');
  assert.equal(await asUser('u999', () => verdict(window.__fake.setDoc({ col: 'chats_global', id: 'x2' }, { userId: 'u999', text: 'enc(oi)' }))), 'negado', 'nem manda mensagem');
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDoc({ col: 'users', id: 'u999' }))), 'ok', 'mas continua lendo');
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc({ col: 'users', id: 'u999' }, { gold: 900 }))), 'ok', 'o portador move gold durante a pausa');
  // Caio, com o app aberto: tela congelada, sem saber quem foi; nada se escreve
  await logout();
  const timers = (base) => ({
    lastCollectAt: base - 60 * MIN, stamina: 50, staminaAt: base - 5000,
    jobCd: { j1: base + 10 * MIN }, gatherCd: { g1: base + 2 * MIN },
    farm: { unlocked: 6, plots: [{ crop: { growSec: 600 }, plantedAt: base - 5 * MIN, water: 0 }, null] },
    oven: [{ dishId: 'prato', quality: 1, readyAt: base + 3 * MIN, totalMs: 600000 }],
    buffs: [{ id: 'buff', expiresAt: base + 20 * MIN }]
  });
  const T = timers(clock);
  Object.assign(store.users.u777, T);
  const pzStart = pz.startedAt;
  await login('u777');
  assert.equal($('#obv-freeze').hidden, false, 'Caio vê a tela congelada');
  const freezeText = $('#obv-freeze').textContent;
  assert.ok(freezeText.includes('congelado') && /\d:\d\d/.test(freezeText), 'com o tempo que falta');
  assert.ok(!freezeText.includes('Ana') && !freezeText.includes('u123'), 'sem dizer quem foi');
  assert.equal(ev('obvIsFrozen()'), true, 'o app dele está congelado');
  const caioGold = store.users.u777.gold;
  await ev('saveEconomy({ gold: 5 })');
  assert.equal(store.users.u777.gold, caioGold, 'e não escreve nada');
  clock += 5 * MIN + 1000;
  await ev('obvPauseTickOnce()');
  await sleep(300);
  assert.equal($('#obv-freeze').hidden, true, 'acabou a pausa: a tela volta');
  assert.ok(toasts().some((t) => t.includes('O app voltou')), 'avisa que voltou');
  const c = store.users.u777;
  assert.equal(c.pauseApplied, pz.untilMs, 'a pausa ficou registrada na conta dele');
  assert.equal(c.lastCollectAt, T.lastCollectAt + 5 * MIN, 'renda: o tempo parado não contou');
  assert.equal(c.jobCd.j1, T.jobCd.j1 + 5 * MIN, 'trabalho: continua de onde parou');
  assert.equal(c.gatherCd.g1, T.gatherCd.g1 + 5 * MIN, 'coleta: idem');
  assert.equal(c.farm.plots[0].plantedAt, T.farm.plots[0].plantedAt + 5 * MIN, 'plantação: idem');
  assert.equal(c.oven[0].readyAt, T.oven[0].readyAt + 5 * MIN, 'fornalha: idem');
  assert.equal(c.buffs[0].expiresAt, T.buffs[0].expiresAt + 5 * MIN, 'efeitos: idem');
  assert.equal(c.staminaAt, T.staminaAt + 5 * MIN, 'energia: idem');
  assert.equal(c.gold, caioGold, 'o gold dele não mudou');
  // quem estava com o app fechado: desconta a pausa quando abre, uma vez só
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 10, energyAt: clock });
  await openHour(5);
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(500);
  const pz2 = store.oblivion_pause.current;
  assert.equal(obv().energy, 4, 'segunda pausa: custou 6');
  clock += 5 * MIN + 1000;
  await ev('obvPauseTickOnce()');
  await sleep(150);
  assert.equal($('#obv-pause-chip').hidden, true, 'acabou: o selo some');
  assert.ok(!$('#obv-panels').textContent.includes('⏸️ Pausa'), 'e o painel também');
  await logout();
  const T2 = timers(clock);
  Object.assign(store.users.u777, T2, { pauseApplied: pzStart });
  await login('u777');
  await sleep(300);
  assert.equal(store.users.u777.pauseApplied, pz2.untilMs, 'quem estava com o app fechado desconta a pausa quando abre');
  assert.equal(store.users.u777.jobCd.j1, T2.jobCd.j1 + 5 * MIN, 'e os tempos continuam de onde pararam');
  await logout();
  await login('u777');
  await sleep(200);
  assert.equal(store.users.u777.jobCd.j1, T2.jobCd.j1 + 5 * MIN, 'só uma vez');
  // quem perde o Relógio no meio da pausa: a pausa acaba para todo mundo
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 10, energyAt: clock });
  await openHour(5);
  $('#obv-pop-ok').click();
  await sleep(400);
  assert.ok(store.oblivion_pause.current, 'terceira pausa');
  await ev('obvCleanupPowers()');
  await sleep(200);
  assert.equal(store.oblivion_pause.current, undefined, 'ao perder o Relógio, a pausa é encerrada');
  console.log('✓ 5h Pausa: 5 min congelando os outros, o portador transfere entre contas, os tempos continuam de onde pararam');

  // deixa tudo como estava para os testes da etapa 1
  for (const m of ['obv-eyes-modal', 'obv-chan-modal', 'obv-pause-modal', 'oblivion-popup', 'confirm-modal']) $('#' + m).classList.remove('active');
  $('#obv-pause-chip').hidden = true;
  $('#obv-freeze').hidden = true;
  store.users.u123.gold = anaBefore.gold;
  store.users.u123.inv = anaBefore.inv;
  Object.assign(store.posts.p599, { userId: 'u999', authorName: 'Bia' });
  await reload();
  await setObv({ energy: 10, energyAt: clock, age: 20 });
  await tick();

  // 5D) ETAPA 4 — 3h (Repassar) e 10h (Réplica)
  rulesV63 = true;   // regras v6.3.0 publicadas
  await setObv({ energy: 10, energyAt: clock, age: 20 });
  await tick();
  await ev('oblivionLoadUsers(true)');
  const markDoc = (uid) => store.oblivion_marks[uid];
  const replicaDoc = (uid) => store.oblivion_replica[uid];
  const use = (h, sel, src) => ev(`oblivionUse(${h}, ${JSON.stringify(sel)}${src ? `, '${src}'` : ''})`);
  const markData = (t, hour) => ({ target: t, targetName: 'X', holder: 'u123', holderName: 'Ana', hour, energy: 10, energyAt: clock, createdAt: tms(0) });

  // ---- 3h: Repassar ----
  await openHour(3);
  assert.equal($('#obv-pop-title').textContent, '3h — Repassar', 'aviso do Repassar');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 4 de energia · você tem 10'), 'custa 4');
  assert.deepEqual([...$('#obv-hour').options].map((o) => o.value), ['', '2', '7', '8', '10', '11'], 'só as horas repassáveis que já existem (a 5h não se repassa)');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha a pessoa')), 'sem pessoa, não usa');
  change($('#obv-user'), 'u777');
  await sleep(150);
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha uma hora que possa ser repassada')), 'sem hora, não usa');
  for (const h of [1, 3, 5, 12]) {
    clearToasts();
    await use(3, { userUid: 'u777', hour: h });
    assert.ok(toasts().some((t) => t.includes('Escolha uma hora que possa ser repassada')), `a ${h}h não se repassa`);
  }
  assert.equal(obv().energy, 10, 'tentativas negadas não gastam');
  change($('#obv-hour'), '7');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(450);
  const mk = markDoc('u777');
  assert.ok(mk, 'marca em Caio');
  assert.deepEqual(Object.keys(mk).sort(), ['createdAt', 'energy', 'energyAt', 'holder', 'holderName', 'hour', 'target', 'targetName'], 'com exatamente os campos da regra');
  assert.deepEqual([mk.target, mk.targetName, mk.holder, mk.holderName, mk.hour, mk.energy], ['u777', 'Caio', 'u123', 'Ana', 7, 10], 'alvo, portador, hora e energia própria');
  assert.equal(obv().energy, 6, 'custou 4');
  assert.ok($('#obv-panels').textContent.includes('Repassar — 7h para Caio') && $('#obv-panels').textContent.includes('energia dela: 10 de 10'), 'painel: marca ativa');
  assert.ok(toasts().some((t) => t.includes('Caio recebeu a 7h')), 'avisa');
  assert.deepEqual([store.gifts, store.users.u777.gold], [{}, 450], 'ninguém recebe aviso; a conta dele não muda');
  clearToasts();
  await use(3, { userUid: 'u777', hour: 2 });
  assert.ok(toasts().some((t) => t.includes('Já existe uma marca em Caio')), 'uma marca por pessoa');
  assert.equal(obv().energy, 6, 'e não gasta de novo');
  // regras: a marca é do portador; a pessoa marcada não a reescreve
  assert.equal(await asUser('u555', () => verdict(window.__fake.setDoc({ col: 'oblivion_marks', id: 'u999' }, markData('u999', 7)))), 'negado', 'um estranho não põe marca');
  assert.equal(await asUser('u777', () => verdict(window.__fake.setDoc({ col: 'oblivion_marks', id: 'u999' }, { ...markData('u999', 7), holder: 'u777' }))), 'negado', 'quem tem marca também não');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc({ col: 'oblivion_marks', id: 'u123' }, markData('u123', 7)))), 'negado', 'o portador não marca a si mesmo');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc({ col: 'oblivion_marks', id: 'u999' }, markData('u999', 5)))), 'negado', 'a 5h não se repassa (nem pelas regras)');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc({ col: 'oblivion_marks', id: 'u999' }, { ...markData('u999', 7), extra: 1 }))), 'negado', 'campo a mais: negado');
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDoc({ col: 'oblivion_marks', id: 'u777' }))), 'negado', 'um estranho não lê a marca');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDoc({ col: 'oblivion_marks', id: 'u777' }))), 'ok', 'a pessoa marcada lê a própria');
  assert.equal(await asUser('u777', () => verdict(window.__fake.updateDoc({ col: 'oblivion_marks', id: 'u777' }, { hour: 8 }))), 'negado', 'e não troca a hora');
  assert.equal(await asUser('u777', () => verdict(window.__fake.deleteDoc({ col: 'oblivion_marks', id: 'u777' }))), 'negado', 'nem tira a própria marca');
  assert.equal(await asUser('u777', () => verdict(window.__fake.setDoc({ col: 'oblivion_eyes', id: 'u999' }, { target: 'u999', holder: 'u777', companion: '', untilMs: clock + 60000, rooms: [] }))), 'negado', 'com a 7h emprestada, Caio não usa o Olhos em você');

  // Caio usa a hora emprestada, gastando a energia dele
  await logout();
  await login('u777');
  assert.equal(icon(), null, 'Caio continua sem o Relógio');
  assert.ok($('#obv-inbox').textContent.includes('Poder emprestado — 7h Pirataria'), 'recado na tela inicial');
  assert.ok(!$('#obv-inbox').textContent.includes('Ana'), 'sem dizer quem emprestou');
  click($('#obv-inbox [data-obv-mark-use]'));
  await sleep(400);
  assert.ok($('#oblivion-popup').classList.contains('active'), 'aviso aberto pelo recado');
  assert.equal($('#obv-pop-title').textContent, '7h — Pirataria (emprestada)', 'aviso da Pirataria emprestada');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 3 da sua energia emprestada · você tem 10'), 'custa da energia dele');
  assert.deepEqual([...$('#obv-user').options].map((o) => o.value), ['', 'u123', 'u999'], 'pessoas: Ana e Bia (menos ele)');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha a pessoa')), 'sem pessoa, não usa');
  assert.equal(markDoc('u777').energy, 10, 'e não gasta');
  change($('#obv-user'), 'u999');
  await sleep(300);
  setPick(MATS[2], 2);
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(600);
  assert.ok(toasts().some((t) => t.includes('Copiado do baú de Bia')), 'copia do baú de Bia');
  assert.deepEqual([store.users.u777.inv[MATS[2]], store.users.u999.inv[MATS[2]]], [2, 7], '2 itens entraram no baú de Caio; o de Bia não muda');
  assert.equal(markDoc('u777').energy, 7, 'a energia da marca caiu 3');
  assert.equal(obv().energy, 6, 'a energia do portador não mexe');
  assert.equal(await asUser('u777', () => verdict(window.__fake.updateDoc({ col: 'users', id: 'u999' }, { gold: 0 }))), 'negado', 'com a 7h emprestada, Caio não mexe no gold de ninguém');
  assert.equal(await asUser('u777', () => verdict(window.__fake.updateDoc({ col: 'posts', id: 'p000' }, { authorName: 'Caio' }))), 'negado', 'nem muda o autor de um post');
  assert.equal(await asUser('u777', () => verdict(window.__fake.updateDoc({ col: 'oblivion_marks', id: 'u777' }, { energy: 10, energyAt: clock }))), 'negado', 'a energia emprestada não se enche escrevendo');
  assert.equal(await asUser('u777', () => verdict(window.__fake.updateDoc({ col: 'oblivion_marks', id: 'u777' }, { energy: 8, energyAt: clock }))), 'negado', 'nem sobe 1');
  assert.equal(await asUser('u777', () => verdict(window.__fake.updateDoc({ col: 'oblivion_marks', id: 'u777' }, { energy: 7, energyAt: clock + 5 * MIN }))), 'negado', 'nem pondo o relógio da regeneração no futuro');
  assert.equal(await asUser('u777', () => verdict(window.__fake.updateDoc({ col: 'oblivion_marks', id: 'u777' }, { energy: 6, energyAt: clock }))), 'ok', 'mas gastar pode');
  assert.equal(markDoc('u777').energy, 6, 'energia da marca: 6');
  console.log('✓ 3h Repassar: a pessoa usa a hora por conta própria, com energia própria; o portador desfaz; as regras não deixam encher a energia');

  // ---- 10h: Réplica ----
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  if (!Object.keys(store.users.u123.inv || {}).some((id) => id !== W && store.users.u123.inv[id] > 0)) { store.users.u123.inv = { ...(store.users.u123.inv || {}), [MATS[2]]: 1 }; await reload(); }
  const anaItem = Object.keys(store.users.u123.inv).find((id) => id !== W && store.users.u123.inv[id] > 0);
  await openHour(10);
  assert.equal($('#obv-pop-title').textContent, '10h — Réplica', 'aviso da Réplica');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 4 de energia · você tem 10'), 'custa 4');
  assert.equal($('#obv-user'), null, 'a Réplica não tem alvo: é contra todos');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(450);
  const rp = replicaDoc('u123');
  assert.ok(rp, 'Réplica registrada');
  assert.deepEqual(Object.keys(rp).sort(), ['copy', 'holder', 'holderName', 'untilMs', 'viaMark'], 'com exatamente os campos da regra');
  assert.deepEqual([rp.holder, rp.holderName, rp.copy, rp.viaMark], ['u123', 'Ana', null, false], 'do portador, sem cópia guardada');
  assert.ok(Math.abs(rp.untilMs - (clock + 60 * MIN)) < 5000, 'vale por 1 h');
  assert.equal(obv().energy, 6, 'custou 4');
  assert.ok($('#obv-panels').textContent.includes('Réplica — ativa até'), 'painel: Réplica ativa');
  await openHour(10);
  assert.ok($('#obv-pop-options').textContent.includes('já está valendo'), 'não abre duas');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(200);
  assert.equal(obv().energy, 6, 'e não cobra de novo');
  $('#oblivion-popup .close-modal').click();
  await sleep(80);
  // Caio (com a 7h emprestada) usa contra Ana: a Réplica anula e guarda a cópia
  await logout();
  await login('u777');
  const caioInv = JSON.stringify(store.users.u777.inv);
  clearToasts();
  await use(7, { userUid: 'u123', picks: [{ id: anaItem, qty: 1 }] }, 'mark');
  assert.ok(toasts().some((t) => t.includes('A Réplica anulou a 7h')), 'a Réplica anula o poder');
  assert.equal(JSON.stringify(store.users.u777.inv), caioInv, 'nada entrou no baú de Caio');
  assert.equal(markDoc('u777').energy, 6, 'e ele não gastou energia');
  assert.deepEqual([replicaDoc('u123').copy.hour, replicaDoc('u123').copy.from, replicaDoc('u123').copy.fromName], [7, 'u777', 'Caio'], 'a cópia ficou guardada com Ana');
  assert.equal(replicaDoc('u777'), undefined, 'com ele, nada');
  // Ana usa a cópia guardada, de graça (mesmo sem energia para a 7h)
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 1, energyAt: clock });
  await tick();
  assert.ok($('#obv-inbox').textContent.includes('Réplica — cópia guardada') && $('#obv-inbox').textContent.includes('7h Pirataria (de Caio)'), 'recado da cópia');
  click($('#obv-inbox [data-obv-copy-use]'));
  await sleep(400);
  assert.equal($('#obv-pop-title').textContent, '7h — Pirataria (cópia grátis)', 'aviso da cópia');
  assert.equal($('#obv-pop-cost').textContent, 'Grátis — é a cópia guardada', 'de graça');
  change($('#obv-user'), 'u999');
  await sleep(300);
  setPick(MATS[2], 1);
  const anaInvBeforeCopy = JSON.parse(JSON.stringify(store.users.u123.inv));
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(600);
  assert.ok(toasts().some((t) => t.includes('Copiado do baú de Bia')), 'a cópia funciona');
  assert.equal(obv().energy, 1, 'sem gastar energia');
  assert.equal(replicaDoc('u123').copy, null, 'a cópia foi consumida');
  assert.equal(store.users.u123.inv[MATS[2]], (anaInvBeforeCopy[MATS[2]] || 0) + 1, 'o item entrou no baú de Ana');
  assert.equal(store.users.u999.inv[MATS[2]], 7, 'o baú de Bia não muda (a Pirataria copia)');
  assert.equal($('#obv-inbox').textContent.includes('cópia guardada'), false, 'o recado some');
  // 10h emprestada: Bia abre a própria Réplica; o Olhos em você nela é anulado; desfazer a marca leva a Réplica
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  await openHour(3);
  change($('#obv-user'), 'u999');
  change($('#obv-hour'), '10');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(450);
  assert.deepEqual([markDoc('u999').hour, markDoc('u999').targetName], [10, 'Bia'], 'Bia recebeu a 10h');
  assert.equal(obv().energy, 6, 'custou 4');
  await logout();
  await login('u999');
  assert.ok($('#obv-inbox').textContent.includes('Poder emprestado — 10h Réplica'), 'Bia vê o recado');
  click($('#obv-inbox [data-obv-mark-use]'));
  await sleep(300);
  assert.equal($('#obv-pop-title').textContent, '10h — Réplica (emprestada)', 'aviso da Réplica emprestada');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(450);
  assert.deepEqual([replicaDoc('u999').holder, replicaDoc('u999').viaMark, replicaDoc('u999').copy], ['u999', true, null], 'Réplica de Bia, vinda da marca');
  assert.equal(markDoc('u999').energy, 6, 'custou 4 da energia dela');
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  clearToasts();
  await use(2, { userUid: 'u999', userUid2: '' });
  assert.ok(toasts().some((t) => t.includes('A Réplica anulou a 2h')), 'o Olhos em você em Bia é anulado');
  assert.equal(store.oblivion_eyes.u999, undefined, 'nenhum olhar foi aberto');
  assert.equal(obv().energy, 6, 'sem gastar');
  assert.deepEqual([replicaDoc('u999').copy.hour, replicaDoc('u999').copy.from], [2, 'u123'], 'Bia guarda uma cópia do Olhos em você');
  click($('#obv-panels [data-obv-mark-end="u999"]'));
  await sleep(250);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  $('#confirm-ok-btn').click();
  await sleep(450);
  assert.equal(markDoc('u999'), undefined, 'marca desfeita');
  assert.equal(replicaDoc('u999'), undefined, 'e a Réplica emprestada foi junto');
  assert.ok(toasts().some((t) => t.includes('Marca desfeita')), 'avisa');
  console.log('✓ 10h Réplica: por 1 h o poder usado contra a pessoa é anulado e fica guardado; a cópia é usada de graça');

  // ---- quebrar a marca: quem olha junto, sem ter marca, responde ao enigma ----
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  await openHour(2);
  change($('#obv-user'), 'u777');
  await sleep(150);
  change($('#obv-user2'), 'u999');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(450);
  assert.equal(obv().energy, 8, 'Olhos em você em Caio, com Bia olhando junto: custou 2');
  click($('#obv-panels [data-obv-eyes-open="u777"]'));
  await sleep(500);
  const holderView = $('#obv-eyes-body').textContent;
  assert.ok(holderView.includes('Marca do Relógio') && holderView.includes('A marca é sua'), 'o portador vê a própria marca');
  assert.equal($('#obv-break-answer'), null, 'sem enigma para quem pôs a marca');
  $('#obv-eyes-modal .close-modal').click();
  await sleep(80);
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDoc({ col: 'oblivion_marks', id: 'u777' }))), 'ok', 'quem olha junto, sem marca, lê a marca');
  await logout();
  await login('u999');
  click($('#obv-inbox [data-obv-eyes-open="u777"]'));
  await sleep(500);
  const body = $('#obv-eyes-body').textContent;
  assert.ok(body.includes('Marca do Relógio') && body.includes('último item do baú dela'), 'Bia descobre a marca e o enigma');
  const lastItem = ev('window.GV_ECO.ALL_MATERIALS.filter((m) => (globalThis.__store.users.u777.inv[m.id] || 0) > 0).pop().id');
  assert.ok(body.includes(`${MNAME[lastItem]} ×`), 'o enigma é sobre o que ela vê no baú');
  const wrong = [...$('#obv-break-answer').options].map((o) => o.value).find((v) => v && v !== lastItem);
  change($('#obv-break-answer'), wrong);
  clearToasts();
  click($('#obv-eyes-body [data-obv-mark-break="u777"]'));
  await sleep(300);
  assert.ok(toasts().some((t) => t.includes('Resposta errada')), 'resposta errada: a marca continua');
  assert.ok(markDoc('u777'), 'marca ainda existe');
  change($('#obv-break-answer'), lastItem);
  clearToasts();
  click($('#obv-eyes-body [data-obv-mark-break="u777"]'));
  await sleep(400);
  assert.ok(toasts().some((t) => t.includes('Marca quebrada')), 'resposta certa: a marca quebra');
  assert.equal(markDoc('u777'), undefined, 'a marca sumiu');
  assert.ok(!$('#obv-eyes-body').textContent.includes('Marca do Relógio'), 'e o enigma some da tela');
  $('#obv-eyes-modal .close-modal').click();
  await sleep(80);
  assert.equal((await asUser('u999', () => window.__fake.getDoc({ col: 'oblivion_marks', id: 'u777' }))).exists(), false, 'sem a marca, não há o que ler');
  console.log('✓ enigma: quem olha junto, sem ter marca, quebra a marca respondendo sobre o baú da pessoa');

  // deixa tudo como estava para os testes da etapa 1
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await ev('obvCleanupPowers()');
  await sleep(300);
  assert.deepEqual([store.oblivion_eyes, store.oblivion_marks, store.oblivion_replica], [{}, {}, {}], 'limpo: sem olhos, marcas ou Réplicas');
  for (const m of ['obv-eyes-modal', 'oblivion-popup', 'confirm-modal']) $('#' + m).classList.remove('active');
  store.users.u123.inv = anaBefore.inv;
  await reload();
  await setObv({ energy: 10, energyAt: clock, age: 20 });
  await tick();

  // =====================================================================
  // 6) ENERGIA E IDADE: +10 por hora; 1 ano por minuto só com o app aberto
  // =====================================================================
  const t0 = clock;
  await setObv({ energy: 3, energyAt: t0 });
  await runSeconds(60 * 6 - 1);
  assert.equal(obv().energy, 3, '5 min 59 s: ainda 3 de energia');
  assert.equal(obv().energyAt, t0, 'o tempo que sobrou não se perde');
  await runSeconds(1);
  assert.equal(obv().energy, 4, '6 min: +1 de energia');
  assert.equal(obv().energyAt, t0 + 6 * MIN, 'a contagem continua de onde parou');
  assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(216.0 100 100)', 'ponteiro das horas: 4 de 10 gastos');
  assert.equal($('#obv-energy').textContent, '4', 'painel acompanha a energia');
  clock += 36 * MIN - 1000;   // o tempo passa com o app parado (fechado): a energia volta, a idade não
  await tick();
  assert.equal(obv().energy, 4, 'a energia é conferida no próximo tick');
  await runSeconds(1);
  assert.equal(obv().energy, 10, '36 min depois: energia cheia (10 por hora)');
  assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(0.0 100 100)', 'ponteiro das horas de volta ao 12');
  clock += 16 * 1000;   // app parado por 16 s: o tick seguinte só realinha o relógio (e zera a contagem do ano)
  await tick();
  const a0 = obv().age;
  assert.equal(a0, 26, '6 min de app aberto: 20 → 26 anos');
  await runSeconds(59);
  assert.equal(obv().age, a0, '59 s: ainda não fez um ano');
  await runSeconds(1);
  assert.equal(obv().age, a0 + 1, '60 s de app aberto: +1 ano');
  assert.equal($('#obv-age').textContent, String(a0 + 1), 'painel acompanha a idade');
  vis = 'hidden';
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await sleep(40);
  clock += 10 * MIN;
  await tick();
  assert.equal(obv().age, a0 + 1, 'app fechado por 10 min: a idade congelou');
  vis = 'visible';
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await sleep(40);
  await tick();
  assert.equal(obv().age, a0 + 1, 'ao voltar, o relógio recomeça de onde parou');
  await runSeconds(60);
  assert.equal(obv().age, a0 + 2, 'e volta a contar 1 ano por minuto');
  clock += 5 * MIN;
  await tick();
  assert.equal(obv().age, a0 + 2, 'app parado por 5 min (aparelho dormindo): o tempo não conta');
  await setObv({ age: 49 });
  clearToasts();
  await runSeconds(60);
  assert.equal(obv().age, 50, '49 → 50');
  assert.ok(toasts().some((t) => t.includes('Você tem 50 anos')), 'aviso aos 50');
  assert.ok($('#obv-status .obv-stat.warn'), 'painel em estado de atenção');
  await setObv({ age: 57 });
  clearToasts();
  await runSeconds(60);
  assert.equal(obv().age, 58, '57 → 58');
  assert.ok(toasts().some((t) => t.includes('58 anos!')), 'aviso de perigo aos 58');
  assert.ok($('#obv-status .obv-stat.danger') && $('#obv-status .obv-warn.danger'), 'painel em estado de perigo');
  await setObv({ age: 59 });
  click($('#obv-panels [data-obv-use="12"]'));
  await sleep(200);
  assert.ok($('#obv-pop-options').textContent.includes('Você tem 59 anos. Vai para 51.'), 'aviso: 59 → 51');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(250);
  assert.equal(obv().age, 51, 'Rejuvenescer: 8 anos a menos');
  assert.equal(obv().energy, 10, 'de graça');
  assert.ok(toasts().some((t) => t.includes('rejuvenesceu 8 anos')), 'avisa o rejuvenescimento');
  assert.equal($('#obv-age').textContent, '51', 'painel acompanha');
  console.log('✓ energia: +1 a cada 6 min (10 por hora); idade: 1 ano por minuto só com o app aberto; Rejuvenescer 8 anos');

  // =====================================================================
  // 7) AOS 60: perde tudo, inclusive os poderes; o Relógio fica guardado
  // =====================================================================
  store.posts.pm = { userId: 'u123', authorName: 'Ana', text: 'post meu', timestamp: tms(-5 * MIN), likes: 0, dislikes: 0 };
  await setEco({ gold: 5000, inv: { madeira: 10, [W]: 1 }, artifacts: { core_evo: 1 }, arenaRelics: ['rel1'], cosmetics: ['cos1'] });
  await setObv({ age: 59 });
  clearToasts();
  await runSeconds(60);
  await sleep(450);
  assert.equal(obv(), null, 'aos 60: o estado do Relógio sumiu');
  assert.deepEqual([me().gold, me().inv, me().oblivion], [0, {}, null], 'perdeu gold, os itens do Baú e o Relógio');
  assert.deepEqual([me().artifacts, me().arenaRelics, me().cosmetics], [{ core_evo: 1 }, ['rel1'], ['cos1']], 'o resto da conta fica: artefatos, relíquias, perfil e cosméticos');
  assert.deepEqual(Object.keys(store.posts).filter((id) => store.posts[id].userId === 'u123'), [], 'os posts foram apagados');
  assert.ok(Object.keys(store.posts).some((id) => store.posts[id].userId === 'other'), 'os posts dos outros ficam');
  assert.deepEqual([reg().holder, reg().holderName], ['', ''], 'o Relógio ficou guardado');
  assert.equal(icon(), null, 'o app sumiu da grade');
  assert.ok(!$('#app-oblivion').classList.contains('active'), 'o app fechou');
  assert.ok(toasts().some((t) => t.includes('60 anos')), 'avisa a perda');
  await tick();
  assert.equal(reg().holder, '', 'depois disso, o tick não faz nada');
  const msg2 = await forge(FORGE_CODE);
  assert.ok(msg2.includes('forjado'), `com o Relógio guardado, o dono forja de novo (${msg2})`);
  assert.deepEqual([reg().holder, reg().codeHash], ['u123', hashInRules], 'registro de novo com o portador');
  assert.deepEqual([obv().age, obv().energy], [20, 10], 'relógio novo');
  assert.equal(me().inv[W], 1, 'item de volta ao baú');
  assert.ok(icon(), 'app de volta');
  console.log('✓ aos 60: perde tudo, inclusive os poderes; o Relógio fica guardado até uma nova forja');

  // =====================================================================
  // 8) ENTREGA: só pelo app Relógio; o registro muda de mãos
  // =====================================================================
  const msel = $('#market-item-select');
  msel.innerHTML = `<option value="${W}">Relógio de Bolso</option>`;
  msel.value = W;
  $('#market-qty').value = '1';
  $('#market-price').value = '10';
  clearToasts();
  await ev('publishMarketListing()');
  assert.ok(toasts().some((t) => t.includes('não pode ser anunciado')), 'Mercado: o Relógio não pode ser anunciado');
  assert.deepEqual(store.market, {}, 'nenhum anúncio');
  click($('[data-gift-tab="material"]'));
  await sleep(60);
  ev('populateGiftMaterialOptions()');
  const gsel = $('#gift-material-select');
  gsel.value = W;
  assert.equal(gsel.value, W, 'o Relógio aparece entre os itens do baú');
  $('#gift-material-qty').value = '1';
  clearToasts();
  await ev('sendGift("u999", "Bia")');
  assert.ok(toasts().some((t) => t.includes('só pode ser entregue pelo app Relógio')), 'Presente: o Relógio não sai pelo modal de presentes');
  assert.equal(me().inv[W], 1, 'continua no meu baú');
  assert.deepEqual(Object.values(store.gifts).filter((g) => g.to === 'u999'), [], 'nenhum presente enviado');
  click(icon());
  await sleep(250);
  click($('#obv-gift-btn'));
  await sleep(200);
  assert.equal($('#obv-gift-box').hidden, false, 'caixa de presente aberta');
  const usel = $('#obv-gift-user');
  assert.deepEqual([...usel.options].map((o) => o.value), ['u999', 'u777'], 'lista de pessoas (menos eu; Caio entrou na etapa 2)');
  usel.value = 'u999';
  clearToasts();
  click($('#obv-gift-go'));
  await sleep(120);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  $('#confirm-ok-btn').click();
  await sleep(450);
  assert.deepEqual([reg().holder, reg().holderName], ['u999', 'Bia'], 'o registro mudou de mãos');
  assert.equal(me().inv[W], undefined, 'saiu do meu baú');
  assert.equal(me().oblivion, null, 'meu estado foi apagado');
  const pending = Object.values(store.gifts).filter((g) => g.to === 'u999' && g.status === 'pending');
  assert.deepEqual(pending.map((g) => [g.from, g.materialId, g.materialQty]), [['u123', W, 1]], 'o presente do Relógio está esperando Bia');
  assert.equal(icon(), null, 'o app sumiu da minha grade');
  assert.ok(!$('#app-oblivion').classList.contains('active'), 'o app fechou');
  assert.ok(toasts().some((t) => t.includes('entregue')), 'avisa a entrega');
  console.log('✓ entrega: nem Mercado nem presente comum; pelo app Relógio o registro muda de mãos');

  // =====================================================================
  // 9) QUEM RECEBE: relógio novo, 20 anos
  // =====================================================================
  await logout();
  await login('u999');
  const bia = () => store.users.u999;
  assert.ok($('#home-screen').classList.contains('active'), 'home da Bia');
  assert.deepEqual([bia().oblivion?.v, bia().oblivion?.holder, bia().oblivion?.age, bia().oblivion?.energy], [2, 'u999', 20, 10], 'Bia: relógio novo, 20 anos, 10 de energia');
  assert.equal(bia().inv[W], 1, 'o item chegou ao baú dela');
  assert.ok(Object.values(store.gifts).every((g) => g.status === 'claimed'), 'o presente foi resgatado');
  assert.ok(icon(), 'o app Relógio apareceu para Bia');
  click(icon());
  await sleep(250);
  assert.deepEqual([$('#obv-age').textContent, $('#obv-energy').textContent], ['20', '10'], 'painel da Bia');
  assert.equal($$('#obv-panels .obv-row').length, 12, 'as 12 horas para ela também');
  console.log('✓ quem recebe: o app abre, relógio novo aos 20 anos');

  // =====================================================================
  // 10) O REGISTRO É A VERDADE: quem não é portador não fica com o item
  // =====================================================================
  await logout();
  store.users.u123.inv = { madeira: 2, [W]: 1 };   // item sobrando na conta de quem não é portador
  await login('u123');
  assert.equal(me().inv[W], undefined, 'o Relógio sobrando foi embora do baú');
  assert.equal(me().inv.madeira, 2, 'o resto do baú fica');
  assert.equal(icon(), null, 'sem ícone');
  console.log('✓ o registro decide: quem não é portador não fica com o Relógio no baú');
}

console.log('✓ probe-v16 (v11.0.0 · etapa 4) passou');
