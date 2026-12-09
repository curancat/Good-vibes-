/* ============================================================
   GOOD VIBES 🌊 — COZINHA & FAZENDA (v7.1.0)
   Dados determinísticos: canteiros, efeitos, 200 receitas.
   ============================================================ */
(function () {
'use strict';

/* ---------- 24 CULTURAS DA FAZENDA ---------- */
/* growSec: segundos até colher · 1 água de graça por visita */
const FARM_CROPS = [
    { id: 'alface', name: 'Alface', emoji: '🥬', growSec: 90 },
    { id: 'coentro', name: 'Coentro', emoji: '🌿', growSec: 90 },
    { id: 'hortela', name: 'Hortelã', emoji: '🍃', growSec: 100 },
    { id: 'cebolinha', name: 'Cebolinha', emoji: '🌱', growSec: 100 },
    { id: 'limao', name: 'Limão', emoji: '🍋', growSec: 120 },
    { id: 'tomate', name: 'Tomate', emoji: '🍅', growSec: 120 },
    { id: 'banana', name: 'Banana', emoji: '🍌', growSec: 120 },
    { id: 'laranja', name: 'Laranja', emoji: '🍊', growSec: 150 },
    { id: 'cebola', name: 'Cebola', emoji: '🧅', growSec: 150 },
    { id: 'cenoura', name: 'Cenoura', emoji: '🥕', growSec: 160 },
    { id: 'alho', name: 'Alho', emoji: '🧄', growSec: 180 },
    { id: 'batata', name: 'Batata', emoji: '🥔', growSec: 210 },
    { id: 'mandioca', name: 'Mandioca', emoji: '🍠', growSec: 240 },
    { id: 'capim_cidreira', name: 'Capim-cidreira', emoji: '🍵', growSec: 180 },
    { id: 'arroz', name: 'Arroz', emoji: '🍚', growSec: 210 },
    { id: 'feijao', name: 'Feijão', emoji: '🫘', growSec: 210 },
    { id: 'manjericao', name: 'Manjericão', emoji: '🌿', growSec: 150 },
    { id: 'abobora', name: 'Abóbora', emoji: '🎃', growSec: 300 },
    { id: 'pimentao', name: 'Pimentão', emoji: '🫑', growSec: 240 },
    { id: 'quiabo', name: 'Quiabo', emoji: '🥒', growSec: 240 },
    { id: 'morango', name: 'Morango', emoji: '🍓', growSec: 300 },
    { id: 'abacate', name: 'Abacate', emoji: '🥑', growSec: 360 },
    { id: 'manga', name: 'Manga', emoji: '🥭', growSec: 360 },
    { id: 'uva', name: 'Uva', emoji: '🍇', growSec: 420 }
];

/* Qualidade 1–3 estrelas na colheita, conforme águas dadas */
function farmQualityFor(waterCount, rand01) {
    const r = rand01 == null ? Math.random() : rand01;
    if (waterCount >= 4) return 3;                       // mimada: sempre ⭐⭐⭐
    if (waterCount >= 2) return r < 0.35 ? 3 : 2;        // bem regada: ⭐⭐ (ou ⭐⭐⭐)
    if (waterCount >= 1) return r < 0.5 ? 2 : 1;         // uma água: pode salvar
    return 1;                                            // abandonada: ⭐
}

/* ---------- 31 EFEITOS ÚNICOS, UM POR ÁREA DO JOGO (v7.0.0) ---------- */
/* Cada prato tem o SEU efeito: o stat base escala pelo tier (🥄/🍽️/👑) e pela
   qualidade (⭐/⭐⭐/⭐⭐⭐), e o fator `scale` + a duração vêm da tabela
   DISH_EFFECTS (200 entradas, únicas). Todas as áreas do jogo, menos a Arena:
   Loja · Mesa de Trabalho · Livro do Artesão · Obras · Banco · Mercado ·
   Presentes · Trabalho · Coleta · Fazenda · Cozinha · Energia. */
const KITCHEN_EFFECT_STATS = {
    work_pay:          { area: 'Trabalho',         name: 'Mão Lucrativa',   noun: 'Lucro',       emoji: '💼', desc: (v) => `Trabalhos pagam +${Math.round(v * 100)}% mais gold`,                    mult: [0.30, 0.60, 1.00], durMin: [15, 25, 40] },
    work_cd:           { area: 'Trabalho',         name: 'Ritmo de Trabalho', noun: 'Ritmo',     emoji: '⏱️', desc: (v) => `Trabalhos recarregam ${Math.round(v * 100)}% mais rápido`,                 mult: [0.25, 0.40, 0.55], durMin: [20, 30, 45] },
    work_bonus:        { area: 'Trabalho',         name: 'Faro de Empregador', noun: 'Mira',     emoji: '🎯', desc: (v) => `+${Math.round(v * 100)}% na chance de bônus do trabalho`,                mult: [0.10, 0.18, 0.30], durMin: [20, 35, 50] },
    work_double:       { area: 'Trabalho',         name: 'Pagamento Dobrado', noun: 'Fortuna',    emoji: '🍀', desc: (v) => `${Math.round(v * 100)}% de chance do trabalho pagar em dobro`,            mult: [0.10, 0.16, 0.25], durMin: [15, 25, 40] },
    gather_rolls:      { area: 'Coleta',           name: 'Mãos de Coleta',  noun: 'Dedos',       emoji: '🧺', desc: (v) => `+${v} rolagem${v > 1 ? 'ns' : ''} extra na coleta`,                     mult: [1, 1, 2],          durMin: [20, 30, 40], flat: true },
    gather_speed:      { area: 'Coleta',           name: 'Pés Leves',       noun: 'Leveza',      emoji: '👟', desc: (v) => `A coleta descansa ${Math.round(v * 100)}% mais rápido`,                    mult: [0.25, 0.35, 0.50], durMin: [20, 30, 45] },
    gather_luck:       { area: 'Coleta',           name: 'Faro Raro',       noun: 'Faro',        emoji: '🍀', desc: (v) => `Achados raros têm peso ×${v}`,                                           mult: [2, 3, 4],          durMin: [20, 30, 45], flat: true },
    gather_stamina:    { area: 'Coleta',           name: 'Braço de Ferro',  noun: 'Fôlego',      emoji: '🔋', desc: (v) => `Coletar custa ${v} menos de energia`,                                    mult: [5, 8, 12],         durMin: [20, 30, 45], flat: true },
    farm_grow:         { area: 'Fazenda',          name: 'Mão Verde',       noun: 'Mão Verde',   emoji: '🌱', desc: (v) => `As plantações crescem ${Math.round(v * 100)}% mais rápido`,                mult: [0.20, 0.32, 0.45], durMin: [20, 30, 45] },
    farm_yield:        { area: 'Fazenda',          name: 'Colheita Farta',  noun: 'Fartura',     emoji: '🌾', desc: (v) => `+${v} em cada colheita`,                                                 mult: [1, 1, 2],          durMin: [25, 35, 50], flat: true },
    farm_quality:      { area: 'Fazenda',          name: 'Mão no Ponto',    noun: 'Toque',       emoji: '⭐', desc: (v) => `${Math.round(v * 100)}% de chance de subir a estrela na colheita`,        mult: [0.25, 0.40, 0.60], durMin: [25, 35, 50] },
    farm_cost:         { area: 'Fazenda',          name: 'Horta Econômica', noun: 'Economia',    emoji: '🔨', desc: (v) => `Canteiros novos custam ${Math.round(v * 100)}% menos`,                     mult: [0.20, 0.30, 0.40], durMin: [30, 45, 60] },
    farm_water:        { area: 'Fazenda',          name: 'Regador Fundo',   noun: 'Regador',     emoji: '🚰', desc: (v) => `Repõe ${v} 💧 de água na lata na hora`,                                   mult: [4, 6, 8],          durMin: [0, 0, 0],    instant: true, flat: true },
    kitchen_crit:      { area: 'Cozinha',          name: 'Dose Dupla',      noun: 'Dose',        emoji: '🍳', desc: (v) => `${Math.round(v * 100)}% de chance do prato sair em dose dobrada`,          mult: [0.15, 0.25, 0.35], durMin: [25, 35, 50] },
    oven_speed:        { area: 'Cozinha',          name: 'Forna Vapt-Vupt', noun: 'Chama',       emoji: '🔥', desc: (v) => `Os pratos assam ${Math.round(v * 100)}% mais rápido`,                      mult: [0.20, 0.30, 0.40], durMin: [15, 25, 35] },
    kitchen_quality:   { area: 'Cozinha',          name: 'Toque de Chef',   noun: 'Maestria',    emoji: '👨‍🍳', desc: (v) => `${Math.round(v * 100)}% de chance do prato sair com +1 estrela`,          mult: [0.20, 0.30, 0.45], durMin: [20, 30, 45] },
    market_luck:       { area: 'Mercado',          name: 'Lábia de Feirante', noun: 'Lábia',     emoji: '🛒', desc: (v) => `Vendas no Mercado rendem +${Math.round(v * 100)}%`,                         mult: [0.20, 0.35, 0.60], durMin: [30, 40, 60] },
    market_buy:        { area: 'Mercado',          name: 'Preço de Amigo',  noun: 'Negociação',  emoji: '🤝', desc: (v) => `Comprar no Mercado custa ${Math.round(v * 100)}% menos`,                     mult: [0.10, 0.16, 0.25], durMin: [30, 45, 60] },
    gift_gold:         { area: 'Presentes',        name: 'Presente Generoso', noun: 'Generosidade', emoji: '🎁', desc: (v) => `Presentes de gold valem +${Math.round(v * 100)}%`,                          mult: [0.15, 0.25, 0.40], durMin: [30, 45, 60] },
    construction_income:{ area: 'Obras',           name: 'Máquina de Obras', noun: 'Canteiro',    emoji: '🏗️', desc: (v) => `Renda das construções +${Math.round(v * 100)}%`,                          mult: [0.25, 0.40, 0.60], durMin: [25, 40, 60] },
    build_discount:    { area: 'Obras',            name: 'Tijolo Barato',   noun: 'Pedreiro',    emoji: '🧱', desc: (v) => `Construções custam ${Math.round(v * 100)}% menos gold`,                     mult: [0.10, 0.18, 0.25], durMin: [30, 45, 60] },
    bank_interest:     { area: 'Banco',            name: 'Juros Baixos',    noun: 'Juros Baixos', emoji: '🏦', desc: (v) => `Juros do empréstimo caem ${Math.round(v * 100)} ponto(s)`,                mult: [0.02, 0.04, 0.06], durMin: [40, 60, 80] },
    garnish_cut:       { area: 'Banco',            name: 'Mãos Leves',      noun: 'Alívio',      emoji: '🕊️', desc: (v) => `Penhora reduzida em ${Math.round(v * 100)} p.p. enquanto ativo`,            mult: [0.15, 0.25, 0.35], durMin: [30, 45, 60] },
    shop_discount:     { area: 'Loja',             name: 'Cliente VIP',     noun: 'Camaradagem', emoji: '🪙', desc: (v) => `Cosméticos custam ${Math.round(v * 100)}% menos`,                            mult: [0.10, 0.16, 0.25], durMin: [30, 45, 60] },
    craft_double:      { area: 'Mesa de Trabalho', name: 'Forja Impecável', noun: 'Forja',       emoji: '🛠️', desc: (v) => `${Math.round(v * 100)}% de chance de o craft render dose dobrada`,         mult: [0.12, 0.20, 0.30], durMin: [25, 35, 50] },
    craft_refund:      { area: 'Mesa de Trabalho', name: 'Desperdício Zero', noun: 'Reciclagem', emoji: '♻️', desc: (v) => `${Math.round(v * 100)}% de chance de o craft não gastar materiais`,         mult: [0.08, 0.13, 0.20], durMin: [25, 35, 50] },
    book_luck:         { area: 'Livro do Artesão', name: 'Olhar de Águia',  noun: 'Olhar',       emoji: '📖', desc: (v) => `${Math.round(v * 100)}% de chance de catalogar uma receita extra ao forjar`, mult: [0.15, 0.25, 0.40], durMin: [30, 45, 60] },
    stamina_refill:    { area: 'Energia',          name: 'Café Reforçado',  noun: 'Café',        emoji: '⚡', desc: (v) => `Restaura ${v} de energia na hora`,                                     mult: [40, 70, 100],       durMin: [0, 0, 0],      instant: true, flat: true },
    stamina_max:       { area: 'Energia',          name: 'Pulmão de Surf',  noun: 'Pulmão',      emoji: '🫁', desc: (v) => `+${v} de energia máxima`,                                              mult: [30, 50, 80],        durMin: [30, 40, 60],   flat: true },
    stamina_regen:     { area: 'Energia',          name: 'Fôlego Dobrado',  noun: 'Fôlego',      emoji: '🌬️', desc: (v) => `Sua energia regenera ${Math.round(v * 100)}% mais rápido`,                 mult: [0.75, 1.00, 1.50], durMin: [20, 25, 30] }
};
const KITCHEN_EFFECT_STAT_IDS = Object.keys(KITCHEN_EFFECT_STATS);
const KITCHEN_AREAS = [...new Set(KITCHEN_EFFECT_STAT_IDS.map((id) => KITCHEN_EFFECT_STATS[id].area))];

/* ---------- TETOS DOS EFEITOS (v7.1.0) ----------
   Cada efeito tem um TETO: o máximo que a mecânica entrega — vindo de UM prato
   ou da soma de vários (o app limita a soma; aqui limitamos o prato).
   Acima do joelho (75% do teto, ou o `knee` quando informado) o ganho é
   comprimido em linha reta até o teto: o melhor prato ⭐⭐⭐ encosta no teto e
   os demais continuam distintos — nenhum dos 200 efeitos vira empate.
   `steps: true` (Regador Fundo): efeito instantâneo numa lata de 8 💧 — os
   pratos ocupam casas inteiras e distintas, uma a mais por estrela. */
const EFFECT_CAPS = {
    /* Trabalho */
    work_pay:            { cap: 0.50 },   // +50% no pagamento
    work_cd:             { cap: 0.50 },   // recarga na metade do tempo
    work_bonus:          { cap: 0.50 },   // +50 p.p. na chance de bônus
    work_double:         { cap: 0.40 },   // 40% de chance de pagar em dobro
    /* Coleta */
    gather_rolls:        { cap: 2, knee: 1 },      // +2 rolagens
    gather_speed:        { cap: 0.50 },   // descanso na metade do tempo
    gather_luck:         { cap: 4, knee: 3.5 },    // peso ×4 nos achados raros
    gather_stamina:      { cap: 12, knee: 10 },    // 12 de energia a menos (custo 20 → 8)
    /* Fazenda */
    farm_grow:           { cap: 0.55 },   // 55% mais rápido (o código ainda trava em 60%)
    farm_yield:          { cap: 2, knee: 1.5 },    // +2 por colheita
    farm_quality:        { cap: 0.60 },   // 60% de chance de +1 estrela
    farm_cost:           { cap: 0.40 },   // 40% menos por canteiro
    farm_water:          { cap: 8, steps: true },  // a lata comporta 8 💧
    /* Cozinha */
    kitchen_crit:        { cap: 0.50 },   // 50% de dose dobrada
    oven_speed:          { cap: 0.40 },   // 40% mais rápido (o código ainda trava em 50%)
    kitchen_quality:     { cap: 0.40 },   // 40% de chance de +1 estrela
    /* Mercado · Presentes */
    market_luck:         { cap: 0.50 },   // +50% nas vendas
    market_buy:          { cap: 0.30 },   // 30% menos nas compras
    gift_gold:           { cap: 0.50 },   // +50% nos presentes
    /* Obras */
    construction_income: { cap: 0.50 },   // +50% na renda
    build_discount:      { cap: 0.30 },   // 30% menos por construção
    /* Banco */
    bank_interest:       { cap: 0.05 },   // 5 p.p. de desconto (os juros são 6% → sobra 1%)
    garnish_cut:         { cap: 0.50 },   // 50 p.p. menos de penhora
    /* Loja */
    shop_discount:       { cap: 0.30 },   // 30% menos nos cosméticos
    /* Mesa de Trabalho · Livro do Artesão */
    craft_double:        { cap: 0.40 },   // 40% de dose dobrada
    craft_refund:        { cap: 0.25 },   // 25% de não gastar materiais
    book_luck:           { cap: 0.45 },   // 45% de receita extra
    /* Energia */
    stamina_refill:      { cap: 100, knee: 60 },  // no máximo a energia base
    stamina_max:         { cap: 50, knee: 40 },   // +50 de energia máxima
    stamina_regen:       { cap: 1.50 }    // regenera 2,5× mais rápido (20s → 8s)
};

/* ---------- O EFEITO DE CADA UM DOS 200 PRATOS (v7.0.0) ----------
   Tabela única: `stat` (qual mecânica), `scale` (fator do valor, 0.80–1.20)
   e `dur` (minutos; 0 = instantâneo). Gerada deterministicamente e conferida
   por teste: as 200 tuplas (stat, valor ⭐⭐, duração) são únicas. */
const DISH_EFFECTS = {
    'uva_ao_molho_de_pimenta_da_ilha_0': { scale: 0.69, dur: 15, stat: 'work_pay' },
    'gratinado_de_laranja_da_baia_1': { scale: 1.34, dur: 15, stat: 'farm_grow' },
    'manjericao_a_portuguesa_2': { scale: 0.80, dur: 15, stat: 'gather_rolls' },
    'bacon_recheado_da_varanda_3': { scale: 1.32, dur: 30, stat: 'shop_discount' },
    'caldo_de_bacon_da_ilha_4': { scale: 1.34, dur: 0, stat: 'stamina_refill' },
    'cebolinha_ao_molho_de_melado_5': { scale: 0.71, dur: 25, stat: 'kitchen_crit' },
    'cenoura_recheado_do_sertao_6': { scale: 0.65, dur: 30, stat: 'market_luck' },
    'linguica_a_mineira_7': { scale: 1.03, dur: 60, stat: 'bank_interest' },
    'mandioca_ao_molho_de_pimenta_da_ilha_8': { scale: 1.42, dur: 50, stat: 'craft_double' },
    'tomate_a_portuguesa_9': { scale: 1.35, dur: 55, stat: 'book_luck' },
    'quiabo_a_sertaneja_10': { scale: 0.79, dur: 30, stat: 'construction_income' },
    'refogado_de_manga_da_varanda_11': { scale: 1.10, dur: 25, stat: 'work_cd' },
    'alho_ao_molho_de_caju_12': { scale: 1.08, dur: 15, stat: 'gather_speed' },
    'torta_de_queijo_do_refugio_13': { scale: 1.03, dur: 15, stat: 'kitchen_quality' },
    'mandioca_ao_molho_de_ervas_finas_14': { scale: 0.74, dur: 30, stat: 'farm_yield' },
    'mandioca_recheado_do_sertao_15': { scale: 0.89, dur: 40, stat: 'gift_gold' },
    'camarao_recheado_do_sol_poente_16': { scale: 1.39, dur: 50, stat: 'build_discount' },
    'guisado_de_bacon_do_petisqueiro_17': { scale: 0.63, dur: 25, stat: 'gather_stamina' },
    'risoto_de_mandioca_da_aurora_18': { scale: 1.48, dur: 60, stat: 'work_bonus' },
    'hortela_a_capixaba_19': { scale: 1.47, dur: 40, stat: 'oven_speed' },
    'uva_ao_molho_de_caju_20': { scale: 0.56, dur: 25, stat: 'garnish_cut' },
    'fricasse_de_banana_do_refugio_21': { scale: 0.56, dur: 20, stat: 'farm_cost' },
    'banana_recheado_da_mare_22': { scale: 1.29, dur: 25, stat: 'craft_refund' },
    'escondidinho_de_manteiga_da_baia_23': { scale: 0.76, dur: 30, stat: 'market_buy' },
    'capim_cidreira_ao_molho_de_limao_siciliano_24': { scale: 0.88, dur: 40, stat: 'stamina_max' },
    'quiabo_a_portuguesa_25': { scale: 1.19, dur: 30, stat: 'gather_luck' },
    'arroz_recheado_do_sol_poente_26': { scale: 1.54, dur: 20, stat: 'work_double' },
    'carne_bovina_a_portuguesa_27': { scale: 1.31, dur: 25, stat: 'farm_quality' },
    'abobora_a_caicara_28': { scale: 1.45, dur: 30, stat: 'stamina_regen' },
    'batata_recheado_do_refugio_29': { scale: 1.09, dur: 0, stat: 'farm_water' },
    'laranja_recheado_do_chef_30': { scale: 0.68, dur: 20, stat: 'work_pay' },
    'cebola_ao_molho_de_ervas_finas_31': { scale: 1.03, dur: 15, stat: 'farm_grow' },
    'guisado_de_laranja_da_mare_32': { scale: 1.01, dur: 25, stat: 'gather_rolls' },
    'coentro_a_nordestina_33': { scale: 1.23, dur: 30, stat: 'shop_discount' },
    'bolinho_de_arroz_da_aurora_34': { scale: 1.27, dur: 0, stat: 'stamina_refill' },
    'feijao_recheado_do_chef_35': { scale: 0.56, dur: 35, stat: 'kitchen_crit' },
    'carne_bovina_a_caicara_36': { scale: 0.65, dur: 40, stat: 'market_luck' },
    'pimentao_ao_molho_de_caju_37': { scale: 1.51, dur: 65, stat: 'bank_interest' },
    'cuscuz_de_manjericao_da_vigilia_38': { scale: 1.56, dur: 40, stat: 'craft_double' },
    'moqueca_de_camarao_do_chef_39': { scale: 1.15, dur: 55, stat: 'book_luck' },
    'feijao_ao_molho_de_melado_40': { scale: 0.81, dur: 25, stat: 'construction_income' },
    'arroz_a_capixaba_41': { scale: 0.97, dur: 15, stat: 'work_cd' },
    'bacon_recheado_da_vigilia_42': { scale: 0.86, dur: 20, stat: 'gather_speed' },
    'laranja_recheado_da_mare_43': { scale: 1.12, dur: 25, stat: 'kitchen_quality' },
    'coentro_a_capixaba_44': { scale: 0.59, dur: 35, stat: 'farm_yield' },
    'alho_ao_molho_de_alho_e_oleo_45': { scale: 0.71, dur: 55, stat: 'gift_gold' },
    'gratinado_de_batata_da_ilha_46': { scale: 1.26, dur: 45, stat: 'build_discount' },
    'mandioca_recheado_da_roca_47': { scale: 1.29, dur: 30, stat: 'gather_stamina' },
    'carne_bovina_ao_molho_de_azeite_da_roca_48': { scale: 0.94, dur: 55, stat: 'work_bonus' },
    'escondidinho_de_morango_do_refugio_49': { scale: 0.58, dur: 40, stat: 'oven_speed' },
    'risoto_de_cebola_da_mare_50': { scale: 0.81, dur: 35, stat: 'garnish_cut' },
    'caldo_de_queijo_da_varanda_51': { scale: 0.81, dur: 40, stat: 'farm_cost' },
    'risoto_de_alho_da_mare_52': { scale: 1.16, dur: 35, stat: 'craft_refund' },
    'hortela_a_baiana_53': { scale: 1.34, dur: 25, stat: 'market_buy' },
    'pimentao_a_nordestina_54': { scale: 0.86, dur: 35, stat: 'stamina_max' },
    'alho_ao_molho_de_coco_55': { scale: 0.74, dur: 40, stat: 'gather_luck' },
    'abacate_a_portuguesa_56': { scale: 1.18, dur: 30, stat: 'work_double' },
    'feijao_ao_molho_de_azeite_da_roca_57': { scale: 1.05, dur: 35, stat: 'farm_quality' },
    'manga_recheado_da_roca_58': { scale: 0.71, dur: 25, stat: 'stamina_regen' },
    'alho_a_nordestina_59': { scale: 1.68, dur: 0, stat: 'farm_water' },
    'manjericao_recheado_da_roca_60': { scale: 1.06, dur: 10, stat: 'work_pay' },
    'batata_recheado_do_porto_61': { scale: 1.07, dur: 10, stat: 'farm_grow' },
    'mandioca_ao_molho_de_limao_siciliano_62': { scale: 0.67, dur: 30, stat: 'gather_rolls' },
    'refogado_de_banana_da_brisa_63': { scale: 0.60, dur: 30, stat: 'shop_discount' },
    'bobotie_de_hortela_da_casa_64': { scale: 1.07, dur: 0, stat: 'stamina_refill' },
    'salada_de_camarao_da_brisa_65': { scale: 1.38, dur: 45, stat: 'kitchen_crit' },
    'manteiga_ao_molho_de_caju_66': { scale: 1.18, dur: 40, stat: 'market_luck' },
    'bacon_a_capixaba_67': { scale: 1.33, dur: 50, stat: 'bank_interest' },
    'manjericao_ao_molho_de_pimenta_da_ilha_68': { scale: 1.15, dur: 55, stat: 'craft_double' },
    'alho_a_maranhense_69': { scale: 1.40, dur: 70, stat: 'book_luck' },
    'linguica_recheado_da_roca_70': { scale: 0.89, dur: 25, stat: 'construction_income' },
    'carne_bovina_ao_molho_de_limao_siciliano_71': { scale: 1.21, dur: 10, stat: 'work_cd' },
    'linguica_a_capixaba_72': { scale: 0.85, dur: 20, stat: 'gather_speed' },
    'queijo_a_caicara_73': { scale: 0.69, dur: 20, stat: 'kitchen_quality' },
    'torta_de_abacate_do_sol_poente_74': { scale: 0.55, dur: 15, stat: 'farm_yield' },
    'cebolinha_recheado_do_chef_75': { scale: 0.58, dur: 55, stat: 'gift_gold' },
    'feijao_ao_molho_de_manjericao_76': { scale: 1.58, dur: 40, stat: 'build_discount' },
    'abacate_recheado_do_petisqueiro_77': { scale: 1.55, dur: 35, stat: 'gather_stamina' },
    'sopa_de_alho_da_baia_78': { scale: 0.87, dur: 55, stat: 'work_bonus' },
    'quiabo_a_capixaba_79': { scale: 1.23, dur: 35, stat: 'oven_speed' },
    'batata_a_nordestina_80': { scale: 1.38, dur: 25, stat: 'garnish_cut' },
    'vigoron_de_batata_do_petisqueiro_81': { scale: 1.00, dur: 40, stat: 'farm_cost' },
    'estrogonofe_de_pimentao_da_mare_82': { scale: 1.07, dur: 30, stat: 'craft_refund' },
    'risoto_de_alface_da_mare_83': { scale: 1.32, dur: 35, stat: 'market_buy' },
    'cebolinha_recheado_da_casa_84': { scale: 0.56, dur: 30, stat: 'stamina_max' },
    'manjericao_ao_molho_de_manjericao_85': { scale: 0.86, dur: 35, stat: 'gather_luck' },
    'uva_a_portuguesa_86': { scale: 0.83, dur: 25, stat: 'work_double' },
    'cebola_a_portuguesa_87': { scale: 0.88, dur: 35, stat: 'farm_quality' },
    'sopa_de_alho_da_mare_88': { scale: 0.57, dur: 30, stat: 'stamina_regen' },
    'pimentao_a_portuguesa_89': { scale: 2.43, dur: 0, stat: 'farm_water' },
    'alface_a_maranhense_90': { scale: 0.63, dur: 25, stat: 'work_pay' },
    'queijo_recheado_do_sertao_91': { scale: 0.63, dur: 10, stat: 'farm_grow' },
    'escondidinho_de_mandioca_do_sol_poente_92': { scale: 0.59, dur: 35, stat: 'gather_rolls' },
    'cebola_recheado_da_brisa_93': { scale: 1.56, dur: 35, stat: 'shop_discount' },
    'cebolinha_ao_molho_de_pimenta_da_ilha_94': { scale: 1.02, dur: 0, stat: 'stamina_refill' },
    'pao_a_caicara_95': { scale: 1.25, dur: 30, stat: 'kitchen_crit' },
    'assado_de_alface_do_petisqueiro_96': { scale: 0.57, dur: 45, stat: 'market_luck' },
    'sopa_de_arroz_da_aurora_97': { scale: 1.27, dur: 70, stat: 'bank_interest' },
    'quiabo_a_caicara_98': { scale: 0.57, dur: 60, stat: 'craft_double' },
    'moqueca_de_hortela_da_brisa_99': { scale: 0.92, dur: 55, stat: 'book_luck' },
    'coentro_recheado_do_refugio_100': { scale: 1.53, dur: 30, stat: 'construction_income' },
    'escondidinho_de_limao_do_chef_101': { scale: 1.49, dur: 15, stat: 'work_cd' },
    'refogado_de_hortela_da_roca_102': { scale: 0.83, dur: 30, stat: 'gather_speed' },
    'cenoura_recheado_da_aurora_103': { scale: 0.83, dur: 30, stat: 'kitchen_quality' },
    'feijao_recheado_da_roca_104': { scale: 1.50, dur: 20, stat: 'farm_yield' },
    'caldo_de_alface_da_mare_105': { scale: 1.02, dur: 50, stat: 'gift_gold' },
    'bacon_ao_molho_de_alho_e_oleo_106': { scale: 0.93, dur: 45, stat: 'build_discount' },
    'pure_de_linguica_do_petisqueiro_107': { scale: 1.01, dur: 25, stat: 'gather_stamina' },
    'guisado_de_manga_da_brisa_108': { scale: 1.24, dur: 45, stat: 'work_bonus' },
    'tomate_a_capixaba_109': { scale: 0.65, dur: 35, stat: 'oven_speed' },
    'refogado_de_feijao_da_varanda_110': { scale: 0.74, dur: 35, stat: 'garnish_cut' },
    'moqueca_de_cebola_da_varanda_111': { scale: 1.18, dur: 25, stat: 'farm_cost' },
    'batata_recheado_da_vigilia_112': { scale: 1.56, dur: 35, stat: 'craft_refund' },
    'torta_de_cebola_da_aurora_113': { scale: 1.19, dur: 30, stat: 'market_buy' },
    'tomate_recheado_da_baia_114': { scale: 1.46, dur: 25, stat: 'stamina_max' },
    'moqueca_de_arroz_da_brisa_115': { scale: 1.59, dur: 25, stat: 'gather_luck' },
    'feijao_recheado_da_baia_116': { scale: 1.11, dur: 20, stat: 'work_double' },
    'linguica_a_baiana_117': { scale: 0.57, dur: 45, stat: 'farm_quality' },
    'ensopado_de_abobora_da_varanda_118': { scale: 1.20, dur: 25, stat: 'stamina_regen' },
    'cenoura_ao_molho_de_coco_119': { scale: 2.59, dur: 0, stat: 'farm_water' },
    'feijao_a_paulista_120': { scale: 1.11, dur: 25, stat: 'work_pay' },
    'caldo_de_cebola_do_sol_poente_121': { scale: 1.12, dur: 15, stat: 'farm_grow' },
    'manteiga_a_maranhense_122': { scale: 0.74, dur: 40, stat: 'gather_rolls' },
    'gratinado_de_morango_da_roca_123': { scale: 0.55, dur: 35, stat: 'shop_discount' },
    'manga_recheado_da_mare_124': { scale: 0.87, dur: 0, stat: 'stamina_refill' },
    'guisado_de_manga_da_casa_125': { scale: 1.03, dur: 30, stat: 'kitchen_crit' },
    'mandioca_a_sertaneja_126': { scale: 0.73, dur: 45, stat: 'market_luck' },
    'manteiga_recheado_da_ilha_127': { scale: 0.73, dur: 50, stat: 'bank_interest' },
    'torta_de_manteiga_do_sertao_128': { scale: 1.60, dur: 50, stat: 'craft_double' },
    'pure_de_frango_da_baia_129': { scale: 0.85, dur: 60, stat: 'book_luck' },
    'cenoura_ao_molho_de_ervas_finas_130': { scale: 0.90, dur: 20, stat: 'construction_income' },
    'coentro_ao_molho_de_caju_131': { scale: 1.06, dur: 25, stat: 'work_cd' },
    'manjericao_ao_molho_de_limao_siciliano_132': { scale: 0.95, dur: 20, stat: 'gather_speed' },
    'caldo_de_linguica_da_varanda_133': { scale: 1.21, dur: 20, stat: 'kitchen_quality' },
    'cebolinha_ao_molho_de_manjericao_134': { scale: 0.92, dur: 25, stat: 'farm_yield' },
    'pao_a_maranhense_135': { scale: 0.99, dur: 55, stat: 'gift_gold' },
    'caldo_de_queijo_do_sol_poente_136': { scale: 1.39, dur: 55, stat: 'build_discount' },
    'coentro_recheado_do_porto_137': { scale: 1.58, dur: 40, stat: 'gather_stamina' },
    'banana_a_caicara_138': { scale: 1.52, dur: 40, stat: 'work_bonus' },
    'queijo_recheado_do_sol_poente_139': { scale: 1.07, dur: 45, stat: 'oven_speed' },
    'escondidinho_de_cenoura_da_casa_140': { scale: 0.61, dur: 40, stat: 'garnish_cut' },
    'estrogonofe_de_frango_da_brisa_141': { scale: 0.66, dur: 35, stat: 'farm_cost' },
    'pao_recheado_do_porto_142': { scale: 1.14, dur: 15, stat: 'craft_refund' },
    'bacon_recheado_do_chef_143': { scale: 0.64, dur: 40, stat: 'market_buy' },
    'cebolinha_ao_molho_de_capim_cidreira_144': { scale: 1.54, dur: 30, stat: 'stamina_max' },
    'pimentao_a_maranhense_145': { scale: 0.66, dur: 25, stat: 'gather_luck' },
    'quiabo_ao_molho_de_capim_cidreira_146': { scale: 1.60, dur: 20, stat: 'work_double' },
    'fricasse_de_uva_da_aurora_147': { scale: 0.96, dur: 30, stat: 'farm_quality' },
    'bacon_recheado_do_refugio_148': { scale: 1.32, dur: 20, stat: 'stamina_regen' },
    'risoto_de_pimentao_do_porto_149': { scale: 0.70, dur: 0, stat: 'farm_water' },
    'salada_de_quiabo_do_porto_150': { scale: 0.69, dur: 10, stat: 'work_pay' },
    'empadao_de_cenoura_da_mare_151': { scale: 0.61, dur: 25, stat: 'farm_grow' },
    'arroz_recheado_da_aurora_152': { scale: 0.94, dur: 20, stat: 'gather_rolls' },
    'gratinado_de_quiabo_do_petisqueiro_153': { scale: 1.36, dur: 30, stat: 'shop_discount' },
    'cenoura_recheado_da_brisa_154': { scale: 1.09, dur: 0, stat: 'stamina_refill' },
    'abobora_recheado_do_refugio_155': { scale: 1.02, dur: 25, stat: 'kitchen_crit' },
    'estrogonofe_de_coentro_do_sol_poente_156': { scale: 1.42, dur: 30, stat: 'market_luck' },
    'pure_de_manteiga_do_sol_poente_157': { scale: 0.75, dur: 65, stat: 'bank_interest' },
    'tomate_ao_molho_de_ervas_finas_158': { scale: 0.68, dur: 55, stat: 'craft_double' },
    'pure_de_limao_da_aurora_159': { scale: 0.84, dur: 60, stat: 'book_luck' },
    'sopa_de_cebola_da_vigilia_160': { scale: 1.49, dur: 30, stat: 'construction_income' },
    'banana_a_caipira_161': { scale: 0.62, dur: 15, stat: 'work_cd' },
    'cenoura_a_maranhense_162': { scale: 1.41, dur: 25, stat: 'gather_speed' },
    'pao_recheado_da_baia_163': { scale: 0.73, dur: 25, stat: 'kitchen_quality' },
    'bobotie_de_queijo_da_casa_164': { scale: 0.98, dur: 40, stat: 'farm_yield' },
    'refogado_de_cebola_da_casa_165': { scale: 1.37, dur: 40, stat: 'gift_gold' },
    'pure_de_camarao_da_brisa_166': { scale: 1.40, dur: 45, stat: 'build_discount' },
    'alface_ao_molho_de_ervas_finas_167': { scale: 0.83, dur: 30, stat: 'gather_stamina' },
    'abobora_recheado_da_baia_168': { scale: 1.25, dur: 50, stat: 'work_bonus' },
    'morango_recheado_da_mare_169': { scale: 0.84, dur: 40, stat: 'oven_speed' },
    'pure_de_mandioca_do_refugio_170': { scale: 0.60, dur: 35, stat: 'garnish_cut' },
    'coentro_recheado_da_varanda_171': { scale: 1.54, dur: 35, stat: 'farm_cost' },
    'estrogonofe_de_uva_do_sol_poente_172': { scale: 1.27, dur: 25, stat: 'craft_refund' },
    'sopa_de_carne_bovina_da_mare_173': { scale: 0.72, dur: 35, stat: 'market_buy' },
    'empadao_de_queijo_do_refugio_174': { scale: 1.58, dur: 20, stat: 'stamina_max' },
    'bolinho_de_manga_da_roca_175': { scale: 0.70, dur: 45, stat: 'gather_luck' },
    'risoto_de_cebolinha_do_refugio_176': { scale: 0.60, dur: 15, stat: 'work_double' },
    'queijo_recheado_da_roca_177': { scale: 1.17, dur: 30, stat: 'farm_quality' },
    'ensopado_de_hortela_da_mare_178': { scale: 1.16, dur: 25, stat: 'stamina_regen' },
    'estrogonofe_de_capim_cidreira_da_mare_179': { scale: 2.78, dur: 0, stat: 'farm_water' },
    'sopa_de_feijao_da_casa_180': { scale: 0.60, dur: 15, stat: 'work_pay' },
    'batata_ao_molho_de_caju_181': { scale: 0.69, dur: 20, stat: 'farm_grow' },
    'refogado_de_limao_do_chef_182': { scale: 0.78, dur: 45, stat: 'gather_rolls' },
    'cebola_recheado_do_petisqueiro_183': { scale: 0.73, dur: 40, stat: 'shop_discount' },
    'laranja_ao_molho_de_ervas_finas_184': { scale: 1.39, dur: 0, stat: 'stamina_refill' },
    'torta_de_manteiga_da_aurora_185': { scale: 0.74, dur: 30, stat: 'kitchen_crit' },
    'assado_de_manga_da_brisa_186': { scale: 0.84, dur: 50, stat: 'market_luck' },
    'sopa_de_capim_cidreira_da_mare_187': { scale: 0.83, dur: 70, stat: 'bank_interest' },
    'abobora_recheado_do_sertao_188': { scale: 1.41, dur: 60, stat: 'craft_double' },
    'laranja_ao_molho_de_alho_e_oleo_189': { scale: 0.65, dur: 55, stat: 'book_luck' },
    'abacate_recheado_do_sol_poente_190': { scale: 1.04, dur: 25, stat: 'construction_income' },
    'moqueca_de_alho_do_chef_191': { scale: 1.14, dur: 20, stat: 'work_cd' },
    'limao_a_baiana_192': { scale: 1.53, dur: 25, stat: 'gather_speed' },
    'laranja_a_portuguesa_193': { scale: 0.67, dur: 25, stat: 'kitchen_quality' },
    'alho_ao_molho_de_limao_siciliano_194': { scale: 1.00, dur: 45, stat: 'farm_yield' },
    'alface_ao_molho_de_alho_e_oleo_195': { scale: 0.78, dur: 55, stat: 'gift_gold' },
    'pao_ao_molho_de_capim_cidreira_196': { scale: 1.15, dur: 35, stat: 'build_discount' },
    'cebola_a_nordestina_197': { scale: 0.56, dur: 35, stat: 'gather_stamina' },
    'ensopado_de_arroz_do_refugio_198': { scale: 0.93, dur: 45, stat: 'work_bonus' },
    'estrogonofe_de_arroz_da_varanda_199': { scale: 1.49, dur: 40, stat: 'oven_speed' },
};

/* Lugar do prato ("…da Maré", "…ao Molho de Pimenta da Ilha") → tempero do nome do efeito */
const PLACE_RE = /\b(do|da|di|de|à|ao|aos|às)\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'\-]*(?: [A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'\-]*)?)\s*$/;
function placeOf(dishName) {
    const m = PLACE_RE.exec(String(dishName || '').trim());
    return m ? `${m[1]} ${m[2]}` : 'do Refúgio';
}
const effectNameFor = (dish) => { const st = KITCHEN_EFFECT_STATS[DISH_EFFECTS[dish.id]?.stat || dish.family]; return st ? `${st.noun} ${placeOf(dish.name)}` : 'Efeito Desconhecido'; };
const QUALITY_MULT = [0.75, 1, 1.35];
const QUALITY_LABEL = ['Comum ⭐', 'Bom ⭐⭐', 'Lendário ⭐⭐⭐'];
const TIER_LABEL = ['', 'Comida de Dias 🥄', 'Prato de Mestre 🍽️', 'Banquete de Gala 👑'];

