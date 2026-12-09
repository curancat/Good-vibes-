/* ============================================================
   GOOD VIBES 🌊 — ARMAS DO OBLÍVIO (v8.0.0)
   Dados + regras puras (sem DOM, sem Firebase) de window.GV_OBLIVION.

   Uma Arma do Oblívio é um ITEM ÚNICO: existe um só no mundo inteiro e
   apenas quem o carrega abre o aplicativo que ele libera. Perdeu o item,
   perdeu o aplicativo e o domínio. Os dados do relógio (idade, energia,
   ciclos, habilidades) viajam com o item.

   O RELÓGIO DE BOLSO tem três ponteiros:
     • minutos  — você arrasta: escolhe uma das 12 funções (não executa)
     • horas    — mostra a energia: usar um mecanismo gasta energia e o
                  ponteiro avança; ao completar a volta, a reserva renova
                  e o contador de ciclos sobe (cada ciclo melhora o relógio)
     • segundos — gira sozinho, 1 volta por minuto real: cada volta soma
                  idade (+1 ano; +2 e cura 1 ferimento se houver ferimentos)
   ============================================================ */
(function () {
'use strict';

const WEAPON_ID = 'arma_relogio_de_bolso';
const WEAPONS = [
    { id: WEAPON_ID, name: 'Relógio de Bolso', emoji: '⏱️', app: 'oblivion', kind: 'Arma do Oblívio', desc: 'Dá ao portador o aplicativo Relógio: 12 mecanismos, 1 por hora do mostrador.' }
];
const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

/* ---------- constantes do relógio ---------- */
const AGE_START = 26;          // idade inicial
const AGE_MAX = 50;            // não passa disso
const AGE_WARN = 45;           // a partir daqui o relógio avisa que algo ruim se aproxima
const TURN_MS = 60 * 1000;     // 1 volta do ponteiro dos segundos = 1 minuto real
const ENERGY_BASE = 12;        // reserva de energia (12 pontos = 12 horas do mostrador)
const COST_MIN = 2;            // custo mínimo de qualquer mecanismo pago
const STASIS_MAX = 3;          // cópias temporais guardadas
const ANCHOR_MAX = 3;          // versões exatas guardadas
const WOUND_MAX = 6;           // ferimentos acumulados
const JOURNAL_MAX = 8;         // alterações registradas
const CARD_SOFT_CAP = 45;      // teto de cartas contando Eco/Fratura (o normal é 30)
const LEVEL_USES = [0, 4, 12]; // usos para os níveis I, II e III de cada mecanismo
const FORGE_CODE = 'oblivio';  // código do dono para forjar a primeira arma (Ajustes)

/* ---------- habilidades gerais: 1 ponto por ciclo de energia ---------- */
const SKILLS = [
    { id: 'reserva', name: 'Reserva', max: 5, text: '+1 de energia máxima por nível', effect: (n) => `Energia máxima ${ENERGY_BASE + n}` },
    { id: 'rejuvenescimento', name: 'Rejuvenescimento', max: 5, text: 'Rejuvenescer tira +2 anos por nível', effect: (n) => `Rejuvenescer tira até ${8 + 2 * n} anos` },
    { id: 'estabilidade', name: 'Estabilidade', max: 5, text: '−6 pontos de falha por interferência, por nível', effect: (n) => `Falha por interferência −${6 * n} p.p.` },
    { id: 'recuperacao', name: 'Recuperação', max: 3, text: '+1 ferimento curado por minuto, por nível', effect: (n) => `Cura ${1 + n} ferimento(s) por minuto` },
    { id: 'duracao', name: 'Duração', max: 5, text: '+20% de duração nos efeitos temporários, por nível', effect: (n) => `Efeitos temporários ${100 + 20 * n}% do tempo` }
];
const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

/* ---------- as 12 horas do mostrador ---------- */
/* cost = custo base de energia. mode12 = funções do Fragmentado (12h). */
const FRAGMENTADO_MODES = [
    { id: 'rejuvenescer', name: 'Rejuvenescer', cost: 0, text: 'Tira até 8 anos de uma vez, sem passar dos 26. Não gasta energia.' },
    { id: 'dose', name: 'Dose calmante', cost: 3, text: 'Cura todos os ferimentos e enche a energia do Trabalho.' },
    { id: 'avancar', name: 'Avançar um objeto', cost: 4, text: 'Faz o tempo andar: plantações amadurecem, a fornalha termina ou as recargas zeram.' },
    { id: 'montar', name: 'Montar item', cost: 6, text: 'Monta 1 item da Mesa de Trabalho sem gastar materiais (até o limite de valor do nível).' }
];
const MECHANISMS = [
    { hour: 12, id: 'fragmentado', name: 'Fragmentado', cost: 0, modes: FRAGMENTADO_MODES,
        text: 'O mecanismo que sustenta o relógio. Rejuvenescer é o padrão; pode ser trocado por dose calmante, avançar um objeto ou montar item.' },
    { hour: 1, id: 'retrasar', name: 'Retrasar', cost: 5,
        text: 'Desfaz a última alteração aprovada em uma carta — desde que a carta não tenha sido editada depois. De quebra, recua seu espaço pessoal: por 10 minutos ninguém altera suas cartas.' },
    { hour: 2, id: 'retorno', name: 'Retorno', cost: 6,
        text: 'Volta ao ponto que você marcou: energia, recargas de trabalho e coleta, fazenda, fornalha e despensa. Gold e baú não voltam.' },
    { hour: 3, id: 'alarme', name: 'Alarme', cost: 4,
        text: 'Desdobra o relógio em arma: a próxima coleta (30 min) rende o máximo, sem depender dos toques. Também é o painel de alertas.' },
    { hour: 4, id: 'acelerador', name: 'Acelerador', cost: 5,
        text: 'Prepara uma alteração para uma carta. Carta sua: aplica na hora. Carta de outra pessoa: vira proposta e depende da aprovação do dono.' },
    { hour: 5, id: 'estase', name: 'Estase', cost: 3,
        text: 'Guarda uma cópia temporal de uma carta (3 espaços). O original não muda.' },
    { hour: 6, id: 'eco', name: 'Eco', cost: 7,
        text: 'Cria uma cópia da carta observada na sua coleção. O original fica intacto.' },
    { hour: 7, id: 'ancora', name: 'Âncora', cost: 2,
        text: 'Guarda uma versão exata de uma carta para consulta (3 espaços) e marca o ponto de retorno do Relógio.' },
    { hour: 8, id: 'desvio', name: 'Desvio', cost: 5,
        text: 'Pega uma cópia em estase, altera e propõe a mudança ao dono da carta — ou aplica, se a carta for sua.' },
    { hour: 9, id: 'fratura', name: 'Fratura', cost: 6,
        text: 'Cria uma variação da carta na sua coleção: outra categoria, outro traço, poder e custo deslocados. O original não muda.' },
    { hour: 10, id: 'aurora', name: 'Aurora', cost: 4,
        text: 'Ilumina você ou outra pessoa (+50% no ouro do trabalho por 10 min) e revela os rastros recentes do alvo.' },
    { hour: 11, id: 'crepusculo', name: 'Crepúsculo', cost: 4,
        text: 'Cria um véu de penumbra por 20 minutos: seus rastros ficam ocultos para quem tentar iluminá-lo, e os ecos temporais do mundo aparecem destacados.' }
];
const MECHANISM_BY_HOUR = Object.fromEntries(MECHANISMS.map((m) => [m.hour, m]));
const MECHANISM_BY_ID = Object.fromEntries(MECHANISMS.map((m) => [m.id, m]));
const MODE12_BY_ID = Object.fromEntries(FRAGMENTADO_MODES.map((m) => [m.id, m]));

/* ---------- estado ---------- */
function freshState(uid, name, now = Date.now()) {
    return {
        v: 1,
        holder: uid || '',
        holderName: name || '',
        since: now,
        age: AGE_START,
        energy: ENERGY_BASE,
        cycles: 0,          // ciclos de energia completos = sintonia
        skillPts: 0,        // pontos de habilidade ainda não gastos
        skills: {},         // { reserva: 2, ... }
        mech: {},           // { '12': { uses: 3, level: 1 }, ... }
        wounds: [],         // [{ sev: 'critico' | 'grave', at }]
        lastTurnAt: now,    // início da volta atual do ponteiro dos segundos
        mode12: 'rejuvenescer',
        stasis: [],         // cópias temporais (Estase)
        anchors: [],        // versões exatas (Âncora)
        journal: [],        // alterações: { cardId, cardName, ownerId, before, after, at, status }
        point: null,        // ponto de retorno marcado
        armed: 0,           // Alarme: coleta garantida até este instante
        veil: 0,            // Crepúsculo: véu até este instante
        recuo: 0,           // Retrasar: cartas protegidas até este instante
        seenLosses: [],     // partidas da Arena já contadas como ferimento
        handedTo: ''        // para quem o relógio foi entregue (presente)
    };
}
function normalizeState(s, uid, name, now = Date.now()) {
    const base = freshState(uid, name, now);
    if (!s || typeof s !== 'object' || s.v !== 1) return base;
    const out = { ...base, ...s };
    out.holder = uid || out.holder;
    out.holderName = name || out.holderName;
    out.age = Math.max(AGE_START, Math.min(AGE_MAX, Math.round(Number(out.age) || AGE_START)));
    out.cycles = Math.max(0, Math.floor(Number(out.cycles) || 0));
    out.skillPts = Math.max(0, Math.floor(Number(out.skillPts) || 0));
    out.skills = {};
    for (const sk of SKILLS) out.skills[sk.id] = Math.max(0, Math.min(sk.max, Math.floor(Number(s.skills?.[sk.id]) || 0)));
    out.mech = {};
    for (const m of MECHANISMS) {
        const uses = Math.max(0, Math.floor(Number(s.mech?.[m.hour]?.uses) || 0));
        out.mech[m.hour] = { uses, level: levelForUses(uses) };
    }
    out.energy = Math.max(0, Math.min(energyMax(out), Math.floor(Number(out.energy) ?? energyMax(out))));
    out.wounds = (Array.isArray(out.wounds) ? out.wounds : []).filter((w) => w && (w.sev === 'critico' || w.sev === 'grave')).slice(0, WOUND_MAX);
    out.lastTurnAt = Number(out.lastTurnAt) > 0 ? Number(out.lastTurnAt) : now;
    if (!MODE12_BY_ID[out.mode12]) out.mode12 = 'rejuvenescer';
    for (const k of ['stasis', 'anchors', 'journal', 'seenLosses']) out[k] = Array.isArray(out[k]) ? out[k] : [];
    for (const k of ['armed', 'veil', 'recuo']) out[k] = Number(out[k]) || 0;
    out.point = out.point && typeof out.point === 'object' ? out.point : null;
    out.handedTo = typeof out.handedTo === 'string' ? out.handedTo : '';
    return out;
}

/* ---------- contas puras ---------- */
const levelForUses = (uses) => (uses >= LEVEL_USES[2] ? 3 : uses >= LEVEL_USES[1] ? 2 : 1);
const skillOf = (s, id) => Number(s?.skills?.[id]) || 0;
const energyMax = (s) => ENERGY_BASE + skillOf(s, 'reserva');
const mechLevel = (s, hour) => levelForUses(Number(s?.mech?.[hour]?.uses) || 0);
const efficiency = (s) => Math.floor((Number(s?.cycles) || 0) / 2);   // a cada 2 ciclos: −1 de custo
/* Custo efetivo: base − eficiência − (nível − 1), nunca abaixo de 2. Base 0 = grátis. */
function costOf(s, hour, baseCost) {
    const base = Number.isFinite(baseCost) ? baseCost : MECHANISM_BY_HOUR[hour]?.cost || 0;
    if (base <= 0) return 0;
    return Math.max(COST_MIN, base - efficiency(s) - (mechLevel(s, hour) - 1));
}
const durationMul = (s) => 1 + 0.2 * skillOf(s, 'duracao');
const rejuvenateYears = (s) => 8 + 2 * skillOf(s, 'rejuvenescimento');
const healPerTurn = (s) => 1 + skillOf(s, 'recuperacao');
/* Interferência: perto dos 50 anos os mecanismos pagos começam a falhar. */
function failChance(s) {
    const age = Number(s?.age) || AGE_START;
    if (age < AGE_WARN) return 0;
    return Math.max(0, Math.min(0.6, (age - (AGE_WARN - 1)) * 0.06 - skillOf(s, 'estabilidade') * 0.06));
}
const turnProgress = (s, now = Date.now()) => Math.max(0, Math.min(1, ((now - (Number(s?.lastTurnAt) || now)) % TURN_MS) / TURN_MS));
/* Ponteiro das horas: 12 = reserva cheia; avança conforme a energia gasta. */
const hourHandAngle = (s) => { const max = energyMax(s); return max > 0 ? ((max - (Number(s?.energy) || 0)) / max) * 360 : 0; };

function healWounds(s, n) {
    let healed = 0;
    for (let i = 0; i < n; i += 1) {
        if (!s.wounds.length) break;
        const crit = s.wounds.findIndex((w) => w.sev === 'critico');
        s.wounds.splice(crit >= 0 ? crit : 0, 1);
        healed += 1;
    }
    return healed;
}
function addWound(s, sev, now = Date.now()) {
    if (s.wounds.length >= WOUND_MAX) return false;
    s.wounds.push({ sev: sev === 'critico' ? 'critico' : 'grave', at: now });
    return true;
}
/* Avanço passivo: cada volta dos segundos soma idade; com ferimentos, +2 e cura. */
function advance(s, now = Date.now()) {
    const turns = Math.floor((now - s.lastTurnAt) / TURN_MS);
    if (turns <= 0) return { turns: 0, aged: 0, healed: 0 };
    const n = Math.min(turns, 5000);
    let aged = 0, healed = 0;
    for (let i = 0; i < n; i += 1) {
        const wounded = s.wounds.length > 0;
        const before = s.age;
        s.age = Math.min(AGE_MAX, s.age + (wounded ? 2 : 1));
        aged += s.age - before;
        if (wounded) healed += healWounds(s, healPerTurn(s));
    }
    s.lastTurnAt += turns * TURN_MS;
    return { turns, aged, healed };
}
/* Gasta energia. Ao zerar a reserva: renova, conta 1 ciclo e dá 1 ponto de habilidade. */
function spend(s, hour, baseCost, now = Date.now()) {
    const cost = costOf(s, hour, baseCost);
    if (cost <= 0) return { cost: 0, cycle: false, levelUp: false };
    if (s.energy < cost) return { cost, cycle: false, levelUp: false, noEnergy: true };
    s.energy -= cost;
    const m = s.mech[hour] || (s.mech[hour] = { uses: 0, level: 1 });
    const before = m.level;
    m.uses += 1;
    m.level = levelForUses(m.uses);
    let cycle = false;
    if (s.energy <= 0) {
        s.energy = energyMax(s);
        s.cycles += 1;
        s.skillPts += 1;
        cycle = true;
    }
    return { cost, cycle, levelUp: m.level > before };
}
function applySkill(s, id) {
    const sk = SKILL_BY_ID[id];
    if (!sk || s.skillPts <= 0 || skillOf(s, id) >= sk.max) return false;
    s.skills[id] = skillOf(s, id) + 1;
    s.skillPts -= 1;
    if (id === 'reserva') s.energy += 1;
    return true;
}
/* Assinatura de uma carta: muda se qualquer campo de jogo for editado. */
const cardSig = (c) => JSON.stringify([c?.name || '', c?.category || '', Number(c?.cost) || 0, Number(c?.power) || 0, c?.effect || '', c?.flavor || '']);
const cardFields = (c) => ({ name: String(c?.name || '').slice(0, 40), category: c?.category || 'dano', cost: Math.max(1, Math.min(5, Number(c?.cost) || 1)), power: Math.max(1, Math.min(5, Number(c?.power) || 1)), effect: String(c?.effect || ''), flavor: String(c?.flavor || '').slice(0, 120) });
/* Alterações que o relógio sabe fazer numa carta. */
const CHANGES = [
    { id: 'poder', label: '+1 de poder', apply: (f) => (f.power >= 5 ? null : { ...f, power: f.power + 1 }) },
    { id: 'custo', label: '−1 de custo', apply: (f) => (f.cost <= 1 ? null : { ...f, cost: f.cost - 1 }) },
    { id: 'ambos', label: '+1 de poder e +1 de custo', apply: (f) => (f.power >= 5 || f.cost >= 5 ? null : { ...f, power: f.power + 1, cost: f.cost + 1 }) },
    { id: 'categoria', label: 'Trocar de categoria', apply: (f, cats) => { const i = cats.indexOf(f.category); const next = cats[(i + 1) % cats.length]; return { ...f, category: next }; } }
];

window.GV_OBLIVION = {
    WEAPON_ID, WEAPONS, WEAPON_BY_ID,
    AGE_START, AGE_MAX, AGE_WARN, TURN_MS, ENERGY_BASE, COST_MIN, STASIS_MAX, ANCHOR_MAX, WOUND_MAX, JOURNAL_MAX, CARD_SOFT_CAP, LEVEL_USES, FORGE_CODE,
    SKILLS, SKILL_BY_ID, MECHANISMS, MECHANISM_BY_HOUR, MECHANISM_BY_ID, FRAGMENTADO_MODES, MODE12_BY_ID, CHANGES,
    freshState, normalizeState, levelForUses, skillOf, energyMax, mechLevel, efficiency, costOf, durationMul, rejuvenateYears, healPerTurn,
    failChance, turnProgress, hourHandAngle, healWounds, addWound, advance, spend, applySkill, cardSig, cardFields
};
})();
