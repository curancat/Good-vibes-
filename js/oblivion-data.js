/* =====================================================================
   GOOD VIBES 🌊 — Relógio de Bolso e Presilha (v12.0.0): dados e regras puras
   window.GV_OBLIVION. Sem DOM e sem Firebase: tudo aqui é testável sozinho.

   O Relógio é um item único. Quem está no registro de unicidade como
   portador abre o app "Relógio" e escolhe, no mostrador, uma das 12 horas.
   Cada hora é um poder. A 12h (Rejuvenescer) segura a idade: 1 ano por
   minuto com o app aberto; aos 60, o portador perde tudo.

   A Presilha (v12.0) é a segunda arma do Oblívio: existe uma só no mundo,
   é criada na Mesa de Trabalho e não pode ficar com quem tem o Relógio.
   Ela não gasta energia: cada rastro da magia que o Relógio (e quem recebeu
   uma hora emprestada) deixa pelo caminho vale 1 joia da hora. As joias são
   encaixadas numa grade de 12 posições: quantas joias do mesmo tipo estão
   encaixadas é o nível da skill (até 3), e usar a skill gasta todas as
   joias encaixadas daquele tipo. Duas joias diferentes lado a lado formam
   uma skill combinada.
   ===================================================================== */
(function () {
    const WEAPON_ID = 'arma_relogio_de_bolso';
    const STATE_VERSION = 2;
    const CLIP_ID = 'arma_presilha';

    /* ---------- energia ---------- */
    const ENERGY_MAX = 10;
    const ENERGY_REGEN_MS = 6 * 60 * 1000;        // +1 a cada 6 min = 10 por hora

    /* ---------- idade ---------- */
    const AGE_START = 20;
    const AGE_LIMIT = 60;
    const AGE_MS = 60 * 1000;                     // 1 ano por minuto com o app aberto
    const AGE_WARN = 50;
    const AGE_DANGER = 58;
    const REJUVENATE_YEARS = 8;

    /* ---------- durações e limites ---------- */
    const EYES_MS = 2 * 60 * 60 * 1000;           // 2h: Olhos em você
    const PAUSE_MS = 5 * 60 * 1000;               // 5h: Pausa
    const MACHINE_MS = 6 * 60 * 60 * 1000;        // 9h: Mecanismo
    const REPLICA_MS = 60 * 60 * 1000;            // 10h: Réplica
    const PIRACY_MAX = 3;                         // 7h: até 3 itens
    const TELEPORT_POSTS_MAX = 30;                // 8h: posts listados para escolher
    const TELEPORT_MSGS_MAX = 120;                // 8h: mensagens por Teletransporte
    const TELEPORT_DM_MAX = 15;                   // 8h: por conversa privada
    const CHANT_MIN_MS = 5 * 60 * 1000;           // 4h: prazo mínimo
    const CHANT_MAX_MS = 24 * 60 * 60 * 1000;     // 4h: prazo máximo
    const CHANT_MAX_GOLD = 10000000;              // 4h: valor máximo
    const CHANNEL_TEXT_MAX = 2000;                // 11h: tamanho da mensagem
    const POST_TEXT_MAX = 1000;                   // o que o app aceita num post
    const MACHINE_MAX_STEPS = 12;                 // 9h: passos por máquina
    const MACHINE_MIN_EVERY_MS = 60 * 1000;       // 9h: intervalo mínimo
    const MACHINE_MAX = 3;                          // 9h: máquinas por pessoa ao mesmo tempo
    const LENDABLE_HOURS = [2, 4, 6, 7, 8, 9, 10, 11];   // 3h: o que pode ser repassado
    const UNIQUE_ITEMS = [WEAPON_ID, CLIP_ID];    // não podem ser copiados nem movidos
    const LEAK_TEXT_MAX = 900;                    // 4h: cada post do vazamento (o app aceita 1000)
    const LEAK_FEED_UID = 'relogio_de_bolso';     // 4h: o vazamento sai em nome do Relógio, não de quem mandou
    const LEAK_FEED_NAME = 'Relógio de Bolso';
    const ILLUSION_POSTS_MAX = 5;                 // 6h: posts falsos
    const ILLUSION_MSGS_MAX = 5;                  // 6h: mensagens falsas
    const ILLUSION_TEXT_MAX = 300;                // 6h: tamanho de cada texto
    const ILLUSION_NAME_MAX = 40;                 // 6h: tamanho do nome
    const ILLUSION_QTY_MAX = 9999;                // 6h: de cada item do baú falso

    /* ---------- as 12 horas ---------- */
    const MECHANISMS = [
        {
            hour: 1, target: true, id: 'impostor', name: 'Impostor', cost: 6, who: 'pessoa escolhida', undo: 'holder',
            text: 'Cria uma marca temporal numa pessoa. Enquanto a marca existe, ela — e você também — se passa por quem quiser, e você não pode se rejuvenecer. Quando você consome a marca, o app inteiro volta ao momento em que ela foi criada.'
        },
        {
            hour: 2, target: true, id: 'olhos', name: 'Olhos em você', cost: 2, who: 'pessoa escolhida', undo: 'holder',
            text: 'Por 2 h, você e quem você escolher leem tudo de uma pessoa: posts, baú, extrato e mensagens, inclusive as privadas. Ela não fica sabendo.'
        },
        {
            hour: 3, target: true, id: 'repassar', name: 'Repassar', cost: 4, who: 'pessoa escolhida', undo: 'holder',
            text: 'Dá uma das horas do Relógio a uma pessoa, que usa por conta própria. Alguém sem marca quebra usando o Olhos em você nela e respondendo a um enigma.'
        },
        {
            hour: 4, target: true, id: 'chantagem', name: 'Chantagem', cost: 3, who: 'pessoa escolhida', undo: 'holder',
            text: 'Manda um ultimato anônimo: se a pessoa não pagar até o prazo, mensagens, extrato, posts e baú dela são publicados.'
        },
        {
            hour: 5, target: false, id: 'pausa', name: 'Pausa', cost: 6, who: 'todos, menos você', undo: 'self',
            text: 'Por 5 min o app congela para todo mundo, menos para você, que transfere gold e itens entre as contas.'
        },
        {
            hour: 6, target: true, id: 'ilusao', name: 'Ilusão', cost: 3, who: 'pessoa escolhida (todos veem)', undo: 'holder',
            text: 'Monta o app falso de uma pessoa: nome, foto, gold, baú, posts e mensagens. Todos veem, inclusive ela.'
        },
        {
            hour: 7, target: true, id: 'pirataria', name: 'Pirataria', cost: 3, who: 'pessoa escolhida', undo: 'none',
            text: 'Copia até 3 itens do baú de uma pessoa para o seu. Ela não fica sabendo.'
        },
        {
            hour: 8, target: true, id: 'teletransporte', name: 'Teletransporte', cost: 5, who: 'conta de origem e de destino', undo: 'none',
            text: 'Move itens, gold, posts e mensagens de uma conta para outra. O que foi teleportado some da origem.'
        },
        {
            hour: 9, target: false, id: 'mecanismo', name: 'Mecanismo', cost: 5, who: 'todos', undo: 'self',
            text: 'Por 6 h, monta máquinas com itens emprestados dos baús de todo mundo. Elas fazem o que você programar.'
        },
        {
            hour: 10, target: false, id: 'replica', name: 'Réplica', cost: 4, who: 'você (contra todos)', undo: 'self',
            text: 'Por 1 h, o último poder usado contra você é anulado e fica guardado para usar uma vez.'
        },
        {
            hour: 11, target: true, id: 'comunicacao', name: 'Comunicação', cost: 1, who: 'pessoa escolhida', undo: 'holder',
            text: 'Abre um espaço reservado com uma pessoa. Ela não sabe quem você é e nenhum outro poder alcança.'
        },
        {
            hour: 12, target: false, id: 'rejuvenescer', name: 'Rejuvenescer', cost: 0, who: 'só você', undo: 'none',
            text: 'Baixa 8 anos. Aos 60, você perde tudo, inclusive os poderes.'
        }
    ];
    const MECHANISM_BY_HOUR = Object.fromEntries(MECHANISMS.map((m) => [m.hour, m]));
    const MECHANISM_BY_ID = Object.fromEntries(MECHANISMS.map((m) => [m.id, m]));

    /* ---------- Presilha (v12.0): a segunda arma do Oblívio — joias numa grade ---------- */
    // Onze joias, uma por hora. O nível da skill é quantas joias do tipo estão ENCAIXADAS na
    // grade (no máximo 3 por tipo, contando também as da caixa). Usar a skill gasta todas as
    // joias encaixadas daquele tipo; as da caixa são reserva. A 3h só desfaz a marca
    // emprestada e a 12h é a idade do próprio Relógio: nenhuma das duas se usa.
    const CLIP_USE_HOURS = [1, 2, 4, 5, 6, 7, 8, 9, 10, 11];
    // O que dá para desfazer: tudo o que tem volta (7h e 8h são instantâneas; a 12h não existe para a Presilha).
    const CLIP_UNDO_HOURS = [1, 2, 3, 4, 5, 6, 9, 10, 11];
    const CLIP_FRAG_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];   // as horas que deixam rastro
    const CLIP_SLOTS = 12;            // a grade: 4 colunas × 3 linhas
    const CLIP_COLS = 4;
    const CLIP_MAX_LEVEL = 3;         // joias do mesmo tipo (na caixa e na grade)
    const CLIP_GEMS = [
        { hour: 1, name: 'Ônix', emoji: '🖤', color: '#475569', light: '#cbd5e1' },
        { hour: 2, name: 'Safira', emoji: '💙', color: '#2563eb', light: '#bfdbfe' },
        { hour: 3, name: 'Ametista', emoji: '💜', color: '#9333ea', light: '#e9d5ff' },
        { hour: 4, name: 'Rubi', emoji: '❤️', color: '#dc2626', light: '#fecaca' },
        { hour: 5, name: 'Água-marinha', emoji: '💠', color: '#0891b2', light: '#cffafe' },
        { hour: 6, name: 'Opala', emoji: '🌈', color: '#c026d3', light: '#f5d0fe' },
        { hour: 7, name: 'Âmbar', emoji: '🧡', color: '#d97706', light: '#fde68a' },
        { hour: 8, name: 'Esmeralda', emoji: '💚', color: '#16a34a', light: '#bbf7d0' },
        { hour: 9, name: 'Topázio', emoji: '💛', color: '#ca8a04', light: '#fef9c3' },
        { hour: 10, name: 'Diamante', emoji: '💎', color: '#64748b', light: '#f8fafc' },
        { hour: 11, name: 'Quartzo Rosa', emoji: '🌸', color: '#ec4899', light: '#fce7f3' }
    ];
    const CLIP_GEM_BY_HOUR = Object.fromEntries(CLIP_GEMS.map((g) => [g.hour, g]));
    /* O que cada nível (1, 2 ou 3 joias encaixadas) faz a skill render. Nível 2 é o que o
       Relógio faz; 1 é menos, 3 é mais. A 1h e a 3h não têm tamanho: o nível não muda nada. */
    const CLIP_LEVELS = {
        eyesMs: [60, 120, 180].map((m) => m * 60000),
        chantMaxMs: [6, 12, 24].map((h) => h * 3600000),
        pauseMs: [3, 5, 8].map((m) => m * 60000),
        illusionMax: [3, 5, 8],
        piracyMax: [2, 3, 5],
        teleport: [{ posts: 15, msgs: 60, dm: 8 }, { posts: 30, msgs: 120, dm: 15 }, { posts: 50, msgs: 200, dm: 25 }],
        machines: [{ max: 1, steps: 6 }, { max: 2, steps: 9 }, { max: 3, steps: 12 }],
        replicaMs: [30, 60, 120].map((m) => m * 60000),
        channelMax: [1000, 1500, 2000]
    };

    /* ---------- utilidades ---------- */
    const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    const isLendable = (hour) => LENDABLE_HOURS.includes(Number(hour));
    const isUnique = (itemId) => UNIQUE_ITEMS.includes(String(itemId));
    const fmtLeft = (ms) => {
        const min = Math.max(0, Math.ceil(num(ms) / 60000));
        if (min < 60) return `${min} min`;
        const h = Math.floor(min / 60);
        return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
    };

    /* ---------- estado do Relógio (fica no doc do portador) ---------- */
    function freshState(uid, name, now = Date.now()) {
        return {
            v: STATE_VERSION,
            holder: String(uid || ''),
            holderName: String(name || '').slice(0, 60),
            age: AGE_START,
            energy: ENERGY_MAX,
            energyAt: now,     // desde quando a regeneração conta
            ageAt: now,        // desde quando o próximo ano conta (só com o app aberto)
            since: now
        };
    }
    /* Estado válido, com limites. Qualquer coisa de outra versão (v10 ou antes) vira relógio novo. */
    function normalizeState(raw, uid, name, now = Date.now()) {
        if (!raw || typeof raw !== 'object' || raw.v !== STATE_VERSION) return freshState(uid, name, now);
        const s = freshState(uid, name, now);
        s.holder = String(uid || raw.holder || '');
        s.holderName = String(name || raw.holderName || '').slice(0, 60);
        s.age = clamp(Math.round(num(raw.age, AGE_START)), AGE_START, AGE_LIMIT);
        s.energy = clamp(Math.floor(num(raw.energy, ENERGY_MAX)), 0, ENERGY_MAX);
        s.energyAt = clamp(Math.round(num(raw.energyAt, now)), 0, now);
        s.ageAt = clamp(Math.round(num(raw.ageAt, now)), 0, now);
        s.since = clamp(Math.round(num(raw.since, now)), 0, now);
        return s;
    }

    /* ---------- energia ---------- */
    const energyNow = (s, now = Date.now()) => {
        const cur = clamp(Math.floor(num(s?.energy, 0)), 0, ENERGY_MAX);
        const at = num(s?.energyAt, now);
        if (cur >= ENERGY_MAX) return { energy: ENERGY_MAX, energyAt: now };
        const gain = Math.max(0, Math.floor((now - at) / ENERGY_REGEN_MS));
        const energy = Math.min(ENERGY_MAX, cur + gain);
        return { energy, energyAt: energy >= ENERGY_MAX ? now : at + gain * ENERGY_REGEN_MS };
    };
    /* Aplica a regeneração no estado e devolve a energia atual. */
    function refreshEnergy(s, now = Date.now()) {
        if (!s) return 0;
        const e = energyNow(s, now);
        s.energy = e.energy;
        s.energyAt = e.energyAt;
        return s.energy;
    }
    const costOf = (hour) => num(MECHANISM_BY_HOUR[hour]?.cost, 0);
    /* Pode usar a hora? { ok, code, text } */
    function canUse(s, hour, now = Date.now(), extra = {}) {
        const m = MECHANISM_BY_HOUR[hour];
        if (!m) return { ok: false, code: 'unknown', text: 'Essa hora não existe.' };
        if (!s) return { ok: false, code: 'noClock', text: 'O Relógio não está com você.' };
        if (num(s.age) >= AGE_LIMIT) return { ok: false, code: 'old', text: 'Você chegou aos 60 anos.' };
        if (hour === 12 && extra.markOpen) return { ok: false, code: 'blocked', text: 'A marca temporal está aberta: você não pode se rejuvenecer.' };
        const have = energyNow(s, now).energy;
        if (have < m.cost) return { ok: false, code: 'energy', text: `Faltam ${m.cost - have} de energia (volta 1 a cada 6 min).` };
        return { ok: true, code: 'ok', text: '' };
    }
    /* Gasta o custo da hora. Devolve false se não houver energia. */
    function spend(s, hour, now = Date.now()) {
        const m = MECHANISM_BY_HOUR[hour];
        if (!m || !s) return false;
        refreshEnergy(s, now);
        if (s.energy < m.cost) return false;
        s.energy -= m.cost;
        if (s.energy >= ENERGY_MAX) s.energyAt = now;
        return true;
    }

    /* ---------- idade ---------- */
    /* Anos completos desde ageAt. Só é chamado com o app aberto. */
    function ageTick(s, now = Date.now()) {
        if (!s) return 0;
        const at = num(s.ageAt, now);
        const years = Math.max(0, Math.floor((now - at) / AGE_MS));
        if (years > 0) {
            s.age = Math.min(AGE_LIMIT, num(s.age, AGE_START) + years);
            s.ageAt = at + years * AGE_MS;
        }
        return years;
    }
    /* Reabertura: o tempo com o app fechado não conta. */
    function reopenClock(s, now = Date.now()) { if (s) s.ageAt = now; return s; }
    function rejuvenate(s) {
        if (!s) return 0;
        const before = num(s.age, AGE_START);
        s.age = Math.max(AGE_START, before - REJUVENATE_YEARS);
        return before - s.age;
    }
    const isYoung = (s) => num(s?.age, AGE_START) < AGE_LIMIT;
    const yearsLeft = (s) => Math.max(0, AGE_LIMIT - num(s?.age, AGE_START));

    /* ---------- ponteiros do mostrador ---------- */
    const hourHandAngle = (s, now = Date.now()) => ((ENERGY_MAX - energyNow(s, now).energy) / ENERGY_MAX) * 360;   // horas = energia gasta
    const turnProgress = (s, now = Date.now()) => (Math.max(0, now - num(s?.ageAt, now)) % AGE_MS) / AGE_MS;        // segundos = o ano que está passando

    /* ---------- 2h: Olhos em você ---------- */
    const eyesOpen = (doc, now = Date.now()) => !!doc && num(doc.untilMs) > now;

    /* ---------- 7h: Pirataria ---------- */
    /* picks = [{ id, qty }]. Devolve { ok, code, text, items, inv } — inv é o baú de quem copia, já com os itens. */
    function planPiracy(targetInv, picks, ownInv = {}, max = PIRACY_MAX) {
        const items = [];
        const seen = new Set();
        for (const p of Array.isArray(picks) ? picks : []) {
            const id = String(p?.id || '');
            const qty = Math.floor(num(p?.qty, 0));
            if (!id || qty <= 0) continue;
            if (isUnique(id)) return { ok: false, code: 'unique', text: 'Itens únicos não podem ser copiados.' };
            if (seen.has(id)) return { ok: false, code: 'dup', text: 'Cada item entra uma vez só.' };
            const have = Math.floor(num(targetInv?.[id], 0));
            if (have <= 0) return { ok: false, code: 'missing', text: 'Essa pessoa não tem esse item.' };
            if (qty > have) return { ok: false, code: 'qty', text: `Só dá para copiar até ${have}.` };
            seen.add(id);
            items.push({ id, qty });
        }
        if (!items.length) return { ok: false, code: 'empty', text: 'Escolha pelo menos um item.' };
        if (items.length > max) return { ok: false, code: 'max', text: `No máximo ${max} itens.` };
        const inv = { ...ownInv };
        for (const it of items) inv[it.id] = Math.floor(num(inv[it.id], 0)) + it.qty;
        return { ok: true, code: 'ok', text: '', items, inv };
    }

    /* ---------- 8h (Teletransporte) e 5h (Pausa): mover entre contas ---------- */
    /* Move gold e itens de uma conta para outra.
       from/to = { gold, inv }; picks = [{ id, qty }].
       Devolve { ok, code, text, gold, items, from: { gold, inv }, to: { gold, inv } }. */
    function planTransfer(from, to, gold, picks, opts = {}) {
        const g = Math.floor(num(gold, 0));
        const haveGold = Math.max(0, Math.floor(num(from?.gold, 0)));
        if (!Number.isFinite(g) || g < 0) return { ok: false, code: 'gold', text: 'Valor de gold inválido.' };
        if (g > haveGold) return { ok: false, code: 'gold', text: `A conta de origem só tem ${haveGold} de gold.` };
        const items = [];
        const seen = new Set();
        for (const p of Array.isArray(picks) ? picks : []) {
            const id = String(p?.id || '');
            const qty = Math.floor(num(p?.qty, 0));
            if (!id || qty <= 0) continue;
            if (isUnique(id)) return { ok: false, code: 'unique', text: 'Itens únicos não podem ser movidos.' };
            if (seen.has(id)) return { ok: false, code: 'dup', text: 'Cada item entra uma vez só.' };
            const have = Math.floor(num(from?.inv?.[id], 0));
            if (have <= 0) return { ok: false, code: 'missing', text: 'A conta de origem não tem esse item.' };
            if (qty > have) return { ok: false, code: 'qty', text: `Só dá para mover até ${have}.` };
            seen.add(id);
            items.push({ id, qty });
        }
        const max = Math.floor(num(opts?.maxItems, 0));
        if (max > 0 && items.length > max) return { ok: false, code: 'max', text: `No máximo ${max} itens.` };
        if (g <= 0 && !items.length) return { ok: false, code: 'empty', text: 'Escolha gold ou pelo menos um item.' };
        const fromInv = { ...(from?.inv && typeof from.inv === 'object' ? from.inv : {}) };
        const toInv = { ...(to?.inv && typeof to.inv === 'object' ? to.inv : {}) };
        for (const it of items) {
            fromInv[it.id] = Math.floor(num(fromInv[it.id], 0)) - it.qty;
            if (fromInv[it.id] <= 0) delete fromInv[it.id];
            toInv[it.id] = Math.floor(num(toInv[it.id], 0)) + it.qty;
        }
        return {
            ok: true, code: 'ok', text: '', gold: g, items,
            from: { gold: haveGold - g, inv: fromInv },
            to: { gold: Math.max(0, Math.floor(num(to?.gold, 0))) + g, inv: toInv }
        };
    }

    /* ---------- 5h: Pausa ---------- */
    /* A pausa vale para quem não é o portador, enquanto untilMs não passa. */
    const pauseActive = (doc, now = Date.now(), uid = '') => !!doc && num(doc.untilMs) > num(now) && doc.holder !== uid;
    /* Os tempos de uma conta parada entre startedAt e untilMs.
       O que ainda não tinha chegado (pronto em, expira em) anda o período todo;
       o que já tinha começado (renda, plantação, energia) anda só o que coincidiu.
       Devolve um estado novo; o original não é alterado. */
    function shiftTimers(state, startedAt, untilMs, opts = {}) {
        if (!state || typeof state !== 'object') return state;
        const a = Math.round(num(startedAt, 0));
        const b = Math.round(num(untilMs, 0));
        if (!(b > a)) return state;
        const span = b - a;
        const pending = (v) => (num(v) > a ? num(v) + span : num(v));   // ainda não chegou
        const running = (v, capMs = Infinity) => {                      // já começou
            const t = num(v);
            if (!(t < b)) return t;
            const until = Number.isFinite(capMs) ? Math.min(t + Math.max(0, num(capMs, 0)), b) : b;
            return t + Math.max(0, until - Math.max(a, t));
        };
        const out = { ...state };
        if (typeof state.lastCollectAt === 'number') out.lastCollectAt = running(state.lastCollectAt, num(opts.collectCapMs, Infinity));
        if (typeof state.staminaAt === 'number') out.staminaAt = running(state.staminaAt);
        for (const k of ['jobCd', 'gatherCd']) {
            if (!state[k] || typeof state[k] !== 'object') continue;
            out[k] = { ...state[k] };
            for (const id of Object.keys(out[k])) out[k][id] = pending(out[k][id]);
        }
        if (state.farm && Array.isArray(state.farm.plots)) {
            const growMs = typeof opts.growMs === 'function' ? opts.growMs : () => 0;
            out.farm = {
                ...state.farm,
                plots: state.farm.plots.map((p) => {
                    if (!p || typeof p.plantedAt !== 'number') return p;
                    if (!(p.plantedAt + Math.max(0, num(growMs(p), 0)) > a)) return p;   // já estava no ponto
                    return { ...p, plantedAt: p.plantedAt + (b - Math.max(a, p.plantedAt)) };
                })
            };
        }
        if (Array.isArray(state.oven)) out.oven = state.oven.map((o) => (o && typeof o.readyAt === 'number' ? { ...o, readyAt: pending(o.readyAt) } : o));
        if (Array.isArray(state.buffs)) out.buffs = state.buffs.map((x) => (x && typeof x.expiresAt === 'number' ? { ...x, expiresAt: pending(x.expiresAt) } : x));
        return out;
    }

    /* ---------- código da forja ---------- */
    /* O código digitado vira só letras e números, em minúsculas. */
    const normForgeCode = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    /* SHA-256 (hex) em JS puro: o código nunca sai do aparelho, só o resumo dele. */
    function sha256Hex(text) {
        const str = String(text);
        let bytes;
        if (typeof TextEncoder !== 'undefined') bytes = Array.from(new TextEncoder().encode(str));
        else bytes = Array.from(unescape(encodeURIComponent(str)), (c) => c.charCodeAt(0));
        const K = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
        ];
        const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
        const rotr = (v, n) => (v >>> n) | (v << (32 - n));
        const bitLen = bytes.length * 8;
        bytes.push(0x80);
        while (bytes.length % 64 !== 56) bytes.push(0);
        const hi = Math.floor(bitLen / 0x100000000);
        const lo = bitLen >>> 0;
        bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
        const w = new Int32Array(64);
        for (let off = 0; off < bytes.length; off += 64) {
            for (let i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
            for (let i = 16; i < 64; i++) {
                const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
            }
            let [a, b, c, d, e, f, g, h] = H;
            for (let i = 0; i < 64; i++) {
                const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ (~e & g);
                const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
                const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (S0 + maj) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
            H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
        }
        return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
    }

    /* ---------- 4h: Chantagem ---------- */
    /* Confere o ultimato. Devolve { ok, code, text, price, untilMs }. */
    function planChantagem(price, minutes, now = Date.now(), maxMs = CHANT_MAX_MS) {
        const p = Math.floor(num(price, 0));
        const m = Math.floor(num(minutes, 0));
        if (p < 1) return { ok: false, code: 'price', text: 'O preço precisa ser de pelo menos 1 gold.' };
        if (p > CHANT_MAX_GOLD) return { ok: false, code: 'price', text: `O preço máximo é ${CHANT_MAX_GOLD.toLocaleString('pt-BR')} gold.` };
        if (m < CHANT_MIN_MS / 60000 || m > maxMs / 60000) return { ok: false, code: 'time', text: `O prazo precisa ser entre 5 minutos e ${Math.round(maxMs / 3600000)} horas.` };
        return { ok: true, code: 'ok', text: '', price: p, untilMs: now + m * 60000 };
    }
    /* Os textos do vazamento: um post para cada parte, cada um com no máximo LEAK_TEXT_MAX caracteres.
       parts = { msgs: [{ where, text }], ledger: [{ label, delta }], posts: [texto], gold, chest: [texto] }. */
    function leakTexts(name, parts = {}) {
        const who = String(name || 'alguém').slice(0, 60);
        const one = (head, lines) => {
            const text = `${head}\n${lines.length ? lines.join('\n') : '(nada)'}`;
            return text.length > LEAK_TEXT_MAX ? `${text.slice(0, LEAK_TEXT_MAX - 1)}…` : text;
        };
        const delta = (v) => { const n = Math.floor(num(v, 0)); return `${n > 0 ? '+' : ''}${n}`; };
        return [
            one(`🔓 Relógio de Bolso — vazamento de ${who}\n💬 Mensagens`, (parts.msgs || []).map((m) => `• [${m.where}] ${m.text}`)),
            one(`🔓 ${who} — 🧾 Extrato`, (parts.ledger || []).map((l) => `• ${l.label} (${delta(l.delta)})`)),
            one(`🔓 ${who} — 📝 Posts`, (parts.posts || []).map((t) => `• ${t}`)),
            one(`🔓 ${who} — 🎒 Baú e gold`, [`• ${Math.floor(num(parts.gold, 0))} gold`, ...(parts.chest || []).map((c) => `• ${c}`)])
        ];
    }

    /* ---------- 6h: Ilusão ---------- */
    /* Monta a ilusão com o que o portador preencheu.
       inp = { name, avatarUrl, gold, picks: [{ id, qty }], posts: 'linhas', msgs: 'linhas' }.
       Devolve { ok, code, text, data } — data = { name, avatarUrl, gold, inv, posts: [{ text, at }], messages: [{ from, text, at }] }. */
    function planIllusion(inp, now = Date.now(), max = ILLUSION_POSTS_MAX) {
        const name = String(inp?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, ILLUSION_NAME_MAX);
        if (!name) return { ok: false, code: 'name', text: 'Escreva o nome que a ilusão vai mostrar.' };
        const gold = Math.floor(num(inp?.gold, 0));
        if (gold < 0 || gold > 999999999999) return { ok: false, code: 'gold', text: 'Gold demais para a ilusão.' };
        const inv = {};
        for (const p of Array.isArray(inp?.picks) ? inp.picks : []) {
            const id = String(p?.id || '');
            const qty = Math.floor(num(p?.qty, 0));
            if (!id || qty <= 0) continue;
            if (isUnique(id)) return { ok: false, code: 'unique', text: 'Item único não entra na ilusão.' };
            if (inv[id]) return { ok: false, code: 'dup', text: 'Cada item entra uma vez só.' };
            if (qty > ILLUSION_QTY_MAX) return { ok: false, code: 'qty', text: `No máximo ${ILLUSION_QTY_MAX} de cada item.` };
            inv[id] = qty;
        }
        const lines = (t) => String(t ?? '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
        const posts = lines(inp?.posts).slice(0, max).map((text, i) => ({ text: text.slice(0, ILLUSION_TEXT_MAX), at: now - i * 60000 }));
        const messages = lines(inp?.msgs).slice(0, max).map((line, i) => {
            const m = line.match(/^([^:]{1,30}):\s*(.+)$/);
            return { from: (m ? m[1].trim() : 'Alguém').slice(0, ILLUSION_NAME_MAX), text: (m ? m[2] : line).slice(0, ILLUSION_TEXT_MAX), at: now - i * 60000 };
        });
        if (!posts.length && !messages.length && !Object.keys(inv).length && gold <= 0) {
            return { ok: false, code: 'empty', text: 'A ilusão precisa mostrar alguma coisa: gold, itens, posts ou mensagens.' };
        }
        return { ok: true, code: 'ok', text: '', data: { name, avatarUrl: String(inp?.avatarUrl ?? '').trim().slice(0, 300), gold, inv, posts, messages } };
    }

    /* ---------- Presilha: estado, joias e grade ----------
       O estado fica no registro de unicidade (oblivion_weapons/arma_presilha):
       frags = { '1': n, ..., '11': n } (joias soltas na caixa), slots = os 12 encaixes da grade
       (uma lista de 12: '' = vazio, '1'...'11' = a joia encaixada) e lastTrail = id do último
       rastro coletado. As regras do banco conferem cada mudança. */
    const clipKey = (hour) => String(Math.floor(num(hour, 0)));
    const clipIsGem = (v) => CLIP_FRAG_KEYS.includes(String(v));
    const clipFragsMap = (frags) => Object.fromEntries(CLIP_FRAG_KEYS.map((k) => [k, clamp(Math.floor(num(frags?.[k], 0)), 0, CLIP_MAX_LEVEL)]));
    const clipSlotsList = (slots) => Array.from({ length: CLIP_SLOTS }, (_, i) => (clipIsGem(slots?.[i]) ? String(slots[i]) : ''));
    /* Como o registro nasce (e como as regras o esperam). */
    function clipFresh() {
        return { frags: clipFragsMap(), slots: clipSlotsList(), lastTrail: '' };
    }
    /* O registro como o app trabalha (a grade é sempre uma lista de 12). */
    function clipNormalize(raw) {
        return { frags: clipFragsMap(raw?.frags), slots: clipSlotsList(raw?.slots), lastTrail: String(raw?.lastTrail || '') };
    }
    /* Um registro antigo (v11.2: sem grade, ou com mais de 3 usos) precisa ser atualizado antes de uso. */
    function clipNeedsMigrate(raw) {
        if (!raw || typeof raw !== 'object') return false;
        if (!Array.isArray(raw.slots) || raw.slots.length !== CLIP_SLOTS || raw.slots.some((x) => !(x === '' || clipIsGem(x)))) return true;
        const frags = raw.frags && typeof raw.frags === 'object' ? raw.frags : {};
        return CLIP_FRAG_KEYS.some((k) => !(Number.isInteger(frags[k]) && frags[k] >= 0 && frags[k] <= CLIP_MAX_LEVEL));
    }
    /* Quanto um rastro vale para a Presilha (as regras do banco usam a mesma conta).
       trail = { hour, at, untilMs } · bornMs = quando a Presilha foi criada.
         - uso novo (depois da criação): 1 joia;
         - magia que estava ATIVA quando a Presilha nasceu: 1 joia;
         - magia antiga que já tinha acabado: nada (ela não pega o que não está mais no mundo). */
    function clipTrailWorth(trail, bornMs) {
        const at = num(trail?.at, 0);
        const born = num(bornMs, 0);
        if (!(at > 0) || !(born > 0)) return 0;
        if (at > born) return 1;
        const until = trail?.untilMs == null ? null : num(trail.untilMs, 0);
        return until !== null && until <= born ? 0 : 1;
    }
    const clipBox = (c, hour) => Math.max(0, Math.floor(num(c?.frags?.[clipKey(hour)], 0)));       // joias soltas na caixa
    const clipLevel = (c, hour) => (Array.isArray(c?.slots) ? c.slots : []).filter((x) => String(x) === clipKey(hour)).length;   // joias encaixadas
    const clipTotal = (c, hour) => clipBox(c, hour) + clipLevel(c, hour);
    const clipAtMax = (c, hour) => clipTotal(c, hour) >= CLIP_MAX_LEVEL;
    /* A skill só funciona com pelo menos 1 joia encaixada; usar gasta todas as encaixadas. */
    const clipCanUse = (c, hour) => CLIP_USE_HOURS.includes(Number(hour)) && clipLevel(c, hour) >= 1;
    const clipCanUndo = (c, hour) => CLIP_UNDO_HOURS.includes(Number(hour)) && clipLevel(c, hour) >= 1;
    /* O que muda no registro quando um rastro é coletado: a joia vai para a caixa. */
    function clipGain(c, hour, worth) {
        const k = clipKey(hour);
        const frags = { ...clipFresh().frags, ...(c?.frags || {}) };
        frags[k] = clipBox(c, k) + Math.max(0, Math.floor(num(worth, 0)));
        return { frags };
    }
    const clipFirstEmpty = (c) => (Array.isArray(c?.slots) ? c.slots.indexOf('') : -1);
    /* Encaixa uma joia da caixa no encaixe i (que precisa estar vazio). Devolve o novo estado ou null. */
    function clipSocket(c, i, hour) {
        const k = clipKey(hour);
        if (!c || !(i >= 0 && i < CLIP_SLOTS) || !clipIsGem(k) || c.slots[i] !== '' || clipBox(c, k) < 1 || clipLevel(c, k) >= CLIP_MAX_LEVEL) return null;
        const frags = { ...c.frags, [k]: clipBox(c, k) - 1 };
        const slots = [...c.slots];
        slots[i] = k;
        return { ...c, frags, slots };
    }
    /* Tira a joia do encaixe i e devolve para a caixa. */
    function clipUnsocket(c, i) {
        const k = c?.slots?.[i];
        if (!c || !(i >= 0 && i < CLIP_SLOTS) || !clipIsGem(k)) return null;
        const frags = { ...c.frags, [k]: clipBox(c, k) + 1 };
        const slots = [...c.slots];
        slots[i] = '';
        return { ...c, frags, slots };
    }
    /* Troca dois encaixes de lugar (mover uma joia, ou trocar duas de posição). */
    function clipSwap(c, i, j) {
        if (!c || !(i >= 0 && i < CLIP_SLOTS) || !(j >= 0 && j < CLIP_SLOTS) || i === j) return null;
        if (!clipIsGem(c.slots[i]) && !clipIsGem(c.slots[j])) return null;
        const slots = [...c.slots];
        [slots[i], slots[j]] = [slots[j], slots[i]];
        return { ...c, slots };
    }
    /* Troca a joia do encaixe i por uma da caixa (a que estava volta para a caixa). */
    function clipReplace(c, i, hour) {
        const k = clipKey(hour);
        const old = c?.slots?.[i];
        if (!c || !clipIsGem(k) || !clipIsGem(old) || old === k || clipBox(c, k) < 1 || clipLevel(c, k) >= CLIP_MAX_LEVEL) return null;
        const frags = { ...c.frags, [old]: clipBox(c, old) + 1, [k]: clipBox(c, k) - 1 };
        const slots = [...c.slots];
        slots[i] = k;
        return { ...c, frags, slots };
    }
    /* Usar a skill: gasta todas as joias encaixadas daquele tipo (as da caixa ficam). */
    function clipSpendAll(c, hour) {
        const k = clipKey(hour);
        if (!c || clipLevel(c, k) < 1) return null;
        return { ...c, slots: c.slots.map((x) => (x === k ? '' : x)) };
    }
    /* Vizinhos de um encaixe (lado a lado: em cima, embaixo, à esquerda, à direita). */
    function clipNeighbors(i) {
        const row = Math.floor(i / CLIP_COLS), col = i % CLIP_COLS, out = [];
        if (col > 0) out.push(i - 1);
        if (col < CLIP_COLS - 1) out.push(i + 1);
        if (row > 0) out.push(i - CLIP_COLS);
        if (row < CLIP_SLOTS / CLIP_COLS - 1) out.push(i + CLIP_COLS);
        return out;
    }
    const clipAdjacent = (c, a, b) => {
        const ka = clipKey(a), kb = clipKey(b);
        if (!c || ka === kb) return false;
        return c.slots.some((x, i) => x === ka && clipNeighbors(i).some((j) => c.slots[j] === kb));
    };
    /* As skills combinadas que a grade oferece: cada par de joias diferentes lado a lado. */
    function clipPairs(c) {
        const slots = Array.isArray(c?.slots) ? c.slots : [];
        const seen = new Set(), out = [];
        slots.forEach((x, i) => {
            if (!clipIsGem(x)) return;
            for (const j of clipNeighbors(i)) {
                const y = slots[j];
                if (!clipIsGem(y) || y === x) continue;
                const [a, b] = [x, y].sort((p, q) => Number(p) - Number(q));
                const id = `${a}-${b}`;
                if (seen.has(id)) continue;
                seen.add(id);
                out.push({ a, b, la: clipLevel(c, a), lb: clipLevel(c, b) });
            }
        });
        return out.sort((p, q) => Number(p.a) - Number(q.a) || Number(p.b) - Number(q.b));
    }
    /* O efeito da hora no nível dado (1 a 3). Nível 0 = quem usa pelo Relógio: vale o padrão dele. */
    const clipEffect = (key, level) => (level >= 1 ? CLIP_LEVELS[key][Math.min(CLIP_MAX_LEVEL, Math.floor(num(level, 1))) - 1] : null);
    /* O que o nível faz, em palavras (para a tela). */
    function clipLevelText(hour, level) {
        const h = Number(hour);
        const lv = clamp(Math.floor(num(level, 1)), 1, CLIP_MAX_LEVEL);
        const e = (key) => clipEffect(key, lv);
        const min = (ms) => Math.round(ms / 60000);
        if (h === 1) return 'a marca temporal não tem tamanho: 1, 2 ou 3 joias dão o mesmo';
        if (h === 2) return `Olhos por ${min(e('eyesMs')) / 60} h`;
        if (h === 3) return 'só desfaz a marca emprestada';
        if (h === 4) return `prazo de até ${min(e('chantMaxMs')) / 60} h`;
        if (h === 5) return `Pausa de ${min(e('pauseMs'))} min`;
        if (h === 6) return `até ${e('illusionMax')} posts e ${e('illusionMax')} mensagens`;
        if (h === 7) return `copia até ${e('piracyMax')} itens`;
        if (h === 8) return `até ${e('teleport').posts} posts e ${e('teleport').msgs} mensagens`;
        if (h === 9) { const m = e('machines'); return `${m.max} ${m.max === 1 ? 'máquina' : 'máquinas'} de até ${m.steps} passos`; }
        if (h === 10) return `Réplica por ${min(e('replicaMs'))} min`;
        if (h === 11) return `mensagens de até ${e('channelMax')} caracteres`;
        return '';
    }

    window.GV_OBLIVION = {
        VERSION: '12.0.0', STATE_VERSION, WEAPON_ID, CLIP_ID,
        ENERGY_MAX, ENERGY_REGEN_MS,
        AGE_START, AGE_LIMIT, AGE_MS, AGE_WARN, AGE_DANGER, REJUVENATE_YEARS,
        EYES_MS, PAUSE_MS, MACHINE_MS, REPLICA_MS, PIRACY_MAX, TELEPORT_POSTS_MAX, TELEPORT_MSGS_MAX, TELEPORT_DM_MAX,
        CHANT_MIN_MS, CHANT_MAX_MS, CHANT_MAX_GOLD, CHANNEL_TEXT_MAX, POST_TEXT_MAX,
        MACHINE_MAX_STEPS, MACHINE_MIN_EVERY_MS, MACHINE_MAX, LENDABLE_HOURS, UNIQUE_ITEMS,
        LEAK_TEXT_MAX, LEAK_FEED_UID, LEAK_FEED_NAME, ILLUSION_POSTS_MAX, ILLUSION_MSGS_MAX, ILLUSION_TEXT_MAX, ILLUSION_NAME_MAX, ILLUSION_QTY_MAX,
        CLIP_USE_HOURS, CLIP_UNDO_HOURS, CLIP_FRAG_KEYS, CLIP_SLOTS, CLIP_COLS, CLIP_MAX_LEVEL, CLIP_GEMS, CLIP_GEM_BY_HOUR, CLIP_LEVELS,
        MECHANISMS, MECHANISM_BY_HOUR, MECHANISM_BY_ID,
        isLendable, isUnique, fmtLeft, eyesOpen, planPiracy, planTransfer, pauseActive, shiftTimers, planChantagem, leakTexts, planIllusion,
        clipKey, clipIsGem, clipFresh, clipNormalize, clipNeedsMigrate, clipTrailWorth, clipBox, clipLevel, clipTotal, clipAtMax, clipCanUse, clipCanUndo, clipGain,
        clipFirstEmpty, clipSocket, clipUnsocket, clipSwap, clipReplace, clipSpendAll, clipNeighbors, clipAdjacent, clipPairs, clipEffect, clipLevelText,
        freshState, normalizeState,
        energyNow, refreshEnergy, costOf, canUse, spend,
        ageTick, reopenClock, rejuvenate, isYoung, yearsLeft,
        hourHandAngle, turnProgress,
        normForgeCode, sha256Hex
    };
})();