/* ---------- OS 10 MINIGAMES DE PREPARO ---------- */
const PREP_METHODS = {
    rapido:    { name: 'Picar na Tábua',    emoji: '🔪', desc: 'Toque rápido como um chef profissional' },
    ponto:     { name: 'Ponto Perfeito',    emoji: '🌡️', desc: 'Pare o indicador dentro da zona verde' },
    sequencia: { name: 'Receita de Cor',    emoji: '🧠', desc: 'Repita a sequência de passos do chef' },
    whac:      { name: 'Só Ingrediente Bom',emoji: '🧺', desc: 'Toque no bom, fuja do estragado' },
    balanca:   { name: 'Equilíbrio do Chef',emoji: '⚖️', desc: 'Mantenha a agulha na zona verde' },
    memoria:   { name: 'Memória do Sabor',  emoji: '🃏', desc: 'Encontre os pares antes do tempo' },
    fatiar:    { name: 'Fatiar Fino',       emoji: '✂️', desc: 'Corte cada tira no risco' },
    encher:    { name: 'No Ponto da Panela',emoji: '🍲', desc: 'Encha até a marca sem passar' },
    reflexo:   { name: 'Reflexo de Fogão',  emoji: '🔥', desc: 'Toque quando a tela acender' },
    ritmo:     { name: 'Bater No Ritmo',    emoji: '🥁', desc: 'Toque no tempo, como um batedor' }
};
const PREP_IDS = Object.keys(PREP_METHODS);

