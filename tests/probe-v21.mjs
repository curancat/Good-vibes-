/* Probe v21 (v12.0.0 · etapas 1 a 7 + guardar + 1h + Presilha) — RELÓGIO DE BOLSO: a base + as doze horas
   base: forja por código (conferida pelas regras), registro de unicidade, mostrador,
   energia 10 (+10 por hora), idade 20→60 (1 ano por minuto só com o app aberto),
   Rejuvenescer grátis, perda de tudo aos 60 e entrega do Relógio;
   2h Olhos em você, 7h Pirataria, 11h Comunicação (regras v6.1.0 em miniatura);
   8h Teletransporte e 5h Pausa (regras v6.2.0 em miniatura: o portador move
   gold, itens, posts e mensagens entre contas; com a pausa, os outros não
   escrevem e os tempos deles param);
   3h Repassar e 10h Réplica (regras v6.3.0 em miniatura: a pessoa marcada usa
   a hora com energia própria, que as regras não deixam encher; a Réplica
   anula o poder usado contra ela e guarda uma cópia grátis);
   4h Chantagem e 6h Ilusão (regras v6.4.0 em miniatura: o ultimato não diz
   quem mandou, o gold pago fica guardado até o app de quem mandou abrir e,
   sem pagamento, o vazamento vai para o feed em nome do Relógio de Bolso;
   a ilusão tem uma parte pública, que todos veem, e uma particular, que só
   a pessoa vê, e acaba quando ela tenta usar algo que a ilusão mostra);
   1h Impostor (regras v6.5.0 em miniatura: a marca temporal anotada em
   oblivion_impostor_log só aceita o estado real do documento; a pessoa marcada
   se passa por outra — e quem abriu a marca também, com a escolha guardada na
   própria conta; ao consumir, o portador devolve tudo ao que era — menos
   o Relógio em si e as contas novas — e, sem o Relógio, a marca é cancelada).

   9h Mecanismo (regras v6.6.0 em miniatura: só quem tem a 9h monta, no máximo
   3 máquinas por pessoa e por 6 h; os itens emprestados não saem dos baús; a
   máquina age em nome de quem montou, no aparelho dele, e se desfaz sem a 9h).

   Guardar o Relógio: o portador abre mão dele sem perder a conta (o registro
   fica sem portador, os poderes em andamento se desfazem) e quem tiver o
   código do dono forja de novo.

   Presilha 🧷 (v12.0 · regras v6.9.0 em miniatura): existe uma só no mundo e é
   criada na Mesa de Trabalho com 1 Barra de Cobre + 1 Quartzo (quem tem uma arma
   do Oblívio não tem a outra); a magia que estava ativa quando ela nasceu e cada
   uso novo de uma hora deixam um rastro; cada rastro coletado dá 1 joia da hora,
   que fica na caixa (no máximo 3 de cada, contando as encaixadas). A grade tem 12
   encaixes: quantas joias do mesmo tipo estão encaixadas é o nível da skill (1 a
   3), e usar a skill gasta todas as joias encaixadas daquele tipo. Duas joias
   diferentes lado a lado formam uma skill combinada: as duas horas em um só
   procedimento, cada uma no seu nível. Na pausa aberta por ela, cada transferência
   gasta as joias da 8h encaixadas; a 8h leva também as mensagens privadas; ela só
   desfaz marca temporal aberta; presentar e guardar; o registro antigo (v11.2)
   vira joias na caixa.
   Com OBV_ONLY_CLIP=1 só a seção da Presilha roda (as etapas 4 a 14 são puladas).
   Sem o código do dono, as etapas 4 a 14 são puladas e a Presilha roda do mesmo jeito.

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
const appVersion = JSON.parse(readFileSync(`${root}/version.json`, 'utf8')).version;
const ecoSrc = readFileSync(`${root}/js/economy-data.js`, 'utf8');

const codeFile = process.env.OBV_FORGE_CODE_FILE || '/home/user/codigo-da-forja.txt';
const FORGE_CODE = (process.env.OBV_FORGE_CODE || (existsSync(codeFile) ? (readFileSync(codeFile, 'utf8').match(/[a-z0-9]{5}(?:-[a-z0-9]{5}){3}/i) || [''])[0] : '')).trim();
const sha = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
const normCode = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const ONLY_CLIP = !!process.env.OBV_ONLY_CLIP;
const hashInRules = (rules.match(/codeHash == '([0-9a-f]{64})'/) || [])[1] || '';

// ---------- Firestore de mentira (em memória) ----------
// Obs.: em código avaliado com eval, só declarações de FUNÇÃO ficam globais
// (let/const ficam no escopo do eval). Por isso o teste só chama funções.
// As regras v6.0.0, v6.1.0, v6.2.0, v6.3.0, v6.4.0, v6.5.0 e v6.6.0 estão aqui em miniatura: leitura e escrita
// passam pelo mesmo crivo do arquivo firestore.rules (coleções do Relógio,
// extrato, conversas privadas, presentes, perfis, posts, chats e a pausa).
const W = 'arma_relogio_de_bolso';
const store = { users: {}, gifts: {}, market: {}, arena_matches: {}, oblivion_weapons: {}, posts: {}, chats_global: {}, chats_groups: {}, dms: {}, oblivion_eyes: {}, oblivion_channels: {}, oblivion_channel_keys: {}, oblivion_pause: {}, oblivion_marks: {}, oblivion_replica: {}, oblivion_blackmail: {}, oblivion_blackmail_keys: {}, oblivion_illusion: {}, oblivion_illusion_private: {} , oblivion_impostor: {}, oblivion_impostor_keys: {}, oblivion_machines: {}, oblivion_trails: {} };
let rulesPublished = false;   // regras v6.0.0 publicadas? (sem elas, o registro não existe para o app)
let rulesV61 = false;         // regras v6.1.0 publicadas? (Olhos em você, Comunicação)
let rulesV62 = false;         // regras v6.2.0 publicadas? (Teletransporte, Pausa)
let rulesV63 = false;         // regras v6.3.0 publicadas? (Repassar, Réplica)
let rulesV64 = false;         // regras v6.4.0 publicadas? (Chantagem, Ilusão)
let rulesV65 = false;         // regras v6.5.0 publicadas? (Impostor)
let rulesV66 = false;         // regras v6.6.0 publicadas? (Mecanismo)
let rulesV69 = false;         // regras v6.9.0 publicadas? (Presilha)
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
const doc = (db, ...segs) => (typeof db === 'object' && db.col ? { col: db.col, id: segs[0] || 'id' + (++globalThis.__seq) } : segs.length <= 1 ? { col: segs[0], id: 'id' + (++globalThis.__seq) } : { col: segs.slice(0, -1).join('/'), id: segs[segs.length - 1] });   // doc(collection(db, 'x')) = documento novo; doc(db, 'x', id) = documento existente; doc(db, 'a', 'b', 'c', 'd') = a/b/c/d
const docsOf = (col) => Object.entries(globalThis.__store[col] || {}).map(([id, d]) => ({ id, data: () => d, ref: { col, id } }));
const snapOf = (ref) => { const d = globalThis.__store[ref.col]?.[ref.id]; return { exists: () => d !== undefined, data: () => d, id: ref.id, ref }; };
const deny = () => { throw new Error('Missing or insufficient permissions.'); };
const S = () => globalThis.__store;
const UID = () => globalThis.__uid;
const W = 'arma_relogio_de_bolso';   // (o W de fora do eval não existe para as funções do banco de mentira)
const V61 = () => globalThis.__rulesV61;
const V62 = () => globalThis.__rulesV62;
const V63 = () => globalThis.__rulesV63;
const V64 = () => globalThis.__rulesV64;
const V65 = () => globalThis.__rulesV65;
const V66 = () => globalThis.__rulesV66;
const V69 = () => globalThis.__rulesV69;
const pauseNow = () => S().oblivion_pause.current;
const frozen = () => { const p = pauseNow(); return V62() && !!p && p.untilMs > Date.now() && p.holder !== UID(); };
const FAKE_AUTHOR_KEYS = ['userId', 'authorName', 'authorAvatar', 'authorCosmetics', 'authorCosmetic'];
const holderNow = () => (S().oblivion_weapons.arma_relogio_de_bolso || {}).holder === UID();
/* ---- v6.9.0: Presilha (a segunda arma do Oblívio: joias numa grade) ---- */
const C = 'arma_presilha';
const FRAG_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const clipNow = () => S().oblivion_weapons[C];
const isClipHolder = () => V69() && !!clipNow() && clipNow().holder === UID();
const clipKey = (hour) => (Number.isInteger(hour) && hour >= 1 && hour <= 11 ? String(hour) : '');
const clipIn = (slots, hours) => (Array.isArray(slots) ? slots.filter((x) => hours.includes(x)).length : 0);
const clipLvs = (hours) => { const c = clipNow(); return V69() && !!c && c.holder === UID() && Array.isArray(c.slots) ? clipIn(c.slots, hours) : 0; };   // o nível: joias encaixadas
const clipHas = (hour) => clipKey(hour) !== '' && clipLvs([clipKey(hour)]) >= 1;   // a hora está liberada?
const clipUseCap = (h, ms, a, b, c) => { const n = clipLvs([h]); return n >= 1 && !frozen() && ms <= (n === 1 ? a : (n === 2 ? b : c)) + 120000; };
const hour2Ok = (ms) => holderNow() || (lent(2) && !frozen()) || clipUseCap('2', ms, 3600000, 7200000, 10800000);
const hour4Ok = (ms) => holderNow() || (lent(4) && !frozen()) || clipUseCap('4', ms, 21600000, 43200000, 86400000);
const hour5Ok = (ms) => holderNow() || (lent(5) && !frozen()) || clipUseCap('5', ms, 180000, 300000, 480000);
const hour10Ok = (ms) => holderNow() || (lent(10) && !frozen()) || clipUseCap('10', ms, 1800000, 3600000, 7200000);
const hour6Ok = (count) => { const n = clipLvs(['6']); return holderNow() || (lent(6) && !frozen()) || (n >= 1 && !frozen() && count <= (n === 1 ? 3 : (n === 2 ? 5 : 8))); };
const hour9Ok = (d) => { const n = clipLvs(['9']); return holderNow() || (lent(9) && !frozen()) || (n >= 1 && !frozen() && Array.isArray(d.machines) && d.machines.length <= n && d.machines.every((m) => Array.isArray(m.steps) && m.steps.length <= (n === 1 ? 6 : (n === 2 ? 9 : 12)))); };
const hour11Ok = (maxLen) => { const n = clipLvs(['11']); return holderNow() || (lent(11) && !frozen()) || (n >= 1 && !frozen() && maxLen === (n === 1 ? 1000 : (n === 2 ? 1500 : 2000))); };
const trailWorthOf = (t, born) => (t.at > born ? 1 : ((t.untilMs == null || t.untilMs > born) ? 1 : 0));   // 1 joia por coleta
const eyesOpen = (t) => { const e = S().oblivion_eyes[t]; return !!e && e.untilMs > Date.now(); };
const eyesCompanion = (t) => { const e = S().oblivion_eyes[t]; return !!e && e.companion === UID(); };
const eyesHolder = (t) => { const e = S().oblivion_eyes[t]; return !!e && e.holder === UID(); };
const eyesReader = (t) => eyesOpen(t) && (eyesHolder(t) || eyesCompanion(t));   // v6.8.0: quem abriu o olhar também lê a pessoa olhada
const keyHolder = (id) => { const k = S().oblivion_channel_keys[id]; return !!k && k.holder === UID(); };
/* ---- v6.3.0: Repassar (marca) e Réplica ---- */
const markOf = (uid) => S().oblivion_marks[uid];
const lent = (hour) => (V63() || V64()) && !!markOf(UID()) && markOf(UID()).hour === hour;
const hasHour = (hour) => (V63() ? (holderNow() || (lent(hour) && !frozen())) : holderNow()) || (V69() && clipHas(hour) && !frozen());
const canTeleport = () => { const p = pauseNow(); return holderNow() || (lent(8) && !frozen()) || (V69() && clipLvs(['8']) >= 1 && (!p || p.untilMs <= Date.now() || p.holder === UID())); };
const canReadAll = () => (V63() ? (holderNow() || lent(2) || lent(8)) : holderNow()) || (V69() && clipLvs(['2', '8']) >= 1);   // ler não gasta
const canAnnul = () => (V63() || V64()) && (holderNow() || ((lent(2) || lent(3) || lent(4) || lent(6) || lent(7) || lent(8) || lent(11)) && !frozen()));
const canAnnulWrite = (copy) => (isClipHolder() && !frozen() && isMap(copy) && clipKey(copy.hour) !== '' && clipLvs([clipKey(copy.hour)]) >= 1) || canAnnul();
const only = (obj, allowed) => Object.keys(obj).every((k) => allowed.includes(k));
/* ---- v6.4.0: Chantagem e Ilusão ---- */
const bmOf = (t) => S().oblivion_blackmail[t];
const bmKeyOf = (t) => S().oblivion_blackmail_keys[t];
const isBmHolder = (t) => V64() && !!bmKeyOf(t) && bmKeyOf(t).holder === UID();
const bmDue = (t) => { const b = bmOf(t); return V64() && !!b && ['open', 'publishing'].includes(b.status) && b.untilMs <= Date.now(); };
const canLeak = (t) => bmDue(t) && isBmHolder(t);
const illusionPriv = (t) => S().oblivion_illusion_private[t];
const isIllusionHolder = (t) => V64() && !!illusionPriv(t) && illusionPriv(t).holder === UID();
/* ---- v6.5.0: Impostor (marca temporal) ---- */
const clone = (v) => (Array.isArray(v) ? v.map(clone) : (v && typeof v === 'object' && typeof v.toMillis !== 'function' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v));
const same = (a, b) => {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (typeof a.toMillis === 'function' || typeof b.toMillis === 'function') return typeof a.toMillis === 'function' && typeof b.toMillis === 'function' && a.toMillis() === b.toMillis();
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && same(a[k], b[k]));
};
const diffKeys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k], b[k]));
const impNow = () => S().oblivion_impostor.current;
const impKeyNow = () => S().oblivion_impostor_keys.current;
const isImpostorHolder = () => V65() && !!impKeyNow() && impKeyNow().holder === UID();
const impOpen = () => V65() && !!impNow() && impNow().status === 'open';
const impClosing = () => (isImpostorHolder() || isClipHolder()) && !!impNow() && impNow().status === 'closing';   // v6.8.0: sem prazo
const impEntryOf = (col, id) => (S()['oblivion_impostor_log/current/' + col] || {})[id];
const restoreOk = (op, ref, patch, merged) => {
  if (!impClosing()) return false;
  const e = ref.col.startsWith('dm_') ? impEntryOf('dm/' + ref.col + '/messages', ref.id) : impEntryOf(ref.col, ref.id);
  if (!e || e.markId !== impNow().id) return false;
  if (op === 'delete') return e.before == null;
  if (ref.col === 'users' && ref.id === UID()) return diffKeys(merged, e.before).every((k) => k === 'oblivion');
  return same(e.before, patch);
};
const IMP_ID = /^[a-z0-9]{1,40}$/;
const checkImpostor = (op, ref, patch) => {
  if (!V65()) deny();
  const cur = impNow();
  if (op === 'delete') { if (!(ref.id === 'current' && (isImpostorHolder() || isClipHolder()))) deny(); return; }
  if (op === 'create') {
    if (ref.id !== 'current' || !hasHour(1) || !isImpostorHolder() || impKeyNow().id !== patch.id || patch.status !== 'open') deny();
    if (typeof patch.target !== 'string' || patch.target === UID() || !IMP_ID.test(patch.id || '') || !Number.isInteger(patch.openedAt)) deny();
    if (patch.as != null || !only(patch, ['id', 'target', 'targetName', 'openedAt', 'status', 'as'])) deny();
    return;
  }
  if (!cur) deny();
  if ((isImpostorHolder() || isClipHolder()) && cur.status === 'open' && patch.status === 'closing' && Number.isInteger(patch.closingAt) && only(patch, ['status', 'closingAt'])) return;   // v6.8.0: a volta não tem prazo
  const as = patch.as;
  if (cur.target === UID() && cur.status === 'open' && Object.keys(patch).every((k) => k === 'as')
    && (as == null || (only(as, ['uid', 'name', 'avatarUrl']) && typeof as.uid === 'string' && typeof as.name === 'string' && as.name.length <= 60 && typeof as.avatarUrl === 'string' && as.avatarUrl.length <= 300))) return;
  deny();
};
const checkImpostorKey = (op, ref, patch) => {
  if (!V65()) deny();
  if (op === 'delete') { const k = S().oblivion_impostor_keys[ref.id]; if (!k || !(k.holder === UID() || (isClipHolder() && !impNow()))) deny(); return; }
  if (op === 'create') {
    if (ref.id !== 'current' || !hasHour(1) || patch.holder !== UID() || !IMP_ID.test(patch.id || '') || !only(patch, ['id', 'holder']) || impNow()) deny();
    return;
  }
  deny();
};
const DM_ROOM = /^dm_[A-Za-z0-9_]+$/;
const checkImpostorLog = (op, ref, patch) => {
  if (!V65()) deny();
  const segs = (ref.col + '/' + ref.id).split('/');   // oblivion_impostor_log, current, coleção, [id, subcoleção, id]
  if (segs[1] !== 'current') deny();
  if (op === 'delete') { if (!(isImpostorHolder() || isClipHolder())) deny(); return; }
  if (op !== 'create' || !impOpen() || !only(patch, ['before', 'at', 'markId']) || patch.markId !== impNow().id) deny();
  if (['oblivion_weapons', 'oblivion_impostor', 'oblivion_impostor_keys', 'oblivion_impostor_log', 'oblivion_trails'].includes(segs[2])) deny();
  let live;
  if (segs[2] === 'dm') {
    if (!DM_ROOM.test(segs[3])) deny();
    if (segs.length === 4) { if (patch.before != null) deny(); return; }   // marcador da sala
    if (segs.length !== 6 || segs[4] !== 'messages') deny();
    live = (S()[segs[3]] || {})[segs[5]];
  } else live = (S()[segs.slice(2, -1).join('/')] || {})[segs[segs.length - 1]];
  if (live !== undefined ? !same(live, patch.before) : patch.before != null) deny();
};
/* ---- v6.6.0: Mecanismo (9h) ---- */
const MC_KEYS = ['holder', 'holderName', 'startedAt', 'untilMs', 'machines'];
const validMachines = (d) => typeof d.holderName === 'string' && typeof d.startedAt === 'number' && typeof d.untilMs === 'number'
  && d.untilMs > Date.now() && d.untilMs <= Date.now() + 6 * 60 * 60 * 1000 + 5 * 60 * 1000
  && Array.isArray(d.machines) && d.machines.length <= 3 && only(d, MC_KEYS);
const checkMachine = (op, ref, patch) => {
  if (!V66()) deny();
  const uid = UID();
  if (op === 'delete') { if (!(ref.id === uid || holderNow() || isClipHolder())) deny(); return; }
  const d = op === 'update' ? { ...(S()[ref.col]?.[ref.id] || {}), ...patch } : patch;   // as regras veem o documento inteiro
  const cur = S()[ref.col]?.[ref.id];
  const byClip = isClipHolder() && !frozen() && op === 'update' && !!cur && d.startedAt === cur.startedAt && d.untilMs === cur.untilMs   // v6.9.0: a Presilha sem joia da 9h só mexe nas máquinas que já montou
    && Array.isArray(d.machines) && Array.isArray(cur.machines) && d.machines.length <= cur.machines.length && d.machines.every((m, i) => Array.isArray(cur.machines[i]?.steps) && Array.isArray(m.steps) && m.steps.length <= cur.machines[i].steps.length);
  if (ref.id !== uid || !(hour9Ok(d) || byClip) || d.holder !== uid || !validMachines(d)) deny();
};
/* ---- leitura (regras v6.1.0) ---- */
const canRead = (col, d, id) => {
  const uid = UID();
  if (col === 'oblivion_trails') return V69() && isClipHolder();
  if (col === 'oblivion_machines') return V66() && (id === uid || holderNow() || isClipHolder());
  if (col === 'oblivion_impostor') return V65();
  if (col === 'oblivion_impostor_keys') return V65() && d.holder === uid;
  if (col.startsWith('oblivion_impostor_log/')) return V65() && (isImpostorHolder() || isClipHolder());
  if (col === 'oblivion_pause') return V62();
  if (col.startsWith('users/') && col.endsWith('/ledger')) { const owner = col.split('/')[1]; return owner === uid || (V61() && (canReadAll() || eyesReader(owner))) || canLeak(owner); }
  if (col === 'oblivion_eyes') return V61() && (d.holder === uid || d.companion === uid || isClipHolder());
  if (col === 'oblivion_channels') return V61() && (d.target === uid || keyHolder(id) || isClipHolder());
  if (col === 'oblivion_channel_keys') return V61() && d.holder === uid;
  if (col.startsWith('oblivion_channels/') && col.endsWith('/messages')) { const cid = col.split('/')[1]; const ch = S().oblivion_channels[cid]; return V61() && !!ch && (ch.target === uid || keyHolder(cid) || isClipHolder()); }
  if (col === 'dms') return d.members.includes(uid) || (V61() && canReadAll()) || (V61() && d.members.some((m) => eyesReader(m))) || canLeak(d.members[0]) || canLeak(d.members[1]);
  if (col.startsWith('dm_')) { if (col.includes(uid)) return true; if (V61() && canReadAll()) return true; const room = S().dms[col]; return (V61() && !!room && room.members.some((m) => eyesReader(m))) || (!!room && room.members.some((m) => canLeak(m))); }
  if (col === 'oblivion_marks') return V63() && (id === uid || d.holder === uid || isClipHolder() || (eyesOpen(id) && eyesCompanion(id) && !markOf(uid)));
  if (col === 'oblivion_replica') return V63() && (id === uid || isClipHolder() || canAnnul());
  if (col === 'oblivion_blackmail') return V64() && (id === uid || isBmHolder(id) || holderNow() || isClipHolder());
  if (col === 'oblivion_blackmail_keys') return V64() && (d.holder === uid || holderNow());
  if (col === 'oblivion_illusion') return V64();
  if (col === 'oblivion_illusion_private') return V64() && (id === uid || d.holder === uid || isIllusionHolder(id) || holderNow());
  return true;   // perfis, posts e chats de canal: qualquer pessoa logada
};
/* A consulta só passa se as regras conseguem prová-la: o que depende do
   documento precisa estar nos filtros da consulta; o que depende só do
   caminho, do uid e de get() é avaliado aqui (como faz o Firestore). */
