/* ============================================================
   GOOD VIBES 🌊 — ARMAS DO OBLÍVIO (v10.0.0)
   Dados + regras puras (sem DOM, sem Firebase) de window.GV_OBLIVION.

   Uma Arma do Oblívia é um ITEM ÚNICO: existe um só no mundo inteiro e
   apenas quem o carrega abre o aplicativo que ele libera. Perdeu o item,
   perdeu o aplicativo e o domínio. Os dados do relógio (idade, energia,
   ciclos, habilidades) viajam com o item.

   O RELÓGIO DE BOLSO é uma arma de frente: cada hora do mostrador é um
   mecanismo que pode ser usado em você ou em OUTRA CONTA. Quando o alvo é
   outra pessoa, o Relógio manda um "golpe" (um aviso na coleção gifts) e
   é o aparelho da própria pessoa que aplica o efeito na conta dela.

   Os três ponteiros:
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
    { id: WEAPON_ID, name: 'Relógio de Bolso', emoji: '⏱️', app: 'oblivion', kind: 'Arma do Oblívio', desc: 'Dá ao portador o aplicativo Relógio: 12 mecanismos, 1 por hora do mostrador. Cada um atinge você ou outra conta.' }
];
const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

/* ---------- constantes do relógio ---------- */
const AGE_START = 26;          // idade inicial
const AGE_MAX = 50;            // não passa disso
const AGE_WARN = 45;           // a partir daqui o relógio avisa que algo ruim se aproxima
const TURN_MS = 60 * 1000;     // 1 volta do ponteiro dos segundos = 1 minuto real
const ENERGY_BASE = 12;        // reserva de energia (12 pontos = 12 horas do mostrador)
const COST_MIN = 2;            // custo mínimo de qualquer mecanismo pago
const WOUND_MAX = 6;           // ferimentos acumulados
const POST_MOVES_MAX = 3;      // mexidas do Relógio nos posts que dá para desfazer
const LEVEL_USES = [0, 4, 12]; // usos para os níveis I, II e III de cada mecanismo
const FORGE_CODE = 'oblivio';  // código do dono para forjar a primeira arma (Ajustes)

/* ---------- constantes dos golpes (Relógio em outra conta) ---------- */
const HIT_TTL_MS = 6 * 60 * 60 * 1000; // golpe que chega depois disso se desfaz (a pessoa tem 6 h para abrir o app)
const HIT_CD_MS = 60 * 1000;          // no máximo 1 golpe do mesmo mecanismo por minuto, por conta
const HIT_LOG_MAX = 12;               // últimos golpes que a conta guarda
const STEAL_PCT = 0.2;                // Sanguessuga: 20% do ouro da conta atingida
const STEAL_CAP = 1000;               // ... até 1.000 por vez
const STEAL_CD_MS = 10 * 60 * 1000;   // ... e 10 min entre uma e outra na mesma conta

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
/* cost = custo base de energia. polar = bem (ajuda) | mal (ataca) | caos.
   mode12 = funções do Fragmentado (12h). remote = a função também vale em outra conta. */