/* Valor bruto (v7.0.0): base do tier × escala do prato × qualidade */
function rawEffectValue(dish, owned, st, quality) {
    return st.mult[dish.tier - 1] * owned.scale * QUALITY_MULT[quality - 1];
}
/* Valor efetivo (v7.1.0): o bruto, comprimido até o teto do efeito */
function cappedEffectValue(dish, owned, st, quality) {
    const raw = rawEffectValue(dish, owned, st, quality);
    const c = EFFECT_CAPS[owned.stat];
    if (c && c.steps) return Math.max(1, Math.min(c.cap, (EFFECT_RANK[dish.id] ?? 0) + quality));
    const knee = c ? (Number.isFinite(c.knee) ? c.knee : c.cap * 0.75) : 0;
    const span = (EFFECT_RAW_MAX[owned.stat] || 0) - knee;
    const v = (c && raw > knee && span > 0) ? knee + (raw - knee) * Math.min(1, (c.cap - knee) / span) : raw;
    return st.flat ? Math.max(1, Math.round(v)) : +v.toFixed(3);
}

function effectForDish(dish, quality) {
    const owned = DISH_EFFECTS[dish.id] || { scale: 1, dur: null, stat: dish.family };
    const st = KITCHEN_EFFECT_STATS[owned.stat] || KITCHEN_EFFECT_STATS[dish.family];
    const raw = rawEffectValue(dish, owned, st, quality);
    const rawValue = st.flat ? Math.max(1, Math.round(raw)) : +raw.toFixed(3);
    const value = cappedEffectValue(dish, owned, st, quality);
    const durMin = st.instant ? 0 : (Number.isFinite(owned.dur) ? owned.dur : st.durMin[dish.tier - 1]);
    return { effectId: owned.stat, name: effectNameFor(dish), emoji: st.emoji, value, rawValue, capped: value !== rawValue, cap: EFFECT_CAPS[owned.stat]?.cap ?? null, durMin, quality, desc: st.desc(value), area: st.area };
}

