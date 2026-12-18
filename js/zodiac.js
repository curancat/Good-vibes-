/* Prévia local do Zodíaco. Não concede itens, não salva compras e não processa pagamentos. */
(() => {
    'use strict';
    const signs = [
        { id: 'aries', name: 'Áries', glyph: '♈', color: '#dd564b', dark: '#472326', font: 'Cinzel' },
        { id: 'touro', name: 'Touro', glyph: '♉', color: '#4b9679', dark: '#1d3c35', font: 'Alegreya' },
        { id: 'gemeos', name: 'Gêmeos', glyph: '♊', color: '#c78a2e', dark: '#463720', font: 'Inter' },
        { id: 'cancer', name: 'Câncer', glyph: '♋', color: '#5898b3', dark: '#213c4b', font: 'Alegreya' },
        { id: 'leao', name: 'Leão', glyph: '♌', color: '#ce853d', dark: '#482d22', font: 'Cinzel' },
        { id: 'virgem', name: 'Virgem', glyph: '♍', color: '#739a5d', dark: '#293c2a', font: 'Alegreya' },
        { id: 'libra', name: 'Libra', glyph: '♎', color: '#c7779d', dark: '#482c40', font: 'Alegreya' },
        { id: 'escorpiao', name: 'Escorpião', glyph: '♏', color: '#a35b93', dark: '#39263e', font: 'Cinzel' },
        { id: 'sagitario', name: 'Sagitário', glyph: '♐', color: '#a274cc', dark: '#302843', font: 'Inter' },
        { id: 'capricornio', name: 'Capricórnio', glyph: '♑', color: '#93806d', dark: '#363333', font: 'Cinzel' },
        { id: 'aquario', name: 'Aquário', glyph: '♒', color: '#3b9aaf', dark: '#193b47', font: 'Inter' },
        { id: 'peixes', name: 'Peixes', glyph: '♓', color: '#728ac7', dark: '#272f4e', font: 'Alegreya' }
    ];
    const tracks = {
        aries: 'Beginning 1', touro: 'Beginning 2', gemeos: 'Beginning 3',
        cancer: 'Beginning 4', leao: 'Beginning 5', virgem: 'Beginning 6',
        libra: 'Beginning 7', escorpiao: 'Cave 1', sagitario: 'Beginning 3 v 2',
        capricornio: 'Cave 2', aquario: 'Cave 3', peixes: 'Cave 4'
    };
    const credit = document.getElementById('zodiac-track-credit');
    const grid = document.getElementById('zodiac-grid');
    const status = document.getElementById('zodiac-status');
    const play = document.getElementById('zodiac-music');
    const reset = document.getElementById('zodiac-reset');
    if (!grid || !status || !play || !reset) return;
    const root = document.documentElement;
    const audio = new Audio();
    // Amostra por reprodução; pode ser reiniciada pelo usuário.
    const PREVIEW_SECONDS = 30;
    audio.loop = false;
    audio.volume = 0.25;
    let selected = null;
    let playing = false;
    let starting = false;
    let timer = null;
    let request = 0;

    function stop() {
        request++;
        if (timer !== null) clearTimeout(timer);
        timer = null;
        starting = false;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        playing = false;
        play.textContent = '▶ Ouvir trilha';
    }
    // Abas só são ativadas quando o script está disponível; sem ele, todo o conteúdo permanece visível.
    const tabs = ['signos', 'gold', 'materiais', 'cart'].map(name => ({
        tab: document.getElementById(`zodiac-tab-${name}`),
        panel: document.getElementById(`zodiac-panel-${name}`)
    }));
    if (tabs.every(item => item.tab && item.panel)) {
        function activate(index, focus = false) {
            tabs.forEach((item, i) => {
                const active = i === index;
                item.tab.setAttribute('aria-selected', String(active));
                item.tab.tabIndex = active ? 0 : -1;
                item.panel.hidden = !active;
            });
            // Não deixar música tocando com o controle escondido.
            if (index !== 0) stop();
            if (focus) tabs[index].tab.focus();
        }
        tabs.forEach((item, index) => {
            item.tab.addEventListener('click', () => activate(index));
            item.tab.addEventListener('keydown', event => {
                let next;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = tabs.length - 1;
                else return;
                event.preventDefault(); activate(next, true);
            });
        });
        activate(0);
    }
    const product = document.getElementById('zodiac-product');
    const shopSummary = document.getElementById('zodiac-shop-summary');
    const shopCredits = document.getElementById('zodiac-shop-credits');
    let chosenIds = [];
    // Apenas memória da página. Não registra pedido nem consulta pagamentos.
    const cart = [];
    const cartAdd = document.getElementById('zodiac-cart-add');
    const cartGold = document.getElementById('zodiac-cart-gold');
    const goldQuantity = document.getElementById('zodiac-gold-quantity');
    const cartClear = document.getElementById('zodiac-cart-clear');
    const materialSelect = document.getElementById('zodiac-material');
    const materialQuantity = document.getElementById('zodiac-material-quantity');
    const materialAdd = document.getElementById('zodiac-cart-material');
    // Referência visual, não catálogo de venda. O backend continua bloqueando materiais.
    const materialPrice = gold => gold <= 20 ? 5 : gold <= 75 ? 10 : gold <= 200 ? 15 : 20;
    const reais = value => `R$ ${(value / 100).toFixed(2).replace('.', ',')}`;
    const materialOptions = [...(window.GV_ECO?.RAW_MATERIALS || []), ...(window.GV_ECO?.REFINED_MATERIALS || [])]
        .filter(item => item && typeof item.id === 'string' && /^[\p{L}\p{N}_-]{1,64}$/u.test(item.id) && typeof item.name === 'string' && !item.weapon && !item.unique && Number.isSafeInteger(item.price) && item.price > 0);
    const materialById = new Map(materialOptions.map(item => [item.id, {id:item.id, name:item.name, emoji:item.emoji || '', gold:item.price, cents:materialPrice(item.price)}]));
    if (materialSelect && materialAdd && materialById.size) {
        materialSelect.replaceChildren();
        const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = 'Escolha um material'; materialSelect.append(placeholder);
        [...materialById.values()].sort((a,b) => a.name.localeCompare(b.name, 'pt-BR')).forEach(item => {
            const option = document.createElement('option'); option.value = item.id; option.textContent = `${item.emoji} ${item.name} — ${reais(item.cents)}/un.`; materialSelect.append(option);
            const body = document.getElementById('zodiac-material-prices');
            if (body) {
                const row = document.createElement('tr');
                for (const text of [`${item.emoji} ${item.name}`, String(item.gold), reais(item.cents)]) {
                    const cell = document.createElement('td'); cell.textContent = text; row.append(cell);
                }
                body.append(row);
            }
        });
        materialSelect.disabled = false; materialAdd.disabled = false;
    }

    const cartItems = document.getElementById('zodiac-cart-items');
    const cartTotal = document.getElementById('zodiac-cart-total');
    const cartStatus = document.getElementById('zodiac-cart-status');
    const priceCents = Object.freeze({tema:300, tema_trilha:400, pacote:1000});
    const productNames = Object.freeze({tema:'Tema', tema_trilha:'Tema + trilha', pacote:'Pacote de temas + trilhas'});
    function renderCart() {
        if (!cartItems || !cartTotal) return;
        cartItems.replaceChildren();
        cart.forEach((item, index) => {
            const li = document.createElement('li');
            const desc = document.createElement('span');
            desc.textContent = item.product === 'material' ? `${item.quantity.toLocaleString('pt-BR')} × ${item.name} — ${reais(item.cents)}/un. — ${reais(item.cents * item.quantity)}` : item.product === 'gold' ? `${item.quantity.toLocaleString('pt-BR')} gold` : `${productNames[item.product]}: ${item.signs.map(id => signs.find(sign => sign.id === id).name).join(', ')} — ${reais(item.price)}`;
            const remove = document.createElement('button');
            remove.type = 'button'; remove.className = 'secondary-btn'; remove.textContent = 'Remover';
            remove.setAttribute('aria-label', `Remover ${desc.textContent} do carrinho`);
            remove.addEventListener('click', () => {
                cart.splice(index, 1); renderCart();
                if (cartStatus) cartStatus.textContent = 'Item removido da simulação.';
            });
            li.append(desc, remove); cartItems.append(li);
        });
        // Unidade inteira interna: décimo de centavo. Arredondar só no total.
        const tenths = cart.reduce((sum, item) => sum + (item.product === 'material' ? item.cents * item.quantity * 10 : item.product === 'gold' ? item.quantity : item.price * 10), 0);
        cartTotal.textContent = `Total simulado: ${reais(Math.ceil(tenths / 10))}`;
    }
    cartAdd?.addEventListener('click', () => {
        if (!product || !cartStatus) return;
        const choice = product.value;
        const validProduct = Object.hasOwn(priceCents, choice);
        const validCount = choice === 'pacote' ? chosenIds.length >= 3 && chosenIds.length <= 7 : chosenIds.length === 1;
        if (!validProduct || !validCount || chosenIds.some(id => !signs.some(sign => sign.id === id))) {
            cartStatus.textContent = 'Escolha a quantidade de signos indicada antes de adicionar.'; return;
        }
        if (cart.some(item => item.signs?.some(id => chosenIds.includes(id)))) {
            cartStatus.textContent = 'Um desses signos já está no carrinho. Remova o item anterior para alterá-lo.'; return;
        }
        cart.push({product:choice, signs:[...chosenIds], price:priceCents[choice]});
        renderCart(); cartStatus.textContent = 'Item adicionado à simulação. Nenhuma compra foi realizada.';
    });
    cartGold?.addEventListener('click', () => {
        if (!goldQuantity || !cartStatus) return;
        const raw = goldQuantity.value;
        const quantity = Number(raw);
        if (!/^[0-9]+$/.test(raw) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000000) {
            cartStatus.textContent = 'Informe uma quantidade inteira de 1 a 1.000.000 gold.'; return;
        }
        const previous = cart.findIndex(item => item.product === 'gold');
        const item = {product:'gold', quantity};
        if (previous < 0) cart.push(item); else cart[previous] = item;
        renderCart(); cartStatus.textContent = 'Gold adicionado à simulação. Nenhuma compra foi realizada.';
    });
    materialAdd?.addEventListener('click', () => {
        if (!materialSelect || !materialQuantity || !cartStatus) return;
        const material = materialById.get(materialSelect.value);
        const raw = materialQuantity.value, quantity = Number(raw);
        if (!material || !/^[0-9]+$/.test(raw) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000000) {
            cartStatus.textContent = 'Escolha um material e uma quantidade inteira de 1 a 1.000.000.'; return;
        }
        const previous = cart.findIndex(item => item.product === 'material' && item.id === material.id);
        if (previous < 0 && cart.filter(item => item.product === 'material').length >= 20) {
            cartStatus.textContent = 'A simulação aceita até 20 materiais diferentes.'; return;
        }
        const item = {product:'material', id:material.id, name:material.name, cents:material.cents, quantity};
        if (previous < 0) cart.push(item); else cart[previous] = item;
        renderCart(); cartStatus.textContent = 'Material adicionado à simulação. Não há pedido nem compra.';
    });
    cartClear?.addEventListener('click', () => {
        cart.length = 0; renderCart();
        if (cartStatus) cartStatus.textContent = 'Carrinho simulado limpo.';
    });
    function renderButtons() {
        const bundle = product?.value === 'pacote';
        grid.innerHTML = signs.map(sign => {
            const checked = chosenIds.includes(sign.id);
            const disabled = bundle && chosenIds.length >= 7 && !checked;
            return `<div class="zodiac-choice" style="--sign-color:${sign.color}"><label class="zodiac-choice-label"><input type="${bundle ? 'checkbox' : 'radio'}" name="zodiac-selection" value="${sign.id}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span class="zodiac-glyph" aria-hidden="true">${sign.glyph}</span><span>${sign.name}</span></label><button type="button" class="zodiac-preview" data-zodiac-id="${sign.id}" aria-pressed="${selected?.id === sign.id}">Experimentar</button></div>`;
        }).join('');
    }
    function updateShop() {
        if (!product || !shopSummary || !shopCredits) return;
        const chosen = signs.filter(sign => chosenIds.includes(sign.id));
        const bundle = product.value === 'pacote';
        const valid = bundle ? chosen.length >= 3 && chosen.length <= 7 : chosen.length === 1;
        const price = bundle ? 'R$ 10' : product.value === 'tema_trilha' ? 'R$ 4' : 'R$ 3';
        shopSummary.textContent = valid ? `Seleção simulada: ${price} · ${chosen.map(sign => sign.name).join(', ')}. Não disponível para compra.` : bundle ? `Selecione de 3 a 7 signos (${chosen.length} selecionados).` : `Selecione 1 signo (${chosen.length} selecionados).`;
        shopCredits.textContent = product.value !== 'tema' && chosen.length ? `Músicas de HoliznaCC0: ${chosen.map(sign => `${sign.name}: ${tracks[sign.id]}`).join(' · ')}. Áudios recodificados.` : '';
    }
    function select(sign) {
        stop();
        selected = sign;
        root.dataset.zodiac = sign.id;
        root.style.setProperty('--zodiac-accent', sign.color);
        root.style.setProperty('--zodiac-dark', sign.dark);
        root.style.setProperty('--zodiac-font', `'${sign.font}', sans-serif`);
        root.style.setProperty('--zodiac-glyph', `'${sign.glyph}'`);
        const wallpaper = new URL(`assets/zodiaco/${sign.id}.jpg`, document.baseURI).href;
        root.style.setProperty('--zodiac-wallpaper', `url("${wallpaper}")`);
        const detail = new URL(`assets/zodiaco/detalhes/${sign.id}.svg`, document.baseURI).href;
        root.style.setProperty('--zodiac-detail', `url("${detail}")`);
        status.textContent = `Prévia de ${sign.name} ativa neste aparelho. A trilha é opcional.`;
        if (credit) credit.textContent = `Trilha: ${tracks[sign.id]} — HoliznaCC0 (Free Music Archive). Áudio recodificado para o aplicativo.`;
        play.disabled = false;
        grid.querySelectorAll('[data-zodiac-id]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.zodiacId === sign.id)));
    }
    // Seleção ilustrativa não é compra; experimentar não seleciona nem concede itens.
    product?.addEventListener('change', () => {
        if (product.value !== 'pacote') chosenIds = chosenIds.slice(0, 1);
        renderButtons(); updateShop();
    });
    grid.addEventListener('change', event => {
        const input = event.target;
        if (!input.matches('input[name="zodiac-selection"]')) return;
        if (product.value === 'pacote') {
            if (input.checked && chosenIds.length < 7 && !chosenIds.includes(input.value)) chosenIds.push(input.value);
            if (!input.checked) chosenIds = chosenIds.filter(id => id !== input.value);
        } else chosenIds = input.checked ? [input.value] : [];
        // Atualiza apenas o estado desabilitado: mantém o foco no controle escolhido.
        grid.querySelectorAll('input[name="zodiac-selection"]').forEach(item => {
            item.disabled = product.value === 'pacote' && chosenIds.length >= 7 && !item.checked;
        });
        updateShop();
    });
    grid.addEventListener('click', event => {
        const button = event.target.closest('[data-zodiac-id]');
        const sign = signs.find(item => item.id === button?.dataset.zodiacId);
        if (sign) select(sign);
    });
    play.addEventListener('click', async () => {
        if (!selected) return;
        if (playing || starting) { stop(); status.textContent = `Prévia de ${selected.name} interrompida.`; return; }
        const sign = selected;
        const currentRequest = ++request;
        audio.src = `assets/zodiaco/${sign.id}.mp3?v=12.3.2`;
        starting = true;
        play.textContent = '⏸ Parar prévia';
        try {
            await audio.play();
            if (currentRequest !== request) return;
            starting = false;
            playing = true;
            play.textContent = '⏸ Parar trilha';
            status.textContent = `Ouvindo até ${PREVIEW_SECONDS} segundos da demonstração de ${sign.name}.`;
            timer = setTimeout(finishPreview, PREVIEW_SECONDS * 1000);
        } catch {
            if (currentRequest === request) { stop(); status.textContent = 'Não foi possível tocar a trilha. Verifique sua conexão e tente novamente.'; }
        }
    });
    reset.addEventListener('click', () => {
        stop(); selected = null;
        delete root.dataset.zodiac;
        ['--zodiac-accent', '--zodiac-dark', '--zodiac-font', '--zodiac-glyph', '--zodiac-wallpaper', '--zodiac-detail'].forEach(key => root.style.removeProperty(key));
        play.disabled = true;
        status.textContent = 'Prévia encerrada. Escolha um signo para experimentar.';
        if (credit) credit.textContent = 'Trilhas de HoliznaCC0; selecione um signo para ver a faixa.';
        grid.querySelectorAll('[data-zodiac-id]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    });
    function finishPreview() {
        if (!playing) return;
        const sign = selected;
        stop();
        status.textContent = `Amostra de ${sign.name} encerrada. Toque para ouvir novamente.`;
    }
    audio.addEventListener('timeupdate', () => { if (playing && audio.currentTime >= PREVIEW_SECONDS) finishPreview(); });
    audio.addEventListener('ended', finishPreview);
    audio.addEventListener('error', () => {
        if (selected && (playing || starting)) { stop(); status.textContent = 'Não foi possível carregar a trilha. Verifique sua conexão.'; }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && (playing || starting)) { stop(); status.textContent = 'Prévia interrompida enquanto o aplicativo está em segundo plano.'; } });
    window.addEventListener('pagehide', () => { if (playing || starting) stop(); });
    const zodiacWindow = document.getElementById('app-zodiac');
    if (zodiacWindow) new MutationObserver(() => {
        if ((!zodiacWindow.classList.contains('active') || zodiacWindow.classList.contains('closing')) && (playing || starting)) {
            stop(); status.textContent = 'Prévia interrompida ao sair do Zodíaco.';
        }
    }).observe(zodiacWindow, {attributes:true, attributeFilter:['class']});
    renderButtons();
    updateShop();
    renderCart();
})();
