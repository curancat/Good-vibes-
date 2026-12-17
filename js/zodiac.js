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
    audio.loop = true;
    audio.volume = 0.25;
    let selected = null;
    let playing = false;
    let request = 0;

    function stop() {
        request++;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        playing = false;
        play.textContent = '▶ Ouvir trilha';
    }
    function renderButtons() {
        grid.innerHTML = signs.map(sign => `<button type="button" class="zodiac-sign" data-zodiac-id="${sign.id}" aria-pressed="${selected?.id === sign.id}" style="--sign-color:${sign.color}"><span class="zodiac-glyph" aria-hidden="true">${sign.glyph}</span><span>${sign.name}</span><small>Experimentar</small></button>`).join('');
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
        renderButtons();
    }
    // Carrinho ilustrativo local: nenhuma compra, pedido ou posse é criada.
    const product = document.getElementById('zodiac-product');
    const shopSigns = document.getElementById('zodiac-shop-signs');
    const shopSummary = document.getElementById('zodiac-shop-summary');
    const shopCredits = document.getElementById('zodiac-shop-credits');
    if (product && shopSigns && shopSummary && shopCredits) {
        shopSigns.innerHTML = signs.map(sign => `<label><input type="checkbox" value="${sign.id}"> ${sign.glyph} ${sign.name}</label>`).join('');
        const updateShop = () => {
            const chosen = [...shopSigns.querySelectorAll('input:checked')].map(input => signs.find(sign => sign.id === input.value)).filter(Boolean);
            const bundle = product.value === 'pacote';
            const valid = bundle ? chosen.length >= 3 && chosen.length <= 7 : chosen.length === 1;
            const price = bundle ? 'R$ 10' : product.value === 'tema_trilha' ? 'R$ 4' : 'R$ 3';
            shopSummary.textContent = valid ? `Simulação: ${price} · ${chosen.map(sign => sign.name).join(', ')}. Não disponível para compra.` : bundle ? `Selecione de 3 a 7 signos (${chosen.length} selecionados).` : `Selecione 1 signo (${chosen.length} selecionados).`;
            shopCredits.textContent = product.value !== 'tema' && chosen.length ? `Músicas de HoliznaCC0: ${chosen.map(sign => `${sign.name}: ${tracks[sign.id]}`).join(' · ')}. Áudios recodificados.` : '';
        };
        product.addEventListener('change', updateShop);
        shopSigns.addEventListener('change', updateShop);
        updateShop();
    }
    grid.addEventListener('click', event => {
        const button = event.target.closest('[data-zodiac-id]');
        const sign = signs.find(item => item.id === button?.dataset.zodiacId);
        if (sign) select(sign);
    });
    play.addEventListener('click', async () => {
        if (!selected) return;
        if (playing) { stop(); status.textContent = `Trilha de ${selected.name} pausada.`; return; }
        const sign = selected;
        const currentRequest = ++request;
        audio.src = `assets/zodiaco/${sign.id}.mp3?v=12.3.2`;
        try {
            await audio.play();
            if (currentRequest !== request) return;
            playing = true;
            play.textContent = '⏸ Parar trilha';
            status.textContent = `Ouvindo a demonstração de ${sign.name}.`;
        } catch {
            if (currentRequest === request) status.textContent = 'Não foi possível tocar a trilha. Verifique sua conexão e tente novamente.';
        }
    });
    reset.addEventListener('click', () => {
        stop(); selected = null;
        delete root.dataset.zodiac;
        ['--zodiac-accent', '--zodiac-dark', '--zodiac-font', '--zodiac-glyph', '--zodiac-wallpaper', '--zodiac-detail'].forEach(key => root.style.removeProperty(key));
        play.disabled = true;
        status.textContent = 'Prévia encerrada. Escolha um signo para experimentar.';
        if (credit) credit.textContent = 'Trilhas de HoliznaCC0; selecione um signo para ver a faixa.';
        renderButtons();
    });
    audio.addEventListener('error', () => { if (selected) status.textContent = 'Não foi possível carregar a trilha. Verifique sua conexão.'; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { stop(); status.textContent = 'Trilha pausada enquanto o aplicativo está em segundo plano.'; } });
    renderButtons();
})();