/* ---------- AS 200 RECEITAS DO GOOD VIBES ---------- */
const D = (id, name, emoji, tier, family, ingredients, prep, desc) => ({ id, name, emoji, tier, family, ingredients: ingredients.map(([i, q]) => ({ id: i, qty: q })), prep, desc });
const KITCHEN_DISHES = [
    D('uva_ao_molho_de_pimenta_da_ilha_0', 'Uva ao Molho de Pimenta da Ilha', '🍇', 1, 'work_pay', [['uva',4],['pimentao',2]], 'ritmo', 'Receita caseira com Uva e Pimentão.'),
    D('gratinado_de_laranja_da_baia_1', 'Gratinado de Laranja da Baía', '🍊', 1, 'farm_grow', [['laranja',3],['batata',1],['alface',1],['queijo',1]], 'ritmo', 'Receita caseira com Laranja e Batata e Alface e Queijo.'),
    D('manjericao_a_portuguesa_2', 'Manjericão à Portuguesa', '🌿', 1, 'gather_rolls', [['manjericao',4],['mandioca',1]], 'ritmo', 'Receita caseira com Manjericão e Mandioca.'),
    D('bacon_recheado_da_varanda_3', 'Bacon Recheado da Varanda', '🥓', 1, 'shop_discount', [['bacon',4],['frango',2]], 'sequencia', 'Receita caseira com Bacon e Frango.'),
    D('caldo_de_bacon_da_ilha_4', 'Caldo de Bacon da Ilha', '🥓', 1, 'stamina_refill', [['bacon',4],['camarao',1],['abacate',1]], 'fatiar', 'Receita caseira com Bacon e Camarão e Abacate.'),
    D('cebolinha_ao_molho_de_melado_5', 'Cebolinha ao Molho de Melado', '🌱', 2, 'kitchen_crit', [['cebolinha',5],['arroz',2],['cenoura',2],['coentro',1]], 'sequencia', 'Receita de mestre com Cebolinha e Arroz e Cenoura e Coentro.'),
    D('cenoura_recheado_do_sertao_6', 'Cenoura Recheado do Sertão', '🥕', 2, 'market_luck', [['cenoura',4],['banana',1],['queijo',1]], 'fatiar', 'Receita de mestre com Cenoura e Banana e Queijo.'),
    D('linguica_a_mineira_7', 'Linguiça à Mineira', '🌭', 2, 'bank_interest', [['linguica',5],['camarao',2],['manjericao',1]], 'memoria', 'Receita de mestre com Linguiça e Camarão e Manjericão.'),
    D('mandioca_ao_molho_de_pimenta_da_ilha_8', 'Mandioca ao Molho de Pimenta da Ilha', '🍠', 3, 'craft_double', [['mandioca',5],['banana',1],['alface',2],['batata',1]], 'fatiar', 'Receita de gala com Mandioca e Banana e Alface e Batata.'),
    D('tomate_a_portuguesa_9', 'Tomate à Portuguesa', '🍅', 3, 'book_luck', [['tomate',5],['limao',1],['uva',1],['pao',1]], 'ponto', 'Receita de gala com Tomate e Limão e Uva e Pão.'),
    D('quiabo_a_sertaneja_10', 'Quiabo à Sertaneja', '🥒', 1, 'construction_income', [['quiabo',3],['linguica',2],['camarao',2]], 'memoria', 'Receita caseira com Quiabo e Linguiça e Camarão.'),
    D('refogado_de_manga_da_varanda_11', 'Refogado de Manga da Varanda', '🥭', 1, 'work_cd', [['manga',4],['quiabo',1],['mandioca',2]], 'encher', 'Receita caseira com Manga e Quiabo e Mandioca.'),
    D('alho_ao_molho_de_caju_12', 'Alho ao Molho de Caju', '🧄', 1, 'gather_speed', [['alho',3],['carne_bovina',2]], 'whac', 'Receita caseira com Alho e Carne Bovina.'),
    D('torta_de_queijo_do_refugio_13', 'Torta de Queijo do Refúgio', '🧀', 1, 'kitchen_quality', [['queijo',4],['laranja',1],['carne_bovina',1]], 'rapido', 'Receita caseira com Queijo e Laranja e Carne Bovina.'),
    D('mandioca_ao_molho_de_ervas_finas_14', 'Mandioca ao Molho de Ervas Finas', '🍠', 1, 'farm_yield', [['mandioca',3],['cenoura',1],['feijao',1]], 'ritmo', 'Receita caseira com Mandioca e Cenoura e Feijão.'),
    D('mandioca_recheado_do_sertao_15', 'Mandioca Recheado do Sertão', '🍠', 2, 'gift_gold', [['mandioca',4],['alface',1]], 'ponto', 'Receita de mestre com Mandioca e Alface.'),
    D('camarao_recheado_do_sol_poente_16', 'Camarão Recheado do Sol Poente', '🦐', 2, 'build_discount', [['camarao',4],['manjericao',1],['laranja',2]], 'ritmo', 'Receita de mestre com Camarão e Manjericão e Laranja.'),
    D('guisado_de_bacon_do_petisqueiro_17', 'Guisado de Bacon do Petisqueiro', '🥓', 2, 'gather_stamina', [['bacon',5],['limao',2]], 'whac', 'Receita de mestre com Bacon e Limão.'),
    D('risoto_de_mandioca_da_aurora_18', 'Risoto de Mandioca da Aurora', '🍠', 3, 'work_bonus', [['mandioca',6],['queijo',1],['linguica',1]], 'whac', 'Receita de gala com Mandioca e Queijo e Linguiça.'),
    D('hortela_a_capixaba_19', 'Hortelã à Capixaba', '🍃', 3, 'oven_speed', [['hortela',5],['linguica',1],['feijao',1]], 'sequencia', 'Receita de gala com Hortelã e Linguiça e Feijão.'),
    D('uva_ao_molho_de_caju_20', 'Uva ao Molho de Caju', '🍇', 1, 'garnish_cut', [['uva',4],['manteiga',1],['abacate',2]], 'memoria', 'Receita caseira com Uva e Manteiga e Abacate.'),
    D('fricasse_de_banana_do_refugio_21', 'Fricassê de Banana do Refúgio', '🍌', 1, 'farm_cost', [['banana',3],['tomate',2]], 'memoria', 'Receita caseira com Banana e Tomate.'),
    D('banana_recheado_da_mare_22', 'Banana Recheado da Maré', '🍌', 1, 'craft_refund', [['banana',3],['limao',2]], 'balanca', 'Receita caseira com Banana e Limão.'),
    D('escondidinho_de_manteiga_da_baia_23', 'Escondidinho de Manteiga da Baía', '🧈', 1, 'market_buy', [['manteiga',3],['cebola',2],['mandioca',2]], 'ponto', 'Receita caseira com Manteiga e Cebola e Mandioca.'),
    D('capim_cidreira_ao_molho_de_limao_siciliano_24', 'Capim-cidreira ao Molho de Limão Siciliano', '🍵', 1, 'stamina_max', [['capim_cidreira',4],['cenoura',2]], 'memoria', 'Receita caseira com Capim-cidreira e Cenoura.'),
    D('quiabo_a_portuguesa_25', 'Quiabo à Portuguesa', '🥒', 2, 'gather_luck', [['quiabo',4],['carne_bovina',2],['bacon',1]], 'sequencia', 'Receita de mestre com Quiabo e Carne Bovina e Bacon.'),
    D('arroz_recheado_do_sol_poente_26', 'Arroz Recheado do Sol Poente', '🍚', 2, 'work_double', [['arroz',5],['coentro',1],['alface',2]], 'whac', 'Receita de mestre com Arroz e Coentro e Alface.'),
    D('carne_bovina_a_portuguesa_27', 'Carne Bovina à Portuguesa', '🥩', 2, 'farm_quality', [['carne_bovina',4],['cebolinha',1]], 'encher', 'Receita de mestre com Carne Bovina e Cebolinha.'),
    D('abobora_a_caicara_28', 'Abóbora à Caiçara', '🎃', 3, 'stamina_regen', [['abobora',6],['abacate',2],['arroz',2]], 'ponto', 'Receita de gala com Abóbora e Abacate e Arroz.'),
    D('batata_recheado_do_refugio_29', 'Batata Recheado do Refúgio', '🥔', 3, 'farm_water', [['batata',5],['manteiga',1]], 'reflexo', 'Receita de gala com Batata e Manteiga.'),
    D('laranja_recheado_do_chef_30', 'Laranja Recheado do Chef', '🍊', 1, 'work_pay', [['laranja',4],['linguica',2],['limao',1]], 'fatiar', 'Receita caseira com Laranja e Linguiça e Limão.'),
    D('cebola_ao_molho_de_ervas_finas_31', 'Cebola ao Molho de Ervas Finas', '🧅', 1, 'farm_grow', [['cebola',4],['banana',1],['pao',2],['alface',1]], 'whac', 'Receita caseira com Cebola e Banana e Pão e Alface.'),
    D('guisado_de_laranja_da_mare_32', 'Guisado de Laranja da Maré', '🍊', 1, 'gather_rolls', [['laranja',3],['manteiga',1],['hortela',2]], 'sequencia', 'Receita caseira com Laranja e Manteiga e Hortelã.'),
    D('coentro_a_nordestina_33', 'Coentro à Nordestina', '🌿', 1, 'shop_discount', [['coentro',4],['linguica',2],['queijo',1]], 'ponto', 'Receita caseira com Coentro e Linguiça e Queijo.'),
    D('bolinho_de_arroz_da_aurora_34', 'Bolinho de Arroz da Aurora', '🍚', 1, 'stamina_refill', [['arroz',3],['manga',2],['cenoura',1]], 'whac', 'Receita caseira com Arroz e Manga e Cenoura.'),
    D('feijao_recheado_do_chef_35', 'Feijão Recheado do Chef', '🫘', 2, 'kitchen_crit', [['feijao',5],['mandioca',1]], 'balanca', 'Receita de mestre com Feijão e Mandioca.'),
    D('carne_bovina_a_caicara_36', 'Carne Bovina à Caiçara', '🥩', 2, 'market_luck', [['carne_bovina',5],['limao',2],['alface',1],['bacon',2]], 'ritmo', 'Receita de mestre com Carne Bovina e Limão e Alface e Bacon.'),
    D('pimentao_ao_molho_de_caju_37', 'Pimentão ao Molho de Caju', '🫑', 2, 'bank_interest', [['pimentao',5],['tomate',2],['coentro',2],['hortela',1]], 'memoria', 'Receita de mestre com Pimentão e Tomate e Coentro e Hortelã.'),
    D('cuscuz_de_manjericao_da_vigilia_38', 'Cuscuz de Manjericão da Vigília', '🌿', 3, 'craft_double', [['manjericao',6],['cenoura',2],['uva',1]], 'encher', 'Receita de gala com Manjericão e Cenoura e Uva.'),
    D('moqueca_de_camarao_do_chef_39', 'Moqueca de Camarão do Chef', '🦐', 3, 'book_luck', [['camarao',5],['linguica',2],['limao',1],['alface',2]], 'rapido', 'Receita de gala com Camarão e Linguiça e Limão e Alface.'),
    D('feijao_ao_molho_de_melado_40', 'Feijão ao Molho de Melado', '🫘', 1, 'construction_income', [['feijao',4],['manteiga',1]], 'memoria', 'Receita caseira com Feijão e Manteiga.'),
    D('arroz_a_capixaba_41', 'Arroz à Capixaba', '🍚', 1, 'work_cd', [['arroz',4],['carne_bovina',1],['queijo',1]], 'ponto', 'Receita caseira com Arroz e Carne Bovina e Queijo.'),
    D('bacon_recheado_da_vigilia_42', 'Bacon Recheado da Vigília', '🥓', 1, 'gather_speed', [['bacon',4],['abacate',1]], 'fatiar', 'Receita caseira com Bacon e Abacate.'),
    D('laranja_recheado_da_mare_43', 'Laranja Recheado da Maré', '🍊', 1, 'kitchen_quality', [['laranja',3],['camarao',2],['manga',2],['limao',1]], 'ponto', 'Receita caseira com Laranja e Camarão e Manga e Limão.'),
    D('coentro_a_capixaba_44', 'Coentro à Capixaba', '🌿', 1, 'farm_yield', [['coentro',3],['cebolinha',2],['abacate',2]], 'ponto', 'Receita caseira com Coentro e Cebolinha e Abacate.'),
    D('alho_ao_molho_de_alho_e_oleo_45', 'Alho ao Molho de Alho e Óleo', '🧄', 2, 'gift_gold', [['alho',4],['cebola',2],['batata',1]], 'rapido', 'Receita de mestre com Alho e Cebola e Batata.'),
    D('gratinado_de_batata_da_ilha_46', 'Gratinado de Batata da Ilha', '🥔', 2, 'build_discount', [['batata',5],['abacate',1],['hortela',1]], 'balanca', 'Receita de mestre com Batata e Abacate e Hortelã.'),
    D('mandioca_recheado_da_roca_47', 'Mandioca Recheado da Roça', '🍠', 2, 'gather_stamina', [['mandioca',4],['abacate',1],['manga',1],['arroz',2]], 'rapido', 'Receita de mestre com Mandioca e Abacate e Manga e Arroz.'),
    D('carne_bovina_ao_molho_de_azeite_da_roca_48', 'Carne Bovina ao Molho de Azeite da Roça', '🥩', 3, 'work_bonus', [['carne_bovina',6],['queijo',1],['alho',2],['uva',1]], 'ponto', 'Receita de gala com Carne Bovina e Queijo e Alho e Uva.'),
    D('escondidinho_de_morango_do_refugio_49', 'Escondidinho de Morango do Refúgio', '🍓', 3, 'oven_speed', [['morango',6],['carne_bovina',2],['linguica',1]], 'fatiar', 'Receita de gala com Morango e Carne Bovina e Linguiça.'),
    D('risoto_de_cebola_da_mare_50', 'Risoto de Cebola da Maré', '🧅', 1, 'garnish_cut', [['cebola',4],['capim_cidreira',2]], 'rapido', 'Receita caseira com Cebola e Capim-cidreira.'),
    D('caldo_de_queijo_da_varanda_51', 'Caldo de Queijo da Varanda', '🧀', 1, 'farm_cost', [['queijo',4],['bacon',2],['uva',1],['quiabo',1]], 'rapido', 'Receita caseira com Queijo e Bacon e Uva e Quiabo.'),
    D('risoto_de_alho_da_mare_52', 'Risoto de Alho da Maré', '🧄', 1, 'craft_refund', [['alho',3],['abacate',1]], 'rapido', 'Receita caseira com Alho e Abacate.'),
    D('hortela_a_baiana_53', 'Hortelã à Baiana', '🍃', 1, 'market_buy', [['hortela',3],['quiabo',2]], 'fatiar', 'Receita caseira com Hortelã e Quiabo.'),
    D('pimentao_a_nordestina_54', 'Pimentão à Nordestina', '🫑', 1, 'stamina_max', [['pimentao',4],['hortela',1],['frango',2]], 'balanca', 'Receita caseira com Pimentão e Hortelã e Frango.'),
    D('alho_ao_molho_de_coco_55', 'Alho ao Molho de Coco', '🧄', 2, 'gather_luck', [['alho',5],['bacon',1],['laranja',1],['camarao',1]], 'encher', 'Receita de mestre com Alho e Bacon e Laranja e Camarão.'),
    D('abacate_a_portuguesa_56', 'Abacate à Portuguesa', '🥑', 2, 'work_double', [['abacate',5],['banana',1],['quiabo',1]], 'fatiar', 'Receita de mestre com Abacate e Banana e Quiabo.'),
    D('feijao_ao_molho_de_azeite_da_roca_57', 'Feijão ao Molho de Azeite da Roça', '🫘', 2, 'farm_quality', [['feijao',5],['pimentao',2]], 'ritmo', 'Receita de mestre com Feijão e Pimentão.'),
    D('manga_recheado_da_roca_58', 'Manga Recheado da Roça', '🥭', 3, 'stamina_regen', [['manga',5],['linguica',1],['pimentao',1]], 'reflexo', 'Receita de gala com Manga e Linguiça e Pimentão.'),
    D('alho_a_nordestina_59', 'Alho à Nordestina', '🧄', 3, 'farm_water', [['alho',5],['cebola',2]], 'encher', 'Receita de gala com Alho e Cebola.'),
    D('manjericao_recheado_da_roca_60', 'Manjericão Recheado da Roça', '🌿', 1, 'work_pay', [['manjericao',3],['mandioca',2]], 'fatiar', 'Receita caseira com Manjericão e Mandioca.'),
    D('batata_recheado_do_porto_61', 'Batata Recheado do Porto', '🥔', 1, 'farm_grow', [['batata',4],['manteiga',2]], 'sequencia', 'Receita caseira com Batata e Manteiga.'),
    D('mandioca_ao_molho_de_limao_siciliano_62', 'Mandioca ao Molho de Limão Siciliano', '🍠', 1, 'gather_rolls', [['mandioca',4],['abobora',2]], 'encher', 'Receita caseira com Mandioca e Abóbora.'),
    D('refogado_de_banana_da_brisa_63', 'Refogado de Banana da Brisa', '🍌', 1, 'shop_discount', [['banana',4],['coentro',2],['alface',1]], 'whac', 'Receita caseira com Banana e Coentro e Alface.'),
    D('bobotie_de_hortela_da_casa_64', 'Bobotie de Hortelã da Casa', '🍃', 1, 'stamina_refill', [['hortela',4],['batata',2]], 'rapido', 'Receita caseira com Hortelã e Batata.'),
    D('salada_de_camarao_da_brisa_65', 'Salada de Camarão da Brisa', '🦐', 2, 'kitchen_crit', [['camarao',5],['manteiga',2]], 'rapido', 'Receita de mestre com Camarão e Manteiga.'),
    D('manteiga_ao_molho_de_caju_66', 'Manteiga ao Molho de Caju', '🧈', 2, 'market_luck', [['manteiga',5],['cebola',2]], 'ritmo', 'Receita de mestre com Manteiga e Cebola.'),
    D('bacon_a_capixaba_67', 'Bacon à Capixaba', '🥓', 2, 'bank_interest', [['bacon',5],['limao',1],['banana',2]], 'rapido', 'Receita de mestre com Bacon e Limão e Banana.'),
    D('manjericao_ao_molho_de_pimenta_da_ilha_68', 'Manjericão ao Molho de Pimenta da Ilha', '🌿', 3, 'craft_double', [['manjericao',6],['coentro',1],['hortela',1]], 'rapido', 'Receita de gala com Manjericão e Coentro e Hortelã.'),
    D('alho_a_maranhense_69', 'Alho à Maranhense', '🧄', 3, 'book_luck', [['alho',5],['hortela',1],['queijo',2],['manteiga',2]], 'balanca', 'Receita de gala com Alho e Hortelã e Queijo e Manteiga.'),
    D('linguica_recheado_da_roca_70', 'Linguiça Recheado da Roça', '🌭', 1, 'construction_income', [['linguica',3],['pao',2],['manjericao',2]], 'balanca', 'Receita caseira com Linguiça e Pão e Manjericão.'),
    D('carne_bovina_ao_molho_de_limao_siciliano_71', 'Carne Bovina ao Molho de Limão Siciliano', '🥩', 1, 'work_cd', [['carne_bovina',4],['manga',2],['limao',2],['laranja',1]], 'balanca', 'Receita caseira com Carne Bovina e Manga e Limão e Laranja.'),
    D('linguica_a_capixaba_72', 'Linguiça à Capixaba', '🌭', 1, 'gather_speed', [['linguica',3],['abacate',1],['manga',2],['carne_bovina',2]], 'memoria', 'Receita caseira com Linguiça e Abacate e Manga e Carne Bovina.'),
    D('queijo_a_caicara_73', 'Queijo à Caiçara', '🧀', 1, 'kitchen_quality', [['queijo',4],['limao',2],['linguica',2],['coentro',2]], 'rapido', 'Receita caseira com Queijo e Limão e Linguiça e Coentro.'),
    D('torta_de_abacate_do_sol_poente_74', 'Torta de Abacate do Sol Poente', '🥑', 1, 'farm_yield', [['abacate',4],['hortela',1]], 'ritmo', 'Receita caseira com Abacate e Hortelã.'),
    D('cebolinha_recheado_do_chef_75', 'Cebolinha Recheado do Chef', '🌱', 2, 'gift_gold', [['cebolinha',4],['cebola',2]], 'rapido', 'Receita de mestre com Cebolinha e Cebola.'),
    D('feijao_ao_molho_de_manjericao_76', 'Feijão ao Molho de Manjericão', '🫘', 2, 'build_discount', [['feijao',4],['cebola',1]], 'sequencia', 'Receita de mestre com Feijão e Cebola.'),
    D('abacate_recheado_do_petisqueiro_77', 'Abacate Recheado do Petisqueiro', '🥑', 2, 'gather_stamina', [['abacate',5],['hortela',1],['alho',2]], 'whac', 'Receita de mestre com Abacate e Hortelã e Alho.'),
    D('sopa_de_alho_da_baia_78', 'Sopa de Alho da Baía', '🧄', 3, 'work_bonus', [['alho',5],['bacon',2],['capim_cidreira',1]], 'ritmo', 'Receita de gala com Alho e Bacon e Capim-cidreira.'),
    D('quiabo_a_capixaba_79', 'Quiabo à Capixaba', '🥒', 3, 'oven_speed', [['quiabo',6],['cenoura',2],['laranja',2],['cebolinha',2]], 'reflexo', 'Receita de gala com Quiabo e Cenoura e Laranja e Cebolinha.'),
    D('batata_a_nordestina_80', 'Batata à Nordestina', '🥔', 1, 'garnish_cut', [['batata',4],['cenoura',2],['alho',2],['quiabo',2]], 'sequencia', 'Receita caseira com Batata e Cenoura e Alho e Quiabo.'),
    D('vigoron_de_batata_do_petisqueiro_81', 'Vigoron de Batata do Petisqueiro', '🥔', 1, 'farm_cost', [['batata',3],['bacon',2],['abacate',2],['frango',2]], 'balanca', 'Receita caseira com Batata e Bacon e Abacate e Frango.'),
    D('estrogonofe_de_pimentao_da_mare_82', 'Estrogonofe de Pimentão da Maré', '🫑', 1, 'craft_refund', [['pimentao',4],['manteiga',1]], 'rapido', 'Receita caseira com Pimentão e Manteiga.'),
    D('risoto_de_alface_da_mare_83', 'Risoto de Alface da Maré', '🥬', 1, 'market_buy', [['alface',4],['feijao',1],['manjericao',2],['hortela',2]], 'reflexo', 'Receita caseira com Alface e Feijão e Manjericão e Hortelã.'),
    D('cebolinha_recheado_da_casa_84', 'Cebolinha Recheado da Casa', '🌱', 1, 'stamina_max', [['cebolinha',3],['batata',1],['feijao',1]], 'encher', 'Receita caseira com Cebolinha e Batata e Feijão.'),
    D('manjericao_ao_molho_de_manjericao_85', 'Manjericão ao Molho de Manjericão', '🌿', 2, 'gather_luck', [['manjericao',4],['quiabo',1]], 'ritmo', 'Receita de mestre com Manjericão e Quiabo.'),
    D('uva_a_portuguesa_86', 'Uva à Portuguesa', '🍇', 2, 'work_double', [['uva',5],['limao',2]], 'reflexo', 'Receita de mestre com Uva e Limão.'),
    D('cebola_a_portuguesa_87', 'Cebola à Portuguesa', '🧅', 2, 'farm_quality', [['cebola',5],['quiabo',2],['morango',2]], 'rapido', 'Receita de mestre com Cebola e Quiabo e Morango.'),
    D('sopa_de_alho_da_mare_88', 'Sopa de Alho da Maré', '🧄', 3, 'stamina_regen', [['alho',6],['abobora',1],['quiabo',2]], 'memoria', 'Receita de gala com Alho e Abóbora e Quiabo.'),
    D('pimentao_a_portuguesa_89', 'Pimentão à Portuguesa', '🫑', 3, 'farm_water', [['pimentao',6],['feijao',1],['tomate',2],['abacate',1]], 'rapido', 'Receita de gala com Pimentão e Feijão e Tomate e Abacate.'),
    D('alface_a_maranhense_90', 'Alface à Maranhense', '🥬', 1, 'work_pay', [['alface',3],['carne_bovina',2],['cebolinha',2],['feijao',2]], 'whac', 'Receita caseira com Alface e Carne Bovina e Cebolinha e Feijão.'),
    D('queijo_recheado_do_sertao_91', 'Queijo Recheado do Sertão', '🧀', 1, 'farm_grow', [['queijo',4],['alho',2],['carne_bovina',2]], 'fatiar', 'Receita caseira com Queijo e Alho e Carne Bovina.'),
    D('escondidinho_de_mandioca_do_sol_poente_92', 'Escondidinho de Mandioca do Sol Poente', '🍠', 1, 'gather_rolls', [['mandioca',3],['alho',2],['manjericao',2]], 'whac', 'Receita caseira com Mandioca e Alho e Manjericão.'),
    D('cebola_recheado_da_brisa_93', 'Cebola Recheado da Brisa', '🧅', 1, 'shop_discount', [['cebola',4],['alho',1],['laranja',2]], 'memoria', 'Receita caseira com Cebola e Alho e Laranja.'),
    D('cebolinha_ao_molho_de_pimenta_da_ilha_94', 'Cebolinha ao Molho de Pimenta da Ilha', '🌱', 1, 'stamina_refill', [['cebolinha',4],['bacon',1],['cebola',2],['quiabo',1]], 'balanca', 'Receita caseira com Cebolinha e Bacon e Cebola e Quiabo.'),
    D('pao_a_caicara_95', 'Pão à Caiçara', '🍞', 2, 'kitchen_crit', [['pao',4],['limao',1]], 'encher', 'Receita de mestre com Pão e Limão.'),
    D('assado_de_alface_do_petisqueiro_96', 'Assado de Alface do Petisqueiro', '🥬', 2, 'market_luck', [['alface',4],['manjericao',1],['carne_bovina',1],['coentro',1]], 'rapido', 'Receita de mestre com Alface e Manjericão e Carne Bovina e Coentro.'),
    D('sopa_de_arroz_da_aurora_97', 'Sopa de Arroz da Aurora', '🍚', 2, 'bank_interest', [['arroz',4],['queijo',1],['alface',1],['bacon',2]], 'ponto', 'Receita de mestre com Arroz e Queijo e Alface e Bacon.'),
    D('quiabo_a_caicara_98', 'Quiabo à Caiçara', '🥒', 3, 'craft_double', [['quiabo',6],['carne_bovina',2],['coentro',2],['hortela',2]], 'sequencia', 'Receita de gala com Quiabo e Carne Bovina e Coentro e Hortelã.'),
    D('moqueca_de_hortela_da_brisa_99', 'Moqueca de Hortelã da Brisa', '🍃', 3, 'book_luck', [['hortela',5],['alface',1],['abacate',2],['morango',1]], 'encher', 'Receita de gala com Hortelã e Alface e Abacate e Morango.'),
    D('coentro_recheado_do_refugio_100', 'Coentro Recheado do Refúgio', '🌿', 1, 'construction_income', [['coentro',4],['carne_bovina',2],['alface',1],['queijo',1]], 'reflexo', 'Receita caseira com Coentro e Carne Bovina e Alface e Queijo.'),
    D('escondidinho_de_limao_do_chef_101', 'Escondidinho de Limão do Chef', '🍋', 1, 'work_cd', [['limao',3],['cebolinha',1],['bacon',1]], 'ponto', 'Receita caseira com Limão e Cebolinha e Bacon.'),
    D('refogado_de_hortela_da_roca_102', 'Refogado de Hortelã da Roça', '🍃', 1, 'gather_speed', [['hortela',3],['banana',1]], 'whac', 'Receita caseira com Hortelã e Banana.'),
    D('cenoura_recheado_da_aurora_103', 'Cenoura Recheado da Aurora', '🥕', 1, 'kitchen_quality', [['cenoura',4],['morango',2],['manjericao',1],['batata',2]], 'memoria', 'Receita caseira com Cenoura e Morango e Manjericão e Batata.'),
    D('feijao_recheado_da_roca_104', 'Feijão Recheado da Roça', '🫘', 1, 'farm_yield', [['feijao',3],['morango',1],['tomate',2],['mandioca',2]], 'ponto', 'Receita caseira com Feijão e Morango e Tomate e Mandioca.'),
    D('caldo_de_alface_da_mare_105', 'Caldo de Alface da Maré', '🥬', 2, 'gift_gold', [['alface',4],['morango',1],['quiabo',2],['alho',1]], 'sequencia', 'Receita de mestre com Alface e Morango e Quiabo e Alho.'),
    D('bacon_ao_molho_de_alho_e_oleo_106', 'Bacon ao Molho de Alho e Óleo', '🥓', 2, 'build_discount', [['bacon',4],['queijo',2],['limao',1],['carne_bovina',2]], 'sequencia', 'Receita de mestre com Bacon e Queijo e Limão e Carne Bovina.'),
    D('pure_de_linguica_do_petisqueiro_107', 'Purê de Linguiça do Petisqueiro', '🌭', 2, 'gather_stamina', [['linguica',5],['cebolinha',1]], 'sequencia', 'Receita de mestre com Linguiça e Cebolinha.'),
    D('guisado_de_manga_da_brisa_108', 'Guisado de Manga da Brisa', '🥭', 3, 'work_bonus', [['manga',6],['hortela',2],['cebola',1]], 'encher', 'Receita de gala com Manga e Hortelã e Cebola.'),
    D('tomate_a_capixaba_109', 'Tomate à Capixaba', '🍅', 3, 'oven_speed', [['tomate',5],['arroz',1],['cebolinha',1],['manteiga',2]], 'balanca', 'Receita de gala com Tomate e Arroz e Cebolinha e Manteiga.'),
    D('refogado_de_feijao_da_varanda_110', 'Refogado de Feijão da Varanda', '🫘', 1, 'garnish_cut', [['feijao',3],['morango',2],['laranja',1],['bacon',1]], 'ponto', 'Receita caseira com Feijão e Morango e Laranja e Bacon.'),
    D('moqueca_de_cebola_da_varanda_111', 'Moqueca de Cebola da Varanda', '🧅', 1, 'farm_cost', [['cebola',4],['limao',1],['camarao',1],['alface',1]], 'fatiar', 'Receita caseira com Cebola e Limão e Camarão e Alface.'),
    D('batata_recheado_da_vigilia_112', 'Batata Recheado da Vigília', '🥔', 1, 'craft_refund', [['batata',3],['pimentao',2],['alho',2]], 'reflexo', 'Receita caseira com Batata e Pimentão e Alho.'),
    D('torta_de_cebola_da_aurora_113', 'Torta de Cebola da Aurora', '🧅', 1, 'market_buy', [['cebola',4],['manga',1],['queijo',1],['pimentao',1]], 'sequencia', 'Receita caseira com Cebola e Manga e Queijo e Pimentão.'),
    D('tomate_recheado_da_baia_114', 'Tomate Recheado da Baía', '🍅', 1, 'stamina_max', [['tomate',4],['alface',2]], 'whac', 'Receita caseira com Tomate e Alface.'),
    D('moqueca_de_arroz_da_brisa_115', 'Moqueca de Arroz da Brisa', '🍚', 2, 'gather_luck', [['arroz',4],['feijao',1]], 'fatiar', 'Receita de mestre com Arroz e Feijão.'),
    D('feijao_recheado_da_baia_116', 'Feijão Recheado da Baía', '🫘', 2, 'work_double', [['feijao',4],['limao',1],['uva',2]], 'reflexo', 'Receita de mestre com Feijão e Limão e Uva.'),
    D('linguica_a_baiana_117', 'Linguiça à Baiana', '🌭', 2, 'farm_quality', [['linguica',4],['mandioca',2],['queijo',2],['cebolinha',2]], 'encher', 'Receita de mestre com Linguiça e Mandioca e Queijo e Cebolinha.'),
    D('ensopado_de_abobora_da_varanda_118', 'Ensopado de Abóbora da Varanda', '🎃', 3, 'stamina_regen', [['abobora',6],['cenoura',1],['pimentao',2]], 'sequencia', 'Receita de gala com Abóbora e Cenoura e Pimentão.'),
    D('cenoura_ao_molho_de_coco_119', 'Cenoura ao Molho de Coco', '🥕', 3, 'farm_water', [['cenoura',6],['uva',1]], 'encher', 'Receita de gala com Cenoura e Uva.'),
    D('feijao_a_paulista_120', 'Feijão à Paulista', '🫘', 1, 'work_pay', [['feijao',4],['batata',1],['frango',2]], 'ritmo', 'Receita caseira com Feijão e Batata e Frango.'),
    D('caldo_de_cebola_do_sol_poente_121', 'Caldo de Cebola do Sol Poente', '🧅', 1, 'farm_grow', [['cebola',4],['hortela',2]], 'memoria', 'Receita caseira com Cebola e Hortelã.'),
    D('manteiga_a_maranhense_122', 'Manteiga à Maranhense', '🧈', 1, 'gather_rolls', [['manteiga',4],['cebolinha',2],['capim_cidreira',2]], 'whac', 'Receita caseira com Manteiga e Cebolinha e Capim-cidreira.'),
    D('gratinado_de_morango_da_roca_123', 'Gratinado de Morango da Roça', '🍓', 1, 'shop_discount', [['morango',3],['linguica',2],['cebolinha',2]], 'balanca', 'Receita caseira com Morango e Linguiça e Cebolinha.'),
    D('manga_recheado_da_mare_124', 'Manga Recheado da Maré', '🥭', 1, 'stamina_refill', [['manga',4],['cebolinha',1]], 'whac', 'Receita caseira com Manga e Cebolinha.'),
    D('guisado_de_manga_da_casa_125', 'Guisado de Manga da Casa', '🥭', 2, 'kitchen_crit', [['manga',4],['uva',2],['cebola',2],['manteiga',1]], 'ponto', 'Receita de mestre com Manga e Uva e Cebola e Manteiga.'),
    D('mandioca_a_sertaneja_126', 'Mandioca à Sertaneja', '🍠', 2, 'market_luck', [['mandioca',5],['uva',2]], 'fatiar', 'Receita de mestre com Mandioca e Uva.'),
    D('manteiga_recheado_da_ilha_127', 'Manteiga Recheado da Ilha', '🧈', 2, 'bank_interest', [['manteiga',4],['mandioca',1]], 'memoria', 'Receita de mestre com Manteiga e Mandioca.'),
    D('torta_de_manteiga_do_sertao_128', 'Torta de Manteiga do Sertão', '🧈', 3, 'craft_double', [['manteiga',5],['cebola',1],['quiabo',2],['mandioca',1]], 'ritmo', 'Receita de gala com Manteiga e Cebola e Quiabo e Mandioca.'),
    D('pure_de_frango_da_baia_129', 'Purê de Frango da Baía', '🍗', 3, 'book_luck', [['frango',6],['hortela',1],['limao',2]], 'fatiar', 'Receita de gala com Frango e Hortelã e Limão.'),
    D('cenoura_ao_molho_de_ervas_finas_130', 'Cenoura ao Molho de Ervas Finas', '🥕', 1, 'construction_income', [['cenoura',3],['alho',2]], 'rapido', 'Receita caseira com Cenoura e Alho.'),
    D('coentro_ao_molho_de_caju_131', 'Coentro ao Molho de Caju', '🌿', 1, 'work_cd', [['coentro',4],['quiabo',2]], 'reflexo', 'Receita caseira com Coentro e Quiabo.'),
    D('manjericao_ao_molho_de_limao_siciliano_132', 'Manjericão ao Molho de Limão Siciliano', '🌿', 1, 'gather_speed', [['manjericao',4],['pao',1],['quiabo',2]], 'reflexo', 'Receita caseira com Manjericão e Pão e Quiabo.'),
    D('caldo_de_linguica_da_varanda_133', 'Caldo de Linguiça da Varanda', '🌭', 1, 'kitchen_quality', [['linguica',4],['mandioca',1]], 'ponto', 'Receita caseira com Linguiça e Mandioca.'),
    D('cebolinha_ao_molho_de_manjericao_134', 'Cebolinha ao Molho de Manjericão', '🌱', 1, 'farm_yield', [['cebolinha',4],['manjericao',1]], 'ritmo', 'Receita caseira com Cebolinha e Manjericão.'),
    D('pao_a_maranhense_135', 'Pão à Maranhense', '🍞', 2, 'gift_gold', [['pao',5],['abobora',1]], 'memoria', 'Receita de mestre com Pão e Abóbora.'),
    D('caldo_de_queijo_do_sol_poente_136', 'Caldo de Queijo do Sol Poente', '🧀', 2, 'build_discount', [['queijo',4],['capim_cidreira',2],['camarao',1],['feijao',2]], 'balanca', 'Receita de mestre com Queijo e Capim-cidreira e Camarão e Feijão.'),
    D('coentro_recheado_do_porto_137', 'Coentro Recheado do Porto', '🌿', 2, 'gather_stamina', [['coentro',4],['hortela',1],['queijo',1],['cenoura',1]], 'ponto', 'Receita de mestre com Coentro e Hortelã e Queijo e Cenoura.'),
    D('banana_a_caicara_138', 'Banana à Caiçara', '🍌', 3, 'work_bonus', [['banana',5],['camarao',2],['laranja',2]], 'encher', 'Receita de gala com Banana e Camarão e Laranja.'),
    D('queijo_recheado_do_sol_poente_139', 'Queijo Recheado do Sol Poente', '🧀', 3, 'oven_speed', [['queijo',5],['manjericao',2],['manga',2]], 'ritmo', 'Receita de gala com Queijo e Manjericão e Manga.'),
    D('escondidinho_de_cenoura_da_casa_140', 'Escondidinho de Cenoura da Casa', '🥕', 1, 'garnish_cut', [['cenoura',4],['abobora',2],['batata',2],['manjericao',1]], 'encher', 'Receita caseira com Cenoura e Abóbora e Batata e Manjericão.'),
    D('estrogonofe_de_frango_da_brisa_141', 'Estrogonofe de Frango da Brisa', '🍗', 1, 'farm_cost', [['frango',4],['cebolinha',2],['limao',1],['laranja',1]], 'memoria', 'Receita caseira com Frango e Cebolinha e Limão e Laranja.'),
    D('pao_recheado_do_porto_142', 'Pão Recheado do Porto', '🍞', 1, 'craft_refund', [['pao',4],['manteiga',2],['limao',2],['manga',2]], 'rapido', 'Receita caseira com Pão e Manteiga e Limão e Manga.'),
    D('bacon_recheado_do_chef_143', 'Bacon Recheado do Chef', '🥓', 1, 'market_buy', [['bacon',4],['mandioca',2],['batata',1]], 'memoria', 'Receita caseira com Bacon e Mandioca e Batata.'),
    D('cebolinha_ao_molho_de_capim_cidreira_144', 'Cebolinha ao Molho de Capim-cidreira', '🌱', 1, 'stamina_max', [['cebolinha',3],['feijao',1],['coentro',2]], 'encher', 'Receita caseira com Cebolinha e Feijão e Coentro.'),
    D('pimentao_a_maranhense_145', 'Pimentão à Maranhense', '🫑', 2, 'gather_luck', [['pimentao',5],['hortela',2],['mandioca',1],['arroz',2]], 'balanca', 'Receita de mestre com Pimentão e Hortelã e Mandioca e Arroz.'),
    D('quiabo_ao_molho_de_capim_cidreira_146', 'Quiabo ao Molho de Capim-cidreira', '🥒', 2, 'work_double', [['quiabo',5],['mandioca',2]], 'sequencia', 'Receita de mestre com Quiabo e Mandioca.'),
    D('fricasse_de_uva_da_aurora_147', 'Fricassê de Uva da Aurora', '🍇', 2, 'farm_quality', [['uva',4],['pimentao',2]], 'fatiar', 'Receita de mestre com Uva e Pimentão.'),
    D('bacon_recheado_do_refugio_148', 'Bacon Recheado do Refúgio', '🥓', 3, 'stamina_regen', [['bacon',5],['linguica',2]], 'balanca', 'Receita de gala com Bacon e Linguiça.'),
    D('risoto_de_pimentao_do_porto_149', 'Risoto de Pimentão do Porto', '🫑', 3, 'farm_water', [['pimentao',5],['carne_bovina',1]], 'memoria', 'Receita de gala com Pimentão e Carne Bovina.'),
    D('salada_de_quiabo_do_porto_150', 'Salada de Quiabo do Porto', '🥒', 1, 'work_pay', [['quiabo',4],['cebolinha',2],['frango',2]], 'ponto', 'Receita caseira com Quiabo e Cebolinha e Frango.'),
    D('empadao_de_cenoura_da_mare_151', 'Empadão de Cenoura da Maré', '🥕', 1, 'farm_grow', [['cenoura',4],['alface',2],['pao',1]], 'ponto', 'Receita caseira com Cenoura e Alface e Pão.'),
    D('arroz_recheado_da_aurora_152', 'Arroz Recheado da Aurora', '🍚', 1, 'gather_rolls', [['arroz',3],['frango',1],['cebola',1]], 'encher', 'Receita caseira com Arroz e Frango e Cebola.'),
    D('gratinado_de_quiabo_do_petisqueiro_153', 'Gratinado de Quiabo do Petisqueiro', '🥒', 1, 'shop_discount', [['quiabo',4],['abobora',1]], 'encher', 'Receita caseira com Quiabo e Abóbora.'),
    D('cenoura_recheado_da_brisa_154', 'Cenoura Recheado da Brisa', '🥕', 1, 'stamina_refill', [['cenoura',3],['cebolinha',2]], 'fatiar', 'Receita caseira com Cenoura e Cebolinha.'),
    D('abobora_recheado_do_refugio_155', 'Abóbora Recheado do Refúgio', '🎃', 2, 'kitchen_crit', [['abobora',5],['banana',2]], 'reflexo', 'Receita de mestre com Abóbora e Banana.'),
    D('estrogonofe_de_coentro_do_sol_poente_156', 'Estrogonofe de Coentro do Sol Poente', '🌿', 2, 'market_luck', [['coentro',5],['bacon',1],['cebola',1]], 'memoria', 'Receita de mestre com Coentro e Bacon e Cebola.'),
    D('pure_de_manteiga_do_sol_poente_157', 'Purê de Manteiga do Sol Poente', '🧈', 2, 'bank_interest', [['manteiga',5],['morango',1],['limao',2],['frango',1]], 'fatiar', 'Receita de mestre com Manteiga e Morango e Limão e Frango.'),
    D('tomate_ao_molho_de_ervas_finas_158', 'Tomate ao Molho de Ervas Finas', '🍅', 3, 'craft_double', [['tomate',6],['pao',2],['quiabo',1]], 'ritmo', 'Receita de gala com Tomate e Pão e Quiabo.'),
    D('pure_de_limao_da_aurora_159', 'Purê de Limão da Aurora', '🍋', 3, 'book_luck', [['limao',6],['mandioca',1],['morango',1]], 'sequencia', 'Receita de gala com Limão e Mandioca e Morango.'),
    D('sopa_de_cebola_da_vigilia_160', 'Sopa de Cebola da Vigília', '🧅', 1, 'construction_income', [['cebola',4],['carne_bovina',2]], 'fatiar', 'Receita caseira com Cebola e Carne Bovina.'),
    D('banana_a_caipira_161', 'Banana à Caipira', '🍌', 1, 'work_cd', [['banana',3],['laranja',2]], 'ponto', 'Receita caseira com Banana e Laranja.'),
    D('cenoura_a_maranhense_162', 'Cenoura à Maranhense', '🥕', 1, 'gather_speed', [['cenoura',4],['alface',2],['laranja',1],['bacon',1]], 'fatiar', 'Receita caseira com Cenoura e Alface e Laranja e Bacon.'),
    D('pao_recheado_da_baia_163', 'Pão Recheado da Baía', '🍞', 1, 'kitchen_quality', [['pao',4],['abobora',2],['feijao',1],['arroz',2]], 'memoria', 'Receita caseira com Pão e Abóbora e Feijão e Arroz.'),
    D('bobotie_de_queijo_da_casa_164', 'Bobotie de Queijo da Casa', '🧀', 1, 'farm_yield', [['queijo',3],['cenoura',2],['alface',2]], 'balanca', 'Receita caseira com Queijo e Cenoura e Alface.'),
    D('refogado_de_cebola_da_casa_165', 'Refogado de Cebola da Casa', '🧅', 2, 'gift_gold', [['cebola',4],['pao',2],['uva',2],['hortela',2]], 'reflexo', 'Receita de mestre com Cebola e Pão e Uva e Hortelã.'),
    D('pure_de_camarao_da_brisa_166', 'Purê de Camarão da Brisa', '🦐', 2, 'build_discount', [['camarao',5],['frango',2],['alface',1]], 'encher', 'Receita de mestre com Camarão e Frango e Alface.'),
    D('alface_ao_molho_de_ervas_finas_167', 'Alface ao Molho de Ervas Finas', '🥬', 2, 'gather_stamina', [['alface',4],['laranja',1],['manteiga',1],['feijao',1]], 'encher', 'Receita de mestre com Alface e Laranja e Manteiga e Feijão.'),
    D('abobora_recheado_da_baia_168', 'Abóbora Recheado da Baía', '🎃', 3, 'work_bonus', [['abobora',6],['capim_cidreira',1],['cenoura',2],['frango',1]], 'fatiar', 'Receita de gala com Abóbora e Capim-cidreira e Cenoura e Frango.'),
    D('morango_recheado_da_mare_169', 'Morango Recheado da Maré', '🍓', 3, 'oven_speed', [['morango',6],['manjericao',1]], 'whac', 'Receita de gala com Morango e Manjericão.'),
    D('pure_de_mandioca_do_refugio_170', 'Purê de Mandioca do Refúgio', '🍠', 1, 'garnish_cut', [['mandioca',3],['camarao',2],['abacate',1],['linguica',2]], 'whac', 'Receita caseira com Mandioca e Camarão e Abacate e Linguiça.'),
    D('coentro_recheado_da_varanda_171', 'Coentro Recheado da Varanda', '🌿', 1, 'farm_cost', [['coentro',4],['quiabo',1],['mandioca',1],['limao',2]], 'sequencia', 'Receita caseira com Coentro e Quiabo e Mandioca e Limão.'),
    D('estrogonofe_de_uva_do_sol_poente_172', 'Estrogonofe de Uva do Sol Poente', '🍇', 1, 'craft_refund', [['uva',3],['quiabo',1],['manteiga',2],['pao',2]], 'memoria', 'Receita caseira com Uva e Quiabo e Manteiga e Pão.'),
    D('sopa_de_carne_bovina_da_mare_173', 'Sopa de Carne Bovina da Maré', '🥩', 1, 'market_buy', [['carne_bovina',4],['capim_cidreira',2]], 'ritmo', 'Receita caseira com Carne Bovina e Capim-cidreira.'),
    D('empadao_de_queijo_do_refugio_174', 'Empadão de Queijo do Refúgio', '🧀', 1, 'stamina_max', [['queijo',3],['alho',1],['feijao',2]], 'ritmo', 'Receita caseira com Queijo e Alho e Feijão.'),
    D('bolinho_de_manga_da_roca_175', 'Bolinho de Manga da Roça', '🥭', 2, 'gather_luck', [['manga',5],['morango',2],['coentro',1],['cenoura',2]], 'fatiar', 'Receita de mestre com Manga e Morango e Coentro e Cenoura.'),
    D('risoto_de_cebolinha_do_refugio_176', 'Risoto de Cebolinha do Refúgio', '🌱', 2, 'work_double', [['cebolinha',5],['feijao',2],['camarao',2],['manjericao',1]], 'ritmo', 'Receita de mestre com Cebolinha e Feijão e Camarão e Manjericão.'),
    D('queijo_recheado_da_roca_177', 'Queijo Recheado da Roça', '🧀', 2, 'farm_quality', [['queijo',5],['limao',2],['cebolinha',1]], 'memoria', 'Receita de mestre com Queijo e Limão e Cebolinha.'),
    D('ensopado_de_hortela_da_mare_178', 'Ensopado de Hortelã da Maré', '🍃', 3, 'stamina_regen', [['hortela',5],['alface',2],['banana',2],['feijao',2]], 'ritmo', 'Receita de gala com Hortelã e Alface e Banana e Feijão.'),
    D('estrogonofe_de_capim_cidreira_da_mare_179', 'Estrogonofe de Capim-cidreira da Maré', '🍵', 3, 'farm_water', [['capim_cidreira',6],['quiabo',2]], 'memoria', 'Receita de gala com Capim-cidreira e Quiabo.'),
    D('sopa_de_feijao_da_casa_180', 'Sopa de Feijão da Casa', '🫘', 1, 'work_pay', [['feijao',3],['manjericao',1]], 'rapido', 'Receita caseira com Feijão e Manjericão.'),
    D('batata_ao_molho_de_caju_181', 'Batata ao Molho de Caju', '🥔', 1, 'farm_grow', [['batata',4],['cenoura',1],['morango',1],['manjericao',1]], 'sequencia', 'Receita caseira com Batata e Cenoura e Morango e Manjericão.'),
    D('refogado_de_limao_do_chef_182', 'Refogado de Limão do Chef', '🍋', 1, 'gather_rolls', [['limao',4],['pimentao',2],['mandioca',1],['cebola',2]], 'balanca', 'Receita caseira com Limão e Pimentão e Mandioca e Cebola.'),
    D('cebola_recheado_do_petisqueiro_183', 'Cebola Recheado do Petisqueiro', '🧅', 1, 'shop_discount', [['cebola',4],['banana',1]], 'sequencia', 'Receita caseira com Cebola e Banana.'),
    D('laranja_ao_molho_de_ervas_finas_184', 'Laranja ao Molho de Ervas Finas', '🍊', 1, 'stamina_refill', [['laranja',3],['queijo',1]], 'ritmo', 'Receita caseira com Laranja e Queijo.'),
    D('torta_de_manteiga_da_aurora_185', 'Torta de Manteiga da Aurora', '🧈', 2, 'kitchen_crit', [['manteiga',4],['manga',2],['hortela',1]], 'reflexo', 'Receita de mestre com Manteiga e Manga e Hortelã.'),
    D('assado_de_manga_da_brisa_186', 'Assado de Manga da Brisa', '🥭', 2, 'market_luck', [['manga',4],['camarao',1]], 'fatiar', 'Receita de mestre com Manga e Camarão.'),
    D('sopa_de_capim_cidreira_da_mare_187', 'Sopa de Capim-cidreira da Maré', '🍵', 2, 'bank_interest', [['capim_cidreira',5],['bacon',2]], 'whac', 'Receita de mestre com Capim-cidreira e Bacon.'),
    D('abobora_recheado_do_sertao_188', 'Abóbora Recheado do Sertão', '🎃', 3, 'craft_double', [['abobora',6],['pao',1],['manga',2]], 'balanca', 'Receita de gala com Abóbora e Pão e Manga.'),
    D('laranja_ao_molho_de_alho_e_oleo_189', 'Laranja ao Molho de Alho e Óleo', '🍊', 3, 'book_luck', [['laranja',6],['hortela',2],['feijao',2]], 'memoria', 'Receita de gala com Laranja e Hortelã e Feijão.'),
    D('abacate_recheado_do_sol_poente_190', 'Abacate Recheado do Sol Poente', '🥑', 1, 'construction_income', [['abacate',3],['manjericao',1],['pimentao',2]], 'ponto', 'Receita caseira com Abacate e Manjericão e Pimentão.'),
    D('moqueca_de_alho_do_chef_191', 'Moqueca de Alho do Chef', '🧄', 1, 'work_cd', [['alho',4],['alface',1],['hortela',2]], 'sequencia', 'Receita caseira com Alho e Alface e Hortelã.'),
    D('limao_a_baiana_192', 'Limão à Baiana', '🍋', 1, 'gather_speed', [['limao',3],['abobora',2]], 'memoria', 'Receita caseira com Limão e Abóbora.'),
    D('laranja_a_portuguesa_193', 'Laranja à Portuguesa', '🍊', 1, 'kitchen_quality', [['laranja',4],['pao',1]], 'rapido', 'Receita caseira com Laranja e Pão.'),
    D('alho_ao_molho_de_limao_siciliano_194', 'Alho ao Molho de Limão Siciliano', '🧄', 1, 'farm_yield', [['alho',3],['cebola',2],['laranja',2],['capim_cidreira',1]], 'sequencia', 'Receita caseira com Alho e Cebola e Laranja e Capim-cidreira.'),
    D('alface_ao_molho_de_alho_e_oleo_195', 'Alface ao Molho de Alho e Óleo', '🥬', 2, 'gift_gold', [['alface',5],['camarao',1],['cebola',2],['alho',1]], 'reflexo', 'Receita de mestre com Alface e Camarão e Cebola e Alho.'),
    D('pao_ao_molho_de_capim_cidreira_196', 'Pão ao Molho de Capim-cidreira', '🍞', 2, 'build_discount', [['pao',5],['abobora',1],['manteiga',1],['limao',1]], 'encher', 'Receita de mestre com Pão e Abóbora e Manteiga e Limão.'),
    D('cebola_a_nordestina_197', 'Cebola à Nordestina', '🧅', 2, 'gather_stamina', [['cebola',5],['queijo',1]], 'sequencia', 'Receita de mestre com Cebola e Queijo.'),
    D('ensopado_de_arroz_do_refugio_198', 'Ensopado de Arroz do Refúgio', '🍚', 3, 'work_bonus', [['arroz',6],['hortela',2],['bacon',1]], 'balanca', 'Receita de gala com Arroz e Hortelã e Bacon.'),
    D('estrogonofe_de_arroz_da_varanda_199', 'Estrogonofe de Arroz da Varanda', '🍚', 3, 'oven_speed', [['arroz',6],['cebolinha',2],['hortela',2],['alho',2]], 'encher', 'Receita de gala com Arroz e Cebolinha e Hortelã e Alho.'),
];