const hasFilter = (q, field, value) => (q.filters || []).some((f) => f[0] === field && f[1] === '==' && f[2] === value);
const queryAllowed = (q) => {
  const uid = UID();
  const col = q.col;
  if (col === 'oblivion_impostor') return V65();
  if (col === 'oblivion_impostor_keys') return V65() && hasFilter(q, 'holder', uid);
  const filters = q.filters || [];
  if (col === 'oblivion_trails') return V69() && isClipHolder();
  if (col.startsWith('oblivion_impostor_log/')) return V65() && (isImpostorHolder() || isClipHolder());
  const isNew = col === 'oblivion_eyes' || col === 'oblivion_channels' || col === 'oblivion_channel_keys' || col === 'oblivion_pause' || col === 'oblivion_marks' || col === 'oblivion_replica' || col === 'oblivion_blackmail' || col === 'oblivion_blackmail_keys' || col === 'oblivion_illusion' || col === 'oblivion_illusion_private' || col === 'oblivion_machines' || col === 'oblivion_trails' || col.startsWith('oblivion_channels/');
  if (!V61()) {
    if (isNew) return false;
    if (col.startsWith('users/') && col.endsWith('/ledger')) return col.split('/')[1] === uid;
    if (col === 'dms') return q.filters.some((f) => f[0] === 'members' && f[1] === 'array-contains' && f[2] === uid);
    if (col.startsWith('dm_')) return col.includes(uid);
    return true;
  }
  if (col.startsWith('users/') && col.endsWith('/ledger')) { const owner = col.split('/')[1]; return owner === uid || canReadAll() || eyesReader(owner) || canLeak(owner); }
  if (col.startsWith('dm_')) { if (col.includes(uid) || canReadAll()) return true; const room = S().dms[col]; return (!!room && room.members.some((m) => eyesReader(m))) || (!!room && room.members.some((m) => canLeak(m))); }
  if (col === 'dms') return canReadAll() || filters.some((f) => f[0] === 'members' && f[1] === 'array-contains' && f[2] === uid);   // como no Firestore: só o que a consulta prova
  if (col === 'oblivion_marks') return V63() && (hasFilter(q, 'holder', uid) || isClipHolder());
  if (col === 'oblivion_replica') return isClipHolder();
  if (col === 'oblivion_pause') return V62();
  if (col === 'oblivion_blackmail_keys' || col === 'oblivion_illusion_private') return V64() && hasFilter(q, 'holder', uid);
  if (col === 'oblivion_illusion') return V64();
  if (col === 'oblivion_blackmail') return isClipHolder();
  if (col === 'oblivion_eyes') return hasFilter(q, 'holder', uid) || hasFilter(q, 'companion', uid) || isClipHolder();
  if (col === 'oblivion_channels') return hasFilter(q, 'target', uid) || isClipHolder();
  if (col === 'oblivion_channel_keys') return hasFilter(q, 'holder', uid);
  if (col.startsWith('oblivion_channels/') && col.endsWith('/messages')) { const cid = col.split('/')[1]; const ch = S().oblivion_channels[cid]; return !!ch && (ch.target === uid || keyHolder(cid) || isClipHolder()); }
  return true;
};
const msOf = (v) => v?.toMillis?.() ?? (typeof v === 'number' ? v : 0);
const runQuery = (q) => {
  if (!queryAllowed(q)) deny();
  let docs = docsOf(q.col);
  for (const f of (q.filters || [])) docs = docs.filter((x) => (f[1] === 'array-contains' ? (x.data()[f[0]] || []).includes(f[2]) : x.data()[f[0]] === f[2]));
  if (q.order) {
    const [field, dir] = q.order;
    const eq = (q.filters || []).find((f) => f[1] === '==' && f[0] === field);
    // como no Firestore: filtro de igualdade num campo + ordem noutro campo
    // só roda com índice composto; sem ele a consulta é recusada.
    if (!eq && (q.filters || []).length && !globalThis.__indexes[q.col + '|' + q.filters[0][0] + '|' + field]) {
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
  if (!globalThis.__rulesPublished || ref.id !== W) deny();
  const cur = S().oblivion_weapons[ref.id];
  const uid = UID();
  if (op === 'create') {
    if (cur !== undefined || isClipHolder()) deny();   // quem está com a Presilha não forja o Relógio
    if (patch.holder !== uid || typeof patch.holderName !== 'string' || patch.codeHash !== globalThis.__hash || !only(patch, ALLOWED)) deny();
    return;
  }
  if (cur === undefined) deny();
  const merged = { ...cur, ...patch };
  const forge = cur.holder === '' && !isClipHolder() && merged.holder === uid && typeof merged.holderName === 'string' && merged.codeHash === globalThis.__hash && only(merged, ALLOWED);
  const move = cur.holder === uid && typeof merged.holder === 'string' && merged.holder !== uid && typeof merged.holderName === 'string' && only(patch, ['holder', 'holderName'])
    && (merged.holder === '' || !clipNow() || clipNow().holder !== merged.holder);   // quem recebe não pode estar com a Presilha (guardar não é entregar a ninguém)
  if (!forge && !move) deny();
};
/* ---- v6.9.0: o registro da Presilha ---- */
const CLIP_KEYS = ['holder', 'holderName', 'createdAt', 'frags', 'slots', 'lastTrail'];
const fragsShapeOk = (d) => isMap(d.frags) && Object.keys(d.frags).length === 11 && FRAG_KEYS.every((k) => Number.isInteger(d.frags[k]) && d.frags[k] >= 0 && d.frags[k] <= 3);
const slotsShapeOk = (d) => Array.isArray(d.slots) && d.slots.length === 12 && d.slots.every((x) => x === '' || FRAG_KEYS.includes(x));
const slotsEmpty = (d) => slotsShapeOk(d) && d.slots.every((x) => x === '');
const clipCapOk = (d, h) => d.frags[h] + clipIn(d.slots, [h]) <= 3;
const sameName = (a, b) => a === b && typeof a === 'string' && a.length <= 60;
const checkClip = (op, ref, patch) => {
  if (!V69()) deny();
  const uid = UID();
  const cur = clipNow();
  if (op === 'create') {
    if (cur !== undefined || holderNow()) deny();   // existe uma só; quem está com o Relógio não cria
    if (patch.holder !== uid || !sameName(patch.holderName, patch.holderName) || !fragsShapeOk(patch) || !slotsEmpty(patch) || !FRAG_KEYS.every((k) => patch.frags[k] === 0)) deny();
    if (patch.lastTrail !== '' || !only(patch, CLIP_KEYS)) deny();
    return;
  }
  if (cur === undefined || op === 'delete') deny();
  const merged = { ...cur, ...patch };
  const changed = diffKeys(cur, merged);
  const onlyNames = changed.every((k) => k === 'holder' || k === 'holderName');
  const assume = cur.holder === '' && !holderNow() && merged.holder === uid && sameName(merged.holderName, merged.holderName) && onlyNames;   // guardada: alguém monta a receita
  const clock = S().oblivion_weapons[W];
  const move = cur.holder === uid && typeof merged.holder === 'string' && merged.holder !== uid && sameName(merged.holderName, merged.holderName) && onlyNames && (merged.holder === '' || !clock || clock.holder !== merged.holder);
  const sameOwner = cur.holder === uid && merged.holder === cur.holder && merged.holderName === cur.holderName && same(merged.createdAt, cur.createdAt);
  const hasList = Array.isArray(cur.slots);
  const shapes = fragsShapeOk(merged) && slotsShapeOk(merged);
  const sameTrail = merged.lastTrail === cur.lastTrail;
  const onlyGems = changed.every((k) => k === 'frags' || k === 'slots');
  // registro antigo (v11.2) → joias: até 3 de cada hora na caixa, grade vazia
  const migrate = sameOwner && !hasList && sameTrail && onlyGems && shapes && slotsEmpty(merged) && FRAG_KEYS.every((k) => merged.frags[k] === Math.min(3, (cur.frags || {})[k] || 0));
  // coletar: a joia da hora do rastro entra na caixa
  const tr = merged.lastTrail ? S().oblivion_trails[merged.lastTrail] : null;   // o rastro já foi marcado nesta mesma transação
  const fragsChanged = diffKeys(cur.frags || {}, merged.frags || {});
  const collect = sameOwner && hasList && changed.every((k) => ['frags', 'lastTrail'].includes(k)) && typeof merged.lastTrail === 'string' && shapes && same(merged.slots, cur.slots)
    && !!tr && tr.collectedBy === uid && fragsChanged.length === 1 && fragsChanged[0] === tr.hour && merged.frags[tr.hour] === cur.frags[tr.hour] + tr.gained && clipCapOk(merged, tr.hour);
  // um encaixe muda: encaixar, devolver ou trocar (a caixa acompanha)
  let oneSlot = false;
  if (sameOwner && hasList && shapes && sameTrail && onlyGems) {
    const idx = cur.slots.map((x, i) => (x !== merged.slots[i] ? i : -1)).filter((i) => i >= 0);
    if (idx.length === 1) { const o = cur.slots[idx[0]], n = merged.slots[idx[0]]; oneSlot = FRAG_KEYS.every((k) => merged.frags[k] === cur.frags[k] + (o === k ? 1 : 0) - (n === k ? 1 : 0)); }
  }
  // gastar: os encaixes das joias usadas ficam vazios; a caixa não muda
  const spend = sameOwner && hasList && shapes && sameTrail && onlyGems && same(merged.frags, cur.frags) && cur.slots.some((x, i) => x !== merged.slots[i]) && cur.slots.every((x, i) => x === merged.slots[i] || merged.slots[i] === '');
  if (!(assume || move || migrate || collect || oneSlot || spend)) deny();
};
/* ---- v6.9.0: os rastros ---- */
const TRAIL_KEYS = ['hour', 'at', 'untilMs', 'src', 'collectedBy', 'gained'];
const trailShapeOk = (d) => typeof d.hour === 'string' && Number.isInteger(d.at) && d.at > 0 && d.at <= Date.now() + 60000
  && (d.untilMs == null || Number.isInteger(d.untilMs)) && isMap(d.src) && only(d.src, ['col', 'id']) && typeof d.src.col === 'string' && typeof d.src.id === 'string'
  && only(d, TRAIL_KEYS) && d.collectedBy == null && d.gained == null;
const trailLent = (hour, cost) => holderNow() || (lent(hour) && (markOf(UID()).energy + (Date.now() - markOf(UID()).energyAt) / 360000 <= 10 - cost + 0.5));
const trailHourOk = (d) => {
  const h = d.hour, c = d.src.col, i = d.src.id, u = d.untilMs;
  const eye = S().oblivion_eyes[i], mk = markOf(i), bm = bmOf(i), bmKey = bmKeyOf(i), pz = pauseNow(), il = S().oblivion_illusion[i], ilp = illusionPriv(i), mc = S().oblivion_machines[i], rp = S().oblivion_replica[i], ch = S().oblivion_channels[i], chKey = S().oblivion_channel_keys[i];
  return (h === '1' && c === 'oblivion_impostor' && i === 'current' && u == null && holderNow() && isImpostorHolder() && impOpen())
    || (h === '2' && c === 'oblivion_eyes' && !!eye && eye.holder === UID() && eye.untilMs === u && trailLent(2, 2))
    || (h === '3' && c === 'oblivion_marks' && i !== UID() && u == null && holderNow() && !!mk && mk.holder === UID())
    || (h === '4' && c === 'oblivion_blackmail' && !!bm && !!bmKey && bmKey.holder === UID() && bm.status === 'open' && bm.untilMs === u && trailLent(4, 3))
    || (h === '5' && c === 'oblivion_pause' && i === 'current' && holderNow() && !!pz && pz.holder === UID() && pz.untilMs === u)
    || (h === '6' && c === 'oblivion_illusion' && u == null && !!il && !!ilp && ilp.holder === UID() && trailLent(6, 3))
    || (h === '7' && c === 'users' && i !== UID() && u === d.at && trailLent(7, 3))
    || (h === '8' && c === 'users' && i !== UID() && u === d.at && trailLent(8, 5))
    || (h === '9' && c === 'oblivion_machines' && i === UID() && !!mc && mc.holder === UID() && mc.untilMs === u && trailLent(9, 5))
    || (h === '10' && c === 'oblivion_replica' && i === UID() && !!rp && rp.holder === UID() && rp.untilMs === u && trailLent(10, 4))
    || (h === '11' && c === 'oblivion_channels' && u == null && !!ch && !!chKey && chKey.holder === UID() && trailLent(11, 1));
};
const trailBirthHourOk = (d) => {
  const h = d.hour, c = d.src.col, i = d.src.id, a = d.at, u = d.untilMs;
  const eye = S().oblivion_eyes[i], mk = markOf(i), bm = bmOf(i), pz = pauseNow(), il = S().oblivion_illusion[i], mc = S().oblivion_machines[i], rp = S().oblivion_replica[i], ch = S().oblivion_channels[i];
  return (h === '1' && c === 'oblivion_impostor' && i === 'current' && u == null && impOpen() && impNow().openedAt === a)
    || (h === '2' && c === 'oblivion_eyes' && u != null && !!eye && eye.untilMs === u && msOf(eye.createdAt) === a)
    || (h === '3' && c === 'oblivion_marks' && u == null && !!mk && msOf(mk.createdAt) === a)
    || (h === '4' && c === 'oblivion_blackmail' && u != null && !!bm && bm.status === 'open' && bm.untilMs === u && msOf(bm.createdAt) === a)
    || (h === '5' && c === 'oblivion_pause' && i === 'current' && u != null && !!pz && pz.untilMs === u && pz.startedAt === a)
    || (h === '6' && c === 'oblivion_illusion' && u == null && !!il && msOf(il.createdAt) === a)
    || (h === '9' && c === 'oblivion_machines' && u != null && !!mc && mc.untilMs === u && mc.startedAt === a)
    || (h === '10' && c === 'oblivion_replica' && u != null && a >= u - 3660000 && !!rp && rp.untilMs === u)
    || (h === '11' && c === 'oblivion_channels' && u == null && !!ch && msOf(ch.createdAt) === a);
};
const checkTrail = (op, ref, patch) => {
  if (!V69()) deny();
  const cur = S().oblivion_trails[ref.id];
  if (op === 'delete') deny();   // o rastro nunca é apagado
  if (op === 'create') {
    if (cur !== undefined) deny();
    if (!trailShapeOk(patch)) deny();
    const birth = /^birth_[A-Za-z0-9_]+$/.test(ref.id) && ref.id === 'birth_' + patch.src.col + '_' + patch.src.id
      && isClipHolder() && patch.at <= msOf(clipNow().createdAt) && (patch.untilMs == null || patch.untilMs > msOf(clipNow().createdAt)) && trailBirthHourOk(patch);
    if (!trailHourOk(patch) && !birth) deny();
    return;
  }
  if (!cur || !clipNow() || clipNow().holder !== UID()) deny();
  if (!(cur.collectedBy == null && only(patch, ['collectedBy', 'collectedAt', 'gained']) && patch.collectedBy === UID() && Number.isInteger(patch.gained) && patch.gained >= 1
    && patch.gained === trailWorthOf(cur, msOf(clipNow().createdAt)))) deny();
};
const checkGift = (d) => {
  if (d.from !== UID() || d.to === UID() || d.status !== 'pending') deny();
  if (!only(d, GIFT_KEYS)) deny();
  if (!(typeof d.gold === 'number' || typeof d.materialId === 'string')) deny();
  if (d.materialId === 'arma_relogio_de_bolso' && (S().oblivion_weapons.arma_relogio_de_bolso || {}).holder !== UID()) deny();
  if (d.materialId === C && !isClipHolder()) deny();
};
const checkGiftUpdate = (ref, patch) => {   // só o destinatário marca como 'claimed'
  const cur = S().gifts[ref.id];
  if (!cur || cur.to !== UID()) deny();
  if (!only(patch, ['status', 'claimedAt']) || patch.status !== 'claimed') deny();
};
/* ---- escrita: Olhos em você e Comunicação (v6.1.0) ---- */
const checkEyes = (op, ref, patch) => {
  const cur = S().oblivion_eyes[ref.id];
  if (op === 'delete') { if (!V61() || !(V63() ? (holderNow() || (!!cur && cur.holder === UID())) : holderNow()) && !isClipHolder()) deny(); return; }
  if (op === 'update' && V61() && !!cur && cur.holder === UID() && only(patch, ['rooms']) && Array.isArray(patch.rooms) && patch.rooms.length <= 20) return;   // v6.8.0: quem abriu o olhar mantém a lista de conversas em dia
  const m = { ...(S().oblivion_eyes[ref.id] || {}), ...patch };
  if (!V61() || !hour2Ok(m.untilMs - Date.now())) deny();
  if (m.target !== ref.id || m.holder !== UID() || typeof m.companion !== 'string' || m.companion === UID() || m.companion === ref.id) deny();
  if (typeof m.untilMs !== 'number' || !(m.untilMs > Date.now()) || !Array.isArray(m.rooms) || m.rooms.length > 20) deny();
  if (!only(m, ['target', 'targetName', 'holder', 'companion', 'companionName', 'untilMs', 'rooms', 'createdAt'])) deny();
};
const checkChannel = (op, ref, patch) => {
  const cur = S().oblivion_channels[ref.id];
  const uid = UID();
  if (!V61()) deny();
  if (op === 'create') {
    if (cur !== undefined || !hour11Ok(patch.maxLen ?? 2000) || typeof patch.target !== 'string' || patch.target === uid || patch.open !== true) deny();
    if (!only(patch, ['target', 'targetName', 'open', 'createdAt', 'lastAt', 'lastFrom', 'maxLen'])) deny();
    return;
  }
  if (!cur) deny();
  if (op === 'delete') { if (!(keyHolder(ref.id) || isClipHolder())) deny(); return; }
  if (!(cur.target === uid || keyHolder(ref.id))) deny();
  if ((patch.target !== undefined && patch.target !== cur.target) || !only(patch, ['lastAt', 'lastFrom'])) deny();
};
const checkMessage = (op, col, id, data) => {
  const cid = col.split('/')[1];
  const ch = S().oblivion_channels[cid];
  if (!V61() || !ch || op === 'update') deny();
  if (op === 'delete') { if (!(keyHolder(cid) || isClipHolder())) deny(); return; }
  if (!['holder', 'target'].includes(data.from) || typeof data.text !== 'string' || !data.text.length || data.text.length > (ch.maxLen ?? 2000)) deny();
  if (!only(data, ['from', 'text', 'at'])) deny();
  if (data.from === 'holder' ? !keyHolder(cid) : ch.target !== UID()) deny();
};
const checkKey = (op, ref, patch) => {
  const cur = S().oblivion_channel_keys[ref.id];
  if (!V61()) deny();
  if (op === 'create') { if (cur !== undefined || !hasHour(11) || patch.holder !== UID() || !only(patch, ['holder'])) deny(); return; }
  if (!cur || op !== 'delete' || !(cur.holder === UID() || (isClipHolder() && !S().oblivion_channels[ref.id]))) deny();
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
    if (V64() && patch.userId === 'relogio_de_bolso') {   // 4h: o vazamento sai em nome do Relógio de Bolso
      if (patch.authorName !== 'Relógio de Bolso' || typeof patch.leakOf !== 'string' || !canLeak(patch.leakOf)) deny();
      if (typeof patch.text !== 'string' || patch.text.length > 1000 || !only(patch, ['userId', 'authorName', 'authorAvatar', 'text', 'timestamp', 'likes', 'dislikes', 'leakOf'])) deny();
      if (V62() && frozen()) deny();
      return;
    }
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
  if (!V62() || ref.id !== 'current') deny();
  if (op === 'delete') { const cur = pauseNow(); if (!(holderNow() || (!!cur && cur.holder === UID()) || isClipHolder())) deny(); return; }
  if (!hour5Ok(patch.untilMs - Date.now())) deny();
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
  if (!(holderNow() || cur.holder === uid || isClipHolder() || (eyesOpen(ref.id) && eyesCompanion(ref.id) && !markOf(uid)))) deny();
};
const REPLICA_KEYS = ['holder', 'holderName', 'untilMs', 'copy', 'viaMark'];
const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const checkReplica = (op, ref, patch) => {
  if (!V63()) deny();
  const uid = UID();
  const cur = S().oblivion_replica[ref.id];
  const now = Date.now();
  if (op === 'create') {
    if (cur !== undefined || ref.id !== uid || !hour10Ok(patch.untilMs - now)) deny();
    if (patch.holder !== uid || typeof patch.holderName !== 'string' || typeof patch.untilMs !== 'number' || !(patch.untilMs > now) || typeof patch.viaMark !== 'boolean') deny();
    if (!(patch.copy === null || isMap(patch.copy)) || !only(patch, REPLICA_KEYS)) deny();
    return;
  }
  if (!cur) deny();
  if (op === 'delete') {
    const m = markOf(ref.id);
    if (!(ref.id === uid || holderNow() || isClipHolder() || (cur.viaMark === true && !m) || (cur.viaMark === true && !!m && m.holder === uid))) deny();
    return;
  }
  const useCopy = ref.id === uid && only(patch, ['copy']) && patch.copy === null;
  const rearm = ref.id === uid && hour10Ok(patch.untilMs - now) && only(patch, ['holder', 'holderName', 'untilMs', 'viaMark']) && patch.holder === uid && patch.untilMs > now && typeof patch.viaMark === 'boolean';
  const store = canAnnulWrite(patch.copy) && cur.untilMs > now && only(patch, ['copy']) && isMap(patch.copy) && typeof patch.copy.hour === 'number' && patch.copy.from === uid && only(patch.copy, ['hour', 'from', 'fromName', 'at']);
  if (!useCopy && !rearm && !store) deny();
};
/* ---- escrita: Chantagem e Ilusão (v6.4.0) ---- */
const BM_KEYS = ['target', 'price', 'untilMs', 'status', 'createdAt'];
const BMKEY_KEYS = ['holder', 'holderName', 'target', 'targetName'];
const validUltimatum = (id, d) => d.target === id && typeof d.price === 'number' && d.price >= 1 && d.price <= 10000000
  && typeof d.untilMs === 'number' && d.untilMs > Date.now() && d.untilMs <= Date.now() + 86460000 + 60000
  && d.status === 'open' && only(d, BM_KEYS);
const checkBlackmail = (op, ref, patch) => {
  if (!V64()) deny();
  const uid = UID();
  const cur = bmOf(ref.id);
  if (op === 'create') { if (cur !== undefined || !hour4Ok(patch.untilMs - Date.now()) || !isBmHolder(ref.id) || !validUltimatum(ref.id, patch)) deny(); return; }
  if (!cur) deny();
  if (op === 'delete') {
    if (isBmHolder(ref.id)) { if (!((cur.status === 'open' && cur.untilMs > Date.now()) || cur.status === 'publishing' || (cur.status === 'paid' && cur.escrow === 0))) deny(); return; }
    if (!(hasHour(4) && !bmKeyOf(ref.id) && cur.status === 'paid' && cur.escrow === 0)) deny();
    if (!(isClipHolder() && ((cur.status === 'open' && cur.untilMs > Date.now()) || (cur.status === 'paid' && cur.escrow === 0)))) deny();
    return;
  }
  const rearm = hour4Ok(patch.untilMs - Date.now()) && (isBmHolder(ref.id) || !bmKeyOf(ref.id)) && cur.status === 'paid' && cur.escrow === 0 && validUltimatum(ref.id, patch);
  const pay = ref.id === uid && cur.status === 'open' && cur.untilMs > Date.now() && only(patch, ['status', 'escrow', 'paidAt']) && patch.status === 'paid' && patch.escrow === cur.price;
  const collect = isBmHolder(ref.id) && cur.status === 'paid' && cur.escrow > 0 && only(patch, ['escrow']) && patch.escrow === 0;
  const claim = isBmHolder(ref.id) && bmDue(ref.id) && only(patch, ['status', 'claimAt']) && patch.status === 'publishing' && typeof patch.claimAt === 'number';
  const pz = S().oblivion_pause.current;   // v6.5.1: o prazo congela enquanto a pessoa está congelada
  const freeze = !!pz && isBmHolder(ref.id) && pz.holder !== ref.id && cur.status === 'open' && only(patch, ['untilMs', 'pauseAt'])
    && patch.pauseAt === pz.startedAt && cur.pauseAt !== pz.startedAt && patch.untilMs > cur.untilMs && patch.untilMs <= cur.untilMs + (pz.untilMs - pz.startedAt);
  if (!(rearm || pay || collect || claim || freeze)) deny();
};
const checkBlackmailKey = (op, ref, patch) => {
  if (!V64()) deny();
  const uid = UID();
  const cur = bmKeyOf(ref.id);
  if (op === 'create') { if (cur !== undefined || !hasHour(4) || patch.holder !== uid || patch.target !== ref.id || !only(patch, BMKEY_KEYS)) deny(); return; }
  if (!cur) deny();
  if (op === 'delete') { if (!(cur.holder === uid || holderNow() || (hasHour(4) && !bmOf(ref.id)) || (isClipHolder() && !bmOf(ref.id)))) deny(); return; }
  if (patch.holder !== uid || patch.target !== ref.id || !only(patch, BMKEY_KEYS)) deny();
  if (!(cur.holder === uid || (hasHour(4) && !!bmOf(ref.id) && bmOf(ref.id).status === 'paid' && bmOf(ref.id).escrow === 0))) deny();
};
const ILL_KEYS = ['target', 'targetName', 'name', 'avatarUrl', 'gold', 'inv', 'posts', 'createdAt'];
const ILLPRIV_KEYS = ['target', 'targetName', 'holder', 'messages', 'createdAt'];
const listOk = (list, n, fields) => Array.isArray(list) && list.length <= n && list.every((it) => isMap(it) && fields.every((f) => typeof it[f[0]] === 'string' && it[f[0]].length <= f[1]) && typeof it.at === 'number');
const checkIllusion = (op, ref, patch) => {
  if (!V64()) deny();
  const uid = UID();
  if (op === 'delete') { if (!(ref.id === uid || isIllusionHolder(ref.id) || holderNow() || isClipHolder())) deny(); return; }
  if (op === 'update') deny();   // ilusão não se edita
  if (S().oblivion_illusion[ref.id] || !isIllusionHolder(ref.id)) deny();   // uma por pessoa, e só quem montou a parte particular
  if (!Array.isArray(patch.posts) || !hour6Ok(patch.posts.length) || patch.target !== ref.id || typeof patch.targetName !== 'string') deny();
  if (typeof patch.name !== 'string' || patch.name.length < 1 || patch.name.length > 40) deny();
  if (typeof patch.avatarUrl !== 'string' || patch.avatarUrl.length > 300) deny();
  if (typeof patch.gold !== 'number' || patch.gold < 0 || patch.gold > 999999999999) deny();
  if (!isMap(patch.inv) || Object.keys(patch.inv).length > 100 || Object.keys(patch.inv).includes('arma_relogio_de_bolso')) deny();
  if (!listOk(patch.posts, 8, [['text', 300]]) || !only(patch, ILL_KEYS)) deny();
};
const checkIllusionPriv = (op, ref, patch) => {
  if (!V64()) deny();
  const uid = UID();
  if (op === 'delete') { if (!(ref.id === uid || isIllusionHolder(ref.id) || holderNow() || isClipHolder() || (hasHour(6) && !S().oblivion_illusion[ref.id]))) deny(); return; }
  if (!Array.isArray(patch.messages) || !hour6Ok(patch.messages.length) || patch.holder !== uid || patch.target !== ref.id) deny();
  if (S().oblivion_illusion[ref.id]) deny();   // uma ilusão por pessoa
  if (!listOk(patch.messages, 8, [['from', 40], ['text', 300]]) || !only(patch, ILLPRIV_KEYS)) deny();
};
const checkWrite = (op, ref, patch) => {
  if (ref.col === 'oblivion_trails') return checkTrail(op, ref, patch);
  if (ref.col === 'oblivion_machines') return checkMachine(op, ref, patch);
  if (ref.col === 'oblivion_impostor') return checkImpostor(op, ref, patch);
  if (ref.col === 'oblivion_impostor_keys') return checkImpostorKey(op, ref, patch);
  if (ref.col.startsWith('oblivion_impostor_log/')) return checkImpostorLog(op, ref, patch);
  if (ref.col === 'oblivion_marks') return checkMark(op, ref, patch);
  if (ref.col === 'oblivion_replica') return checkReplica(op, ref, patch);
  if (ref.col === 'users') return checkUser(op, ref, patch);
  if (ref.col === 'posts') return checkPost(op, ref, patch);
  if (ref.col === 'chats_global' || ref.col === 'chats_groups') return checkChat(op, ref, patch);
  if (ref.col === 'dms') return checkDms(op, ref, patch);
  if (ref.col === 'oblivion_pause') return checkPause(op, ref, patch);
  if (ref.col.startsWith('dm_')) return checkDm(op, ref, patch);
  if (ref.col === 'oblivion_weapons') return ref.id === C ? checkClip(op, ref, patch) : checkWeapons(op, ref, patch);
  if (ref.col === 'gifts') return op === 'create' ? checkGift(patch) : checkGiftUpdate(ref, patch);
  if (ref.col === 'oblivion_eyes') return checkEyes(op, ref, patch);
  if (ref.col === 'oblivion_channels') return checkChannel(op, ref, patch);
  if (ref.col === 'oblivion_channel_keys') return checkKey(op, ref, patch);
  if (ref.col.startsWith('oblivion_channels/')) return checkMessage(op, ref.col, ref.id, patch);
  if (ref.col === 'oblivion_blackmail') return checkBlackmail(op, ref, patch);
  if (ref.col === 'oblivion_blackmail_keys') return checkBlackmailKey(op, ref, patch);
  if (ref.col === 'oblivion_illusion') return checkIllusion(op, ref, patch);
  if (ref.col === 'oblivion_illusion_private') return checkIllusionPriv(op, ref, patch);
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
  if (colRef.col === 'oblivion_trails') checkTrail('create', { col: colRef.col, id: 'novo' }, data);
  if (colRef.col.startsWith('oblivion_channels/')) checkMessage('create', colRef.col, null, data);
  const id = 'id' + (++globalThis.__seq); const m = S()[colRef.col] = S()[colRef.col] || {}; m[id] = { ...withTs(data) }; touch(); return { id };
};
const setDoc = async (ref, patch, opts) => {
  const m = S()[ref.col] = S()[ref.col] || {};
  const op = exists(ref) ? 'update' : 'create';
  const merged = { ...(m[ref.id] || {}), ...patch };
  if (!restoreOk(op, ref, patch, merged)) checkWrite(op, ref, ref.col === 'oblivion_machines' ? merged : patch);   // as regras veem o documento inteiro
  if (ref.col.startsWith('oblivion_impostor_log/')) m[ref.id] = { before: clone(patch.before), at: patch.at, markId: patch.markId };
  else {
    const p = withTs(patch);
    if (opts?.merge && p.inv && Object.keys(p.inv).length) p.inv = { ...(m[ref.id]?.inv || {}), ...p.inv }; // merge recursivo do Firestore
    m[ref.id] = ref.col.startsWith('oblivion_blackmail') || ref.col.startsWith('oblivion_illusion') || !(opts && (opts.merge || opts.mergeFields)) ? { ...p } : { ...(m[ref.id] || {}), ...p };
  }
  touch();
};
const updateDoc = async (ref, patch) => {
  if (!exists(ref)) deny();
  checkWrite('update', ref, patch);
  const m = S()[ref.col]; m[ref.id] = { ...m[ref.id], ...withTs(patch) }; touch();
};
const deleteDoc = async (ref) => { if (exists(ref) && !restoreOk('delete', ref, {})) checkWrite('delete', ref, {}); const m = S()[ref.col]; if (m) delete m[ref.id]; touch(); };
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
const serverTimestamp = () => ({ __ts: true });   // resolvido na hora da escrita (como no Firestore): o relógio não muda depois
const withTs = (patch) => { const now = Date.now(); return Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, (v && typeof v === 'object' && v.__ts) ? { toMillis: () => now } : v])); };
const increment = (n) => n;
const runTransaction = async (db, fn) => fn({ get: async (ref) => snapOf(ref), set: async (ref, patch, opts) => setDoc(ref, patch, opts), update: async (ref, patch) => updateDoc(ref, patch) });`);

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
Object.defineProperty(window, '__rulesV64', { get: () => rulesV64 });
Object.defineProperty(window, '__rulesV65', { get: () => rulesV65 });
Object.defineProperty(window, '__rulesV66', { get: () => rulesV66 });
Object.defineProperty(window, '__rulesV69', { get: () => rulesV69 });

try {
  window.eval(readFileSync(`${root}/js/economy-data.js`, 'utf8'));
  window.eval(readFileSync(`${root}/js/oblivion-data.js`, 'utf8'));
  window.eval(readFileSync(`${root}/js/kitchen-data.js`, 'utf8'));
  window.eval(js + '\n;window.__eco = () => economyState; window.__obvUI = () => obvUI; window.__clipUI = () => clipUI;');   // o teste lê o estado em memória por aqui (let/const do app não são globais)
  console.log('✓ app.js executou sem lançar exceção');
} catch (e) { console.error('✗ app.js lançou:', e); process.exit(1); }

const $ = (s) => window.document.querySelector(s);
const $$ = (s) => [...window.document.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 5000) => { for (let i = 0; i < ms / 50; i++) { if (fn()) return true; await sleep(50); } return !!fn(); };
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
  out.machine = [O.MACHINE_MS, O.MACHINE_MAX_STEPS, O.MACHINE_MIN_EVERY_MS, O.MACHINE_MAX];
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
assert.equal(data.version, '12.0.0', 'versão dos dados');
assert.deepEqual(data.hours, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'um poder por hora do mostrador');
assert.deepEqual(data.bad, [], 'toda hora tem nome, texto, custo, alvo e volta');
assert.deepEqual(data.names, ['Impostor', 'Olhos em você', 'Repassar', 'Chantagem', 'Pausa', 'Ilusão', 'Pirataria', 'Teletransporte', 'Mecanismo', 'Réplica', 'Comunicação', 'Rejuvenescer'], 'os nomes das 12 horas');
assert.deepEqual(data.costs, { 1: 6, 2: 2, 3: 4, 4: 3, 5: 6, 6: 3, 7: 3, 8: 5, 9: 5, 10: 4, 11: 1, 12: 0 }, 'custos da tabela');
assert.deepEqual(data.targets, [1, 2, 3, 4, 6, 7, 8, 11], 'as horas que pedem uma pessoa');
assert.deepEqual(data.undo, { 1: 'holder', 2: 'holder', 3: 'holder', 4: 'holder', 5: 'self', 6: 'holder', 7: 'none', 8: 'none', 9: 'self', 10: 'self', 11: 'holder', 12: 'none' }, 'como cada hora termina');
assert.deepEqual(data.lendable, [2, 4, 6, 7, 8, 9, 10, 11], 'as horas que o Repassar pode emprestar');
assert.deepEqual(data.consts, [10, 360000, 20, 60, 60000, 50, 58, 8, 2 * 3600000, 300000, 6 * 3600000, 3600000, 3], 'energia 10 (+1 a cada 6 min); idade 20→60; durações');
assert.deepEqual(data.unique, [true, false], 'o Relógio é item único; madeira não');
assert.deepEqual(data.machine, [6 * 3600000, 12, 60000, 3], '9h: 6 h, até 12 passos, no mínimo a cada 1 min, até 3 máquinas');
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
const chant = ev(`(() => {
  const O = window.GV_OBLIVION;
  const r = (p, m, now = 1000) => { const x = O.planChantagem(p, m, now); return [x.ok, x.code, x.price ?? null, x.untilMs ?? null]; };
  return { ok: r(500, 60), zero: r(0, 60), neg: r(-5, 60), big: r(10000001, 60), max: r(10000000, 60), short: r(5, 4), long: r(5, 1441), day: r(5, 1440), min: r(5, 5), frac: r(10.9, 60.7), consts: [O.CHANT_MIN_MS, O.CHANT_MAX_MS, O.CHANT_MAX_GOLD, O.LEAK_TEXT_MAX, O.LEAK_FEED_UID, O.LEAK_FEED_NAME] };
})()`);
assert.deepEqual(chant.ok, [true, 'ok', 500, 1000 + 60 * 60000], 'Chantagem: preço e prazo');
assert.deepEqual([chant.zero[1], chant.neg[1], chant.big[1]], ['price', 'price', 'price'], 'Chantagem: preço mínimo e máximo');
assert.deepEqual([chant.max[0], chant.max[2]], [true, 10000000], 'Chantagem: 10 milhões é o teto');
assert.deepEqual([chant.short[1], chant.long[1]], ['time', 'time'], 'Chantagem: prazo fora de 5 min a 24 h');
assert.deepEqual([chant.day[3], chant.min[3], chant.frac[3]], [1000 + 86400000, 1000 + 300000, 1000 + 60 * 60000], 'Chantagem: 24 h, 5 min e arredondamento para baixo');
assert.deepEqual(chant.consts, [300000, 86400000, 10000000, 900, 'relogio_de_bolso', 'Relógio de Bolso'], 'Chantagem: constantes');
const leak = ev(`(() => {
  const O = window.GV_OBLIVION;
  const t = O.leakTexts('Bia', { msgs: [{ where: 'global', text: 'oi' }, { where: 'privada', text: 'segredo' }], ledger: [{ label: 'Presente', delta: 50 }, { label: 'Compra', delta: -30 }], posts: ['meu post'], gold: 1234, chest: ['Madeira ×10'] });
  const empty = O.leakTexts('X');
  const long = O.leakTexts('X', { posts: Array(50).fill('a'.repeat(100)) });
  return { all: t, empty, longLens: long.map((x) => x.length) };
})()`);
assert.deepEqual(leak.all, [
  '🔓 Relógio de Bolso — vazamento de Bia\n💬 Mensagens\n• [global] oi\n• [privada] segredo',
  '🔓 Bia — 🧾 Extrato\n• Presente (+50)\n• Compra (-30)',
  '🔓 Bia — 📝 Posts\n• meu post',
  '🔓 Bia — 🎒 Baú e gold\n• 1234 gold\n• Madeira ×10'
], 'vazamento: mensagens, extrato, posts e baú, um post para cada parte');
assert.deepEqual(leak.empty, [
  '🔓 Relógio de Bolso — vazamento de X\n💬 Mensagens\n(nada)',
  '🔓 X — 🧾 Extrato\n(nada)',
  '🔓 X — 📝 Posts\n(nada)',
  '🔓 X — 🎒 Baú e gold\n• 0 gold'
], 'vazamento: sem dados, cada parte diz que não há nada');
assert.ok(leak.longLens.every((n) => n <= 900) && leak.longLens[2] === 900, 'vazamento: cada post cabe no feed (900 caracteres)');
const illusion = ev(`(() => {
  const O = window.GV_OBLIVION;
  const r = (inp, now = 5000) => { const p = O.planIllusion(inp, now); return [p.ok, p.code, p.data || null]; };
  return {
    ok: r({ name: '  Falso   Nome  ', avatarUrl: ' https://x/y.png ', gold: 1234.9, picks: [{ id: 'a', qty: 2 }, { id: 'b', qty: 0 }], posts: 'post 1\\n\\n  post 2  ', msgs: 'Bia: oi tudo bem?\\nsem remetente' }),
    noName: r({}), empty: r({ name: 'X' }), unique: r({ name: 'X', picks: [{ id: O.WEAPON_ID, qty: 1 }] }), qty: r({ name: 'X', picks: [{ id: 'a', qty: 10000 }] }),
    dup: r({ name: 'X', picks: [{ id: 'a', qty: 1 }, { id: 'a', qty: 2 }] }), gold: r({ name: 'X', gold: 1e13 }),
    many: r({ name: 'X', posts: Array(9).fill('p').join('\\n'), msgs: Array(9).fill('m').join('\\n') }),
    long: r({ name: 'N'.repeat(80), posts: 'a'.repeat(500) }),
    consts: [O.ILLUSION_POSTS_MAX, O.ILLUSION_MSGS_MAX, O.ILLUSION_TEXT_MAX, O.ILLUSION_NAME_MAX, O.ILLUSION_QTY_MAX]
  };
})()`);
assert.deepEqual(illusion.ok, [true, 'ok', { name: 'Falso Nome', avatarUrl: 'https://x/y.png', gold: 1234, inv: { a: 2 }, posts: [{ text: 'post 1', at: 5000 }, { text: 'post 2', at: -55000 }], messages: [{ from: 'Bia', text: 'oi tudo bem?', at: 5000 }, { from: 'Alguém', text: 'sem remetente', at: -55000 }] }], 'Ilusão: nome, foto, gold, baú, posts e mensagens');
assert.deepEqual([illusion.noName[1], illusion.empty[1], illusion.unique[1], illusion.qty[1], illusion.dup[1], illusion.gold[1]], ['name', 'empty', 'unique', 'qty', 'dup', 'gold'], 'Ilusão: sem nome, vazia, item único, quantidade, item repetido, gold demais');
assert.deepEqual([illusion.many[2].posts.length, illusion.many[2].messages.length, illusion.long[2].name.length, illusion.long[2].posts[0].text.length], [5, 5, 40, 300], 'Ilusão: limites de posts, mensagens, nome e texto');
assert.deepEqual(illusion.consts, [5, 5, 300, 40, 9999], 'Ilusão: constantes');
assert.equal(ev('window.GV_OBLIVION.IMPOSTOR_CLOSE_MS'), undefined, '1h: a volta não tem mais prazo');
const clipData = ev(`(() => {
  const O = window.GV_OBLIVION;
  const fresh = O.clipFresh();
  const norm = O.clipNormalize({ frags: { '2': 2.9, '4': -3, x: 5 }, slots: ['2', 'x', 4, '', '', '', '', '', '', '', '', '', '99'], lastTrail: 7 });
  const S = (...pairs) => { const s = Array(12).fill(''); for (const [i, k] of pairs) s[i] = k; return s; };
  const c = (frags, slots) => ({ frags: { ...fresh.frags, ...frags }, slots: slots || fresh.slots });
  const w = (t, born) => O.clipTrailWorth(t, born);
  const pick = (o, keys) => (o ? Object.fromEntries(keys.map((k) => [k, o[k]])) : null);
  const NL = String.fromCharCode(10);
  return {
    id: O.CLIP_ID, unique: [O.isUnique(O.CLIP_ID), O.isUnique('madeira'), O.UNIQUE_ITEMS],
    use: O.CLIP_USE_HOURS, undo: O.CLIP_UNDO_HOURS, keys: O.CLIP_FRAG_KEYS, fresh, norm,
    shape: [O.CLIP_SLOTS, O.CLIP_COLS, O.CLIP_MAX_LEVEL],
    gems: O.CLIP_GEMS.map((g) => [g.hour, g.name]),
    levels: O.CLIP_LEVELS,
    needs: [O.clipNeedsMigrate({ frags: { 2: 5 } }), O.clipNeedsMigrate(fresh), O.clipNeedsMigrate({ ...fresh, slots: Array(11).fill('') }), O.clipNeedsMigrate({ ...fresh, frags: { ...fresh.frags, 2: 4 } }), O.clipNeedsMigrate({ ...fresh, slots: ['x', ...Array(11).fill('')] }), O.clipNeedsMigrate(null)],
    worth: (() => { const B = 10 * 3600000; return [w({ at: B + 1000, untilMs: null }, B), w({ at: B, untilMs: B + 4000 }, B), w({ at: B, untilMs: B }, B), w({ at: B, untilMs: null }, B),
      w({ at: B - 3600000, untilMs: null }, B), w({ at: B - 7199999, untilMs: null }, B), w({ at: B - 7200000, untilMs: null }, B), w({ at: B - 5 * 3600000, untilMs: null }, B), w({ at: 0, untilMs: null }, B)]; })(),
    boxLevel: (() => { const x = c({ 2: 1 }, S([0, '2'], [1, '2'])); return [O.clipBox(x, 2), O.clipLevel(x, '2'), O.clipTotal(x, 2), O.clipAtMax(x, 2), O.clipAtMax(x, 4), O.clipLevel(x, 4)]; })(),
    canUse: [O.clipCanUse(c({ 3: 5 }), 3), O.clipCanUse(c({ 2: 1 }, S([0, '2'])), 2), O.clipCanUse(c({ 2: 1 }), 2), O.clipCanUse(c({ 2: 1 }, S([0, '2'])), 12), O.clipCanUse(c({ 7: 1 }, S([0, '7'])), 7), O.clipCanUse(c({ 2: 1 }, S([0, '2'])), '2')],
    canUndo: [O.clipCanUndo(c({ 7: 1 }, S([0, '7'])), 7), O.clipCanUndo(c({ 8: 1 }, S([0, '8'])), 8), O.clipCanUndo(c({ 2: 1 }, S([0, '2'])), 2), O.clipCanUndo(c({ 2: 1 }), 2), O.clipCanUndo(c({ 3: 1 }, S([0, '3'])), 3)],
    gain: O.clipGain(c({ 2: 2 }), '2', 1), gain2: O.clipGain(c({ 2: 1 }), 2, 2), gain0: O.clipGain(c({ 2: 1 }), 2, 0),
    socket: [pick(O.clipSocket(c({ 2: 1 }), 0, 2), ['frags', 'slots']), O.clipSocket(c({ 2: 1 }, S([0, '4'])), 0, 2), O.clipSocket(c({}), 0, 2), O.clipSocket(c({ 2: 1 }, S([0, '2'], [1, '2'], [2, '2'])), 3, 2), O.clipSocket(c({ 2: 1 }), 12, 2), O.clipSocket(c({ 2: 1 }), 0, 12)],
    unsocket: [pick(O.clipUnsocket(c({ 2: 1 }, S([0, '2'])), 0), ['frags', 'slots']), O.clipUnsocket(c({ 2: 1 }), 0), O.clipUnsocket(c({ 2: 1 }, S([0, '2'])), 5)],
    replace: [pick(O.clipReplace(c({ 2: 1, 4: 1 }, S([0, '4'])), 0, 2), ['frags', 'slots']), O.clipReplace(c({ 2: 1, 4: 1 }, S([0, '4'])), 0, 4), O.clipReplace(c({ 2: 1 }), 0, 2), O.clipReplace(c({ 2: 1, 4: 1 }, S([0, '4'])), 1, 2)],
    swap: [pick(O.clipSwap(c({}, S([0, '2'], [3, '4'])), 0, 3), ['slots']), pick(O.clipSwap(c({}, S([0, '2'])), 0, 1), ['slots']), O.clipSwap(c({}), 2, 3), O.clipSwap(c({}, S([0, '2'])), 0, 0)],
    spendAll: [pick(O.clipSpendAll(c({ 2: 1 }, S([0, '2'], [1, '2'], [3, '4'])), 2), ['frags', 'slots']), O.clipSpendAll(c({ 2: 1 }), 2)],
    firstEmpty: [O.clipFirstEmpty(c({}, S([0, '2'], [1, '2']))), O.clipFirstEmpty(c({}, S(...Array.from({ length: 12 }, (_, i) => [i, '2'])))), O.clipFirstEmpty({})],
    neighbors: [O.clipNeighbors(0), O.clipNeighbors(5), O.clipNeighbors(11)],
    adjacent: [O.clipAdjacent(c({}, S([0, '2'], [1, '4'])), 2, 4), O.clipAdjacent(c({}, S([0, '2'], [3, '4'])), 2, 4), O.clipAdjacent(c({}, S([0, '2'], [1, '2'])), 2, 2), O.clipAdjacent(c({}, S([0, '2'], [4, '4'])), 4, 2)],
    pairs: O.clipPairs(c({ 2: 1, 4: 1 }, S([0, '2'], [1, '4'], [11, '2']))),
    effect: [O.clipEffect('eyesMs', 1), O.clipEffect('eyesMs', 2), O.clipEffect('eyesMs', 3), O.clipEffect('eyesMs', 0), O.clipEffect('teleport', 3), O.clipEffect('machines', 1)],
    text: [O.clipLevelText(2, 1), O.clipLevelText(2, 3), O.clipLevelText(9, 1), O.clipLevelText(9, 3), O.clipLevelText(1, 3), O.clipLevelText(11, 2), O.clipLevelText(5, 2), O.clipLevelText(12, 1)],
    plans: [O.planPiracy({ a: 5, b: 5, c: 5 }, [{ id: 'a', qty: 1 }, { id: 'b', qty: 1 }, { id: 'c', qty: 1 }], {}, 2).code, O.planPiracy({ a: 5, b: 5, c: 5 }, [{ id: 'a', qty: 1 }, { id: 'b', qty: 1 }, { id: 'c', qty: 1 }], {}, 5).code,
      O.planChantagem(10, 720, 0, 6 * 3600000).code, O.planChantagem(10, 360, 0, 6 * 3600000).code,
      (() => { const p = O.planIllusion({ name: 'X', posts: ['a', 'b', 'c', 'd'].join(NL), msgs: ['Bia: 1', 'Bia: 2'].join(NL) }, 0, 3); return [p.data.posts.length, p.data.messages.length]; })()],
    gone: [O.CLIP_UNLOCK_N, O.CLIP_AGE_STEP_MS, O.CLIP_AGE_BONUS_MAX, O.clipPack, O.clipSlotsMap, O.clipReturnAll]
  };
})()`);
const zeroFrags = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [String(i + 1), 0]));
const emptySlots = Array(12).fill('');
assert.equal(clipData.id, 'arma_presilha', 'id da Presilha');
assert.deepEqual(clipData.unique, [true, false, ['arma_relogio_de_bolso', 'arma_presilha']], 'as duas armas do Oblívio são itens únicos');
assert.deepEqual(clipData.gone, [undefined, undefined, undefined, undefined, undefined, undefined], 'não existe mais "liberação de vez", bônus por idade nem o empacotamento antigo da grade');
assert.deepEqual(clipData.use, [1, 2, 4, 5, 6, 7, 8, 9, 10, 11], 'a Presilha usa 1h, 2h e 4h a 11h (a 3h e a 12h são do Relógio)');
assert.deepEqual(clipData.undo, [1, 2, 3, 4, 5, 6, 9, 10, 11], 'a Presilha desfaz 1h a 6h, 9h, 10h e 11h (a 7h e a 8h não têm volta)');
assert.deepEqual(clipData.keys, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'], 'as horas que deixam rastro');
assert.deepEqual(clipData.shape, [12, 4, 3], 'grade de 12 encaixes (4 por linha), nível máximo 3');
assert.deepEqual(clipData.gems, [[1, 'Ônix'], [2, 'Safira'], [3, 'Ametista'], [4, 'Rubi'], [5, 'Água-marinha'], [6, 'Opala'], [7, 'Âmbar'], [8, 'Esmeralda'], [9, 'Topázio'], [10, 'Diamante'], [11, 'Quartzo Rosa']], 'as 11 joias, uma por hora');
assert.deepEqual(clipData.levels, {
  eyesMs: [3600000, 7200000, 10800000], chantMaxMs: [21600000, 43200000, 86400000], pauseMs: [180000, 300000, 480000], illusionMax: [3, 5, 8], piracyMax: [2, 3, 5],
  teleport: [{ posts: 15, msgs: 60, dm: 8 }, { posts: 30, msgs: 120, dm: 15 }, { posts: 50, msgs: 200, dm: 25 }], machines: [{ max: 1, steps: 6 }, { max: 2, steps: 9 }, { max: 3, steps: 12 }],
  replicaMs: [1800000, 3600000, 7200000], channelMax: [1000, 1500, 2000]
}, 'o que cada nível rende (nível 2 = o que o Relógio faz)');
assert.deepEqual(clipData.fresh, { frags: zeroFrags, slots: emptySlots, lastTrail: '' }, 'Presilha nova: caixa vazia, grade vazia');
assert.deepEqual(clipData.norm, { frags: { ...zeroFrags, 2: 2 }, slots: ['2', '', '4', '', '', '', '', '', '', '', '', ''], lastTrail: '7' }, 'normalização: só as 11 horas, inteiro, a grade como lista de 12');
assert.deepEqual(clipData.needs, [true, false, true, true, true, false], 'precisa migrar: registro antigo (sem grade), grade com tamanho ou joia errada, mais de 3 na caixa');
assert.deepEqual(clipData.worth, [1, 1, 0, 1, 1, 1, 1, 1, 0], 'quanto vale um rastro: uso novo 1; ativa no nascimento 1; já encerrada 0');
assert.deepEqual(clipData.boxLevel, [1, 2, 3, true, false, 0], 'caixa, nível (encaixadas), total e teto de 3 por tipo');
assert.deepEqual(clipData.canUse, [false, true, false, false, true, true], 'só usa a hora da Presilha que tem joia encaixada');
assert.deepEqual(clipData.canUndo, [false, false, true, false, true], 'a 7h e a 8h não se desfazem; sem joia encaixada, nada');
assert.deepEqual(clipData.gain, { frags: { ...zeroFrags, 2: 3 } }, 'coletar soma o que o rastro vale');
assert.deepEqual(clipData.gain2, { frags: { ...zeroFrags, 2: 3 } }, 'e só mexe na caixa');
assert.deepEqual(clipData.gain0, { frags: { ...zeroFrags, 2: 1 } }, 'rastro que não vale nada não muda o registro');
assert.deepEqual(clipData.socket[0], { frags: { ...zeroFrags, 2: 0 }, slots: ['2', '', '', '', '', '', '', '', '', '', '', ''] }, 'encaixar: a joia sai da caixa e entra no encaixe');
assert.deepEqual(clipData.socket.slice(1), [null, null, null, null, null], 'não encaixa em encaixe ocupado, sem joia na caixa, além de 3 na grade, fora da grade ou de hora que não existe');
assert.deepEqual(clipData.unsocket[0], { frags: { ...zeroFrags, 2: 2 }, slots: emptySlots }, 'devolver: a joia volta para a caixa');
assert.deepEqual(clipData.unsocket.slice(1), [null, null], 'não devolve encaixe vazio nem fora da grade');
assert.deepEqual(clipData.replace[0], { frags: { ...zeroFrags, 2: 0, 4: 2 }, slots: ['2', '', '', '', '', '', '', '', '', '', '', ''] }, 'trocar: a que estava volta para a caixa, a nova entra');
assert.deepEqual(clipData.replace.slice(1), [null, null, null], 'não troca por ela mesma, em encaixe vazio nem fora da grade');
assert.deepEqual([clipData.swap[0].slots, clipData.swap[1].slots, clipData.swap[2], clipData.swap[3]], [['4', '', '', '2', '', '', '', '', '', '', '', ''], ['', '2', '', '', '', '', '', '', '', '', '', ''], null, null], 'trocar de lugar: duas joias trocam de encaixe, ou uma vai para um encaixe vazio');
assert.deepEqual(clipData.spendAll, [{ frags: { ...zeroFrags, 2: 1 }, slots: ['', '', '', '4', '', '', '', '', '', '', '', ''] }, null], 'usar gasta todas as joias encaixadas daquele tipo (as da caixa ficam)');
assert.deepEqual(clipData.firstEmpty, [2, -1, -1], 'primeiro encaixe vazio');
assert.deepEqual(clipData.neighbors, [[1, 4], [4, 6, 1, 9], [10, 7]], 'vizinhos de um encaixe (lado a lado)');
assert.deepEqual(clipData.adjacent, [true, false, false, true], 'lado a lado: vizinho horizontal e vertical sim; na mesma linha longe e joias iguais não');
assert.deepEqual(clipData.pairs, [{ a: '2', b: '4', la: 2, lb: 1 }], 'skill combinada: cada par de joias diferentes lado a lado, com o nível de cada uma');
assert.deepEqual(clipData.effect, [3600000, 7200000, 10800000, null, { posts: 50, msgs: 200, dm: 25 }, { max: 1, steps: 6 }], 'efeito de cada nível');
assert.deepEqual(clipData.text, ['Olhos por 1 h', 'Olhos por 3 h', '1 máquina de até 6 passos', '3 máquinas de até 12 passos', 'a marca temporal não tem tamanho: 1, 2 ou 3 joias dão o mesmo', 'mensagens de até 1500 caracteres', 'Pausa de 5 min', ''], 'o que o nível faz, em palavras');
assert.deepEqual(clipData.plans, ['max', 'ok', 'time', 'ok', [3, 2]], 'Pirataria, Chantagem e Ilusão respeitam o limite do nível');
console.log('✓ dados: as 12 horas, custos, energia 10 (+10/h), idade 20→60, Rejuvenescer, código da forja, Pirataria, Olhos em você, Teletransporte, Pausa, Chantagem, Ilusão e Impostor');

// =====================================================================
// 2) ESTÁTICO: o app e as regras têm o que precisam (e nada da v10)
// =====================================================================
assert.ok(html.includes('<script src="js/oblivion-data.js"></script>'), 'index.html carrega os dados do Relógio');
assert.ok(html.includes('id="app-oblivion"') && html.includes('id="oblivion-popup"'), 'app e modal no HTML');
assert.ok(!html.includes('obv-hit-banner'), 'o aviso de golpe da v10 saiu do HTML');
assert.ok(sw.includes("'./js/oblivion-data.js'") && sw.includes(`good-vibes-v${appVersion}`), 'service worker: v12 e o arquivo de dados');
assert.ok(css.includes('.tile-oblivion') && css.includes('.obv-picked') && css.includes('.obv-pips') && css.includes('.obv-stat.danger'), 'CSS do Relógio novo');
assert.ok(!css.includes('#obv-penumbra') && !css.includes('.post-obv-tag') && !css.includes('.obv-hit-banner'), 'CSS da v10 saiu');
assert.ok(js.includes(`const APP_VERSION = '${appVersion}'`), 'versão do app');
const gone = ['oblivionApplyPayload', 'obvApplyHit', 'oblivionRegistryMove', 'oblivionReceiveFrom', 'obvOrderFeed', 'obvPenumbraSync', 'obvHitBannerSync', 'obvConsume', 'normalizeObvHit', 'obvShuffle', 'oblivionCheckLosses', 'obvSenderHoldsWeapon', 'obvPayloadKind', 'oblivionHasWeapon', 'obvSalePct', 'obvBalbucioNow', 'obvDoubleJobNow', 'oblivionArmedNow', 'obvClockNow', 'obvVeilAt', 'oblivionMutedNow', 'OBV.scramble', "buffValue('oblivion_luz')", 'FRAGMENTADO_MODES', 'HIT_TTL_MS', 'obvTraces', 'oblivionLoadCards'];
assert.deepEqual(gone.filter((k) => js.includes(k)), [], 'nenhum resto da v10 no app');
assert.ok(rules.includes('v6.4.0') && /match \/oblivion_weapons\/\{weaponId\}/.test(rules), 'regras v6.4.0: registro de unicidade');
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
assert.ok(/match \/oblivion_blackmail\/\{targetUid\}/.test(rules) && /match \/oblivion_blackmail_keys\/\{targetUid\}/.test(rules) && rules.includes('function canLeak(') && rules.includes('function isBmHolder('), 'regras: ultimato (sem quem mandou) e chave');
assert.ok(/match \/oblivion_illusion\/\{targetUid\}/.test(rules) && /match \/oblivion_illusion_private\/\{targetUid\}/.test(rules) && rules.includes('function isIllusionHolder('), 'regras: ilusão pública e particular');
assert.ok(rules.includes("request.resource.data.userId == 'relogio_de_bolso'") && rules.includes('canLeak(request.resource.data.leakOf)'), 'regras: o vazamento sai em nome do Relógio de Bolso');
assert.ok(rules.includes('lent(4) || lent(6)'), 'regras: 4h e 6h também podem ser anuladas pela Réplica');
assert.ok(html.includes('id="obv-illusion-app"') && html.includes('id="user-profile-showcase"'), 'HTML: app falso e vitrine do perfil');
assert.ok(css.includes('.obv-fake') && css.includes('.user-profile-showcase'), 'CSS da etapa 5');
assert.ok(js.includes('obvDoChantagem') && js.includes('obvDoIlusao') && js.includes('obvBlackmailPay') && js.includes('obvIllusionBreak'), 'app: Chantagem e Ilusão');
// etapa 6: 1h (Impostor)
assert.ok(rules.includes('v6.5.0') && /match \/oblivion_impostor\/\{docId\}/.test(rules) && /match \/oblivion_impostor_keys\/\{docId\}/.test(rules), 'regras v6.5.0: marca e chave da 1h');
assert.ok(/match \/oblivion_impostor_log\/current\/\{coll\}\/\{docId\}/.test(rules) && /match \/oblivion_impostor_log\/current\/\{coll\}\/\{docId\}\/\{sub\}\/\{subId\}/.test(rules), 'regras: o diário da marca (documentos e subcoleções)');
assert.ok(rules.includes('function isImpostorHolder(') && rules.includes('function impOpen(') && rules.includes('function impClosing(') && rules.includes('function impNoteOk('), 'regras: portador da marca, marca aberta, consumo e anotação');
assert.ok(rules.includes('function canRestore(') && rules.includes('function canRestoreDelete(') && rules.includes('function canRestoreUser(') && rules.includes("hasOnly(['oblivion'])"), 'regras: devolve ao que era, apaga o criado e não mexe no Relógio');
assert.ok(rules.includes('request.resource.data.closingAt is int') && !rules.includes('35 * 60 * 1000'), 'regras: a volta da 1h não tem prazo');
for (const col of ['posts', 'loans', 'jobs', 'gifts', 'market', 'chats_global', 'chats_groups', 'dms', 'cards', 'arena_matches', 'inbox', 'oblivion_eyes', 'oblivion_channels', 'oblivion_channel_keys', 'oblivion_pause', 'oblivion_marks', 'oblivion_replica', 'oblivion_blackmail', 'oblivion_blackmail_keys', 'oblivion_illusion', 'oblivion_illusion_private', 'oblivion_machines']) {
  assert.ok(rules.includes(`canRestore('${col}',`) && rules.includes(`canRestoreDelete('${col}',`), `regras: a 1h devolve e apaga ${col}`);
}
assert.ok(rules.includes('canRestoreUser(userId)') && !rules.includes("canRestoreDelete('users', userId)"), 'regras: a conta volta ao que era, mas conta nova não é apagada');
assert.ok(rules.includes("canRestore4('users', userId, 'ledger', entryId)") && rules.includes("canRestore4('posts', postId, 'comments', commentId)") && rules.includes("canRestore4('oblivion_channels', channelId, 'messages', messageId)"), 'regras: extrato, comentários e mensagens dos espaços');
assert.ok(js.includes('obvDoImpostor') && js.includes('obvImpostorSetAs') && js.includes('obvImpostorConsume') && js.includes('obvImpostorRollback') && js.includes('obvImpostorClear'), 'app: Impostor');
assert.ok(js.includes("doc(db, 'oblivion_impostor_log', 'current', ...obvNoteSegs(segs))") && js.includes("const obvNoteSegs = (segs) => (segs.length === 2 && segs[0].startsWith('dm_') ? ['dm', segs[0], 'messages', segs[1]] : segs);") && !js.includes("'oblivion_impostor_log', m.id"), 'app: o diário fica em current');
assert.ok(js.includes("doc(db, 'oblivion_impostor_log', 'current', 'dm', segs[0])") && js.includes("collection(db, 'oblivion_impostor_log', 'current', 'dm', room, 'messages')") && js.includes('markId: m.id'), 'app: as conversas ficam em current/dm/{sala}/messages e cada anotação diz a sua marca');
// v6.5.1: 5h × 4h — o prazo do ultimato congela durante a Pausa
assert.ok(rules.includes('v6.5.1') && rules.includes('function pauseDoc()') && rules.includes("request.resource.data.pauseAt == get(pauseDoc()).data.startedAt") && rules.includes('get(pauseDoc()).data.holder != targetUid'), 'regras v6.5.1: o prazo do ultimato congela na Pausa');
assert.ok(js.includes('function obvBlackmailFreeze(') && js.includes('async function obvBlackmailFreezeNow(') && js.includes('obvLastPauseFreeze'), 'app: o prazo do ultimato congela na Pausa');
// etapa 7: 9h (Mecanismo)
assert.ok(rules.includes('v6.6.0') && /match \/oblivion_machines\/\{uid\}/.test(rules) && rules.includes('request.auth.uid == uid && (hour9Ok()') && rules.includes('function hour9Ok()') && rules.includes('request.resource.data.machines.size() <= n && clipStepsOk(0, n)'), 'regras v6.9.0: as máquinas da 9h (no máximo o nível de joias da 9h encaixadas; o Relógio: até 3)');
assert.ok(rules.includes('isClipHolder() && !frozen() && exists(/databases/$(database)/documents/oblivion_machines/$(uid))') && rules.includes('request.resource.data.startedAt == resource.data.startedAt'), 'regras v6.9.0: a Presilha sem joia da 9h só mexe nas máquinas que já montou');
assert.ok(rules.includes("request.resource.data.keys().hasOnly(['holder', 'holderName', 'startedAt', 'untilMs', 'machines'])") && rules.includes('request.resource.data.untilMs <= request.time.toMillis() + 6 * 60 * 60 * 1000 + 5 * 60 * 1000'), 'regras: o documento das máquinas só tem o programa, e por no máximo 6 h');
assert.ok(rules.includes('request.auth.uid == uid || isClockHolder()'), 'regras: o dono e o portador leem e desmontam as máquinas');
assert.ok(js.includes('obvDoMecanismo') && js.includes('obvMachineTick') && js.includes('obvMachineDissolve') && js.includes('OBV_MACHINE_ACTIONS') && js.includes("doc(db, 'oblivion_machines', uid)"), 'app: Mecanismo');
assert.ok(js.includes('obvMachineGen') && js.includes('obvUpdateDoc(obvMachineRef(), { machines: list })') && js.includes('await getDoc(obvMachineRef()); cur = snap.exists()'), 'app: um ciclo não recria um documento apagado, para quando as máquinas se desfazem, e montar confere o documento no banco');
assert.ok(css.includes('.obv-mc-step'), 'CSS da etapa 7');
assert.ok(js.includes('oblivionStore') && js.includes('id="obv-store-btn"'), 'app: Guardar o Relógio');
// v12: Presilha (joias numa grade)
assert.ok(rules.includes('v6.9.0') && /match \/oblivion_weapons\/arma_presilha/.test(rules) && /match \/oblivion_trails\/\{trailId\}/.test(rules), 'regras v6.9.0: o registro da Presilha e os rastros');
assert.ok(rules.includes('function clipLvs(') && rules.includes('function clipHas(') && !rules.includes('unlocked') && !rules.includes('function clipReady(') && rules.includes("clipLvs(['2', '8']) >= 1") && rules.includes('function eyesReader('), 'regras v6.9.0: o nível vem das joias encaixadas (sem "liberação de vez"); ler com joia da 2h ou da 8h; quem abriu o olhar lê a pessoa olhada');
assert.ok(rules.includes('function isClipHolder()') && rules.includes('function clipCollectOk()') && rules.includes('function clipSpendOk()') && rules.includes('function clipOneSlotOk()') && rules.includes('function clipMigrateOk()') && rules.includes('function trailOk()') && rules.includes('function trailBirthOk()') && rules.includes('function trailWorthOf('), 'regras: posse, coleta, grade, gasto, migração, rastro e o passado');
assert.ok(rules.includes('request.resource.data.slots is list && request.resource.data.slots.size() == 12') && rules.includes('function clipSameSlots()') && rules.includes('function clipSameFrags()'), 'regras: a grade é uma lista de 12 encaixes, comparada item a item');
assert.ok(rules.includes('function clipUse(') && rules.includes('function hour2Ok(') && rules.includes('function hour4Ok(') && rules.includes('function hour5Ok(') && rules.includes('function hour6Ok(') && rules.includes('function hour9Ok(') && rules.includes('function hour10Ok(') && rules.includes('function hour11Ok(') && rules.includes('function clipTeleportOk(') && rules.includes('function clipMachineNotGrown()'), 'regras: cada hora confere o nível das joias encaixadas');
assert.ok(rules.includes('function canAnnulWrite()') && !/allow read:[^\n]*canAnnulWrite\(\)/.test(rules), 'regras: a leitura da Réplica não depende de request.resource');
assert.ok(html.includes('id="app-clip"') && html.includes('id="clip-root"') && css.includes('.tile-clip'), 'HTML e CSS da Presilha');
assert.ok(css.includes('.clip-grid') && css.includes('.clip-slot') && css.includes('.clip-gem') && css.includes('.clip-pips'), 'CSS da grade, da caixa e das joias');
assert.ok(js.includes('clipIsHolder') && js.includes('clipClaim') && js.includes('clipBirthTrails') && js.includes('clipCollect') && js.includes('clipUndo') && js.includes('clipGiftTo') && js.includes('clipStore') && js.includes('obvWriteTrail'), 'app: Presilha');
assert.ok(js.includes('clipRunHour') && js.includes('clipSpend') && js.includes('openClipPair') && js.includes('clipPairRun') && js.includes('clipMoveTo') && js.includes('clipReturnAll') && js.includes('clipMigrate') && !js.includes('clipPack') && !js.includes('clipFrags'), 'app: usar, gastar, skill combinada, grade e migração');
assert.ok(js.includes("segs[0] === 'oblivion_trails'") && js.includes("'oblivion_trails'") && js.includes('birth_'), 'app: o rastro não volta no tempo e o passado entra como birth_...');
assert.ok(/r_presilha[^\n]*\["C", "Q"\]/.test(ecoSrc) && ecoSrc.includes('barra_cobre: 1, quartzo: 1'), 'receita da Presilha: 1 Barra de Cobre + 1 Quartzo');
console.log('✓ estático: HTML, CSS, service worker e regras v6.9.0; nenhum resto da v10');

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
  console.log('↷ etapas 4 a 14 puladas: o código do dono não está neste ambiente (OBV_FORGE_CODE ou OBV_FORGE_CODE_FILE)');
} else if (!ONLY_CLIP) {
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
  assert.equal($$('#obv-panels .obv-row-off').length, 0, 'as doze horas construídas');
  assert.equal($('#obv-hand-h').getAttribute('transform'), 'rotate(0.0 100 100)', 'ponteiro das horas em 12 (energia cheia)');
  const fire = (type, x, y) => { $('#obv-dial').dispatchEvent(new window.MouseEvent(type, { clientX: x, clientY: y, bubbles: true })); };
  const hand = () => $('#obv-hand-m').getAttribute('transform');
  fire('pointerdown', 100, 0); fire('pointermove', 100, 1);
  assert.equal(hand(), 'rotate(90.0 100 100)', 'arrastar o ponteiro dos minutos até as 3h');
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'arrastar não abre nada sozinho');
  fire('pointermove', -100, 0);
  assert.equal(hand(), 'rotate(270.0 100 100)', 'e depois até as 9h');
  fire('pointerup', -100, 0);
  await sleep(200);
  assert.ok($('#oblivion-popup').classList.contains('active'), 'soltar abre o aviso da hora');
  assert.equal($('#obv-pop-title').textContent, '9h — Mecanismo', 'aviso do Mecanismo');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 5 de energia · você tem 10'), 'aviso mostra o custo');
  assert.equal($('#obv-pop-ok').disabled, true, 'sem item emprestado, confirmar fica desativado');
  $('#obv-pop-ok').click();
  await sleep(100);
  assert.equal(obv().energy, 10, 'nada foi gasto');
  assert.ok($('#oblivion-popup').classList.contains('active'), 'o aviso continua aberto');
  $('#oblivion-popup .close-modal').click();
  await sleep(50);
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'aviso fechado no X');
  clearToasts();
  await ev('oblivionUse(9, {})');
  assert.equal(obv().energy, 10, 'sem item, a máquina não é montada e nada é gasto');
  assert.ok(toasts().some((t) => t.includes('Escolha pelo menos um item')), 'avisa que falta um item');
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
  assert.deepEqual([...$('#obv-hour').options].map((o) => o.value), ['', '2', '4', '6', '7', '8', '9', '10', '11'], 'as horas repassáveis (a 1h, a 3h, a 5h e a 12h não se repassam)');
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
  rulesV64 = true;   // regras v6.4.0 publicadas ANTES de entrar de novo (os ouvintes de ilusão e de ultimato nascem no login)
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

  // 5E) ETAPA 5 — 4h (Chantagem) e 6h (Ilusão)
  await setObv({ energy: 10, energyAt: clock, age: 20 });
  await tick();
  store.users.u555 = { name: 'Davi', gold: 0, inv: {} };   // o outro lado da conversa privada de Bia
  await ev('oblivionLoadUsers(true)');
  store.dms.dm_u555_u999 = { members: ['u555', 'u999'], lastText: 'enc(segredo com outro)', lastSenderId: 'u999', lastSenderName: 'Bia', updatedAt: tms(-MIN) };
  store.dm_u555_u999 = { n1: { userId: 'u999', authorName: 'Bia', text: 'enc(segredo com outro)', timestamp: tms(-MIN) } };
  const bmDoc = (uid) => store.oblivion_blackmail[uid];
  const bmKey = (uid) => store.oblivion_blackmail_keys[uid];
  const illDoc = (uid) => store.oblivion_illusion[uid];
  const illPriv = (uid) => store.oblivion_illusion_private[uid];
  const leakPosts = () => Object.values(store.posts).filter((p) => p.userId === 'relogio_de_bolso');
  const anaGold0 = me().gold;
  const biaGold0 = store.users.u999.gold;
  const biaInv0 = JSON.parse(JSON.stringify(store.users.u999.inv));
  const biaLedger0 = JSON.stringify(store['users/u999/ledger']);

  // ---- 4h: Chantagem ----
  await openHour(4);
  assert.equal($('#obv-pop-title').textContent, '4h — Chantagem', 'aviso da Chantagem');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 3 de energia · você tem 10'), 'custa 3');
  assert.deepEqual([$('#obv-bm-price').value, $('#obv-bm-min').value], ['500', '60'], 'preço e prazo padrão');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('Escolha a pessoa')), 'sem pessoa, não usa');
  change($('#obv-user'), 'u999');
  await sleep(150);
  $('#obv-bm-price').value = '0';
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(150);
  assert.ok(toasts().some((t) => t.includes('pelo menos 1 gold')), 'preço zero não passa');
  for (const m of ['4', '1441']) {
    $('#obv-bm-price').value = '500';
    $('#obv-bm-min').value = m;
    clearToasts();
    $('#obv-pop-ok').click();
    await sleep(150);
    assert.ok(toasts().some((t) => t.includes('entre 5 minutos e 24 horas')), `prazo de ${m} min não passa`);
  }
  assert.equal(obv().energy, 10, 'tentativas negadas não gastam');
  assert.deepEqual([store.oblivion_blackmail, store.oblivion_blackmail_keys], [{}, {}], 'nada foi criado');
  $('#obv-bm-price').value = '500';
  $('#obv-bm-min').value = '5';
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(500);
  const bm = bmDoc('u999');
  assert.ok(bm && bmKey('u999'), 'ultimato e chave criados');
  assert.deepEqual(Object.keys(bm).sort(), ['createdAt', 'price', 'status', 'target', 'untilMs'], 'o ultimato não guarda quem mandou');
  assert.deepEqual([bm.target, bm.price, bm.status], ['u999', 500, 'open'], 'para Bia, 500 gold, aberto');
  assert.ok(Math.abs(bm.untilMs - (clock + 5 * MIN)) < 5000, 'prazo de 5 min');
  assert.deepEqual(bmKey('u999'), { holder: 'u123', holderName: 'Ana', target: 'u999', targetName: 'Bia' }, 'a chave fica só com quem mandou');
  assert.ok(!JSON.stringify(bm).includes('u123') && !JSON.stringify(bm).includes('Ana'), 'nem uid nem nome de quem mandou no ultimato');
  assert.equal(obv().energy, 7, 'custou 3');
  assert.ok(toasts().some((t) => t.includes('Ultimato enviado a Bia')), 'avisa');
  assert.ok($('#obv-panels').textContent.includes('Chantagem — Bia') && $('#obv-panels').textContent.includes('500 gold até'), 'painel: ultimato ativo');
  // regras: a pessoa não descobre quem mandou; ninguém mexe no prazo
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDoc({ col: 'oblivion_blackmail_keys', id: 'u999' }))), 'negado', 'Bia não lê a chave (não descobre quem mandou)');
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDoc({ col: 'oblivion_blackmail', id: 'u999' }))), 'ok', 'Bia lê o próprio ultimato');
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDoc({ col: 'oblivion_blackmail', id: 'u999' }))), 'negado', 'um estranho não lê');
  assert.equal(await asUser('u555', () => verdict(window.__fake.setDoc({ col: 'oblivion_blackmail_keys', id: 'u777' }, { holder: 'u555', holderName: 'X', target: 'u777', targetName: 'Caio' }))), 'negado', 'um estranho não manda ultimato');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc({ col: 'oblivion_blackmail_keys', id: 'u777' }, { holder: 'u123', holderName: 'Ana', target: 'u777', targetName: 'Caio', extra: 1 }))), 'negado', 'campo a mais na chave: negado');
  assert.equal(await asUser('u999', () => verdict(window.__fake.updateDoc({ col: 'oblivion_blackmail', id: 'u999' }, { status: 'paid', escrow: 1 }))), 'negado', 'Bia não paga menos do que o preço');
  assert.equal(await asUser('u999', () => verdict(window.__fake.updateDoc({ col: 'oblivion_blackmail', id: 'u999' }, { untilMs: clock + 999 * MIN }))), 'negado', 'Bia não muda o prazo');
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc({ col: 'oblivion_blackmail', id: 'u999' }, { untilMs: clock + 999 * MIN }))), 'negado', 'quem mandou também não');
  assert.equal(await asUser('u555', () => verdict(window.__fake.deleteDoc({ col: 'oblivion_blackmail', id: 'u999' }))), 'negado', 'um estranho não cancela');
  clearToasts();
  await use(4, { userUid: 'u999', price: 10, minutes: 5 });
  assert.ok(toasts().some((t) => t.includes('Já existe um ultimato para Bia')), 'um ultimato por pessoa');
  assert.equal(obv().energy, 7, 'e não gasta de novo');
  // Bia: vê o ultimato sem saber quem mandou; paga
  await logout();
  await login('u999');
  const inbox = $('#obv-inbox').textContent;
  assert.ok(inbox.includes('Ultimato do Relógio de Bolso') && inbox.includes('Pague 500 gold até') && inbox.includes('Você não sabe quem mandou'), 'Bia vê o ultimato na tela inicial');
  assert.ok(!inbox.includes('Ana') && !inbox.includes('u123'), 'sem dizer quem mandou');
  assert.ok($('#obv-inbox [data-obv-bm-pay]') && !$('#obv-inbox [data-obv-bm-pay]').disabled, 'botão de pagar');
  clearToasts();
  click($('#obv-inbox [data-obv-bm-pay]'));
  await sleep(500);
  assert.equal(store.users.u999.gold, biaGold0 - 500, 'o gold saiu na hora');
  assert.deepEqual([bmDoc('u999').status, bmDoc('u999').escrow], ['paid', 500], 'pago, com o gold guardado');
  assert.ok(toasts().some((t) => t.includes('Pago: 500 gold')), 'avisa');
  assert.ok(!$('#obv-inbox').textContent.includes('Ultimato do Relógio de Bolso'), 'o recado some');
  // Ana: avisada do pagamento, recebe o gold guardado
  await logout();
  await login('u123');
  click(icon());
  await sleep(600);
  assert.ok(toasts().some((t) => t.includes('Bia pagou o ultimato: 500 gold')), 'Ana é avisada do pagamento');
  assert.ok(toasts().some((t) => t.includes('Recebido: 500 gold')), 'e recebe o gold guardado');
  assert.equal(me().gold, anaGold0 + 500, 'o gold entrou na conta de Ana');
  assert.deepEqual([bmDoc('u999').status, bmDoc('u999').escrow], ['paid', 0], 'ultimato pago e recebido');
  assert.ok($('#obv-panels').textContent.includes('pago: 500 gold'), 'painel: ultimato pago');
  // de novo, agora sem pagamento: o prazo vence e o vazamento vai para o feed
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  clearToasts();
  await use(4, { userUid: 'u999', price: 300, minutes: 5 });
  assert.ok(toasts().some((t) => t.includes('Ultimato enviado a Bia: 300 gold')), 'depois de pago, dá para mandar outro');
  assert.deepEqual(Object.keys(bmDoc('u999')).sort(), ['createdAt', 'price', 'status', 'target', 'untilMs'], 'o ultimato novo não herda nada do antigo');
  assert.deepEqual([bmDoc('u999').price, bmDoc('u999').status], [300, 'open'], '300 gold, aberto');
  assert.equal(obv().energy, 7, 'custou 3');
  clock += 5 * MIN + 1000;   // o prazo passou sem pagamento
  await sleep(60);           // o ouvinte entrega o ultimato novo (a varredura só roda de 5 em 5 s)
  await tick();
  await sleep(900);
  assert.equal(bmDoc('u999'), undefined, 'o ultimato foi apagado');
  assert.equal(bmKey('u999'), undefined, 'a chave também');
  const leak = leakPosts();
  assert.equal(leak.length, 4, 'quatro posts no feed');
  const [l0, l1, l2, l3] = leak.map((p) => p.text);
  assert.ok(l0.startsWith('🔓 Relógio de Bolso — vazamento de Bia\n💬 Mensagens\n'), '1º post: as mensagens');
  assert.ok(l0.includes('• [global] global 519') && l0.includes('• [privada] segredo da bia') && l0.includes('• [privada] segredo com outro'), 'com as do global e as privadas');
  assert.ok(l1.startsWith('🔓 Bia — 🧾 Extrato\n') && l1.includes('• Presente de Ana (+50)') && l1.includes('• Cosmético (-30)'), '2º post: o extrato');
  assert.ok(l2.startsWith('🔓 Bia — 📝 Posts\n') && l2.includes('• arquivo 599') && !l2.includes('• arquivo 589'), '3º post: os posts mais novos');
  const chest = ECO.ALL_MATERIALS.filter((m) => (biaInv0[m.id] || 0) > 0).map((m) => `• ${m.name} ×${biaInv0[m.id]}`);
  assert.ok(l3.startsWith('🔓 Bia — 🎒 Baú e gold\n• ') && l3.includes(`${store.users.u999.gold} gold`) && chest.every((c) => l3.includes(c)), '4º post: gold e baú');
  assert.ok(leak.every((p) => p.text.length <= 900 && p.authorName === 'Relógio de Bolso' && p.leakOf === 'u999'), 'cada post cabe no feed e sai em nome do Relógio');
  assert.deepEqual(Object.keys(leak[0]).sort(), ['authorAvatar', 'authorName', 'dislikes', 'leakOf', 'likes', 'text', 'timestamp', 'userId'], 'com exatamente os campos da regra');
  assert.ok(toasts().some((t) => t.includes('Bia não pagou: o vazamento foi publicado')), 'avisa');
  assert.equal(JSON.stringify(store['users/u999/ledger']), biaLedger0, 'o extrato dela não muda');
  assert.equal(JSON.stringify(store.users.u999.inv), JSON.stringify(biaInv0), 'nem o baú');
  ev('loadFeed()');
  await sleep(150);
  const feedText = $('#feed-container').textContent;
  assert.ok(feedText.includes('Relógio de Bolso') && feedText.includes('vazamento de Bia') && feedText.includes('segredo com outro'), 'o vazamento está no feed');
  assert.ok($('#feed-container [data-author-id="relogio_de_bolso"] .avatar-initials').textContent.includes('⏱️'), 'com o avatar do Relógio');
  ev("openUserProfile('relogio_de_bolso')");
  await sleep(300);
  assert.equal($('#user-profile-name').textContent, 'Relógio de Bolso', 'perfil do Relógio de Bolso');
  assert.equal($('#user-profile-dm-btn').hidden, true, 'ninguém manda mensagem para o Relógio');
  assert.equal($('#user-profile-showcase').hidden, true, 'sem vitrine');
  ev("closeModal('user-profile-modal')");
  // com a 4h emprestada: Caio manda o ultimato; só depois do prazo ele lê o que precisa para publicar
  await use(3, { userUid: 'u777', hour: 4 });
  assert.equal(markDoc('u777').hour, 4, 'Caio recebeu a 4h');
  await logout();
  await login('u777');
  assert.ok($('#obv-inbox').textContent.includes('Poder emprestado — 4h Chantagem'), 'recado na tela inicial');
  click($('#obv-inbox [data-obv-mark-use]'));
  await sleep(400);
  assert.equal($('#obv-pop-title').textContent, '4h — Chantagem (emprestada)', 'aviso da Chantagem emprestada');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 3 da sua energia emprestada · você tem 10'), 'custa da energia dele');
  change($('#obv-user'), 'u999');
  await sleep(150);
  $('#obv-bm-price').value = '50';
  $('#obv-bm-min').value = '5';
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(500);
  assert.deepEqual([bmDoc('u999').price, bmKey('u999').holder], [50, 'u777'], 'ultimato de Caio para Bia');
  assert.equal(markDoc('u777').energy, 7, 'custou 3 da energia emprestada');
  assert.ok($('#obv-inbox').textContent.includes('Seu ultimato — Bia') && $('#obv-inbox [data-obv-bm-end="u999"]'), 'Caio cuida do ultimato pela tela inicial');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs(ledgerQ))), 'negado', 'antes do prazo, Caio não lê o extrato de Bia');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs({ col: 'dm_u555_u999', filters: [] }))), 'negado', 'nem a conversa privada dela com outro');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs({ col: 'dms', filters: [['members', 'array-contains', 'u999']] }))), 'negado', 'nem a lista de conversas dela');
  clock += 5 * MIN + 1000;
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs(ledgerQ))), 'ok', 'depois do prazo, Caio lê o extrato');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs({ col: 'dm_u555_u999', filters: [] }))), 'ok', 'e a conversa privada');
  assert.equal(await asUser('u777', () => verdict(window.__fake.getDocs({ col: 'dms', filters: [['members', 'array-contains', 'u999']] }))), 'negado', 'a lista de salas não é provada para quem tem a 4h emprestada (o app procura sala por sala)');
  assert.equal(await asUser('u777', () => verdict(window.__fake.deleteDoc({ col: 'oblivion_blackmail', id: 'u999' }))), 'negado', 'mas não pode mais cancelar');
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDocs(ledgerQ))), 'negado', 'um terceiro continua sem ler nada');
  clearToasts();
  await tick();
  await sleep(900);
  assert.equal(leakPosts().length, 8, 'Caio publicou o vazamento');
  assert.ok(leakPosts()[4].text.includes('• [privada] segredo com outro'), 'com a conversa privada que ele não tinha');
  assert.equal(bmDoc('u999'), undefined, 'ultimato apagado');
  // cancelar antes do prazo
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  clearToasts();
  await use(4, { userUid: 'u777', price: 100, minutes: 60 });
  assert.ok(bmDoc('u777'), 'ultimato para Caio');
  await sleep(200);   // o painel se atualiza quando o ouvinte entrega o ultimato
  click($('#obv-panels [data-obv-bm-end="u777"]'));
  await sleep(250);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  $('#confirm-ok-btn').click();
  await sleep(450);
  assert.deepEqual([bmDoc('u777'), bmKey('u777')], [undefined, undefined], 'cancelar apaga ultimato e chave');
  assert.ok(toasts().some((t) => t.includes('Ultimato cancelado')), 'avisa');
  assert.equal(obv().energy, 7, 'cancelar não devolve energia');
  // regras: com o gold ainda em custódia, ninguém troca o ultimato nem toma a chave
  await logout();
  const uKey = { col: 'oblivion_blackmail_keys', id: 'u777' };
  const uDoc = { col: 'oblivion_blackmail', id: 'u777' };
  const uOpen = { target: 'u777', price: 70, untilMs: clock + 60 * MIN, status: 'open', createdAt: tms(0) };
  const uRearm = { target: 'u777', price: 1, untilMs: clock + 60 * MIN, status: 'open', createdAt: tms(0) };
  await asUser('u123', () => window.__fake.setDoc(uKey, { holder: 'u123', holderName: 'Ana', target: 'u777', targetName: 'Caio' }));
  await asUser('u123', () => window.__fake.setDoc(uDoc, uOpen));
  await asUser('u777', () => window.__fake.updateDoc(uDoc, { status: 'paid', escrow: 70, paidAt: tms(0) }));
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc(uDoc, uRearm))), 'negado', 'pago e ainda não recebido: não troca');
  assert.equal(await asUser('u123', () => verdict(window.__fake.deleteDoc(uDoc))), 'negado', 'nem apaga');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc(uKey, { holder: 'u555', holderName: 'X', target: 'u777', targetName: 'Caio' }))), 'negado', 'e a chave não muda de dono');
  assert.equal(await asUser('u555', () => verdict(window.__fake.updateDoc(uDoc, { escrow: 0 }))), 'negado', 'um terceiro não recebe o gold');
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc(uDoc, { escrow: 0 }))), 'ok', 'quem mandou recebe o gold guardado');
  assert.equal(await asUser('u123', () => verdict(window.__fake.updateDoc(uDoc, uRearm))), 'ok', 'recebido: dá para trocar');
  await asUser('u123', () => window.__fake.deleteDoc(uDoc));
  await asUser('u123', () => window.__fake.deleteDoc(uKey));
  await login('u123');
  click(icon());
  await sleep(250);
  console.log('✓ 4h Chantagem: ultimato anônimo com preço e prazo; pagar resolve e o gold chega a quem mandou; sem pagamento, o vazamento vai para o feed em nome do Relógio de Bolso');

  // ---- 6h: Ilusão ----
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  await openHour(6);
  assert.equal($('#obv-pop-title').textContent, '6h — Ilusão', 'aviso da Ilusão');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 3 de energia · você tem 10'), 'custa 3');
  assert.ok($('#obv-pop-options').textContent.includes('Escolha a pessoa que vai ver o app falso'), 'antes de escolher, nada de campos');
  change($('#obv-user'), 'u999');
  await sleep(200);
  assert.equal($('#obv-il-name').value, 'Bia', 'o nome já vem preenchido');
  assert.deepEqual($$('#obv-pop-options [data-obv-pick]').map((el) => el.dataset.obvPick), ECO.ALL_MATERIALS.filter((m) => !m.unique && m.id !== W).map((m) => m.id), 'o baú falso oferece todos os itens, menos o único');
  for (const [sel, msg] of [
    [{ userUid: 'u999', ilName: '', ilGold: 1 }, 'Escreva o nome'],
    [{ userUid: 'u999', ilName: 'X' }, 'A ilusão precisa mostrar alguma coisa'],
    [{ userUid: 'u999', ilName: 'X', ilGold: 1, picks: [{ id: W, qty: 1 }] }, 'Item único não entra'],
    [{ userUid: 'u999', ilName: 'X', ilGold: 1, picks: [{ id: MATS[0], qty: 10000 }] }, 'No máximo 9999']
  ]) {
    clearToasts();
    await use(6, sel);
    assert.ok(toasts().some((t) => t.includes(msg)), msg);
  }
  assert.equal(obv().energy, 10, 'tentativas negadas não gastam');
  assert.deepEqual([store.oblivion_illusion, store.oblivion_illusion_private], [{}, {}], 'nada foi criado');
  assert.ok($$('#feed-container [data-author-id="u999"]').length > 0, 'antes da ilusão, os posts verdadeiros de Bia estão no feed');
  $('#obv-il-name').value = 'Bia Linda';
  $('#obv-il-avatar').value = 'https://exemplo.com/bia.png';
  $('#obv-il-gold').value = '99999';
  setPick(MATS[0], 7);
  $('#obv-il-posts').value = 'post falso 1\npost falso 2';
  $('#obv-il-msgs').value = 'Caio: adorei!\nsem remetente';
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(600);
  const il = illDoc('u999');
  assert.ok(il && illPriv('u999'), 'ilusão criada (parte pública e particular)');
  assert.deepEqual(Object.keys(il).sort(), ['avatarUrl', 'createdAt', 'gold', 'inv', 'name', 'posts', 'target', 'targetName'], 'parte pública com exatamente os campos da regra');
  assert.deepEqual([il.target, il.targetName, il.name, il.avatarUrl, il.gold, il.inv], ['u999', 'Bia', 'Bia Linda', 'https://exemplo.com/bia.png', 99999, { [MATS[0]]: 7 }], 'nome, foto, gold e baú falsos');
  assert.deepEqual(il.posts.map((p) => p.text), ['post falso 1', 'post falso 2'], 'os posts falsos');
  assert.ok(!JSON.stringify(il).includes('u123') && !JSON.stringify(il).includes('Ana'), 'a parte pública não diz quem montou');
  const ip = illPriv('u999');
  assert.deepEqual(Object.keys(ip).sort(), ['createdAt', 'holder', 'messages', 'target', 'targetName'], 'parte particular com exatamente os campos da regra');
  assert.deepEqual(ip.messages.map((m) => [m.from, m.text]), [['Caio', 'adorei!'], ['Alguém', 'sem remetente']], 'as mensagens falsas');
  assert.equal(obv().energy, 7, 'custou 3');
  assert.ok($('#obv-panels').textContent.includes('Ilusão — Bia') && $('#obv-panels').textContent.includes('Bia Linda'), 'painel: ilusão ativa');
  // todos veem a parte pública: feed e perfil
  const feedNow = () => $('#feed-container').textContent;
  assert.ok(feedNow().includes('post falso 1') && feedNow().includes('post falso 2'), 'os posts falsos estão no feed');
  assert.equal($$('#feed-container [data-author-id="u999"]:not([data-obv-fake-post])').length, 0, 'e os verdadeiros de Bia saíram (o vazamento da 4h, esse, continua: é do Relógio de Bolso)');
  assert.deepEqual($$('#feed-container [data-obv-fake-post="u999"]').map((el) => el.dataset.authorName), ['Bia Linda', 'Bia Linda'], 'com o nome falso');
  assert.equal($('#feed-container [data-obv-fake-post="u999"] .post-actions'), null, 'posts falsos não têm botões');
  ev("openUserProfile('u999')");
  await sleep(300);
  assert.equal($('#user-profile-name').textContent, 'Bia Linda', 'perfil: nome falso');
  assert.equal($('#user-profile-avatar img')?.getAttribute('src'), 'https://exemplo.com/bia.png', 'perfil: foto falsa');
  assert.equal($('#user-profile-showcase').hidden, false, 'perfil: vitrine de gold e baú');
  assert.ok($('#user-profile-showcase').textContent.includes('99.999 gold') && $('#user-profile-showcase').textContent.includes(`${MNAME[MATS[0]]} ×7`), 'com o gold e o item falsos');
  assert.ok($('#user-profile-posts').textContent.includes('post falso 1') && !$('#user-profile-posts').textContent.includes('arquivo 599'), 'perfil: só os posts falsos');
  ev("closeModal('user-profile-modal')");
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDoc({ col: 'oblivion_illusion', id: 'u999' }))), 'ok', 'a parte pública é de todos');
  assert.equal(await asUser('u555', () => verdict(window.__fake.getDoc({ col: 'oblivion_illusion_private', id: 'u999' }))), 'negado', 'a particular não');
  assert.equal(await asUser('u999', () => verdict(window.__fake.getDoc({ col: 'oblivion_illusion_private', id: 'u999' }))), 'ok', 'a própria pessoa lê a parte particular');
  assert.equal(await asUser('u777', () => verdict(window.__fake.deleteDoc({ col: 'oblivion_illusion', id: 'u999' }))), 'negado', 'um terceiro não desfaz');
  // Bia: o app falso, com as mensagens; fechar não desfaz; tentar usar desfaz
  await logout();
  await login('u999');
  assert.equal($('#obv-illusion-app').hidden, false, 'Bia abre o app falso');
  assert.deepEqual([$('#obv-fake-name').textContent, $('#obv-fake-gold').textContent], ['Bia Linda', '99.999 gold'], 'com nome e gold falsos');
  const fakeText = $('#obv-illusion-app').textContent;
  for (const needle of [MNAME[MATS[0]], '×7', 'post falso 1', 'post falso 2', 'Caio', 'adorei!', 'Alguém', 'sem remetente']) assert.ok(fakeText.includes(needle), `app falso mostra: ${needle}`);
  assert.ok(!fakeText.includes('arquivo 599') && !fakeText.includes('Ana'), 'sem os posts verdadeiros nem quem montou');
  click($('#obv-fake-close'));
  await sleep(80);
  assert.equal($('#obv-illusion-app').hidden, true, 'fechar o app falso não desfaz a ilusão');
  assert.ok(illDoc('u999') && illPriv('u999'), 'ela continua');
  await logout();   // ela entra de novo: o app falso volta a aparecer
  await login('u999');
  assert.equal($('#obv-illusion-app').hidden, false, 'o app falso volta');
  clearToasts();
  click($('#obv-fake-inv .obv-fake-item'));
  await sleep(500);
  assert.deepEqual([illDoc('u999'), illPriv('u999')], [undefined, undefined], 'tentar usar algo da ilusão a desfaz');
  assert.equal($('#obv-illusion-app').hidden, true, 'o app falso some');
  assert.ok(toasts().some((t) => t.includes('A ilusão se desfez')), 'avisa');
  await sleep(100);
  assert.ok($('#feed-container').textContent.includes('arquivo 599') && !$('#feed-container').textContent.includes('post falso 1'), 'o feed volta ao normal');
  // de novo, agora pelo feed: tocar num post da ilusão também desfaz
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  clearToasts();
  await use(6, { userUid: 'u999', ilName: 'Bia 2', ilGold: 5, ilPosts: 'outro post falso', ilMsgs: '', picks: [] });
  assert.ok(illDoc('u999'), 'segunda ilusão');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc({ col: 'oblivion_illusion', id: 'u999' }, { target: 'u999', targetName: 'Bia', name: 'X', avatarUrl: '', gold: 1, inv: {}, posts: [], createdAt: tms(0) }))), 'negado', 'as regras não deixam criar por cima');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc({ col: 'oblivion_illusion_private', id: 'u999' }, { target: 'u999', targetName: 'Bia', holder: 'u123', messages: [], createdAt: tms(0) }))), 'negado', 'nem trocar a parte particular');
  clearToasts();
  await use(6, { userUid: 'u999', ilName: 'Bia 3', ilGold: 5 });
  assert.ok(toasts().some((t) => t.includes('Já existe uma ilusão em Bia')), 'uma ilusão por pessoa');
  assert.equal(obv().energy, 7, 'e não gasta de novo');
  await logout();
  await login('u999');
  clearToasts();
  click($('#feed-container [data-obv-fake-post="u999"] .post-author-btn'));
  await sleep(500);
  assert.equal(illDoc('u999'), undefined, 'tocar num post da ilusão a desfaz');
  assert.ok(toasts().some((t) => t.includes('A ilusão se desfez')), 'avisa');
  // quem montou desfaz
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  await use(6, { userUid: 'u777', ilName: 'Caio Fake', ilGold: 1, ilPosts: 'post do caio falso', ilMsgs: '', picks: [] });
  assert.ok(illDoc('u777') && illPriv('u777'), 'ilusão em Caio');
  assert.equal(await asUser('u123', () => verdict(window.__fake.setDoc({ col: 'oblivion_illusion_private', id: 'u777' }, { target: 'u777', targetName: 'Caio', holder: 'u123', messages: [], createdAt: tms(0) }))), 'negado', 'as regras não deixam uma segunda ilusão na mesma pessoa');
  await sleep(200);   // o painel se atualiza quando o ouvinte entrega a ilusão
  click($('#obv-panels [data-obv-il-end="u777"]'));
  await sleep(250);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  $('#confirm-ok-btn').click();
  await sleep(450);
  assert.deepEqual([illDoc('u777'), illPriv('u777')], [undefined, undefined], 'desfazer apaga as duas partes');
  assert.ok(toasts().some((t) => t.includes('Ilusão desfeita')), 'avisa');
  assert.ok(!$('#obv-panels').textContent.includes('Ilusão — Caio'), 'painel sem a ilusão');
  // Réplica: 4h e 6h usadas contra quem está protegido são anuladas
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  await use(3, { userUid: 'u999', hour: 10 });
  await logout();
  await login('u999');
  click($('#obv-inbox [data-obv-mark-use]'));
  await sleep(300);
  assert.equal($('#obv-pop-title').textContent, '10h — Réplica (emprestada)', 'Bia abre a Réplica emprestada');
  $('#obv-pop-ok').click();
  await sleep(450);
  assert.deepEqual([replicaDoc('u999').holder, replicaDoc('u999').viaMark], ['u999', true], 'Réplica de Bia');
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  await setObv({ energy: 10, energyAt: clock });
  await tick();
  clearToasts();
  await use(6, { userUid: 'u999', ilName: 'X', ilGold: 1 });
  assert.ok(toasts().some((t) => t.includes('A Réplica anulou a 6h')), 'a 6h é anulada');
  assert.deepEqual([illDoc('u999'), illPriv('u999'), replicaDoc('u999').copy.hour], [undefined, undefined, 6], 'sem ilusão; cópia da 6h guardada');
  clearToasts();
  await use(4, { userUid: 'u999', price: 10, minutes: 5 });
  assert.ok(toasts().some((t) => t.includes('A Réplica anulou a 4h')), 'a 4h é anulada');
  assert.deepEqual([bmDoc('u999'), bmKey('u999'), replicaDoc('u999').copy.hour], [undefined, undefined, 4], 'sem ultimato; cópia da 4h guardada');
  assert.equal(obv().energy, 10, 'nenhum dos dois custou energia');
  click($('#obv-panels [data-obv-mark-end="u999"]'));
  await sleep(250);
  $('#confirm-ok-btn').click();
  await sleep(450);
  assert.deepEqual([markDoc('u999'), replicaDoc('u999')], [undefined, undefined], 'marca desfeita leva a Réplica');
  // ao perder o Relógio: ultimatos dentro do prazo e ilusões somem
  await use(4, { userUid: 'u777', price: 100, minutes: 60 });
  await use(6, { userUid: 'u777', ilName: 'Caio Fake', ilGold: 1 });
  await ev('obvCleanupPowers()');
  await sleep(400);
  assert.deepEqual([bmDoc('u777'), bmKey('u777'), illDoc('u777'), illPriv('u777')], [undefined, undefined, undefined, undefined], 'limpo');
  console.log('✓ 6h Ilusão: nome, foto, gold, baú, posts e mensagens falsos; todos veem, inclusive ela; sem prazo; acaba quando quem montou desfaz ou quando ela tenta usar');

  // deixa tudo como estava para os testes da etapa 1
  for (const id of Object.keys(store.posts)) if (store.posts[id].userId === 'relogio_de_bolso') delete store.posts[id];
  delete store.dms.dm_u555_u999;
  delete store.dm_u555_u999;
  delete store.users.u555;
  await logout();
  await login('u123');
  click(icon());
  await sleep(250);
  ev('loadFeed()');
  await sleep(150);
  await setObv({ energy: 10, energyAt: clock, age: 20 });
  await tick();
  assert.deepEqual([store.oblivion_blackmail, store.oblivion_blackmail_keys, store.oblivion_illusion, store.oblivion_illusion_private], [{}, {}, {}, {}], 'nenhum ultimato ou ilusão sobrou');
  assert.ok(!$('#feed-container').textContent.includes('vazamento'), 'sem vazamento no feed');
  for (const m of ['obv-eyes-modal', 'oblivion-popup', 'confirm-modal', 'user-profile-modal']) $('#' + m).classList.remove('active');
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
  assert.ok(await until(() => !$('#app-oblivion').classList.contains('active')), 'o app fechou');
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

  // =====================================================================
  // 11) ETAPA 6 — 1h (Impostor): a marca temporal
  // =====================================================================
  rulesV65 = true;   // regras v6.5.0 publicadas
  const imp = () => store.oblivion_impostor.current;
  const impKey = () => store.oblivion_impostor_keys.current;
  const logOf = (col, id) => (store['oblivion_impostor_log/current/' + col] || {})[id];
  const logLeft = () => Object.keys(store).filter((k) => k.startsWith('oblivion_impostor_log/')).reduce((n, k) => n + Object.keys(store[k]).length, 0);
  const biaObv = () => store.users.u999.oblivion;
  store.users.u555 = { name: 'Davi', gold: 0, inv: {} };   // a pessoa que vai ser marcada (a etapa 5 apagou a conta de teste)
  store.posts.b1 = { userId: 'u999', authorName: 'Bia', text: 'post secreto da bia', timestamp: tms(-3 * MIN), likes: 0, dislikes: 0 };   // a etapa 3 mudou o autor: aqui volta a ser de Bia
  store.chats_global.g1 = { userId: 'u999', authorName: 'Bia', text: 'enc(oi do global)', timestamp: tms(-4 * MIN) };
  await logout();
  await login('u999');   // Bia é a portadora (recebeu o Relógio na etapa 1)
  click(icon());
  await sleep(250);
  store.users.u999.oblivion = { ...store.users.u999.oblivion, energy: 10, energyAt: clock, age: 20 };
  await reload();
  await tick();
  await ev('oblivionLoadUsers(true)');
  assert.equal($('#obv-panels [data-obv-use="1"]').disabled, false, '1h construída');
  const b1Before = { ...store.posts.b1 };
  const biaGold1 = store.users.u999.gold;

  // ---- abrir a marca ----
  await openHour(1);
  assert.equal($('#obv-pop-title').textContent, '1h — Impostor', 'aviso do Impostor');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 6 de energia'), 'custa 6');
  assert.ok($('#obv-pop-options').textContent.includes('marca temporal'), 'o aviso explica a marca');
  clearToasts();
  $('#obv-pop-ok').click();
  await sleep(200);
  assert.ok(toasts().some((t) => t.includes('Escolha a pessoa')), 'sem pessoa, não usa');
  assert.equal(imp(), undefined, 'nada foi criado');
  change($('#obv-user'), 'u555');
  await sleep(150);
  assert.equal($('#obv-user').value, 'u555', 'Davi escolhido');
  clearToasts();
  $('#obv-pop-ok').click();
  await until(() => toasts().some((t) => t.includes('Marca temporal aberta')) && $('#obv-panels [data-obv-imp-end]'));
  const markId = imp()?.id;
  assert.ok(markId && imp().target === 'u555' && imp().status === 'open' && imp().as === null, 'marca aberta em Davi');
  assert.equal(imp().holder, undefined, 'a marca não diz quem abriu');
  assert.deepEqual(impKey(), { id: markId, holder: 'u999' }, 'a chave fica só com a portadora');
  assert.equal(biaObv().energy, 4, 'custou 6 de energia');
  assert.ok(toasts().some((t) => t.includes('Marca temporal aberta em Davi')), 'avisa');
  assert.ok($('#obv-panels').textContent.includes('Impostor — Davi'), 'painel: a marca ativa');
  assert.equal($('#obv-panels [data-obv-imp-end]').textContent, 'Consumir', 'botão Consumir');

  // ---- 12h bloqueada enquanto a marca está aberta ----
  await openHour(12);
  assert.ok($('#obv-pop-options .obv-pop-warn')?.textContent.includes('A marca temporal está aberta'), 'aviso da 12h');
  clearToasts();
  $('#obv-pop-ok').click();
  await until(() => toasts().some((t) => t.includes('não pode se rejuvenecer')));
  assert.ok(toasts().some((t) => t.includes('não pode se rejuvenecer')), 'rejuvenescer negado');
  assert.equal(biaObv().age, 20, 'idade não muda');
  $('#oblivion-popup .close-modal').click();
  await sleep(80);

  // ---- uma marca por vez ----
  store.users.u999.oblivion = { ...store.users.u999.oblivion, energy: 10, energyAt: clock };
  await reload();
  await tick();
  await openHour(1);
  change($('#obv-user'), 'u777');
  await sleep(150);
  assert.equal($('#obv-user').value, 'u777', 'Caio escolhido');
  clearToasts();
  $('#obv-pop-ok').click();
  await until(() => toasts().some((t) => t.includes('Já existe uma marca temporal aberta')));
  assert.ok(toasts().some((t) => t.includes('Já existe uma marca temporal aberta')), 'segunda marca não abre');
  assert.equal(imp().target, 'u555', 'a marca continua em Davi');
  assert.equal(biaObv().energy, 10, 'e não gasta energia');
  $('#oblivion-popup .close-modal').click();
  await sleep(80);
  // a energia como ficou depois de abrir a marca (custo 6): é ela que não pode voltar
  store.users.u999.oblivion = { ...store.users.u999.oblivion, energy: 4, energyAt: clock };
  await reload();
  await tick();
  console.log('✓ 1h: a portadora abre a marca (custo 6); uma por vez; a 12h fica bloqueada');

  // ---- quem abriu a marca também escolhe de quem se passar (a escolha fica na conta dela; a marca não muda) ----
  await until(() => $('#obv-imp-as-holder') && [...$('#obv-imp-as-holder').options].some((o) => o.value === 'u777'));
  assert.ok($('#obv-inbox').textContent.includes('Sua marca temporal'), 'a portadora vê a própria marca na tela inicial');
  assert.ok($('#obv-inbox [data-obv-imp-end]'), 'com um atalho para consumir');
  assert.equal($('#obv-mark-chip').hidden, false, 'selo da marca no topo (portadora)');
  assert.ok($('#obv-mark-chip-text').textContent.includes('Sua marca temporal'), 'o selo diz que a marca é dela');
  assert.equal($('#obv-imp-as-holder').value, '', 'começa com o nome de verdade');
  change($('#obv-imp-as-holder'), 'u777');
  await until(() => biaObv().asHolder?.uid === 'u777');
  assert.deepEqual(biaObv().asHolder, { markId, uid: 'u777', name: 'Caio', avatarUrl: '' }, 'a portadora escolhe se passar por Caio');
  assert.equal(imp().as, null, 'a escolha da portadora não mexe na marca: a pessoa marcada continua com o nome de verdade');
  $('#post-text').value = 'post da portadora impostora';
  click($('#post-btn'));
  await until(() => Object.values(store.posts).some((p) => p.text === 'post da portadora impostora'));
  const holderPost = Object.entries(store.posts).find(([, p]) => p.text === 'post da portadora impostora');
  assert.ok(holderPost && holderPost[1].userId === 'u999' && holderPost[1].authorName === 'Caio', 'o post da portadora sai com o nome de Caio');
  assert.equal(logOf('posts', holderPost[0]).before, null, 'diário: o post da portadora não existia');
  console.log('✓ 1h: quem abriu a marca também se passa por outra; a escolha fica na conta dela e a marca não muda');

  // ---- a pessoa marcada: escolhe de quem se passar ----
  await logout();
  await login('u555');
  await until(() => $('#obv-imp-as') && [...$('#obv-imp-as').options].some((o) => o.value === 'u777'));
  assert.ok($('#obv-inbox').textContent.includes('Marca temporal'), 'Davi vê a marca');
  assert.equal($('#obv-imp-as-holder'), null, 'a pessoa marcada não vê o seletor da portadora');
  assert.equal($('#obv-mark-chip').hidden, false, 'selo da marca no topo (pessoa marcada)');
  assert.ok($('#obv-mark-chip-text').textContent.includes('em você'), 'o selo diz que a marca está nela');
  const asSel = $('#obv-imp-as');
  assert.ok(asSel && [...asSel.options].some((o) => o.value === 'u777'), 'com a lista de pessoas');
  change(asSel, 'u777');
  await until(() => imp()?.as?.uid === 'u777');
  assert.deepEqual(imp().as, { uid: 'u777', name: 'Caio', avatarUrl: '' }, 'Davi se passa por Caio');
  $('#post-text').value = 'post do impostor';
  click($('#post-btn'));
  await until(() => Object.values(store.posts).some((p) => p.text === 'post do impostor'));
  const fakePost = Object.entries(store.posts).find(([, p]) => p.text === 'post do impostor');
  assert.ok(fakePost && fakePost[1].userId === 'u555' && fakePost[1].authorName === 'Caio', 'o post sai com o nome de Caio');
  await ev("sendChatMessageText('oi do impostor')");
  await until(() => Object.values(store.chats_global).some((m) => m.text === 'enc(oi do impostor)'));
  const fakeMsg = Object.entries(store.chats_global).find(([, m]) => m.text === 'enc(oi do impostor)');
  // conversa privada entre duas pessoas: a sala fica marcada no diário
  await ev("obvAddDoc({ col: 'dm_u555_u777' }, { userId: 'u555', authorName: 'Caio', text: 'enc(dm do impostor)', timestamp: { toMillis: () => Date.now() } })");
  await until(() => Object.values(store.dm_u555_u777 || {}).some((m) => m.text === 'enc(dm do impostor)'));
  const fakeDm = Object.entries(store.dm_u555_u777).find(([, m]) => m.text === 'enc(dm do impostor)');
  assert.equal(fakeDm[1].authorName, 'Caio', 'na conversa privada, com o nome de Caio');
  assert.ok(store['oblivion_impostor_log/current/dm']?.dm_u555_u777, 'a sala ficou marcada no diário');
  assert.ok(store['oblivion_impostor_log/current/dm/dm_u555_u777/messages']?.[fakeDm[0]], 'e a mensagem anotada');
  await ev("openComments('b1', 'u999')");
  await sleep(200);
  $('#new-comment').value = 'comentário do impostor';
  click($('#submit-comment-btn'));
  await until(() => Object.values(store['posts/b1/comments'] || {}).some((c) => c.text === 'comentário do impostor'));
  const fakeComment = Object.values(store['posts/b1/comments']).find((c) => c.text === 'comentário do impostor');
  assert.ok(fakeComment && fakeComment.userId === 'u555' && fakeComment.authorName === 'Caio', 'o comentário sai com o nome de Caio');
  $('#comments-modal .close-modal')?.click();
  await sleep(80);
  assert.ok(fakeMsg && fakeMsg[1].userId === 'u555' && fakeMsg[1].authorName === 'Caio', 'a mensagem sai com o nome de Caio');
  assert.equal(logOf('posts', fakePost[0]).before, null, 'diário: o post não existia');
  assert.equal(logOf('chats_global', fakeMsg[0]).before, null, 'diário: a mensagem não existia');
  // o que já existia: o diário guarda o estado anterior
  const u555Before = { ...store.users.u555 };
  await ev("obvSetDoc({ col: 'users', id: 'u555' }, { gold: 777 }, { merge: true })");
  await sleep(200);
  assert.deepEqual(logOf('users', 'u555').before, u555Before, 'diário: a conta de Davi como estava');
  assert.equal(store.users.u555.gold, 777, 'e a mudança entrou');
  await ev("obvAddDoc({ col: 'users/u555/ledger' }, { type: 'teste', label: 'durante a marca', delta: 5, at: 1 })");
  await sleep(200);
  assert.equal(Object.keys(store['users/u555/ledger'] || {}).length, 1, 'extrato: uma entrada nova');
  // conta nova criada durante a marca: não é apagada
  const freshId = 'u' + (++window.__seq) + 'novo';
  await asUser(freshId, () => ev("obvSetDoc({ col: 'users', id: '" + freshId + "' }, { name: 'Novato', gold: 0, inv: {} })"));
  await sleep(200);
  assert.equal(logOf('users', freshId).before, null, 'diário: a conta nova não existia');
  // terceiro: curte um post que já existia
  await asUser('u777', () => ev("obvUpdateDoc({ col: 'posts', id: 'b1' }, { likes: 1 })"));
  await sleep(200);
  assert.deepEqual(logOf('posts', 'b1').before, b1Before, 'diário: o post como estava');
  assert.equal(store.posts.b1.likes, 1, 'a curtida entrou');
  console.log('✓ 1h: a pessoa marcada se passa por outra; o app inteiro anota o estado anterior do que muda');

  // ---- a portadora muda coisas e consome a marca ----
  await logout();
  await login('u999');
  click(icon());
  await sleep(250);
  await ev("obvSetDoc({ col: 'users', id: 'u999' }, { gold: 42, campoNovo: 'x' }, { merge: true })");
  await sleep(200);
  const warns = [];   // o post já estava anotado (por outra conta, antes de trocar de sessão): não pode dar "mudança não anotada"
  const origWarn = window.console.warn;
  window.console.warn = (...a) => { warns.push(a.map(String).join(' ')); origWarn.apply(window.console, a); };
  await ev("obvDeleteDoc({ col: 'posts', id: 'b1' })");
  await sleep(200);
  window.console.warn = origWarn;
  assert.ok(!warns.some((w) => w.includes('mudança não anotada')), 'o que já estava anotado não gera aviso: ' + warns.join(' ; '));
  assert.equal(store.posts.b1, undefined, 'a portadora apagou o post');
  assert.ok(logOf('users', 'u999'), 'a conta dela também está no diário');
  clearToasts();
  click($('#obv-panels [data-obv-imp-end]'));
  await sleep(200);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  assert.ok($('#confirm-message').textContent.includes('volta ao que era'), 'explica o que vai acontecer');
  ev('window.__eco().gold = 424242');   // o app ficou com um valor antigo na memória
  $('#confirm-ok-btn').click();
  await until(() => imp() === undefined && impKey() === undefined && logLeft() === 0, 10000);
  assert.equal(imp(), undefined, 'a marca sumiu');
  assert.equal(impKey(), undefined, 'a chave sumiu');
  assert.equal(logLeft(), 0, 'o diário foi apagado');
  assert.equal(Object.values(store.posts).find((p) => p.text === 'post do impostor'), undefined, 'o post do impostor sumiu');
  assert.equal(Object.values(store.chats_global).find((m) => m.text === 'enc(oi do impostor)'), undefined, 'a mensagem do impostor sumiu');
  assert.equal(store.dm_u555_u777?.[fakeDm[0]], undefined, 'a mensagem privada do impostor sumiu');
  assert.equal(store['oblivion_impostor_log/current/dm']?.dm_u555_u777, undefined, 'e o marcador da sala foi apagado');
  assert.deepEqual(store.posts.b1, b1Before, 'o post apagado voltou ao que era (sem a curtida)');
  assert.equal(store.users.u555.gold, u555Before.gold, 'o gold de Davi voltou');
  assert.equal(Object.keys(store['users/u555/ledger'] || {}).length, 0, 'o extrato de Davi voltou');
  assert.ok(store.users[freshId], 'a conta nova não foi apagada');
  assert.equal(store.users.u999.gold, biaGold1, 'o gold da portadora voltou');
  assert.equal(store.users.u999.campoNovo, undefined, 'o que foi acrescentado na conta da portadora durante a marca saiu');
  assert.equal(biaObv().energy, 4, 'a energia do Relógio não voltou');
  assert.equal(Object.values(store.posts).find((p) => p.text === 'post da portadora impostora'), undefined, 'o post da portadora impostora sumiu');
  assert.equal(Object.values(store['posts/b1/comments'] || {}).find((c) => c.text === 'comentário do impostor'), undefined, 'o comentário do impostor sumiu');
  await until(() => ev('window.__eco().gold') === store.users.u999.gold, 5000);
  assert.equal(ev('window.__eco().gold'), store.users.u999.gold, 'o app releu a conta: o que estava na memória também voltou');
  assert.ok(toasts().some((t) => t.includes('A marca foi consumida') && /Voltaram \d+ documentos? ao que eram/.test(t)), 'avisa quantos documentos voltaram');
  assert.equal($('#obv-panels [data-obv-imp-end]'), null, 'painel: sem marca ativa');
  assert.equal($('#obv-mark-chip').hidden, true, 'o selo da marca sumiu');
  assert.equal(biaObv().asHolder, null, 'a escolha da portadora era só da marca');
  console.log('✓ 1h: consumir devolve o app ao momento da abertura (menos o Relógio e as contas novas)');

  // ---- as regras v6.5.0 em miniatura ----
  const P = (col, id) => ({ col, id });
  const keyRef = P('oblivion_impostor_keys', 'current');
  const markRef = P('oblivion_impostor', 'current');
  const entryRef = (col, id) => P('oblivion_impostor_log/current/' + col, id);
  const newMark = (id, target) => ({ id, target, targetName: 'Davi', openedAt: clock, status: 'open', as: null });
  const fake = window.__fake;
  const u555 = () => ({ ...store.users.u555 });
  const u999 = () => ({ ...store.users.u999 });
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('users', 'u555'), { before: u555(), at: 1, markId: 'm1' }))), 'negado', 'sem marca aberta, o diário não aceita anotação');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(keyRef, { id: 'm1', holder: 'u777' }))), 'negado', 'terceiro não cria a chave');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(keyRef, { id: 'm1', holder: 'u777' }))), 'negado', 'a portadora não cria a chave em nome de outro');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(keyRef, { id: 'M1', holder: 'u999' }))), 'negado', 'id fora do formato');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(markRef, newMark('m1', 'u555')))), 'negado', 'marca sem chave não abre');
  await asUser('u999', () => fake.setDoc(keyRef, { id: 'm1', holder: 'u999' }));
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(markRef, newMark('m2', 'u555')))), 'negado', 'a marca tem de ser a da chave');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(markRef, newMark('m1', 'u999')))), 'negado', 'marca em si mesmo não abre');
  await asUser('u999', () => fake.setDoc(markRef, newMark('m1', 'u555')));
  await sleep(60);   // o app (aberto) recebe a marca: é ela que some depois
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(keyRef, { id: 'm2', holder: 'u999' }))), 'negado', 'segunda marca não abre');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(markRef, newMark('m2', 'u555')))), 'negado', 'terceiro não abre marca');
  assert.equal(await asUser('u777', () => verdict(fake.getDoc(markRef))), 'ok', 'todos leem que a marca existe');
  assert.equal(await asUser('u555', () => verdict(fake.getDoc(keyRef))), 'negado', 'a pessoa marcada não lê a chave');
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(markRef, { as: { uid: 'u777', name: 'Caio', avatarUrl: '' } }))), 'ok', 'a pessoa marcada escolhe de quem se passar');
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(markRef, { status: 'closing', closingAt: clock + 60000 }))), 'negado', 'ela não consome a marca');
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(markRef, { target: 'u777' }))), 'negado', 'nem muda o alvo');
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(markRef, { as: { uid: 'u777', name: 'Caio', avatarUrl: '', extra: 1 } }))), 'negado', 'nem inventa campos');
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(markRef, { as: null }))), 'negado', 'terceiro não mexe na marca');
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(markRef, { as: null }))), 'negado', 'a portadora também não troca a personificação');
  // o diário só guarda o estado real do documento
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('users', 'u555'), { before: u555(), at: 1, markId: 'm1' }))), 'ok', 'anotação com o estado real');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('users', 'u555'), { before: u555(), at: 2, markId: 'm1' }))), 'negado', 'anotação não se reescreve');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('loans', 'l8'), { before: null, at: 1 }))), 'negado', 'anotação sem marca não entra');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('loans', 'l9'), { before: null, at: 1, markId: 'm2' }))), 'negado', 'anotação de outra marca não entra');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('users', 'u555'), { before: { ...u555(), gold: 999999 }, at: 3, markId: 'm1' }))), 'negado', 'estado inventado não entra');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('users', 'u999'), { before: u999(), at: 1, markId: 'm1' }))), 'ok', 'anotar o estado real de outro documento é inofensivo');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('users', 'u999'), { before: { ...u999(), gold: 999999 }, at: 2, markId: 'm1' }))), 'negado', 'estado inventado de outro documento não entra');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('posts', 'b1'), { before: null, at: 1, markId: 'm1' }))), 'negado', 'documento que existe não é anotado como novo');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('posts', 'b1'), { before: { ...store.posts.b1 }, at: 1, markId: 'm1' }))), 'ok', 'anotação do post como está');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('posts', 'naoexiste'), { before: null, at: 1, markId: 'm1' }))), 'ok', 'documento que não existe é anotado como novo');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('oblivion_weapons', W), { before: { ...store.oblivion_weapons[W] }, at: 1, markId: 'm1' }))), 'negado', 'o registro do Relógio fica fora do diário');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('oblivion_impostor', 'current'), { before: { ...imp() }, at: 1, markId: 'm1' }))), 'negado', 'a própria marca fica fora do diário');
  assert.equal(await asUser('u555', () => verdict(fake.getDoc(entryRef('users', 'u555')))), 'negado', 'só a portadora lê o diário');
  assert.equal(await asUser('u999', () => verdict(fake.getDoc(entryRef('users', 'u555')))), 'ok', 'a portadora lê o diário');
  assert.equal(await asUser('u555', () => verdict(fake.deleteDoc(entryRef('users', 'u555')))), 'negado', 'ninguém apaga anotação alheia');
  // conversas entre outras pessoas: marcador da sala + anotação em current/dm/{sala}/messages/{id}
  const dmRoom = 'dm_u123_u999';
  const dmEntry = (room, id) => P('oblivion_impostor_log/current/dm/' + room + '/messages', id);
  await asUser('u999', () => fake.setDoc(P(dmRoom, 'impX1'), { userId: 'u999', authorName: 'Bia', text: 'enc(x1)', timestamp: tms(0) }));
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(P('oblivion_impostor_log/current/dm', 'dm_ruim!'), { before: null, at: 1, markId: 'm1' }))), 'negado', 'marcador só de sala de conversa');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(P('oblivion_impostor_log/current/dm', dmRoom), { before: null, at: 1, markId: 'm1' }))), 'ok', 'marcador da sala');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(P('oblivion_impostor_log/current/dm', dmRoom), { before: null, at: 2, markId: 'm1' }))), 'negado', 'marcador não se reescreve');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(dmEntry(dmRoom, 'impX1'), { before: { ...store[dmRoom].impX1 }, at: 1, markId: 'm1' }))), 'ok', 'anotação da conversa');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(dmEntry(dmRoom, 'impX1'), { before: null, at: 1, markId: 'm1' }))), 'negado', 'conversa que existe não é anotada como nova');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(dmEntry(dmRoom, 'impX1'), { before: { ...store[dmRoom].impX1 }, at: 1, markId: 'm2' }))), 'negado', 'anotação de outra marca não entra na conversa');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(dmEntry(dmRoom, 'impX2'), { before: null, at: 1, markId: 'm1' }))), 'ok', 'mensagem nova anotada');
  await asUser('u999', () => fake.setDoc(P(dmRoom, 'impX2'), { userId: 'u999', authorName: 'Bia', text: 'enc(x2)', timestamp: tms(0) }));
  // o app anota antes de escrever: o documento ainda não existe
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(entryRef('posts', 'novo2'), { before: null, at: 3, markId: 'm1' }))), 'ok', 'post novo anotado');
  await asUser('u777', () => fake.setDoc(P('posts', 'novo2'), { userId: 'u777', authorName: 'Caio', text: 'do caio', timestamp: tms(0), likes: 0, dislikes: 0 }));
  // com a marca aberta, devolver documento não é permitido
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('posts', 'b1'), { ...store.posts.b1, text: 'reescrito' }))), 'negado', 'marca aberta: não se reescreve post');
  assert.equal(await asUser('u999', () => verdict(fake.deleteDoc(P('posts', 'novo2')))), 'negado', 'marca aberta: não se apaga o que foi criado');
  // consumir: só a portadora
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(markRef, { status: 'closing', closingAt: clock + 60000 }))), 'negado', 'a pessoa marcada não consome');
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(markRef, { status: 'closing', closingAt: clock + 60000 }))), 'negado', 'terceiro não consome');
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(markRef, { status: 'closing', closingAt: clock + 60000, target: 'u777' }))), 'negado', 'consumir não muda o alvo');
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(markRef, { status: 'closing', closingAt: clock + 0.5 }))), 'negado', 'o início da volta tem de ser um instante inteiro');
  ev('window.__obvUI().impostorRetryAt = 1e15');   // (segura a retomada automática do app: estas linhas testam as regras, não o app)
  await asUser('u999', () => fake.updateDoc(markRef, { status: 'closing', closingAt: clock + 40 * 60 * 1000 }));   // v6.8.0: a volta não tem prazo
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(markRef, { status: 'closing', closingAt: clock + 60000 }))), 'negado', 'a marca não é consumida duas vezes');
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(markRef, { status: 'open' }))), 'negado', 'a marca não reabre');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(entryRef('users', 'u777'), { before: { ...store.users.u777 }, at: 9, markId: 'm1' }))), 'negado', 'com a marca sendo consumida, ninguém anota mais');
  // devolvendo: só ao estado anotado
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('posts', 'b1'), { ...store.posts.b1, text: 'reescrito' }))), 'negado', 'não se reescreve um post');
  assert.equal(await asUser('u999', () => verdict(fake.deleteDoc(P('users', 'u555')))), 'negado', 'não se apaga o que existia antes da marca');
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(P('posts', 'b1'), { ...store.posts.b1 }))), 'negado', 'terceiro não devolve nada');
  assert.equal(await asUser('u555', () => verdict(fake.deleteDoc(P('posts', 'novo2')))), 'negado', 'terceiro não apaga o que foi criado');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('users', 'u555'), { ...u555(), name: 'X' }))), 'negado', 'não se muda a conta alheia');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('users', 'u555'), u555()))), 'negado', 'terceiro não devolve a conta alheia');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('chats_global', 'g1'), { ...store.chats_global.g1, text: 'enc(x)' }))), 'negado', 'documento fora do diário não muda');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('posts', 'b1'), { ...store.posts.b1 }))), 'ok', 'devolve o post ao que era');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('users', 'u555'), u555()))), 'ok', 'devolve a conta ao que era');
  assert.equal(await asUser('u999', () => verdict(fake.deleteDoc(P('posts', 'novo2')))), 'ok', 'apaga o que foi criado durante a marca');
  assert.equal(store.posts.novo2, undefined, 'e o post novo sumiu');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P(dmRoom, 'impX1'), { ...store[dmRoom].impX1 }))), 'ok', 'devolve a conversa ao que era');
  assert.equal(await asUser('u999', () => verdict(fake.deleteDoc(P(dmRoom, 'impX2')))), 'ok', 'apaga a mensagem criada durante a marca');
  if (!store.chats_global.g1) store.chats_global.g1 = { userId: 'u999', authorName: 'Bia', text: 'enc(oi do global)', timestamp: tms(-4 * MIN) };
  store['oblivion_impostor_log/current/chats_global'].g1 = { before: { ...store.chats_global.g1 }, at: 1, markId: 'm0' };   // anotação que sobrou de outra marca
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('chats_global', 'g1'), { ...store.chats_global.g1 }))), 'negado', 'anotação de outra marca não devolve nada');
  // v6.8.0: a volta não tem prazo — muito depois de começar, a portadora ainda devolve e apaga
  store.oblivion_impostor.current.closingAt = clock - 86400000;
  const postAgain = () => asUser('u777', () => fake.setDoc(P('posts', 'novo2'), { userId: 'u777', authorName: 'Caio', text: 'do caio', timestamp: tms(0), likes: 0, dislikes: 0 }));
  await postAgain();
  assert.equal(await asUser('u999', () => verdict(fake.deleteDoc(P('posts', 'novo2')))), 'ok', 'sem prazo: a portadora ainda apaga o que foi criado na marca');
  assert.equal(store.posts.novo2, undefined, 'e o post sumiu');
  await postAgain();
  assert.equal(await asUser('u123', () => verdict(fake.deleteDoc(P('posts', 'novo2')))), 'negado', 'terceiro não apaga');
  assert.ok(store.posts.novo2, 'e o post continua lá');
  assert.equal(await asUser('u999', () => verdict(fake.deleteDoc(P('posts', 'novo2')))), 'ok', 'a portadora apaga');
  assert.equal(store.posts.novo2, undefined, 'e o post novo sumiu');
  // a marca some para quem está com o app aberto: o app relê a conta (o portador pode ter devolvido o que ele tinha em memória)
  ev('window.__eco().gold = 424242');
  // limpeza na ordem do app: diário, marca, chave (o diário só é apagado por quem ainda tem a chave)
  assert.equal(await asUser('u555', () => verdict(fake.deleteDoc(entryRef('users', 'u555')))), 'negado', 'a pessoa marcada não apaga o diário');
  for (const c of Object.keys(store).filter((k) => k.startsWith('oblivion_impostor_log/'))) for (const id of Object.keys(store[c])) await asUser('u999', () => fake.deleteDoc(P(c, id)));
  assert.equal(logLeft(), 0, 'diário limpo');
  await asUser('u999', () => fake.deleteDoc(markRef));
  assert.equal(imp(), undefined, 'a portadora fecha a marca');
  await asUser('u999', () => fake.deleteDoc(keyRef));
  assert.equal(impKey(), undefined, 'a chave sumiu');
  ev('window.__obvUI().impostorRetryAt = 0');
  await until(() => ev('window.__eco().gold') === store.users.u999.gold, 5000);
  assert.equal(ev('window.__eco().gold'), store.users.u999.gold, 'sem a marca, o app relê a conta');
  console.log('✓ regras v6.5.0: o diário só guarda estados reais; só a portadora devolve, e só ao que foi anotado');

  // ---- marca aberta e consumida sem nada mudar: o aviso diz que não havia o que voltar ----
  await logout();
  await login('u999');
  click(icon());
  await sleep(250);
  await ev('oblivionLoadUsers(true)');
  const biaGold2 = store.users.u999.gold;
  store.users.u999.oblivion = { ...store.users.u999.oblivion, energy: 10, energyAt: clock };
  await reload();
  await tick();
  await openHour(1);
  change($('#obv-user'), 'u555');
  await sleep(150);
  clearToasts();
  $('#obv-pop-ok').click();
  await until(() => imp()?.target === 'u555' && $('#obv-inbox [data-obv-imp-end]'));
  assert.equal($('#obv-mark-chip').hidden, false, 'selo da marca no topo');
  click($('#obv-inbox [data-obv-imp-end]'));   // o atalho do cartão da tela inicial
  await sleep(200);
  assert.ok($('#confirm-modal').classList.contains('active'), 'o atalho pede confirmação');
  $('#confirm-ok-btn').click();
  await until(() => imp() === undefined && impKey() === undefined && logLeft() === 0, 10000);
  assert.ok(toasts().some((t) => t.includes('Nada tinha mudado')), 'avisa que não havia o que voltar');
  assert.equal(store.users.u999.gold, biaGold2, 'a conta da portadora ficou como está');
  assert.equal($('#obv-mark-chip').hidden, true, 'o selo sumiu');
  console.log('✓ 1h: marca consumida sem nada mudar — o aviso diz que não havia o que voltar');

  // ---- a volta que ficou pela metade continua sozinha (v11.2): sem prazo, e o app de quem abriu a marca termina ----
  const openMarkOn = async (target) => {
    await logout();
    await login('u999');
    click(icon());
    await sleep(250);
    await ev('oblivionLoadUsers(true)');
    store.users.u999.oblivion = { ...store.users.u999.oblivion, energy: 10, energyAt: clock };
    await reload();
    await tick();
    await openHour(1);
    change($('#obv-user'), target);
    await sleep(150);
    $('#obv-pop-ok').click();
    await until(() => imp()?.target === target && $('#obv-panels [data-obv-imp-end]'));
    return imp().id;
  };
  // A) o app ficou aberto: o intervalo da caixa de entrada (30 s) retoma a volta
  await openMarkOn('u555');
  const goldDavi11 = store.users.u555.gold;
  const goldAna11 = store.users.u123.gold;
  await ev("obvSetDoc({ col: 'users', id: 'u555' }, { gold: 777 }, { merge: true })");   // feito antes de consumir
  await sleep(200);
  assert.ok(logOf('users', 'u555'), 'anotado no diário');
  ev('window.__obvUI().impostorRetryAt = 1e15');   // o app "dormiu" no meio da volta
  await asUser('u999', () => fake.updateDoc(markRef, { status: 'closing', closingAt: clock - 86400000 }));   // v6.8.0: sem prazo
  await sleep(300);
  assert.equal(imp().status, 'closing', 'a marca ficou voltando, sem prazo');
  assert.equal(store.users.u555.gold, 777, 'e a volta ainda não terminou');
  await ev("obvSetDoc({ col: 'users', id: 'u123' }, { gold: 55 }, { merge: true })");   // durante a volta
  await sleep(200);
  assert.equal(logOf('users', 'u123'), undefined, 'o que muda durante a volta não entra no diário');
  ev('window.__obvUI().impostorRetryAt = 0');
  const timer = window.__intervals.find((i) => i.id === ev('window.__obvUI().inboxTimer'));
  assert.ok(timer, 'o intervalo da caixa de entrada está rodando');
  timer.fn();
  await until(() => imp() === undefined && impKey() === undefined && logLeft() === 0, 10000);
  assert.equal(store.users.u555.gold, goldDavi11, 'a volta terminou sozinha: a conta de Davi voltou ao que era');
  assert.equal(store.users.u123.gold, 55, 'o que foi feito durante a volta ficou como está');
  await ev(`obvSetDoc({ col: 'users', id: 'u123' }, { gold: ${goldAna11} }, { merge: true })`);   // (arruma a conta para o resto do probe)
  console.log('✓ 1h: a volta não tem prazo, termina sozinha (intervalo da caixa de entrada) e o que é feito durante ela fica');
  // B) o app foi fechado e reaberto: os watchers da marca e da chave retomam a volta
  await openMarkOn('u555');
  await ev("obvSetDoc({ col: 'users', id: 'u555' }, { gold: 888 }, { merge: true })");
  await sleep(200);
  assert.ok(logOf('users', 'u555'), 'anotado no diário');
  ev('window.__obvUI().impostorRetryAt = 1e15');
  await asUser('u999', () => fake.updateDoc(markRef, { status: 'closing', closingAt: clock - 3600000 }));
  await sleep(300);
  assert.equal(imp().status, 'closing', 'a marca ficou voltando de novo');
  ev('window.__obvUI().impostorRetryAt = 0');
  await logout();
  await login('u999');   // o app reabre
  await until(() => imp() === undefined && impKey() === undefined && logLeft() === 0, 10000);
  assert.equal(store.users.u555.gold, goldDavi11, 'quem abriu a marca terminou a volta sozinho ao abrir o app');
  console.log('✓ 1h: quem abriu a marca termina a volta sozinho ao abrir o app');

  // ---- sem o Relógio, a marca é cancelada (o que mudou fica) ----
  await logout();
  await login('u999');
  click(icon());
  await sleep(250);
  await ev('oblivionLoadUsers(true)');
  store.users.u999.oblivion = { ...store.users.u999.oblivion, energy: 10, energyAt: clock };
  await reload();
  await tick();
  await openHour(1);
  change($('#obv-user'), 'u555');
  await sleep(150);
  $('#obv-pop-ok').click();
  await until(() => imp()?.target === 'u555' && $('#obv-panels [data-obv-imp-end]'));
  assert.equal(imp()?.target, 'u555', 'marca aberta de novo');
  await ev("obvSetDoc({ col: 'users', id: 'u555' }, { gold: 321 }, { merge: true })");
  await sleep(200);
  assert.ok(logOf('users', 'u555'), 'anotado no diário');
  click($('#obv-gift-btn'));
  await sleep(200);
  $('#obv-gift-user').value = 'u777';
  click($('#obv-gift-go'));
  await sleep(150);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação da entrega');
  $('#confirm-ok-btn').click();
  await until(() => reg().holder === 'u777' && imp() === undefined && impKey() === undefined && logLeft() === 0, 10000);
  assert.deepEqual([reg().holder, reg().holderName], ['u777', 'Caio'], 'o Relógio foi para Caio');
  assert.equal(imp(), undefined, 'a marca foi cancelada');
  assert.equal(impKey(), undefined, 'a chave sumiu');
  assert.equal(logLeft(), 0, 'o diário foi apagado');
  assert.equal(store.users.u555.gold, 321, 'o que mudou durante a marca fica');
  console.log('✓ 1h: sem o Relógio, a marca é cancelada e o que mudou fica');

  // =====================================================================
  // 12) 5h × 4h — o prazo do ultimato congela durante a Pausa (v6.5.1)
  // =====================================================================
  await logout();
  await login('u777');
  click(icon());
  await sleep(250);
  await ev('oblivionLoadUsers(true)');
  const giveEnergy = async () => { store.users.u777.oblivion = { ...store.users.u777.oblivion, energy: 10, energyAt: clock, age: 20 }; await reload(); await tick(); };
  await giveEnergy();
  assert.equal(reg().holder, 'u777', 'Caio está com o Relógio');
  const bmBia = () => store.oblivion_blackmail.u999;
  const leakCount = () => Object.values(store.posts).filter((p) => p.userId === 'relogio_de_bolso').length;
  clearToasts();
  await use(4, { userUid: 'u999', price: 300, minutes: 10 });
  assert.ok(toasts().some((t) => t.includes('Ultimato enviado a Bia: 300 gold')), 'Caio manda um ultimato de 10 min');
  const due0 = bmBia().untilMs;
  assert.ok(Math.abs(due0 - (clock + 10 * MIN)) < 5000, 'prazo de 10 min');
  // regras: só quem mandou empurra o prazo, uma vez por pausa, no máximo o que a pausa durou
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 5 * MIN, pauseAt: clock }))), 'negado', 'sem pausa, ninguém mexe no prazo');
  await asUser('u777', () => fake.setDoc(P('oblivion_pause', 'current'), { holder: 'u777', holderName: 'Caio', startedAt: clock, untilMs: clock + 5 * MIN }));
  const pz0 = store.oblivion_pause.current;
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 5 * MIN, pauseAt: pz0.startedAt }))), 'negado', 'um estranho não empurra o prazo');
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 5 * MIN, pauseAt: pz0.startedAt }))), 'negado', 'a pessoa não empurra o próprio prazo');
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 6 * MIN, pauseAt: pz0.startedAt }))), 'negado', 'mais do que a pausa durou: negado');
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 5 * MIN, pauseAt: pz0.startedAt + 1 }))), 'negado', 'pausa que não existe: negado');
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 5 * MIN, pauseAt: pz0.startedAt, status: 'paid' }))), 'negado', 'não muda mais nada');
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 5 * MIN, pauseAt: pz0.startedAt }))), 'ok', 'quem mandou empurra o prazo pela pausa');
  assert.equal(bmBia().pauseAt, pz0.startedAt, 'e a pausa fica marcada no ultimato');
  assert.equal(await asUser('u777', () => verdict(fake.updateDoc(P('oblivion_blackmail', 'u999'), { untilMs: due0 + 10 * MIN, pauseAt: pz0.startedAt }))), 'negado', 'uma vez por pausa');
  assert.equal(bmBia().untilMs, due0 + 5 * MIN, 'o prazo ficou como estava depois da única mudança');
  await asUser('u777', () => fake.deleteDoc(P('oblivion_pause', 'current')));
  await asUser('u777', () => fake.deleteDoc(P('oblivion_blackmail', 'u999')));
  await asUser('u777', () => fake.deleteDoc(P('oblivion_blackmail_keys', 'u999')));
  await sleep(200);
  assert.equal(bmBia(), undefined, 'limpo para o teste do app');
  // ---- pelo app: Caio pausa e o prazo de Bia congela ----
  await giveEnergy();
  clearToasts();
  await use(4, { userUid: 'u999', price: 300, minutes: 10 });
  const due1 = bmBia().untilMs;
  await sleep(200);
  await use(5);
  assert.ok(toasts().some((t) => t.includes('Pausa: por 5 min')), 'Caio pausa');
  assert.equal(store.users.u777.oblivion.energy, 1, 'custou 3 (ultimato) + 6 (pausa)');
  const pz1 = store.oblivion_pause.current;
  assert.deepEqual([pz1.holder, pz1.untilMs - pz1.startedAt], ['u777', 5 * MIN], 'pausa de 5 min');
  clock += 6000;   // a varredura roda de 5 em 5 s
  await tick();
  await until(() => bmBia().pauseAt === pz1.startedAt, 5000);
  assert.equal(bmBia().untilMs, due1 + 5 * MIN, 'o prazo andou os 5 min da pausa');
  clock += 6000;
  await tick();
  await sleep(300);
  assert.equal(bmBia().untilMs, due1 + 5 * MIN, 'e só uma vez');
  // Bia: congelada, não paga; quando a pausa acaba, o prazo que sobrou é dela
  await logout();
  await login('u999');
  assert.equal($('#obv-freeze').hidden, false, 'Bia vê a tela congelada');
  const biaGoldP = store.users.u999.gold;
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(P('users', 'u999'), { gold: 0 }))), 'negado', 'congelada, Bia não mexe no próprio gold');
  assert.equal(bmBia().status, 'open', 'o ultimato continua aberto');
  assert.equal(store.users.u999.gold, biaGoldP, 'e o gold não sai');
  clock += 5 * MIN;
  await ev('obvPauseTickOnce()');
  await sleep(300);
  assert.equal($('#obv-freeze').hidden, true, 'acabou a pausa: a tela de Bia volta');
  clearToasts();
  await ev('obvBlackmailPay()');
  await until(() => bmBia()?.status === 'paid', 5000);
  assert.equal(store.users.u999.gold, biaGoldP - 300, 'agora Bia paga, dentro do prazo congelado');
  // ---- quem mandou estava com o app fechado: a pausa que ele não viu congela o prazo do mesmo jeito ----
  await logout();
  await login('u777');
  click(icon());
  await sleep(250);
  await giveEnergy();
  await until(() => bmBia()?.escrow === 0, 5000);   // o gold pago é recebido por quem mandou
  clearToasts();
  await use(4, { userUid: 'u999', price: 300, minutes: 10 });
  assert.ok(toasts().some((t) => t.includes('Ultimato enviado a Bia: 300 gold')), 'novo ultimato de 10 min');
  const due2 = bmBia().untilMs;
  await logout();   // Caio fecha o app
  const started = clock;
  await asUser('u777', () => fake.setDoc(P('oblivion_pause', 'current'), { holder: 'u777', holderName: 'Caio', startedAt: started, untilMs: started + 5 * MIN }));
  clock += 5 * MIN + 1000;   // a pausa acabou com o app dele fechado
  const leaks0 = leakCount();
  await login('u777');       // Caio volta: a pausa acabou, o prazo ainda não
  click(icon());
  await sleep(250);
  await until(() => bmBia().pauseAt === started, 5000);
  assert.equal(bmBia().untilMs, due2 + 5 * MIN, 'o prazo congelou os 5 min');
  clock += 9 * MIN;   // o prazo original já passou; o congelado ainda não
  await tick();
  await sleep(900);
  assert.equal(bmBia().status, 'open', 'o vazamento não sai antes do prazo congelado');
  clock += 2 * MIN;   // agora passou
  await tick();
  await until(() => bmBia() === undefined, 8000);
  assert.equal(leakCount(), leaks0 + 4, 'quatro posts de vazamento no feed');
  console.log('✓ 5h × 4h: o prazo do ultimato congela durante a Pausa; o vazamento só sai no prazo congelado');

  // =====================================================================
  // 13) ETAPA 7 — 9h (Mecanismo): as máquinas
  // =====================================================================
  rulesV66 = true;   // regras v6.6.0 publicadas
  const mc = (uid) => store.oblivion_machines[uid];
  const MC_MATS = window.GV_ECO.ALL_MATERIALS.filter((m) => !m.unique && m.id !== W).slice(0, 4).map((m) => m.id);
  const mcMat = (i) => window.GV_ECO.MATERIAL_BY_ID[MC_MATS[i]];
  const mcInv = (uid) => Object.fromEntries(Object.entries(store.users[uid].inv || {}).filter(([k, n]) => k !== W && n > 0));
  await logout();
  // os baús de todo mundo, como estão agora
  const mcChests = { u777: { [MC_MATS[0]]: 3, [MC_MATS[1]]: 1 }, u999: { [MC_MATS[0]]: 2, [MC_MATS[2]]: 4 }, u555: { [MC_MATS[1]]: 5 } };
  for (const [uid, inv] of Object.entries(mcChests)) store.users[uid].inv = { ...inv, ...(uid === 'u777' ? { [W]: 1 } : {}) };
  for (const uid of Object.keys(store.users)) if (!Object.prototype.hasOwnProperty.call(mcChests, uid)) store.users[uid].inv = {};   // mais ninguém com itens no baú
  const mcPlots = Array.from({ length: 24 }, (_, i) => (i === 0 ? { crop: 'tomate', plantedAt: clock - 10 * MIN, water: 4 } : (i === 1 ? { crop: 'alface', plantedAt: clock - 10 * MIN, water: 1 } : null)));
  Object.assign(store.users.u777, { gold: 1000, jobCd: {}, farm: { unlocked: 6, plots: mcPlots }, wateringCan: { water: 2, max: 8 }, lastCollectAt: clock - 10 * MIN, buildings: { [window.GV_ECO.BUILDINGS[0].id]: 1 }, oven: [], dishes: {}, food: {}, buffs: [] });
  await login('u777');   // Caio está com o Relógio (recebeu de Bia na etapa 6)
  click(icon());
  await sleep(250);
  await ev('oblivionLoadUsers(true)');
  const mcEnergy = async () => { store.users.u777.oblivion = { ...store.users.u777.oblivion, energy: 10, energyAt: clock, age: 20 }; await reload(); await tick(); };
  await mcEnergy();
  assert.equal(reg().holder, 'u777', 'Caio está com o Relógio');
  assert.equal($('#obv-panels [data-obv-use="9"]').disabled, false, '9h construída');
  assert.equal($('#obv-panels [data-obv-use="9"]').textContent, 'Usar', 'sem "em breve"');

  // ---- as regras v6.6.0 em miniatura ----
  const mcDoc = (over = {}) => ({ holder: 'u777', holderName: 'Caio', startedAt: clock, untilMs: clock + 6 * 60 * 60 * 1000, machines: [], ...over });
  rulesV66 = false;
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc()))), 'negado', 'sem as regras v6.6.0 publicadas, ninguém monta máquina');
  rulesV66 = true;
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc()))), 'negado', 'outra pessoa não monta máquina na conta do portador');
  assert.equal(await asUser('u999', () => verdict(fake.setDoc(P('oblivion_machines', 'u999'), mcDoc({ holder: 'u999', holderName: 'Bia' })))), 'negado', 'sem a 9h, ninguém monta');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc({ holder: 'u999' })))), 'negado', 'a máquina é de quem monta');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc({ untilMs: clock + 6 * 60 * 60 * 1000 + 6 * MIN })))), 'negado', 'por mais de 6 h: negado');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc({ untilMs: clock - 1 })))), 'negado', 'prazo vencido: negado');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc({ machines: [{}, {}, {}, {}] })))), 'negado', 'mais de 3 máquinas: negado');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc({ machines: 'x' })))), 'negado', 'o programa tem de ser uma lista');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc({ extra: 1 })))), 'negado', 'nada além do programa');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u777'), mcDoc()))), 'ok', 'o portador monta');
  assert.equal(await asUser('u999', () => verdict(fake.getDoc(P('oblivion_machines', 'u777')))), 'negado', 'outra pessoa não lê as máquinas do portador');
  assert.equal(await asUser('u777', () => verdict(fake.getDoc(P('oblivion_machines', 'u777')))), 'ok', 'o dono lê');
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(P('oblivion_machines', 'u777'), { machines: [] }))), 'negado', 'outra pessoa não mexe');
  assert.equal(await asUser('u999', () => verdict(fake.deleteDoc(P('oblivion_machines', 'u777')))), 'negado', 'outra pessoa não desmonta');
  assert.equal(await asUser('u777', () => verdict(fake.deleteDoc(P('oblivion_machines', 'u777')))), 'ok', 'o dono desmonta');
  assert.equal(mc('u777'), undefined, 'e o documento sumiu');
  // quem recebeu a 9h emprestada também monta; congelado pela Pausa, não; com outra hora, não
  const mcDavi = (over = {}) => ({ holder: 'u555', holderName: 'Davi', startedAt: clock, untilMs: clock + 6 * 60 * 60 * 1000, machines: [], ...over });
  store.oblivion_marks.u555 = { target: 'u555', targetName: 'Davi', holder: 'u777', holderName: 'Caio', hour: 9, energy: 10, energyAt: clock };
  assert.equal(await asUser('u555', () => verdict(fake.setDoc(P('oblivion_machines', 'u555'), mcDavi()))), 'ok', 'com a 9h emprestada, a pessoa marcada monta');
  assert.equal(await asUser('u777', () => verdict(fake.setDoc(P('oblivion_machines', 'u555'), mcDavi({ holder: 'u777' })))), 'negado', 'o portador não monta na conta dela');
  await asUser('u777', () => fake.setDoc(P('oblivion_pause', 'current'), { holder: 'u777', holderName: 'Caio', startedAt: clock, untilMs: clock + 5 * MIN }));
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(P('oblivion_machines', 'u555'), { machines: [] }))), 'negado', 'congelado pela Pausa, não mexe na máquina');
  await asUser('u777', () => fake.deleteDoc(P('oblivion_pause', 'current')));
  store.oblivion_marks.u555.hour = 2;
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(P('oblivion_machines', 'u555'), { machines: [] }))), 'negado', 'com outra hora emprestada, a 9h não funciona');
  assert.equal(await asUser('u777', () => verdict(fake.deleteDoc(P('oblivion_machines', 'u555')))), 'ok', 'o portador desmonta a máquina de quem usou a 9h emprestada');
  delete store.oblivion_marks.u555;
  assert.equal(mc('u555'), undefined, 'e o documento sumiu');
  await sleep(200);
  console.log('✓ regras v6.6.0: só quem tem a 9h monta (no máximo 3 máquinas, por 6 h); cada um lê e desmonta as suas; o portador desmonta as de quem a recebeu emprestada');

  // ---- pelo app: Caio monta uma máquina com itens dos baús de todo mundo ----
  await mcEnergy();
  await openHour(9);
  assert.equal($('#obv-pop-title').textContent, '9h — Mecanismo', 'aviso do Mecanismo');
  assert.ok($('#obv-pop-cost').textContent.includes('Custa 5 de energia'), 'custa 5');
  assert.ok($('#obv-pop-options').textContent.includes('Os itens não saem dos baús'), 'o aviso explica o empréstimo');
  assert.equal($('#obv-pop-ok').disabled, true, 'sem item, não confirma');
  const mcOwners = () => [...$('#obv-mc-owner').options].map((o) => o.value).sort();
  assert.deepEqual(mcOwners(), ['u555', 'u777', 'u999'], 'os baús com itens: o meu, o de Bia e o de Davi');
  const mcAdd = async (owner, item) => { change($('#obv-mc-owner'), owner); await sleep(150); change($('#obv-mc-item'), item); await sleep(60); click($('#obv-mc-add')); await sleep(150); };
  await mcAdd('u777', MC_MATS[0]);
  await mcAdd('u777', MC_MATS[0]);
  await mcAdd('u999', MC_MATS[0]);
  await mcAdd('u999', MC_MATS[2]);
  await mcAdd('u555', MC_MATS[1]);
  await mcAdd('u555', MC_MATS[1]);
  assert.equal($$('#obv-pop-options [data-obv-mc-action]').length, 6, 'seis itens, seis ações');
  assert.equal($('#obv-pop-ok').disabled, false, 'com itens, confirma');
  assert.ok($('#obv-pop-options').textContent.includes('(6 de 12)'), 'o programa mostra quantos passos cabem');
  // cada item só pode ser emprestado enquanto está no baú: Caio tinha 3, pegou 2, o terceiro é o último
  change($('#obv-mc-owner'), 'u777');
  await sleep(150);
  assert.ok([...$('#obv-mc-item').options].some((o) => o.value === MC_MATS[0] && o.textContent.includes('(1 para emprestar)')), 'sobra 1 para emprestar');
  await mcAdd('u777', MC_MATS[0]);
  assert.equal($$('#obv-pop-options [data-obv-mc-action]').length, 7, 'o terceiro entrou');
  change($('#obv-mc-owner'), 'u777');
  await sleep(150);
  assert.ok(![...$('#obv-mc-item').options].some((o) => o.value === MC_MATS[0]), 'acabou: o item não está mais para emprestar');
  click($$('#obv-pop-options [data-obv-mc-del]')[6]);
  await sleep(150);
  assert.equal($$('#obv-pop-options [data-obv-mc-action]').length, 6, 'e dá para tirar do programa');
  const mcSet = async (i, action, arg) => {
    change($$('#obv-pop-options [data-obv-mc-action]')[i], action);
    await sleep(150);
    if (arg === undefined) return;
    const el = $(`#obv-pop-options [data-obv-mc-arg="${i}"]`);
    if (el.tagName === 'SELECT') change(el, arg); else { el.value = arg; el.dispatchEvent(new window.Event('input', { bubbles: true })); }
    await sleep(60);
  };
  await mcSet(0, 'trabalhar', 'freelancer');
  await mcSet(1, 'plantar', 'tomate');
  await mcSet(2, 'regar');
  await mcSet(3, 'colher');
  await mcSet(4, 'publicar', 'post da máquina');
  await mcSet(5, 'curtir');
  $('#obv-mc-every').value = '2';
  $('#obv-mc-every').dispatchEvent(new window.Event('input', { bubbles: true }));
  $('#obv-mc-name').value = 'Fazenda';
  $('#obv-mc-name').dispatchEvent(new window.Event('input', { bubbles: true }));
  clearToasts();
  $('#obv-pop-ok').click();
  await until(() => mc('u777')?.machines?.length === 1, 5000);
  const m0 = mc('u777').machines[0];
  assert.equal(store.users.u777.oblivion.energy, 5, 'custou 5 de energia');
  assert.deepEqual([m0.name, m0.everyMs, m0.runs, m0.untilMs - m0.builtAt], ['Fazenda', 2 * MIN, 0, 6 * 60 * 60 * 1000], 'a máquina: nome, intervalo, 6 h');
  assert.deepEqual(m0.steps.map((s) => [s.action, s.item, s.from]), [['trabalhar', MC_MATS[0], 'u777'], ['plantar', MC_MATS[0], 'u777'], ['regar', MC_MATS[0], 'u999'], ['colher', MC_MATS[2], 'u999'], ['publicar', MC_MATS[1], 'u555'], ['curtir', MC_MATS[1], 'u555']], 'o programa, na ordem');
  assert.deepEqual(m0.steps.map((s) => s.fromName), ['você', 'você', 'Bia', 'Bia', 'Davi', 'Davi'], 'e de quem é cada item');
  assert.ok(toasts().some((t) => t.includes('Máquina montada: 6 ações')), 'avisa');
  for (const uid of ['u777', 'u999', 'u555']) assert.deepEqual(mcInv(uid), mcChests[uid], `os itens continuam no baú de ${uid}`);
  await sleep(150);
  assert.ok($('#obv-panels').textContent.includes('Máquina — Fazenda'), 'painel: a máquina ativa');
  assert.ok($('#obv-panels').textContent.includes('6 ações · a cada 2 min'), 'painel: o resumo');

  // ---- a máquina trabalha: um ciclo a cada 2 min, no aparelho de quem montou ----
  const mcPosts = () => Object.values(store.posts).filter((p) => p.text === 'post da máquina').length;
  const mcRuns = () => mc('u777')?.machines?.[0]?.runs;
  clock += MIN;
  await tick();
  await sleep(250);
  assert.equal(mcRuns(), 0, 'antes da hora, a máquina não trabalha');
  const mcGold0 = store.users.u777.gold;
  const mcPosts0 = mcPosts();
  clock += MIN + 1000;
  await tick();
  await until(() => mcRuns() === 1, 5000);
  const c1 = mc('u777').machines[0];
  assert.equal(store.users.u777.gold, mcGold0 + 78, 'trabalhou: +78 (Freelancer, com o sorteio determinístico)');
  assert.ok(c1.last.includes('Freelancer: +78') && c1.last.includes('plantio: 4 canteiros de Tomate') && c1.last.includes('rega: 4 canteiros') && c1.last.includes('colheita: 2 canteiros') && c1.last.includes('publicou um post') && c1.last.includes('curtiu o post de'), 'o resumo do ciclo: ' + c1.last);
  assert.equal(mcPosts(), mcPosts0 + 1, 'um post da máquina no feed');
  assert.ok(Object.values(store.posts).some((p) => p.text === 'post da máquina' && p.userId === 'u777' && p.authorName === 'Caio'), 'o post sai em nome de quem montou');
  assert.equal(store.users.u777.farm.plots.filter(Boolean).length, 4, 'quatro canteiros plantados');
  assert.equal(store.users.u777.farm.plots.filter((p) => p && p.water > 0).length, 4, 'quatro regados (o regador tinha 2, e o trabalho repôs 2)');
  assert.ok(Object.keys(store.users.u777.food || {}).length >= 2, 'a colheita foi para a despensa');
  assert.equal(c1.liked.length, 1, 'e um post curtido');
  assert.ok(Object.values(store.posts).some((p) => p.likes === 1 && p.userId !== 'u777'), 'a curtida entrou');
  assert.ok(toasts().some((t) => t.includes('Fazenda: ciclo 1')), 'avisa o ciclo');
  assert.equal(c1.nextAt - clock, 2 * MIN, 'o próximo ciclo fica marcado para daqui a 2 min');
  // segundo ciclo: o que não tem o que fazer espera
  clock += 2 * MIN;
  await tick();
  await until(() => mcRuns() === 2, 5000);
  const c2 = mc('u777').machines[0];
  assert.ok(c2.last.includes('Freelancer: esperando o intervalo') && c2.last.includes('plantio: 2 canteiros de Tomate') && c2.last.includes('rega: regador vazio') && c2.last.includes('colheita: 4 canteiros'), 'o que não tinha o que fazer esperou: ' + c2.last);
  assert.equal(mcPosts(), mcPosts0 + 2, 'e o post sai de novo');
  assert.equal(store.users.u777.gold, mcGold0 + 78, 'sem trabalho no intervalo, o gold não muda');
  assert.equal(c2.liked.length, 2, 'e a curtida vai para outro post');
  // com o app escondido, a máquina não trabalha
  vis = 'hidden';
  clock += 2 * MIN;
  await tick();
  await sleep(250);
  assert.equal(mcRuns(), 2, 'com a aba escondida, a máquina não trabalha');
  vis = 'visible';
  await tick();
  await until(() => mcRuns() === 3, 5000);
  assert.equal(mcRuns(), 3, 'e volta a trabalhar quando a aba aparece');
  // o item saiu do baú de quem emprestou: o passo não acontece
  store.users.u999.inv[MC_MATS[0]] = 0;
  clock += 2 * MIN;
  await tick();
  await until(() => mcRuns() === 4, 5000);
  assert.ok(mc('u777').machines[0].last.includes(`${mcMat(0).name}: o item não está mais no baú`), 'sem o item, o passo é pulado: ' + mc('u777').machines[0].last);
  console.log('✓ 9h: a máquina age em nome de quem montou, com itens que continuam nos baús; para se o item sair do baú');

  // ---- até 3 máquinas por pessoa ----
  const mcStep = (item, from, fromName, action, arg = '') => ({ item, name: window.GV_ECO.MATERIAL_BY_ID[item].name, emoji: '', from, fromName, action, arg });
  await mcEnergy();
  ev('window.__obvUI().machines = null');   // como se este aparelho ainda não tivesse ouvido o documento
  await use(9, { mcSteps: [mcStep(MC_MATS[0], 'u777', 'você', 'coletar')], mcEveryMin: 5, mcName: 'Renda' });
  await until(() => mc('u777')?.machines?.length === 2, 5000);
  assert.deepEqual(mc('u777').machines.map((m) => m.name), ['Fazenda', 'Renda'], 'montar não apaga a máquina que este aparelho ainda não tinha ouvido');
  await mcEnergy();
  await use(9, { mcSteps: [mcStep(MC_MATS[1], 'u777', 'você', 'mensagem', 'oi da máquina')], mcEveryMin: 5, mcName: 'Recado' });
  await until(() => mc('u777')?.machines?.length === 3, 5000);
  await mcEnergy();
  clearToasts();
  await use(9, { mcSteps: [mcStep(MC_MATS[2], 'u999', 'Bia', 'colher')], mcEveryMin: 5, mcName: 'Quarta' });
  await until(() => toasts().some((t) => t.includes('já tem 3 máquinas funcionando')), 5000);
  assert.equal(mc('u777').machines.length, 3, 'no máximo 3 máquinas');
  assert.equal(store.users.u777.oblivion.energy, 10, 'e a quarta não gastou energia');
  // as outras duas também trabalham (renda e mensagem no chat)
  const mcGold1 = store.users.u777.gold;
  const mcByName = (n) => mc('u777').machines.find((m) => m.name === n);
  const mcRunsA = mcByName('Fazenda').runs;
  clock += 5 * MIN;
  for (let i = 0; i < 4; i++) { await tick(); await sleep(250); }   // uma máquina por vez
  assert.ok(mc('u777').machines.every((m) => m.runs >= 1), 'as três trabalharam');
  assert.ok(mcByName('Renda').last.includes('renda: +'), 'a máquina da renda coletou: ' + mcByName('Renda').last);
  assert.ok(store.users.u777.gold > mcGold1, 'e o gold entrou');
  assert.ok(Object.values(store.chats_global).some((m) => m.text === 'enc(oi da máquina)' && m.userId === 'u777'), 'a máquina do recado mandou mensagem no chat');
  assert.equal(mcByName('Fazenda').runs, mcRunsA + 1, 'cada máquina conta os seus ciclos');

  // ---- com o app fechado, a máquina não perde a vez: ao abrir, faz um ciclo (não todos os que ficaram para trás) ----
  await logout();
  clock += 10 * MIN;
  await login('u777');
  await sleep(400);
  const mcRunsBefore = mc('u777').machines.map((m) => m.runs);
  await tick();
  await sleep(200);
  await tick();
  await sleep(200);
  await tick();
  await sleep(200);
  assert.deepEqual(mc('u777').machines.map((m) => m.runs), mcRunsBefore.map((n) => n + 1), 'um ciclo por máquina, não a fila inteira');
  click(icon());
  await sleep(250);

  // ---- em 6 h as máquinas se desfazem e os itens continuam nos baús ----
  const mcInvBefore = { u777: mcInv('u777'), u999: mcInv('u999'), u555: mcInv('u555') };
  clearToasts();
  clock += 6 * 60 * 60 * 1000;
  await tick();
  await until(() => mc('u777') === undefined, 5000);
  assert.ok(toasts().some((t) => t.includes('As máquinas se desfizeram')), 'avisa que as máquinas se desfizeram');
  assert.deepEqual({ u777: mcInv('u777'), u999: mcInv('u999'), u555: mcInv('u555') }, mcInvBefore, 'e os itens continuam nos baús');
  await sleep(150);
  assert.ok(!$('#obv-panels').textContent.includes('Máquina —'), 'painel: sem máquina ativa');
  console.log('✓ 9h: até 3 máquinas; com o app fechado, um ciclo por máquina ao abrir; em 6 h se desfazem e os itens ficam nos baús');

  // ---- entregar o Relógio com uma máquina funcionando: ela se desfaz ----
  await mcEnergy();
  await use(9, { mcSteps: [mcStep(MC_MATS[2], 'u999', 'Bia', 'colher')], mcEveryMin: 5, mcName: 'Última' });
  await until(() => mc('u777')?.machines?.length === 1, 5000);
  click($('#obv-gift-btn'));
  await sleep(200);
  $('#obv-gift-user').value = 'u999';
  click($('#obv-gift-go'));
  await sleep(150);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação da entrega');
  $('#confirm-ok-btn').click();
  await until(() => reg().holder === 'u999' && mc('u777') === undefined, 10000);
  assert.equal(mc('u777'), undefined, 'sem o Relógio, a máquina se desfaz');

  // ---- quem recebeu a 9h emprestada monta as suas; desfazer a marca desfaz as máquinas ----
  await logout();
  await login('u999');   // Bia é a portadora
  click(icon());
  await sleep(250);
  await ev('oblivionLoadUsers(true)');
  const mcEnergyBia = async () => { store.users.u999.oblivion = { ...store.users.u999.oblivion, energy: 10, energyAt: clock, age: 20 }; await reload(); await tick(); };
  await mcEnergyBia();
  await use(3, { userUid: 'u555', hour: 9 });
  await until(() => store.oblivion_marks.u555?.hour === 9, 5000);
  await logout();
  await login('u555');
  await until(() => $('#obv-inbox [data-obv-mark-use]'), 5000);
  assert.ok($('#obv-inbox').textContent.includes('9h Mecanismo'), 'Davi vê a 9h emprestada');
  await use(9, { mcSteps: [mcStep(MC_MATS[1], 'u555', 'você', 'publicar', 'post do emprestado')], mcEveryMin: 1, mcName: 'Do Davi' }, 'mark');
  await until(() => mc('u555')?.machines?.length === 1, 5000);
  assert.equal(store.oblivion_marks.u555.energy, 5, 'a energia emprestada de Davi caiu 5');
  clock += MIN + 1000;
  await tick();
  await until(() => mc('u555')?.machines?.[0]?.runs === 1, 5000);
  assert.ok(Object.values(store.posts).some((p) => p.text === 'post do emprestado' && p.userId === 'u555'), 'a máquina de Davi publica em nome dele');
  await sleep(200);
  assert.ok($('#obv-inbox').textContent.includes('Sua máquina — Do Davi'), 'e ele vê a máquina no recado');
  await logout();
  await login('u999');
  click(icon());
  await sleep(250);
  await until(() => $('#obv-panels [data-obv-mark-end="u555"]'), 5000);
  click($('#obv-panels [data-obv-mark-end="u555"]'));
  await sleep(200);
  $('#confirm-ok-btn').click();
  await until(() => store.oblivion_marks.u555 === undefined && mc('u555') === undefined, 8000);
  assert.equal(mc('u555'), undefined, 'desfeita a marca, a máquina de Davi se desfaz');
  console.log('✓ 9h: sem o Relógio, ou desfeita a marca, as máquinas se desfazem; quem recebeu a 9h emprestada monta as suas');

  // ---- 1h × 9h: a máquina montada durante a marca volta com o app ----
  await mcEnergyBia();
  await ev('oblivionLoadUsers(true)');
  await openHour(1);
  change($('#obv-user'), 'u777');
  await sleep(150);
  $('#obv-pop-ok').click();
  await until(() => store.oblivion_impostor.current?.status === 'open' && $('#obv-panels [data-obv-imp-end]'), 5000);
  await mcEnergyBia();
  await use(9, { mcSteps: [mcStep(MC_MATS[2], 'u999', 'você', 'publicar', 'post na marca')], mcEveryMin: 1, mcName: 'Na marca' });
  await until(() => mc('u999')?.machines?.length === 1, 5000);
  assert.equal(logOf('oblivion_machines', 'u999')?.before, null, 'o diário anotou a máquina que não existia');
  // um ciclo que já estava rodando quando a marca começa a voltar não acontece
  const mcMarkId = store.oblivion_impostor.current.id;
  const mcMarkPosts = () => Object.values(store.posts).filter((p) => p.text === 'post na marca').length;
  clock += MIN + 1000;
  clearToasts();
  const mcLogBefore = logLeft();
  const mcInFlight = ev('obvMachineTick()');
  const mcBack = ev(`obvImpostorRollback(${JSON.stringify(mcMarkId)})`);
  await Promise.all([mcInFlight, mcBack]);
  assert.equal(logLeft(), mcLogBefore, 'o ciclo que estava rodando não anotou nada no diário');
  assert.ok(!toasts().some((t) => t.includes('ciclo')), 'nem avisou um ciclo');
  assert.equal(mcMarkPosts(), 0, 'o ciclo que estava rodando não publicou nada');
  assert.equal(mc('u999'), undefined, 'e a máquina não voltou');
  clearToasts();
  click($('#obv-panels [data-obv-imp-end]'));
  await sleep(200);
  $('#confirm-ok-btn').click();
  await until(() => store.oblivion_impostor.current === undefined && logLeft() === 0, 10000);
  assert.equal(mc('u999'), undefined, 'consumida a marca, a máquina criada no intervalo sumiu');
  // mesmo com um estado velho na memória (o aparelho não ouviu o documento sumir), a máquina não renasce
  ev(`window.__obvUI().machines = ${JSON.stringify({ holder: 'u999', holderName: 'Bia', startedAt: clock, untilMs: clock + 6 * 3600000, machines: [{ id: 'mvelha', name: 'Na marca', builtAt: clock, untilMs: clock + 6 * 3600000, everyMs: 60000, nextAt: clock - 1000, runs: 0, last: '', liked: [], steps: [mcStep(MC_MATS[2], 'u999', 'você', 'colher')] }] })}`);
  await ev('obvMachineTick()');
  await sleep(250);
  assert.equal(mc('u999'), undefined, 'com um estado velho na memória, a máquina não renasce');
  click(icon());
  await sleep(250);
  assert.ok(!$('#obv-panels').textContent.includes('Na marca'), 'painel: sem máquina');
  console.log('✓ 1h × 9h: a máquina criada durante a marca temporal some quando o app volta; um ciclo que já rodava não acontece e um estado velho não a faz renascer');

  // =====================================================================
  // 14) GUARDAR O RELÓGIO: o portador abre mão dele sem perder a conta
  // =====================================================================
  const stReg = () => P('oblivion_weapons', W);
  assert.equal(await asUser('u555', () => verdict(fake.updateDoc(stReg(), { holder: '', holderName: '' }))), 'negado', 'quem não é o portador não guarda o Relógio');
  assert.equal(await asUser('u999', () => verdict(fake.updateDoc(stReg(), { holder: '', holderName: '', codeHash: 'x' }))), 'negado', 'guardar não troca o resumo do código');
  // Bia (a portadora) deixa uma hora emprestada a Davi e uma máquina funcionando
  await mcEnergyBia();
  await use(3, { userUid: 'u555', hour: 2 });
  await until(() => store.oblivion_marks.u555?.hour === 2, 5000);
  await mcEnergyBia();
  await use(9, { mcSteps: [mcStep(MC_MATS[2], 'u999', 'você', 'colher')], mcEveryMin: 5, mcName: 'Da Bia' });
  await until(() => mc('u999')?.machines?.length === 1, 5000);
  const stGold = store.users.u999.gold;
  const stInv = { ...store.users.u999.inv };
  const stHash = reg().codeHash;
  assert.equal(stInv[W], 1, 'Bia está com o Relógio no baú');
  clearToasts();
  click($('#obv-store-btn'));
  await sleep(200);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  assert.ok($('#confirm-message').textContent.includes('a sua conta continua como está'), 'explica que a conta fica');
  $('#confirm-ok-btn').click();
  await until(() => reg().holder === '' && icon() === null, 10000);
  assert.deepEqual([reg().holder, reg().holderName, reg().codeHash], ['', '', stHash], 'o registro ficou sem portador, com o mesmo resumo do código');
  assert.equal(store.users.u999.inv[W], undefined, 'o Relógio saiu do baú');
  assert.equal(store.users.u999.oblivion ?? null, null, 'a idade e a energia do Relógio foram zeradas (quem forjar de novo começa aos 20)');
  assert.equal(store.users.u999.gold, stGold, 'o gold da conta continua');
  assert.deepEqual(store.users.u999.inv, Object.fromEntries(Object.entries(stInv).filter(([k]) => k !== W)), 'os outros itens do baú continuam');
  assert.equal(store.oblivion_marks.u555, undefined, 'a hora emprestada acabou');
  assert.equal(mc('u999'), undefined, 'a máquina se desfez');
  assert.ok(toasts().some((t) => t.includes('Relógio guardado')), 'avisa');
  await sleep(300);
  assert.equal(icon(), null, 'sem o Relógio: nenhum ícone na grade');
  assert.ok(!$('#app-oblivion').classList.contains('active'), 'e o app Relógio fechou');
  console.log('✓ guardar: o portador abre mão do Relógio sem perder a conta; os poderes em andamento se desfazem');
  // quem tiver o código do dono forja de novo
  await logout();
  await login('u777');   // Caio
  await sleep(300);
  assert.equal(icon(), null, 'Caio ainda não tem o Relógio');
  assert.ok((await forge('errado')).includes('não passou'), 'código errado: não forja');
  assert.equal(reg().holder, '', 'e o registro continua sem portador');
  assert.ok((await forge(FORGE_CODE)).includes('foi forjado'), 'com o código do dono, outra pessoa forja o Relógio guardado');
  assert.deepEqual([reg().holder, reg().holderName], ['u777', 'Caio'], 'Caio é o novo portador');
  assert.equal(store.users.u777.inv[W], 1, 'o item está no baú dele');
  assert.deepEqual([store.users.u777.oblivion.age, store.users.u777.oblivion.energy], [20, 10], 'e ele começa aos 20 anos, com a energia cheia');
  assert.ok(icon(), 'e o app Relógio apareceu na tela inicial');
  console.log('✓ guardar: com o Relógio guardado, quem tem o código do dono forja de novo');
}   // (fim das etapas 4 a 14 — puladas sem o código do dono ou com OBV_ONLY_CLIP=1)

