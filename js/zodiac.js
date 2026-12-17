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
        const extension = sign.id === 'aquario' || sign.id === 'peixes' ? 'svg' : 'jpg';
        const wallpaper = new URL(`assets/zodiaco/${sign.id}.${extension}`, document.baseURI).href;
        root.style.setProperty('--zodiac-wallpaper', `url("${wallpaper}")`);
        const detail = new URL(`assets/zodiaco/detalhes/${sign.id}.svg`, document.baseURI).href;
        root.style.setProperty('--zodiac-detail', `url("${detail}")`);
        status.textContent = `Prévia de ${sign.name} ativa neste aparelho. A trilha é opcional.`;
        play.disabled = false;
        renderButtons();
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
        audio.src = `assets/zodiaco/${sign.id}.wav`;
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
        renderButtons();
    });
    audio.addEventListener('error', () => { if (selected) status.textContent = 'Não foi possível carregar a trilha. Verifique sua conexão.'; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { stop(); status.textContent = 'Trilha pausada enquanto o aplicativo está em segundo plano.'; } });
    renderButtons();
})();