const FRAGMENTADO_MODES = [
    { id: 'rejuvenescer', name: 'Rejuvenescer', cost: 0, remote: false, text: 'Tira até 8 anos de uma vez, sem passar dos 26. Não gasta energia. Só funciona em você.' },
    { id: 'dose', name: 'Dose calmante', cost: 3, remote: true, text: 'Cura todos os ferimentos e enche a energia do Trabalho. Em outra conta: a energia do Trabalho dela fica cheia.' },
    { id: 'avancar', name: 'Avançar um objeto', cost: 4, remote: true, text: 'Faz o tempo andar: plantações amadurecem, a fornalha termina ou as recargas zeram. Em outra conta: as três coisas de uma vez.' },
    { id: 'montar', name: 'Montar item', cost: 6, remote: true, text: 'Monta 1 item da Mesa de Trabalho sem gastar materiais. Em outra conta: ela ganha 1 item (2 no nível II, 3 no III).' }
];
const MECHANISMS = [
    { hour: 12, id: 'fragmentado', name: 'Fragmentado', cost: 0, polar: 'bem', modes: FRAGMENTADO_MODES,
        text: 'O relógio se parte em cacos que atingem outra conta: Dose calmante, Avançar um objeto ou Montar item. Rejuvenescer (grátis) só funciona em você.' },
    { hour: 1, id: 'retrasar', name: 'Retrasar', cost: 3, polar: 'caos',
        text: 'Em você: desfaz a última mexida do Relógio nos seus posts e, por 20 min, o feed anda de trás para frente. Em outra conta: o feed dela anda de trás para frente por 20 min.' },
    { hour: 2, id: 'sanguessuga', name: 'Sanguessuga', cost: 6, polar: 'mal',
        text: 'Em outra conta: suga 20% do ouro dela (até 1.000) e o ouro vai para você. Em você: Retorno — volta ao ponto marcado (energia, recargas, fazenda, fornalha e despensa; gold e baú não voltam).' },
    { hour: 3, id: 'alarme', name: 'Alarme', cost: 4, polar: 'bem',
        text: 'A próxima coleta (30 min) rende o máximo, sem depender dos toques — sua ou de outra conta.' },
    { hour: 4, id: 'acelerador', name: 'Acelerador', cost: 5, polar: 'bem',
        text: 'O próximo trabalho rende em dobro — seu ou de outra conta.' },
    { hour: 5, id: 'estase', name: 'Estase', cost: 3, polar: 'mal',
        text: 'Congela os Avisos por 20 min: nenhuma notificação chega, nem badge, nem som, nem aviso do sistema — em você ou em outra conta.' },
    { hour: 6, id: 'eco', name: 'Eco', cost: 5, polar: 'caos',
        text: 'O último post é publicado de novo, marcado como eco — o seu ou o de outra conta.' },
    { hour: 7, id: 'ancora', name: 'Âncora', cost: 4, polar: 'bem',
        text: 'Preços do passado: desconto na Loja por 20 min (40%, 50% ou 60% por nível) — para você (e marca o ponto do Retorno) ou para outra conta.' },
    { hour: 8, id: 'desvio', name: 'Desvio', cost: 2, polar: 'mal',
        text: 'Por 10 min, as mensagens do Chat saem com as palavras trocadas — as suas ou as de outra conta. Link de foto fica intacto.' },
    { hour: 9, id: 'fratura', name: 'Fratura', cost: 5, polar: 'mal',
        text: 'O último post racha em dois e o original é apagado (curtidas e comentários somem) — o seu ou o de outra conta.' },
    { hour: 10, id: 'aurora', name: 'Aurora', cost: 4, polar: 'bem',
        text: 'Ilumina por 10 min: +100% no ouro do trabalho (125% no nível II, 150% no III) — você ou outra conta. Em outra conta, você ainda vê os rastros dela.' },
    { hour: 11, id: 'crepusculo', name: 'Crepúsculo', cost: 6, polar: 'mal',
        text: 'Penumbra por 20 min: o app inteiro sai do tempo — tela escura, relógio andando para trás, ícones e listas fora de ordem, rastros ocultos — no seu aparelho ou no de outra conta.' }
];
const MECHANISM_BY_HOUR = Object.fromEntries(MECHANISMS.map((m) => [m.hour, m]));
const MECHANISM_BY_ID = Object.fromEntries(MECHANISMS.map((m) => [m.id, m]));
const MODE12_BY_ID = Object.fromEntries(FRAGMENTADO_MODES.map((m) => [m.id, m]));
/* Duração base (minutos) dos efeitos temporários, por hora. */
const BASE_MIN = { 1: 20, 3: 30, 5: 20, 7: 20, 8: 10, 10: 10, 11: 20 };
/* Desconto da Âncora na Loja, por nível do mecanismo. */
const salePctFor = (level) => [0, 0.4, 0.5, 0.6][level] || 0.4;
/* Bônus da Aurora no ouro do trabalho, por nível. */
const auroraValue = (level) => 1 + 0.25 * (Math.max(1, Math.min(3, level)) - 1);
/* Quantos itens o Montar item dá, por nível. */
const montarCount = (level) => [0, 1, 2, 3][Math.max(1, Math.min(3, level))] || 1;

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
        postMoves: [],      // mexidas nos posts que o Retrasar desfaz: { kind, ids, original, at }
        point: null,        // ponto de retorno marcado
        armed: 0,           // Alarme: coleta garantida até este instante
        veil: 0,            // Crepúsculo: penumbra até este instante
        veilAt: 0,          // início da penumbra (o relógio da tela volta a partir daqui)
        rewind: 0,          // Retrasar: feed de trás para frente até este instante
        mute: 0,            // Estase: avisos congelados até este instante
        sale: 0,            // Âncora: desconto na Loja até este instante
        salePct: 0,         // Âncora: quanto é o desconto
        doubleJob: false,   // Acelerador: próximo trabalho em dobro
        balbucio: 0,        // Desvio: mensagens trocadas até este instante
        seenLosses: [],     // partidas da Arena já contadas como ferimento
        handedTo: ''        // para quem o relógio foi entregue (presente)
    };
}
function normalizeState(s, uid, name, now = Date.now()) {
    const base = freshState(uid, name, now);
    if (!s || typeof s !== 'object' || s.v !== 1) return base;
    const out = { ...base };
    for (const k of Object.keys(base)) if (k !== 'v' && k in s) out[k] = s[k];   // campos desconhecidos (versões antigas) ficam de fora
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
    for (const k of ['postMoves', 'seenLosses']) out[k] = Array.isArray(out[k]) ? out[k] : [];
    out.postMoves = out.postMoves.filter((m) => m && Array.isArray(m.ids)).slice(-POST_MOVES_MAX);
    for (const k of ['armed', 'veil', 'veilAt', 'rewind', 'mute', 'sale', 'salePct', 'balbucio']) out[k] = Number(out[k]) || 0;
    out.doubleJob = out.doubleJob === true;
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

/* ---------- texto: Fratura (rachar) e Desvio (embaralhar) ---------- */
/* Rachar ao meio, no espaço mais perto do meio (nunca dentro de uma palavra). */
function splitText(text) {
    const t = String(text || '').trim();
    if (t.length < 12) return null;
    const mid = t.length / 2;
    let best = -1, bestD = Infinity;
    for (let i = 1; i < t.length - 1; i += 1) {
        if (!/\s/.test(t[i])) continue;
        const d = Math.abs(i - mid);
        if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) return null;   // uma palavra só: não dá para rachar sem quebrá-la
    const a = t.slice(0, best).trim(), b = t.slice(best).trim();
    return a && b ? [a, b] : null;
}
/* Trocar as palavras de lugar; uma palavra só vira de trás para frente. */
function scramble(text) {
    const t = String(text || '').trim();
    if (!t) return t;
    const words = t.split(/\s+/);
    if (words.length < 2) return [...words[0]].reverse().join('');
    const out = words.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    if (out.every((w, i) => w === words[i])) out.push(out.shift());   // nunca sai igual
    return out.join(' ');
}

window.GV_OBLIVION = {
    WEAPON_ID, WEAPONS, WEAPON_BY_ID,
    AGE_START, AGE_MAX, AGE_WARN, TURN_MS, ENERGY_BASE, COST_MIN, WOUND_MAX, POST_MOVES_MAX, LEVEL_USES, FORGE_CODE,
    HIT_TTL_MS, HIT_CD_MS, HIT_LOG_MAX, STEAL_PCT, STEAL_CAP, STEAL_CD_MS, BASE_MIN,
    SKILLS, SKILL_BY_ID, MECHANISMS, MECHANISM_BY_HOUR, MECHANISM_BY_ID, FRAGMENTADO_MODES, MODE12_BY_ID,
    freshState, normalizeState, levelForUses, skillOf, energyMax, mechLevel, efficiency, costOf, durationMul, rejuvenateYears, healPerTurn,
    failChance, turnProgress, hourHandAngle, healWounds, addWound, advance, spend, applySkill,
    salePctFor, auroraValue, montarCount, splitText, scramble
};
})();