{   // (a Presilha roda sempre: ela não precisa do código do dono)
  // =====================================================================
  // 15) PRESILHA 🧷 (v12.0 · regras v6.9.0): a segunda arma do Oblívio — joias numa grade
  // =====================================================================
  await logout();
  rulesPublished = true; rulesV61 = rulesV62 = rulesV63 = rulesV64 = rulesV65 = rulesV66 = true; rulesV69 = false;
  // um mundo limpo para a Presilha (o Relógio continua com quem estiver com ele)
  for (const k of Object.keys(store)) if ((k.startsWith('oblivion_') && k !== 'oblivion_weapons') || k.startsWith('dm_')) delete store[k];
  for (const col of ['oblivion_trails', 'oblivion_eyes', 'oblivion_marks', 'oblivion_replica', 'oblivion_blackmail', 'oblivion_blackmail_keys', 'oblivion_illusion', 'oblivion_illusion_private', 'oblivion_channels', 'oblivion_channel_keys', 'oblivion_pause', 'oblivion_impostor', 'oblivion_impostor_keys', 'oblivion_machines']) store[col] = {};
  store.gifts = {};
  store.dms = {};
  if (!reg()) store.oblivion_weapons[W] = { holder: 'u777', holderName: 'Caio', forgedAt: tms(-60 * MIN), codeHash: hashInRules };   // (no modo só-Presilha não havia Relógio: Caio está com ele)
  const C = 'arma_presilha';
  const H = 60 * MIN;
  const CM = window.GV_ECO.ALL_MATERIALS.filter((m) => !m.unique && m.id !== W && m.id !== 'barra_cobre' && m.id !== 'quartzo').slice(0, 4).map((m) => m.id);   // materiais comuns (fora os da receita da Presilha)
  const zeroFrags = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [String(i + 1), 0]));
  const emptySlots = Array(12).fill('');
  store.users.u123 = { name: 'Ana', gold: 5000, inv: { [CM[0]]: 3, [CM[1]]: 2, barra_cobre: 1, quartzo: 1 } };
  store.users.u999 = { name: 'Bia', gold: 500, inv: { [CM[2]]: 4 } };
  store.users.u555 = { name: 'Davi', gold: 100, inv: { [CM[3]]: 1 } };
  store.users.u444 = { name: 'Elis', gold: 0, inv: {} };
  store.users.u777 = { ...(store.users.u777 || {}), name: 'Caio', gold: 1000, inv: { ...((store.users.u777 || {}).inv || {}), [W]: 1, barra_cobre: 1, quartzo: 1 } };
  const at = (ms) => ({ toMillis: () => clock + ms });   // instante parado (o relógio do teste não anda sozinho)
  // as conversas privadas de Davi (o que a 2h vê e o que a 8h leva)
  store.dm_u555_u999 = { dm1: { userId: 'u555', authorName: 'Davi', text: 'enc(segredo do Davi para Bia)', timestamp: tms(-2 * MIN) } };
  store.dm_u555_u777 = { dm2: { userId: 'u555', authorName: 'Davi', text: 'enc(segredo do Davi para Caio)', timestamp: tms(-3 * MIN) } };
  store.dms.dm_u555_u999 = { members: ['u555', 'u999'], lastText: 'enc(segredo do Davi para Bia)', lastSenderId: 'u555', lastSenderName: 'Davi', updatedAt: tms(-2 * MIN) };
  store.dms.dm_u555_u777 = { members: ['u555', 'u777'], lastText: 'enc(segredo do Davi para Caio)', lastSenderId: 'u555', lastSenderName: 'Davi', updatedAt: tms(-3 * MIN) };
  // O passado: a magia que está ATIVA no mundo quando a Presilha nasce (quase toda em nome de Caio, o portador do Relógio)
  store.oblivion_impostor.current = { id: 'mark1', target: 'u999', targetName: 'Bia', openedAt: clock - 3 * H, status: 'open', as: null };
  store.oblivion_impostor_keys.current = { id: 'mark1', holder: 'u777' };
  store.oblivion_eyes.u999 = { target: 'u999', targetName: 'Bia', holder: 'u777', companion: '', companionName: '', untilMs: clock + 30 * MIN, rooms: [], createdAt: at(-130 * MIN) };
  store.oblivion_eyes.u555 = { target: 'u555', targetName: 'Davi', holder: 'u777', companion: '', companionName: '', untilMs: clock - 10 * MIN, rooms: [], createdAt: at(-3 * H) };   // já tinha acabado
  store.oblivion_marks.u555 = { target: 'u555', targetName: 'Davi', holder: 'u777', holderName: 'Caio', hour: 2, energy: 10, energyAt: clock, createdAt: at(-2 * H) };
  store.oblivion_blackmail.u555 = { target: 'u555', price: 100, untilMs: clock + 60 * MIN, status: 'open', createdAt: at(-H), pauseAt: clock - 2 * MIN };   // (prazo já congelado por esta pausa)
  store.oblivion_blackmail_keys.u555 = { holder: 'u777', holderName: 'Caio', target: 'u555', targetName: 'Davi' };
  store.oblivion_pause.current = { holder: 'u123', holderName: 'Ana', startedAt: clock - 2 * MIN, untilMs: clock + 3 * MIN };
  store.oblivion_illusion.u999 = { target: 'u999', targetName: 'Bia', name: 'Falsa', avatarUrl: '', gold: 10, inv: {}, posts: [], createdAt: at(-4 * H) };
  store.oblivion_illusion_private.u999 = { target: 'u999', targetName: 'Bia', holder: 'u777', messages: [], createdAt: at(-4 * H) };
  store.oblivion_machines.u777 = { holder: 'u777', holderName: 'Caio', startedAt: clock - 2 * H, untilMs: clock + 4 * H, machines: [{ id: 'm1', name: '', builtAt: clock - 2 * H, untilMs: clock + 4 * H, everyMs: 5 * MIN, nextAt: clock + 5 * MIN, runs: 0, last: '', liked: [], steps: [{ item: CM[1], name: 'x', from: 'u777', fromName: 'Caio', action: 'coletar', arg: '' }] }] };
  store.oblivion_replica.u777 = { holder: 'u777', holderName: 'Caio', untilMs: clock + 20 * MIN, copy: null, viaMark: false };
  store.oblivion_channels.ch1 = { target: 'u999', targetName: 'Bia', open: true, createdAt: at(-3 * H), lastAt: at(-3 * H), lastFrom: 'holder' };
  store.oblivion_channel_keys.ch1 = { holder: 'u777' };

  const clipReg = () => store.oblivion_weapons[C];
  const clipIcon = () => $('#app-grid [data-open-app="clip"]');
  const clipRef = { col: 'oblivion_weapons', id: C };
  const clipAs = async (uid, fn) => { const prev = window.__uid; window.__uid = uid; try { return await fn(); } finally { window.__uid = prev; } };
  const okOr = (p) => p.then(() => 'ok', () => 'negado');
  const setVal = (el, value) => { el.value = value; el.dispatchEvent(new window.Event('change', { bubbles: true })); };
  const craft = async () => {   // monta a receita da Presilha na Mesa de Trabalho (1 Barra de Cobre + 1 Quartzo) e clica em Craftar
    ev('clearCraftGrid()');
    ev("placeCraftMaterial('barra_cobre', 0)");
    ev("placeCraftMaterial('quartzo', 3)");
    assert.ok($('#craft-result-name').textContent.includes('Presilha'), `a Mesa reconhece a receita da Presilha (${$('#craft-result-name').textContent})`);
    click($('#craft-do-btn'));
    await sleep(500);
  };
  const trailDoc = (data) => ({ hour: '2', at: clock, untilMs: clock + 30 * MIN, src: { col: 'oblivion_eyes', id: 'u999' }, collectedBy: null, gained: null, ...data });
  const allDms = { col: 'dms', filters: [] };   // a lista de todas as conversas privadas (só quem tem a 2h ou a 8h prova essa consulta)
  const biaLedger = { col: 'users/u999/ledger', filters: [] };
  // a grade e a caixa, como o registro está agora
  const slotsOf = () => clipReg().slots;
  const boxOf = (h) => clipReg().frags[String(h)];
  const lvOf = (h) => slotsOf().filter((x) => x === String(h)).length;
  const boxCount = () => Object.values(clipReg().frags).reduce((a, b) => a + b, 0);
  const settle = async () => { await until(() => !ev('window.__clipUI().busy') && !ev('window.__clipUI().seq'), 5000); await sleep(200); };
  const tapGem = async (h) => { await settle(); click($(`#clip-box [data-clip-gem="${h}"]`)); await sleep(150); };
  const tapSlot = async (i) => { await settle(); click($(`#clip-grid [data-clip-slot="${i}"]`)); await sleep(150); };
  const socket = async (h, i) => { await tapGem(h); await tapSlot(i); await until(() => slotsOf()[i] === String(h), 5000); await settle(); };
  const rowOf = (sel) => $(sel).closest('.obv-row').textContent;
  const openClip = async () => { click(clipIcon()); await sleep(300); assert.ok($('#app-clip').classList.contains('active'), 'app Presilha aberto'); };

  // ---- sem as regras v6.9.0: não existe Presilha ----
  await login('u123');
  assert.equal(clipIcon(), null, 'sem a Presilha: nenhum ícone na grade');
  await craft();
  assert.equal(clipReg(), undefined, 'sem as regras v6.9.0 a Presilha não é criada');
  assert.deepEqual([me().inv.barra_cobre, me().inv.quartzo], [1, 1], 'e os materiais voltam para o baú');
  assert.ok(toasts().some((t) => t.includes('v6.9.0')), 'avisa que as regras novas não estão publicadas');
  assert.equal(clipIcon(), null, 'continua sem app');
  console.log('✓ Presilha: sem as regras v6.9.0 ela não é criada e os materiais voltam');

  // ---- quem tem o Relógio não cria a Presilha ----
  await logout();
  await login('u777');
  ev('clearCraftGrid()');
  ev("placeCraftMaterial('barra_cobre', 0)");
  ev("placeCraftMaterial('quartzo', 3)");
  assert.equal($('#craft-do-btn').disabled, true, 'quem está com o Relógio: Craftar fica desativado');
  assert.ok($('#craft-result-name').textContent.includes('quem está com o Relógio'), 'e a Mesa diz por quê');
  ev('clearCraftGrid()');
  assert.equal(await clipAs('u777', () => okOr(window.__fake.setDoc(clipRef, { holder: 'u777', holderName: 'Caio', createdAt: { __ts: true }, frags: zeroFrags, slots: emptySlots, lastTrail: '' }))), 'negado', 'regras: o portador do Relógio não cria a Presilha');
  console.log('✓ Presilha: quem tem o Relógio de Bolso não pode criar a Presilha');

  // ---- nasce a Presilha (Ana monta a receita) ----
  await logout();
  rulesV69 = true;
  await login('u123');
  await craft();
  assert.ok(clipReg(), 'com as regras v6.9.0 a Presilha é criada');
  assert.deepEqual(Object.keys(clipReg()).sort(), ['createdAt', 'frags', 'holder', 'holderName', 'lastTrail', 'slots'], 'registro com exatamente os campos da regra');
  assert.deepEqual([clipReg().holder, clipReg().holderName, clipReg().lastTrail], ['u123', 'Ana', ''], 'de Ana, sem joias');
  assert.deepEqual(clipReg().frags, zeroFrags, 'nenhuma joia na caixa no começo');
  assert.deepEqual(clipReg().slots, emptySlots, 'e a grade nasce vazia (12 encaixes)');
  assert.deepEqual([me().inv[C], me().inv.barra_cobre, me().inv.quartzo], [1, undefined, undefined], 'o item entra no baú e os materiais saem');
  assert.ok(clipIcon(), 'o app Presilha aparece na grade');
  await until(() => Object.keys(store.oblivion_trails).length === 9, 5000);
  const past = {   // id do rastro → [hora, quando começou, até quando vale]
    oblivion_impostor_current: ['1', clock - 3 * H, null],
    oblivion_eyes_u999: ['2', clock - 130 * MIN, clock + 30 * MIN],
    oblivion_marks_u555: ['3', clock - 2 * H, null],
    oblivion_blackmail_u555: ['4', clock - H, clock + 60 * MIN],
    oblivion_pause_current: ['5', clock - 2 * MIN, clock + 3 * MIN],
    oblivion_illusion_u999: ['6', clock - 4 * H, null],
    oblivion_machines_u777: ['9', clock - 2 * H, clock + 4 * H],
    oblivion_replica_u777: ['10', clock + 20 * MIN - 3600000, clock + 20 * MIN],
    oblivion_channels_ch1: ['11', clock - 3 * H, null]
  };
  assert.deepEqual(Object.keys(store.oblivion_trails).sort(), Object.keys(past).map((k) => `birth_${k}`).sort(), 'o passado: um rastro por magia ativa no nascimento (a que já tinha acabado não entra)');
  for (const [k, [hour, at, untilMs]] of Object.entries(past)) {
    const t = store.oblivion_trails[`birth_${k}`];
    const m = k.match(/^(.*)_(current|u\d+|ch1)$/);
    assert.deepEqual([t.hour, t.at, t.untilMs, t.collectedBy, t.gained], [hour, at, untilMs, null, null], `rastro de ${k}: hora, início e fim`);
    assert.deepEqual(t.src, { col: m[1], id: m[2] }, `rastro de ${k}: qual efeito`);
  }
  assert.equal(await ev('clipBirthTrails()'), 0, 'o passado não entra duas vezes');
  assert.equal(Object.keys(store.oblivion_trails).length, 9, 'continuam 9 rastros');
  await openClip();
  assert.equal($('#clip-box-count').textContent, '0', 'painel: nenhuma joia na caixa');
  assert.equal($('#clip-grid-count').textContent, '0', 'painel: nenhuma joia na grade');
  assert.equal($$('#clip-grid [data-clip-slot]').length, 12, 'a grade tem 12 encaixes');
  assert.equal($$('#clip-box [data-clip-gem]').length, 11, 'a caixa mostra as 11 joias');
  assert.ok($('#clip-status').textContent.includes('Cada rastro coletado dá'), 'o painel explica que cada rastro dá 1 joia');
  assert.equal($$('#clip-panels [data-clip-collect]').length, 9, 'os 9 rastros do passado na lista, esperando por Coletar');
  assert.ok($('#clip-panels').textContent.includes('magia que já estava no mundo'), 'a ilusão, que já estava no mundo');
  assert.ok($('#clip-collect-all'), 'com mais de um rastro, há Coletar todos');
  assert.equal($$('#clip-panels [data-clip-use]').length, 10, 'as 10 horas da Presilha (a 3h e a 12h são do Relógio)');
  assert.ok($$('#clip-panels [data-clip-use]').every((b) => b.disabled), 'sem joia encaixada, toda skill está bloqueada');
  assert.equal($('#clip-panels [data-clip-use="3"]'), null, 'a 3h não se usa: só se desfaz');
  assert.equal($$('#clip-panels [data-clip-undo]').length, 0, 'e nada para desfazer');
  assert.equal($$('#clip-panels [data-clip-pair]').length, 0, 'nem skill combinada');
  assert.equal($('#clip-return-all').disabled, true, 'Devolver tudo fica desativado com a grade vazia');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.getDocs(allDms))), 'negado', 'sem joia da 2h ou da 8h encaixada, a Presilha não lê as conversas de todo mundo');
  console.log('✓ Presilha: nasce na Mesa de Trabalho (uma só no mundo); o passado vira rastro e, sem joia encaixada, toda skill está bloqueada');

  // ---- as regras v6.9.0 em miniatura ----
  const trailsQ = { col: 'oblivion_trails', filters: [] };
  assert.equal(await clipAs('u999', () => okOr(window.__fake.getDocs(trailsQ))), 'negado', 'quem não está com a Presilha não lê os rastros');
  assert.equal(await clipAs('u999', () => okOr(window.__fake.getDocs(trailsQ))), 'negado', 'nem quem está com o Relógio');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.getDocs(trailsQ))), 'ok', 'quem está com a Presilha lê');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.deleteDoc({ col: 'oblivion_trails', id: 'birth_oblivion_eyes_u999' }))), 'negado', 'rastro não se apaga');
  assert.equal(await clipAs('u999', () => okOr(window.__fake.updateDoc(clipRef, { holder: 'u999', holderName: 'Bia' }))), 'negado', 'quem não está com ela não passa a Presilha para si');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { holder: 'u777', holderName: 'Caio' }))), 'negado', 'e não entrega para quem está com o Relógio');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { frags: { ...zeroFrags, 2: 1 } }))), 'negado', 'não se ganha joia sem coletar um rastro');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { frags: { ...zeroFrags, 2: 1 }, lastTrail: 'birth_oblivion_eyes_u999' }))), 'negado', 'nem dizendo que coletou um rastro que já foi coletado');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { unlocked: ['2'] }))), 'negado', 'nem existe "liberação de vez": o registro só tem joias e grade');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.setDoc(clipRef, { holder: 'u123', holderName: 'Ana', createdAt: { __ts: true }, frags: zeroFrags, slots: emptySlots, lastTrail: '', unlocked: [] }))), 'negado', 'o registro não aceita campos fora da regra');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc({ col: 'oblivion_trails', id: 'birth_oblivion_illusion_u999' }, { collectedBy: 'u123', collectedAt: { __ts: true }, gained: 5 }))), 'negado', 'um rastro antigo não vale mais de 1 joia');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.addDoc({ col: 'oblivion_trails' }, trailDoc()))), 'negado', 'o uso da própria Presilha não deixa rastro (senão cada uso se pagaria)');
  assert.equal(await clipAs('u999', () => okOr(window.__fake.addDoc({ col: 'oblivion_trails' }, trailDoc({ untilMs: clock + 30 * MIN - 1 })))), 'negado', 'quem não tem a hora não deixa rastro');
  assert.equal(await clipAs('u999', () => okOr(window.__fake.addDoc({ col: 'oblivion_trails' }, trailDoc({ at: clock + 5 * MIN })))), 'negado', 'rastro com data no futuro não entra');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.addDoc({ col: 'oblivion_trails' }, { hour: '2', at: clock, untilMs: null, src: { col: 'oblivion_eyes', id: 'u999' }, collectedBy: null, gained: null }))), 'negado', 'o rastro tem de dizer até quando o efeito vale');
  console.log('✓ regras v6.9.0: rastro só de quem tem a hora e só do efeito que existe; não se apaga; a posse e as joias são conferidas');

  // ---- coletar: cada rastro vale 1 joia da hora, que vai para a caixa ----
  click($('#clip-collect-all'));
  await until(() => Object.values(store.oblivion_trails).every((t) => t.collectedBy === 'u123'), 10000);
  assert.ok(Object.values(store.oblivion_trails).every((t) => t.collectedBy === 'u123'), 'todos os rastros foram coletados');
  assert.deepEqual(clipReg().frags, { ...zeroFrags, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 9: 1, 10: 1, 11: 1 }, '1 joia para cada hora com rastro (a que já tinha acabado não entra)');
  assert.deepEqual(clipReg().slots, emptySlots, 'a grade continua vazia: a joia vai para a caixa');
  assert.deepEqual(Object.fromEntries(Object.entries(store.oblivion_trails).map(([id, t]) => [id.replace('birth_oblivion_', ''), t.gained])), { impostor_current: 1, eyes_u999: 1, marks_u555: 1, blackmail_u555: 1, pause_current: 1, illusion_u999: 1, machines_u777: 1, replica_u777: 1, channels_ch1: 1 }, 'cada rastro guardou quanto valeu: 1');
  assert.equal(clipReg().unlocked, undefined, 'não existe "liberação de vez" no registro');
  await sleep(300);
  assert.equal($('#clip-box-count').textContent, '9', 'painel: 9 joias na caixa');
  assert.equal($('#clip-grid-count').textContent, '0', 'painel: nenhuma na grade');
  assert.equal($$('#clip-panels [data-clip-collect]').length, 0, 'não há mais rastro para coletar');
  assert.ok($$('#clip-panels [data-clip-use]').every((b) => b.disabled), 'joia na caixa não libera a skill: é preciso encaixar na grade');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.getDocs(allDms))), 'negado', 'e joia solta na caixa não dá a leitura geral');
  clearToasts();
  await ev(`clipCollect('birth_oblivion_eyes_u999')`);
  assert.ok(toasts().some((t) => t.includes('já foi coletado')), 'coletar de novo não dá nada');
  assert.equal(clipReg().frags[2], 1, 'e as joias não mudam');
  console.log('✓ Presilha: cada rastro coletado vale 1 joia da hora, que fica na caixa; joia solta não libera nada');

  // ---- uso novo: o portador do Relógio usa a 2h e o rastro aparece para a Presilha ----
  clock += 1000;   // um segundo depois de a Presilha nascer: é um uso novo, não o passado
  await clipAs('u777', () => ev(`obvWriteTrail('2', { col: 'oblivion_eyes', id: 'u999', untilMs: ${store.oblivion_eyes.u999.untilMs} })`));   // o rastro tem de bater com o fim do olhar
  const newTrailId = Object.keys(store.oblivion_trails).find((id) => !id.startsWith('birth_'));
  assert.ok(newTrailId, 'o uso novo do portador deixa um rastro');
  assert.deepEqual([store.oblivion_trails[newTrailId].hour, store.oblivion_trails[newTrailId].at, store.oblivion_trails[newTrailId].collectedBy], ['2', clock, null], 'rastro do uso novo: hora, agora, ainda não coletado');
  await until(() => $$('#clip-panels [data-clip-collect]').length === 1, 5000);
  assert.ok($('#clip-panels').textContent.includes('uso novo'), 'no painel: uso novo');
  click($('#clip-panels [data-clip-collect]'));
  await until(() => store.oblivion_trails[newTrailId].collectedBy === 'u123', 5000);
  assert.deepEqual([clipReg().frags[2], store.oblivion_trails[newTrailId].gained], [2, 1], 'uso novo vale 1 joia');
  console.log('✓ Presilha: cada uso novo de uma hora (por quem a tem) deixa um rastro que vale 1 joia');

  // ---- a grade: encaixar, devolver, trocar, mover (cada troca é conferida pelas regras) ----
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { slots: ['2', ...Array(11).fill('')] }))), 'negado', 'regras: não se encaixa joia sem tirar da caixa');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { slots: ['2', ...Array(11).fill('')], frags: { ...clipReg().frags } }))), 'negado', 'nem sem tirar a joia certa da caixa');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { slots: ['2', '2', ...Array(10).fill('')], frags: { ...zeroFrags, 2: 0 } }))), 'negado', 'nem duas de uma vez');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { slots: Array(12).fill('2') }))), 'negado', 'nem 12 de uma vez');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { slots: ['x', ...Array(11).fill('')] }))), 'negado', 'a grade só aceita joias');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { slots: ['12', ...Array(11).fill('')] }))), 'negado', 'e só as 11 horas');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { slots: Array(11).fill('') }))), 'negado', 'a grade tem sempre 12 encaixes');
  await socket(2, 0);
  assert.deepEqual([boxOf(2), lvOf(2)], [1, 1], 'encaixar: a Safira sai da caixa e entra no encaixe 1');
  assert.equal($('#clip-grid-count').textContent, '1', 'painel: 1 joia na grade');
  assert.equal($('#clip-box-count').textContent, '9', 'painel: 9 na caixa');
  assert.equal($('#clip-panels [data-clip-use="2"]').disabled, false, 'com a joia encaixada, a 2h fica liberada');
  assert.ok(rowOf('#clip-panels [data-clip-use="2"]').includes('nível 1'), 'no nível 1');
  assert.equal($$('#clip-box [data-clip-gem="2"] .clip-pips i.on').length, 1, 'a caixa mostra 1 de 3 pontos acesos');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.getDocs(allDms))), 'ok', 'com a joia da 2h encaixada, a Presilha lê as conversas de todo mundo');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.getDocs(biaLedger))), 'ok', 'e o extrato');
  await socket(2, 1);
  assert.deepEqual([boxOf(2), lvOf(2)], [0, 2], 'segunda Safira: nível 2');
  assert.ok(rowOf('#clip-panels [data-clip-use="2"]').includes('nível 2'), 'a skill mostra o nível 2');
  assert.equal($$('#clip-box [data-clip-gem="2"] .clip-pips i.on').length, 2, '2 de 3 pontos acesos');
  assert.equal($$('#clip-panels [data-clip-pair]').length, 0, 'joias iguais lado a lado não formam skill combinada');
  await tapGem(4); await tapSlot(0);   // a Rubi entra no lugar da Safira
  await until(() => slotsOf()[0] === '4', 5000); await settle();
  assert.deepEqual([slotsOf().slice(0, 2), boxOf(2), boxOf(4)], [['4', '2'], 1, 0], 'trocar: a Rubi entra no lugar da Safira, que volta para a caixa');
  assert.equal($$('#clip-panels [data-clip-pair]').length, 1, 'joias diferentes lado a lado formam uma skill combinada');
  assert.equal($('#clip-panels [data-clip-pair]').dataset.clipPair, '2-4', 'Safira + Rubi');
  assert.ok(rowOf('#clip-panels [data-clip-pair]').includes('níveis 1 e 1'), 'cada uma no seu nível');
  await tapSlot(0); await tapSlot(5);   // pega a Rubi e leva para um encaixe vazio
  await until(() => slotsOf()[5] === '4', 5000); await settle();
  assert.deepEqual([slotsOf()[0], slotsOf()[5], boxOf(4)], ['', '4', 0], 'mover: a Rubi vai para outro encaixe vazio (a caixa não muda)');
  await tapSlot(5); await tapSlot(1);   // troca de lugar com a Safira
  await until(() => slotsOf()[1] === '4' && slotsOf()[5] === '2', 5000); await settle();
  assert.deepEqual([slotsOf()[1], slotsOf()[5], boxOf(2), boxOf(4)], ['4', '2', 1, 0], 'trocar de lugar: as duas joias trocam de encaixe');
  await tapSlot(1);   // pega a Rubi
  assert.ok($('#clip-unsocket'), 'com uma joia pega, aparece Devolver à caixa');
  click($('#clip-unsocket'));
  await until(() => slotsOf()[1] === '', 5000); await settle();
  assert.deepEqual([slotsOf()[1], boxOf(4)], ['', 1], 'devolver: a joia volta para a caixa');
  await socket(4, 1);
  clearToasts();
  click($('#clip-return-all'));
  await until(() => slotsOf().every((x) => x === ''), 5000); await settle();
  assert.deepEqual([boxOf(2), boxOf(4), slotsOf()], [2, 1, emptySlots], 'Devolver tudo: as joias voltam para a caixa');
  assert.ok(!toasts().some((t) => t.includes('Não dá para fazer isso') || t.includes('Não consegui mexer na grade')), 'sem aviso de erro nos encaixes vazios');
  assert.equal($('#clip-return-all').disabled, true, 'e o botão fica desativado com a grade vazia');
  console.log('✓ Presilha: a grade — encaixar, trocar, mover, trocar de lugar e devolver; cada troca é conferida pelas regras');

  // ---- usar a hora como se fosse o portador: gasta as joias encaixadas ----
  await socket(2, 0);   // nível 1
  clearToasts();
  await ev(`clipUse(2, { userUid: 'u777', userUid2: '' })`);   // Caio está com a Réplica: o poder é anulado e nada é gasto
  assert.ok(toasts().some((t) => t.includes('A Réplica anulou a 2h')), 'a Réplica de Caio anula o Olhos em você da Presilha');
  assert.deepEqual([store.oblivion_replica.u777.copy.hour, store.oblivion_replica.u777.copy.from, store.oblivion_eyes.u777], [2, 'u123', undefined], 'a cópia fica guardada na Réplica dele; nenhum olhar foi aberto');
  assert.deepEqual([slotsOf()[0], boxOf(2)], ['2', 1], 'sem efeito, sem gasto: a joia continua encaixada');

  // a 5h: a pausa do passado valeu 1; Caio abre mais uma
  const t0 = clipReg().createdAt.toMillis();   // o instante em que a Presilha nasceu
  clock += 4 * MIN;   // a pausa que já estava no mundo acabou
  await logout();
  await login('u777');
  const pz = await ev('obvDoPausa()');
  assert.equal(pz.ok, true, 'Caio (o Relógio) abre uma pausa');
  await ev(`obvWriteTrail('5', ${JSON.stringify(pz.trail)})`);
  clock += 6 * MIN;   // e ela acaba
  clock = Math.max(clock, t0 + 21 * MIN);   // a Réplica de Caio (20 min) já não vale
  await logout();
  await login('u123');
  await openClip();
  for (const id of Object.keys(store.oblivion_trails).filter((k) => store.oblivion_trails[k].hour === '5' && !k.startsWith('birth_'))) {
    await ev(`clipCollect('${id}')`);
    assert.equal(store.oblivion_trails[id].collectedBy, 'u123', 'o rastro da pausa nova foi coletado');
  }
  assert.equal(boxOf(5), 2, '2 joias da 5h: a do passado e a da pausa nova');
  assert.deepEqual([slotsOf()[0], boxOf(2)], ['2', 1], 'a joia da 2h continua encaixada depois de trocar de aparelho');

  // O Relógio (Caio) usa a hora: o rastro aparece; Ana toca em Coletar e ganha 1 joia
  const collectNew = async (hour, trail) => {
    await clipAs('u777', () => ev(`obvWriteTrail('${hour}', ${JSON.stringify(trail)})`));
    const id = Object.entries(store.oblivion_trails).filter(([, t]) => !t.collectedBy && t.hour === String(hour)).sort((a, b) => b[1].at - a[1].at)[0]?.[0];
    assert.ok(id, `o uso da ${hour}h pelo Relógio deixou um rastro`);
    await ev(`clipCollect('${id}')`);
    assert.equal(store.oblivion_trails[id].collectedBy, 'u123', `o rastro da ${hour}h foi coletado`);
  };

  const trailsNow = Object.keys(store.oblivion_trails).length;
  await ev(`clipUse(2, { userUid: 'u555', userUid2: 'u999' })`);
  const eyes = store.oblivion_eyes.u555;
  assert.deepEqual([eyes.target, eyes.targetName, eyes.holder, eyes.companion, eyes.companionName], ['u555', 'Davi', 'u123', 'u999', 'Bia'], 'Olhos em você (Presilha): sobre Davi, com Bia olhando junto');
  assert.ok(Math.abs(eyes.untilMs - (clock + 60 * MIN)) < 5000, 'nível 1: vale por 1 h (o Relógio dá 2 h)');
  assert.deepEqual([slotsOf()[0], boxOf(2)], ['', 1], 'custou a joia encaixada da 2h; a da caixa fica');
  assert.deepEqual([...eyes.rooms].sort(), ['dm_u555_u777', 'dm_u555_u999'], 'o olhar já nasce com as conversas de Davi');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.getDocs(allDms))), 'negado', 'sem joia da 2h nem da 8h encaixada, não lê mais as conversas de todo mundo');
  assert.equal(Object.keys(store.oblivion_trails).length, trailsNow, 'o uso da própria Presilha não deixa rastro');

  // ---- nível 3: três joias encaixadas → a skill rende mais (e gasta as três) ----
  await collectNew(2, { col: 'oblivion_eyes', id: 'u999', untilMs: store.oblivion_eyes.u999.untilMs });
  await collectNew(2, { col: 'oblivion_eyes', id: 'u999', untilMs: store.oblivion_eyes.u999.untilMs });
  assert.equal(boxOf(2), 3, '3 Safiras na caixa');
  await clipAs('u777', () => ev(`obvWriteTrail('2', { col: 'oblivion_eyes', id: 'u999', untilMs: ${store.oblivion_eyes.u999.untilMs} })`));
  const fullId = Object.entries(store.oblivion_trails).filter(([, t]) => !t.collectedBy && t.hour === '2').sort((a, b) => b[1].at - a[1].at)[0][0];
  clearToasts();
  await ev(`clipCollect('${fullId}')`);
  assert.ok(toasts().some((t) => t.includes('já tem 3 joias dessa hora')), 'com 3 joias (na caixa e na grade), o rastro não dá mais joia');
  assert.equal(store.oblivion_trails[fullId].collectedBy, null, 'e o rastro continua esperando');
  await socket(2, 0); await socket(2, 1); await socket(2, 2);
  assert.deepEqual([boxOf(2), lvOf(2)], [0, 3], 'três Safiras encaixadas: nível 3');
  assert.ok(rowOf('#clip-panels [data-clip-use="2"]').includes('nível 3'), 'a skill mostra o nível 3');
  assert.equal($$('#clip-box [data-clip-gem="2"] .clip-pips i.on').length, 3, '3 de 3 pontos acesos');
  await ev(`clipUse(2, { userUid: 'u444', userUid2: '' })`);
  assert.ok(Math.abs(store.oblivion_eyes.u444.untilMs - (clock + 3 * H)) < 5000, 'nível 3: vale por 3 h');
  assert.deepEqual([slotsOf().slice(0, 3), boxOf(2)], [['', '', ''], 0], 'gastou as três joias encaixadas');
  clearToasts();
  await ev(`clipUse(2, { userUid: 'u444', userUid2: '' })`);
  assert.ok(toasts().some((t) => t.includes('Essa skill está bloqueada')), 'gastou as joias: a 2h volta a ficar bloqueada');
  assert.equal(Object.keys(store.oblivion_trails).length, trailsNow + 3, 'e o uso da própria Presilha não deixa rastro');
  console.log('✓ Presilha: usa a hora como se fosse o portador; o nível (1 a 3 joias encaixadas) muda o efeito e usar gasta todas as joias encaixadas');

  // ---- 5h: a pausa no nível 1 dura 3 min ----
  await socket(5, 0);
  await ev(`clipUse(5, {})`);
  assert.deepEqual([store.oblivion_pause.current.holder, Math.round((store.oblivion_pause.current.untilMs - clock) / 60000), slotsOf()[0]], ['u123', 3, ''], 'Pausa (Presilha): aberta por Ana, 3 min no nível 1, custou a joia encaixada');
  clearToasts();
  await ev(`clipUse(5, {})`);
  assert.ok(toasts().some((t) => t.includes('Essa skill está bloqueada')), 'sem joia encaixada, a 5h está bloqueada');
  await socket(5, 0);
  clearToasts();
  await ev(`clipUse(5, {})`);
  assert.ok(toasts().some((t) => t.includes('A pausa já está valendo')), 'a 5h não abre duas vezes');
  assert.deepEqual([slotsOf()[0], boxOf(5)], ['5', 0], 'e não gasta');

  // ---- 11h: no nível 1 o espaço aceita mensagens de até 1000 caracteres ----
  await socket(11, 0);
  assert.equal(await clipAs('u123', () => okOr(window.__fake.setDoc({ col: 'oblivion_channels', id: 'ch9' }, { target: 'u555', targetName: 'Davi', open: true, createdAt: { __ts: true }, lastAt: { __ts: true }, lastFrom: 'holder', maxLen: 1500 }))), 'negado', 'regras: com 1 joia da 11h encaixada (nível 1), o espaço não pode aceitar 1500');
  await ev(`clipUse(11, { userUid: 'u999', text: 'x'.repeat(1500) })`);
  const myChan = Object.keys(store.oblivion_channel_keys).find((id) => id !== 'ch1' && store.oblivion_channel_keys[id].holder === 'u123');
  assert.ok(myChan && store.oblivion_channels[myChan].target === 'u999', 'Comunicação (Presilha): espaço reservado com Bia');
  assert.equal(store.oblivion_channels[myChan].maxLen, 1000, 'nível 1: o espaço aceita até 1000 caracteres');
  assert.equal(Object.values(store[`oblivion_channels/${myChan}/messages`])[0].text.length, 1000, 'a primeira mensagem foi cortada em 1000');
  assert.equal(slotsOf()[0], '', 'custou a joia encaixada da 11h');
  assert.equal(await clipAs('u999', () => okOr(window.__fake.addDoc({ col: `oblivion_channels/${myChan}/messages` }, { from: 'target', text: 'y'.repeat(1001), at: { __ts: true } }))), 'negado', 'regras: no espaço de nível 1, mensagem maior que 1000 não entra');

  // ---- 6h pelo aviso: no nível 1, até 3 posts e 3 mensagens ----
  await socket(6, 0);
  click($('#clip-panels [data-clip-use="6"]'));
  await sleep(350);
  assert.equal($('#obv-pop-title').textContent, '6h — Ilusão (Presilha · nível 1)', 'aviso da 6h pela Presilha');
  assert.equal($('#obv-pop-cost').textContent, 'Gasta 1 joia encaixada da 6h · nível 1: até 3 posts e 3 mensagens', 'aviso mostra o custo e o que o nível rende');
  setVal($('#obv-user'), 'u555');
  await sleep(250);
  $('#obv-il-name').value = 'Falso';
  $('#obv-il-gold').value = '100';
  $('#obv-il-posts').value = ['p1', 'p2', 'p3', 'p4'].join('\n');
  $('#obv-il-msgs').value = ['Bia: m1', 'Bia: m2', 'Bia: m3', 'Bia: m4'].join('\n');
  $('#obv-pop-ok').click();
  await until(() => !!store.oblivion_illusion.u555, 5000);
  assert.deepEqual([store.oblivion_illusion.u555.name, store.oblivion_illusion.u555.gold, store.oblivion_illusion.u555.posts.length, store.oblivion_illusion_private.u555.holder, store.oblivion_illusion_private.u555.messages.length], ['Falso', 100, 3, 'u123', 3], 'Ilusão (Presilha): montada para Davi, com 3 posts e 3 mensagens (nível 1)');
  assert.equal(slotsOf()[0], '', 'custou a joia encaixada da 6h');
  assert.ok(!$('#oblivion-popup').classList.contains('active'), 'o aviso fecha ao confirmar');

  // ---- 9h: no nível 1, uma máquina de até 6 passos ----
  await socket(9, 0);
  await ev(`clipUse(9, { mcSteps: [{ item: '${CM[0]}', from: 'u123', action: 'coletar', arg: '' }], mcEveryMin: 5, mcName: 'Teste' })`);
  assert.deepEqual([store.oblivion_machines.u123.holder, store.oblivion_machines.u123.machines.length, store.oblivion_machines.u123.machines[0].steps[0].item, slotsOf()[0]], ['u123', 1, CM[0], ''], 'Mecanismo (Presilha): a máquina de Ana, com um item emprestado do baú dela; custou a joia');
  const noMore = await ev(`obvDoMecanismo({ mcSteps: [{ item: '${CM[0]}', from: 'u123', action: 'coletar', arg: '' }], mcEveryMin: 5 })`);
  assert.deepEqual([noMore.ok, noMore.text], [false, 'Você não tem joia da 9h encaixada na grade para montar uma máquina.'], 'sem joia da 9h encaixada, não monta outra máquina');
  ev(`window.__obvUI().machines.machines[0].nextAt = ${clock}`);   // a máquina chegou a hora
  await ev('obvMachineTick()');
  assert.equal(store.oblivion_machines.u123.machines[0].runs, 1, 'a máquina que a Presilha já montou continua trabalhando sem gastar de novo');
  await collectNew(9, { col: 'oblivion_machines', id: 'u777', untilMs: store.oblivion_machines.u777.untilMs });
  await socket(9, 0);
  const mcDoc = { col: 'oblivion_machines', id: 'u123' };
  const mcNow = store.oblivion_machines.u123;
  const mk = (n, steps) => ({ ...mcNow, machines: Array.from({ length: n }, (_, i) => ({ ...mcNow.machines[0], id: `x${i}`, steps: Array.from({ length: steps }, () => mcNow.machines[0].steps[0]) })) });
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(mcDoc, mk(2, 1)))), 'negado', 'regras: com 1 joia da 9h encaixada, a segunda máquina não passa');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(mcDoc, mk(1, 7)))), 'negado', 'nem uma máquina de 7 passos (nível 1: até 6)');
  assert.equal(store.oblivion_machines.u123.machines.length, 1, 'e a máquina continua como estava');
  console.log('✓ Presilha: 5h, 11h, 6h e 9h no nível 1 — menos que o Relógio; as regras conferem o nível');

  // ---- skill combinada: as duas horas em um só procedimento ----
  await ev(`clipCollect('${fullId}')`);   // a caixa da 2h abriu: o rastro que estava esperando entra
  assert.equal(boxOf(2), 1, '1 Safira na caixa');
  await socket(2, 0); await socket(10, 1);   // Safira e Diamante lado a lado
  assert.equal($('#clip-panels [data-clip-pair]').dataset.clipPair, '2-10', 'Safira + Diamante');
  click($('#clip-panels [data-clip-pair]'));
  await sleep(400);
  assert.ok($('#oblivion-popup').classList.contains('active'), 'abre o aviso da skill combinada');
  assert.equal($('#obv-pop-title').textContent, '💙 Safira + 💎 Diamante — passo 1 de 2', 'passo 1: a primeira joia');
  assert.ok($('#obv-pop-text').textContent.includes('(nível 1)'), 'cada uma no seu nível');
  assert.equal($('#obv-pop-cost').textContent, 'Gasta 1 da 2h + 1 da 10h · nível 1: Olhos por 1 h', 'o aviso mostra o custo das duas');
  assert.equal($('#obv-pop-ok').textContent, 'Próxima joia →', 'botão para a próxima joia');
  assert.equal($('#obv-pop-back').hidden, true, 'no primeiro passo não há Voltar');
  setVal($('#obv-user'), 'u555');
  await sleep(250);
  $('#obv-pop-ok').click();
  await sleep(400);
  assert.equal($('#obv-pop-title').textContent, '💙 Safira + 💎 Diamante — passo 2 de 2', 'passo 2: a segunda joia');
  assert.equal($('#obv-pop-ok').textContent, 'Usar as duas', 'botão final');
  assert.equal($('#obv-pop-back').hidden, false, 'no segundo passo há Voltar');
  $('#obv-pop-ok').click();
  await until(() => lvOf(2) === 0 && lvOf(10) === 0, 8000);
  assert.ok(Math.abs(store.oblivion_eyes.u555.untilMs - (clock + 60 * MIN)) < 5000 && store.oblivion_eyes.u555.holder === 'u123', 'a 2h aconteceu (Olhos em Davi por 1 h)');
  assert.deepEqual([store.oblivion_replica.u123.holder, Math.round((store.oblivion_replica.u123.untilMs - clock) / 60000)], ['u123', 30], 'a 10h aconteceu (Réplica por 30 min, nível 1)');
  assert.deepEqual(slotsOf().slice(0, 2), ['', ''], 'e as duas joias foram gastas');
  // a parte que falha não gasta a sua joia: a 5h não abre duas vezes, a 2h acontece
  await collectNew(2, { col: 'oblivion_eyes', id: 'u999', untilMs: store.oblivion_eyes.u999.untilMs });
  await socket(5, 1);   // a Água-marinha (5h) está na caixa: vai para o encaixe 2
  await socket(2, 0);   // a Safira (2h) entra no encaixe ao lado
  assert.equal($('#clip-panels [data-clip-pair]').dataset.clipPair, '2-5', 'Safira + Água-marinha');
  click($('#clip-panels [data-clip-pair]'));
  await sleep(400);
  assert.equal($('#obv-pop-title').textContent, '💙 Safira + 💠 Água-marinha — passo 1 de 2', 'passo 1: a 2h');
  setVal($('#obv-user'), 'u444');
  await sleep(250);
  $('#obv-pop-ok').click();
  await sleep(400);
  assert.equal($('#obv-pop-title').textContent, '💙 Safira + 💠 Água-marinha — passo 2 de 2', 'passo 2: a 5h');
  clearToasts();
  $('#obv-pop-ok').click();
  await until(() => lvOf(2) === 0, 8000);
  await sleep(300);
  assert.ok(Math.abs(store.oblivion_eyes.u444.untilMs - (clock + 60 * MIN)) < 5000, 'a 2h aconteceu (Olhos em Elis por 1 h)');
  assert.ok(toasts().some((t) => t.includes('A pausa já está valendo')), 'a 5h não: a pausa já estava valendo');
  assert.deepEqual([slotsOf()[1], lvOf(5)], ['5', 1], 'só a joia da 2h foi gasta; a da 5h continua encaixada');
  console.log('✓ Presilha: skill combinada — as duas horas em um só procedimento, cada uma no seu nível; a joia só é gasta se a sua parte aconteceu');

  // ---- 8h na pausa aberta pela Presilha: cada transferência gasta as joias da 8h encaixadas ----
  const goldDavi = store.users.u555.gold, goldBia = store.users.u999.gold;
  await collectNew(8, { col: 'users', id: 'u555', instant: true });
  await collectNew(8, { col: 'users', id: 'u555', instant: true });
  await collectNew(8, { col: 'users', id: 'u555', instant: true });
  assert.equal(boxOf(8), 3, 'três Esmeraldas na caixa');
  await socket(8, 0);
  await ev('obvPauseOpen()');
  await sleep(300);
  assert.ok($('#obv-pause-modal').classList.contains('active'), 'abre o painel de transferências da pausa');
  assert.ok($('#obv-pz-msg').textContent.includes('cada transferência gasta todas as joias da 8h encaixadas na grade (você tem 1)'), 'o painel avisa o custo');
  const transfer = async (gold) => {
    setVal($('#obv-pz-from'), 'u555');
    await sleep(250);   // o baú da origem carrega
    setVal($('#obv-pz-to'), 'u999');
    $('#obv-pz-gold').value = String(gold);
    const before = $('#obv-pz-msg').textContent;
    click($('#obv-pz-go'));
    await until(() => $('#obv-pz-msg').textContent !== before, 5000);
    return $('#obv-pz-msg').textContent;
  };
  assert.ok((await transfer(10)).includes('Transferido de Davi para Bia'), '1ª transferência: 10 gold de Davi para Bia');
  assert.deepEqual([slotsOf()[0], boxOf(8)], ['', 2], 'custou a joia encaixada da 8h');
  assert.ok((await transfer(15)).includes('A Presilha só transfere durante a pausa com pelo menos 1 joia da 8h encaixada na grade'), 'sem joia da 8h encaixada, não transfere');
  await socket(8, 0);
  assert.ok((await transfer(20)).includes('Transferido de Davi para Bia'), '2ª transferência: mais 20 gold');
  assert.deepEqual([slotsOf()[0], boxOf(8)], ['', 1], 'custou mais 1 joia encaixada');
  assert.deepEqual([store.users.u555.gold, store.users.u999.gold], [goldDavi - 30, goldBia + 30], 'o gold se moveu');
  $('#obv-pause-modal .close-modal')?.click();
  await sleep(100);
  console.log('✓ Presilha: na pausa que ela abriu, cada transferência gasta as joias da 8h encaixadas');

  // ---- 8h: o Teletransporte da Presilha move tudo, inclusive mensagens privadas ----
  await socket(8, 0);
  await ev(`clipUse(8, { userUid: 'u555', userUid2: 'u999', gold: 5, picks: [], posts: [], msgs: ['dm_u555_u777|dm2'] })`);
  const moved = Object.values(store.dm_u777_u999 || {})[0];
  assert.ok(moved, 'a mensagem privada de Davi foi para a conversa de Caio com Bia');
  assert.deepEqual([moved.userId, moved.authorName, moved.text, store.dm_u555_u777?.dm2], ['u999', 'Bia', 'enc(segredo do Davi para Caio)', undefined], 'com o nome de quem recebe; saiu da conversa de origem');
  assert.deepEqual([store.dms.dm_u555_u777, store.dms.dm_u777_u999?.members], [undefined, ['u777', 'u999']], 'o resumo das conversas acompanha');
  assert.deepEqual([slotsOf()[0], boxOf(8)], ['', 0], 'custou a joia encaixada da 8h');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.getDocs(allDms))), 'negado', 'gastou a joia: não lê mais as conversas de todo mundo');
  console.log('✓ Presilha: a 8h move gold, itens, posts e mensagens — inclusive as privadas');

  // ---- desfazer a magia: também gasta as joias encaixadas ----
  const undo = async (h, target, gone, ms = 5000) => {
    await sleep(250);
    const btn = $(`#clip-panels [data-clip-undo="${h}"][data-clip-target="${target}"]`);
    assert.ok(btn, `botão Desfazer da ${h}h (${target})`);
    click(btn);
    await sleep(250);
    assert.ok($('#confirm-modal').classList.contains('active'), `a ${h}h pede confirmação`);
    $('#confirm-ok-btn').click();
    await until(gone, ms);
    assert.ok(gone(), `a ${h}h foi desfeita`);
    await until(() => lvOf(h) === 0, 5000);   // a joia é gasta logo depois
  };
  await collectNew(11, { col: 'oblivion_channels', id: 'ch1', untilMs: null });
  await socket(11, 0);
  await undo(11, myChan, () => !store.oblivion_channels[myChan] && !store.oblivion_channel_keys[myChan] && !Object.keys(store[`oblivion_channels/${myChan}/messages`] || {}).length);   // (a coleção vazia continua existindo no banco de mentira)
  assert.equal(lvOf(11), 0, 'custou a joia encaixada da 11h');
  await undo(5, 'current', () => !store.oblivion_pause.current);
  assert.equal(lvOf(5), 0, 'custou a joia encaixada da 5h');
  await socket(3, 0);
  await undo(3, 'u555', () => !store.oblivion_marks.u555);
  assert.equal(lvOf(3), 0, 'custou a joia encaixada da 3h');
  await collectNew(6, { col: 'oblivion_illusion', id: 'u999', untilMs: null });
  await socket(6, 0);
  await undo(6, 'u555', () => !store.oblivion_illusion.u555 && !store.oblivion_illusion_private.u555);
  assert.equal(lvOf(6), 0, 'custou a joia encaixada da 6h');
  await socket(9, 0);   // (a joia da 9h voltou para a caixa quando a Safira tomou o encaixe)
  await undo(9, 'u123', () => !store.oblivion_machines.u123);
  assert.equal(lvOf(9), 0, 'custou a joia encaixada da 9h');
  await collectNew(2, { col: 'oblivion_eyes', id: 'u999', untilMs: store.oblivion_eyes.u999.untilMs });
  await socket(2, 0);
  await undo(2, 'u555', () => !store.oblivion_eyes.u555);
  assert.equal(lvOf(2), 0, 'custou a joia encaixada da 2h');
  assert.deepEqual([store.oblivion_illusion.u999.name, store.oblivion_machines.u777.machines.length, store.oblivion_channels.ch1.open], ['Falsa', 1, true], 'a magia dos outros continua como estava');
  assert.deepEqual(slotsOf(), emptySlots, 'a grade ficou vazia: cada uso gastou as suas joias');
  console.log('✓ Presilha: desfaz a magia em andamento (11h, 5h, 3h, 6h, 9h, 2h), cada vez gastando as joias encaixadas');

  // ---- 1h: a marca já aberta (rastro do passado) — coletar e desfazer ----
  await collectNew(1, { col: 'oblivion_impostor', id: 'current', untilMs: null });
  assert.equal(boxOf(1), 2, 'duas joias da 1h (a do passado e a nova)');
  await socket(1, 0);
  const fragsBefore1 = JSON.stringify(clipReg().frags);
  await undo(1, 'current', () => !store.oblivion_impostor.current && !store.oblivion_impostor_keys.current, 20000);
  assert.equal(lvOf(1), 0, 'custou a joia encaixada da 1h');
  const diaryLeft = Object.entries(store).filter(([k]) => k.startsWith('oblivion_impostor_log')).flatMap(([k, m]) => Object.keys(m).map((id) => `${k}/${id}`));   // (as coleções vazias continuam existindo no banco de mentira)
  assert.deepEqual(diaryLeft, [], 'o diário da marca foi apagado');
  assert.deepEqual([store.oblivion_marks.u555.holder, store.oblivion_pause.current.holder, store.oblivion_eyes.u555.holder, store.oblivion_replica.u777.copy], ['u777', 'u123', 'u777', null], 'o que a Presilha desfez durante a marca voltou ao que era');
  assert.deepEqual([store.oblivion_illusion.u555, store.oblivion_machines.u123, store.oblivion_channels[myChan], store.oblivion_replica.u123], [undefined, undefined, undefined, undefined], 'o que a Presilha criou durante a marca sumiu');
  assert.deepEqual([store.dm_u555_u777?.dm2?.userId, Object.keys(store.dm_u777_u999 || {}).length, store.dms.dm_u555_u777?.members, store.dms.dm_u777_u999], ['u555', 0, ['u555', 'u777'], undefined], 'a conversa privada que a 8h levou voltou para onde estava');
  assert.deepEqual([store.users.u555.gold, store.users.u999.gold], [goldDavi, goldBia], 'e o gold que as transferências moveram');
  assert.deepEqual([me().inv.barra_cobre, me().inv.quartzo], [1, 1], 'a conta de Ana voltou ao que era antes da marca');
  assert.equal(JSON.stringify(clipReg().frags), fragsBefore1, 'o registro da Presilha e os rastros não voltam no tempo');
  clock += 11000;   // o app só repõe o item da Presilha de 10 em 10 s
  await tick();
  await until(() => me().inv[C] === 1, 5000);
  assert.equal(me().inv[C], 1, 'o registro é a verdade: o item da Presilha volta para o baú de quem está com ela');
  console.log('✓ Presilha: a 1h já ativa funciona depois de coletar o rastro dela; desfaz a marca de qualquer um e o app inteiro volta ao que era');

  // ---- posse: quem tem uma arma do Oblívio não tem a outra ----
  assert.ok((await forge(FORGE_CODE || 'qualquer')).includes('Quem está com a Presilha não pode forjar o Relógio'), 'Ana, com a Presilha, não forja o Relógio');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.setDoc({ col: 'oblivion_weapons', id: W }, { holder: 'u123', holderName: 'Ana', forgedAt: { __ts: true }, codeHash: window.__hash }))), 'negado', 'regras: quem está com a Presilha não forja o Relógio');
  clearToasts();
  await ev(`clipGiftTo('u777', 'Caio')`);
  assert.ok(toasts().some((t) => t.includes('Quem está com o Relógio não pode receber a Presilha')), 'e não entrega a Presilha a quem está com o Relógio');
  assert.equal(clipReg().holder, 'u123', 'a Presilha continua com Ana');
  // presente de verdade, pelo app: Ana abre uma pausa (o presente tem de encerrar o que estava ativo em nome dela)
  await logout();
  await login('u777');
  const pz2 = await ev('obvDoPausa()');
  assert.equal(pz2.ok, true, 'Caio abre uma pausa');
  await ev(`obvWriteTrail('5', ${JSON.stringify(pz2.trail)})`);
  clock += 6 * MIN;   // e ela acaba
  await logout();
  await login('u123');
  await openClip();
  await collectNew(5, { col: 'oblivion_pause', id: 'current', untilMs: store.oblivion_pause.current.untilMs });
  await socket(5, 0);
  await ev(`clipUse(5, {})`);
  assert.equal(store.oblivion_pause.current.holder, 'u123', 'Ana abre a pausa com a Presilha');
  await collectNew(2, { col: 'oblivion_eyes', id: 'u999', untilMs: store.oblivion_eyes.u999.untilMs });
  await collectNew(11, { col: 'oblivion_channels', id: 'ch1', untilMs: null });
  await collectNew(6, { col: 'oblivion_illusion', id: 'u999', untilMs: null });
  await socket(2, 1); await socket(11, 2);   // duas joias ficam na grade; a Opala fica na caixa
  await sleep(300);   // (o registro da Presilha acabou de mudar: o app se redesenha antes de abrir a escolha)
  click($('#clip-gift-btn'));
  await sleep(350);
  assert.ok(!$('#clip-gift-box').hidden, 'abre a escolha de quem vai receber');
  setVal($('#clip-gift-user'), 'u999');
  click($('#clip-gift-go'));
  await sleep(250);
  assert.ok($('#confirm-modal').classList.contains('active'), 'pede confirmação');
  $('#confirm-ok-btn').click();
  await until(() => clipReg().holder === 'u999', 8000);
  assert.deepEqual([clipReg().holder, clipReg().holderName, me().inv[C]], ['u999', 'Bia', undefined], 'a Presilha passou para Bia; saiu do baú de Ana');
  assert.equal(store.oblivion_pause.current, undefined, 'o que estava ativo em nome de Ana foi encerrado antes');
  assert.deepEqual([clipReg().slots.slice(0, 3), boxOf(2), boxOf(11), boxOf(6)], [['', '2', '11'], 0, 0, 1], 'as joias e a grade vão junto');
  assert.ok(Object.values(store.gifts).some((g) => g.materialId === C && g.to === 'u999' && g.status === 'pending' && g.from === 'u123'), 'o presente fica esperando por Bia');
  await sleep(400);
  assert.equal(clipIcon(), null, 'o app sumiu da tela de Ana');
  assert.ok(!$('#app-clip').classList.contains('active'), 'e fechou');
  await logout();
  await login('u999');
  await until(() => store.users.u999.inv[C] === 1, 5000);
  assert.equal(store.users.u999.inv[C], 1, 'Bia recebe a Presilha no baú');
  assert.ok(Object.values(store.gifts).every((g) => g.status === 'claimed'), 'e o presente é marcado como recebido');
  assert.ok(clipIcon(), 'o app Presilha aparece na tela de Bia');
  await openClip();
  assert.deepEqual([$('#clip-box-count').textContent, $('#clip-grid-count').textContent, boxOf(1), boxOf(4), boxOf(6), boxOf(2), boxOf(11)], ['3', '2', 1, 1, 1, 0, 0], 'com as joias que foram junto (3 na caixa: 1h, 4h e 6h; 2 na grade: 2h e 11h)');
  assert.equal(await ev('clipCraftBlock()'), 'ela já está com você', 'Bia não cria outra');
  // guardar: o registro fica sem portador; quem montar a receita fica com ela
  store.users.u999.inv.__regression_material = 3; // um mapa não vazio não deve conservar a Presilha
  click($('#clip-store-btn'));
  await sleep(250);
  assert.ok($('#confirm-modal').classList.contains('active'), 'guardar pede confirmação');
  assert.ok($('#confirm-message').textContent.includes('a sua conta continua como está'), 'explica que a conta fica');
  $('#confirm-ok-btn').click();
  await until(() => clipReg().holder === '', 8000);
  assert.deepEqual([clipReg().holder, clipReg().holderName, store.users.u999.inv[C]], ['', '', undefined], 'guardada: sem portador e fora do baú');
  assert.equal(store.users.u999.inv.__regression_material, 3, 'guardar preserva os outros materiais');
  assert.deepEqual([clipReg().slots.slice(0, 3), boxOf(6)], [['', '2', '11'], 1], 'as joias e a grade continuam no registro');
  await sleep(400);
  assert.equal(clipIcon(), null, 'sem a Presilha: nenhum ícone');
  // quem não está com ela não fica com o item no baú
  store.users.u777.inv[C] = 1;
  await logout();
  await login('u777');
  await until(() => store.users.u777.inv[C] === undefined, 5000);
  assert.equal(store.users.u777.inv[C], undefined, 'o registro é a verdade: Caio não fica com a Presilha no baú');
  assert.equal(icon() !== null, true, 'Caio continua com o app Relógio');
  ev('clearCraftGrid()');
  ev("placeCraftMaterial('barra_cobre', 0)");
  ev("placeCraftMaterial('quartzo', 3)");
  assert.equal($('#craft-do-btn').disabled, true, 'e, com o Relógio, não pode ficar com a Presilha');
  ev('clearCraftGrid()');
  // Ana monta a receita de novo: a Presilha guardada passa para ela
  await logout();
  await login('u123');
  clearToasts();
  await craft();
  assert.deepEqual([clipReg().holder, clipReg().holderName, me().inv[C]], ['u123', 'Ana', 1], 'quem monta a receita fica com a Presilha guardada');
  assert.deepEqual([me().inv.barra_cobre, me().inv.quartzo], [undefined, undefined], 'e gasta os materiais de novo');
  assert.ok(toasts().some((t) => t.includes('estava guardada')), 'avisa que ela já existia');
  const trailCount = Object.keys(store.oblivion_trails).length;
  assert.equal(await ev('clipBirthTrails()'), 0, 'sem novo passado: os rastros continuam os mesmos');
  assert.equal(Object.keys(store.oblivion_trails).length, trailCount, 'e nenhum rastro novo');
  assert.ok(clipIcon(), 'o app volta para a tela de Ana');
  console.log('✓ Presilha: uma arma do Oblívio exclui a outra; presente só pelo app; guardar e criar de novo na Mesa');

  // ---- a Presilha só desfaz marca ABERTA: a que já está voltando termina sozinha com quem a abriu ----
  await openClip();
  const markRef15 = { col: 'oblivion_impostor', id: 'current' };
  const keyRef15 = { col: 'oblivion_impostor_keys', id: 'current' };
  const markNow = () => store.oblivion_impostor.current;
  const markKeyNow = () => store.oblivion_impostor_keys.current;
  const logLeft15 = () => Object.keys(store).filter((k) => k.startsWith('oblivion_impostor_log/')).reduce((n, k) => n + Object.keys(store[k]).length, 0);
  await clipAs('u777', () => window.__fake.setDoc(keyRef15, { id: 'mark2', holder: 'u777' }));
  await clipAs('u777', () => window.__fake.setDoc(markRef15, { id: 'mark2', target: 'u999', targetName: 'Bia', openedAt: clock, status: 'open', as: null }));
  await collectNew(1, { col: 'oblivion_impostor', id: 'current', untilMs: null });
  assert.equal(boxOf(1), 2, 'duas joias da 1h');
  await socket(1, 0);
  await sleep(300);
  assert.equal($$('#clip-panels [data-clip-undo="1"]').length, 1, 'com a marca aberta e joia da 1h encaixada, a Presilha oferece Desfazer');
  await clipAs('u777', () => window.__fake.updateDoc(markRef15, { status: 'closing', closingAt: clock }));   // a volta começou e parou no meio
  await sleep(200);
  await tick();   // (no app de verdade, o intervalo de 1 s redesenha o painel)
  assert.equal(markNow().status, 'closing', 'a marca ficou voltando');
  assert.equal($$('#clip-panels [data-clip-undo="1"]').length, 0, 'a Presilha não oferece uma marca que já está voltando');
  assert.equal(await okOr(ev('clipUndoRun(1, "current")')), 'negado', 'e não a desfaz');
  assert.equal(lvOf(1), 1, 'nem gasta a joia');
  await logout();
  await login('u777');   // Caio, que abriu a marca, abre o app: a volta termina sozinha
  await until(() => markNow() === undefined && markKeyNow() === undefined && logLeft15() === 0, 10000);
  assert.ok(markNow() === undefined, 'quem abriu a marca terminou a volta sozinho');
  assert.equal(lvOf(1), 1, 'a Presilha continua com a joia da 1h');
  console.log('✓ Presilha: só desfaz marca temporal aberta; a que já está voltando termina sozinha com quem a abriu');

  // ---- migração: um registro antigo (v11.2: usos por hora, sem grade) vira joias na caixa ----
  await logout();
  store.oblivion_weapons[C] = { holder: 'u123', holderName: 'Ana', createdAt: tms(-60 * MIN), frags: { ...zeroFrags, 2: 5, 9: 1 }, lastTrail: '' };
  assert.equal(await clipAs('u999', () => okOr(window.__fake.updateDoc(clipRef, { frags: { ...zeroFrags, 2: 1 }, slots: emptySlots }))), 'negado', 'regras: quem não está com ela não migra o registro');
  clearToasts();
  await login('u123');
  await until(() => Array.isArray(clipReg().slots), 8000);
  assert.deepEqual([clipReg().frags[2], clipReg().frags[9], clipReg().slots], [3, 1, emptySlots], 'registro antigo → até 3 joias de cada hora na caixa, grade vazia');
  assert.ok(toasts().some((t) => t.includes('seus usos viraram joias')), 'avisa que os usos viraram joias');
  assert.equal(await clipAs('u123', () => okOr(window.__fake.updateDoc(clipRef, { frags: { ...zeroFrags, 2: 1 }, slots: emptySlots, holderName: 'Outra' }))), 'negado', 'regras: migrar não muda o resto do registro');
  console.log('✓ Presilha: o registro antigo (v11.2) vira joias na caixa, com a grade vazia');
}


console.log(ONLY_CLIP ? '✓ probe-v21 (v12.0.0 · só a Presilha) passou' : (FORGE_CODE ? '✓ probe-v21 (v12.0.0 · etapas 1 a 7 + guardar o Relógio + 1h + Presilha) passou' : '✓ probe-v21 (v12.0.0 · etapas 1 a 3 + Presilha; 4 a 14 puladas: sem o código do dono) passou'));