/* ---------- Tabelas auxiliares dos tetos (v7.1.0) ----------
   EFFECT_RAW_MAX: maior valor bruto de cada efeito (em qualquer qualidade) —
   é até onde a compressão linear precisa chegar para encostar no teto.
   EFFECT_RANK: ordem dos pratos dentro do efeito (para efeitos `steps`). */
const EFFECT_RAW_MAX = {};
const EFFECT_RANK = {};
(function buildCapTables() {
    const byStat = {};
    for (const d of KITCHEN_DISHES) {
        const owned = DISH_EFFECTS[d.id];
        if (!owned || !KITCHEN_EFFECT_STATS[owned.stat]) continue;
        const base = KITCHEN_EFFECT_STATS[owned.stat].mult[d.tier - 1];
        (byStat[owned.stat] ||= []).push({ id: d.id, q2: base * owned.scale });
        for (const m of QUALITY_MULT) EFFECT_RAW_MAX[owned.stat] = Math.max(EFFECT_RAW_MAX[owned.stat] || 0, base * owned.scale * m);
    }
    for (const arr of Object.values(byStat)) {
        arr.sort((a, b) => a.q2 - b.q2 || (a.id < b.id ? -1 : 1));
        arr.forEach((x, i) => { EFFECT_RANK[x.id] = i; });
    }
})();

/* ---------- exportações ---------- */
window.GV_KITCHEN = {
    FARM_CROPS,
    farmQualityFor,
    KITCHEN_EFFECT_STATS,
    KITCHEN_EFFECT_STAT_IDS,
    KITCHEN_AREAS,
    EFFECT_CAPS,
    EFFECT_RAW_MAX,
    DISH_EFFECTS,
    placeOf,
    effectNameFor,
    QUALITY_MULT,
    QUALITY_LABEL,
    TIER_LABEL,
    PREP_METHODS,
    PREP_IDS,
    KITCHEN_DISHES,
    KITCHEN_DISH_BY_ID: Object.fromEntries(KITCHEN_DISHES.map((d) => [d.id, d])),
    FARM_CROP_BY_ID: Object.fromEntries(FARM_CROPS.map((c) => [c.id, c])),
    effectForDish
};
})();
