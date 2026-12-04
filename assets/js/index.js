(function () {
    'use strict';

    const homeLink = document.querySelector('[data-site-link]');
    if (homeLink && window !== window.top) homeLink.hidden = true;

    const arena = document.getElementById('stage');
    if (!arena) return;
    const $ = (id) => document.getElementById(id);
    const ctx = arena.getContext('2d');
    const engine = window.SnakeEngine;
    const keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        w: 'up', s: 'down', a: 'left', d: 'right' };
    const cell = 20;
    const records = { lunar: 'snakeLunarScores', classic: 'highScores' };
    const legacyBest = { lunar: 'snakeLunarBest', classic: 'recordSalvo' };
    const sessionRecords = new Map();
    let state = engine.create();
    let phase = 'ready';
    let timer;
    let swipeOrigin;
    let poseUntil = 0;
    let soundEnabled = false;

    function read(name) {
        try { return JSON.parse(localStorage.getItem(name)); }
        catch { return null; }
    }

    function write(name, value) {
        try { localStorage.setItem(name, JSON.stringify(value)); }
        catch { /* A partida continua quando o navegador bloqueia a gravação. */ }
    }

    function entries(mode) {
        const primary = read(records[mode]);
        const previous = mode === 'classic' && (!Array.isArray(primary) || !primary.length)
            ? read('recordes') : primary;
        return sessionRecords.get(mode) ?? (Array.isArray(previous)
            ? previous.filter((item) => item && Number.isFinite(Number(item.pontuacao)) && Number(item.pontuacao) > 0)
            : []);
    }

    function best() {
        return Math.max(0, Number(read(legacyBest[state.mode])) || 0,
            ...entries(state.mode).map((item) => Number(item.pontuacao)));
    }

    function save() {
        if (state.apples === 0) return;
        const score = state.apples * 100;
        const placed = [...entries(state.mode), { nome: 'Jogador', pontuacao: score, nivel: state.level }]
            .sort((a, b) => b.pontuacao - a.pontuacao).slice(0, 15);
        sessionRecords.set(state.mode, placed);
        write(records[state.mode], placed);
        write(legacyBest[state.mode], Math.max(score, best()));
    }

    function configureBoard() {
        arena.width = state.cols * cell;
        arena.height = state.rows * cell;
        arena.style.aspectRatio = state.cols + '/' + state.rows;
        ctx.imageSmoothingEnabled = false;
    }

    function drawGrid() {
        ctx.fillStyle = state.mode === 'classic' ? '#101416' : '#15101c';
        ctx.fillRect(0, 0, arena.width, arena.height);
        ctx.strokeStyle = state.mode === 'classic' ? '#1b2424' : '#261f2f';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = cell; x < arena.width; x += cell) {
            ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, arena.height);
        }
        for (let y = cell; y < arena.height; y += cell) {
            ctx.moveTo(0, y + .5); ctx.lineTo(arena.width, y + .5);
        }
        ctx.stroke();
    }

    function square(point, color, inset) {
        ctx.fillStyle = color;
        ctx.fillRect(point.x * cell + inset, point.y * cell + inset, cell - inset * 2, cell - inset * 2);
    }

    function circle(point, radius, color, glow = 0) {
        ctx.save();
        ctx.shadowBlur = glow;
        ctx.shadowColor = color;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(point.x * cell + cell / 2, point.y * cell + cell / 2, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function draw() {
        drawGrid();
        for (const point of state.walls) {
            square(point, state.mode === 'classic' ? '#466697' : '#4f3a62', 2);
            ctx.fillStyle = state.mode === 'classic' ? '#86a3cc' : '#866aa0';
            ctx.fillRect(point.x * cell + 4, point.y * cell + 4, cell - 8, 2);
        }
        if (state.apple) {
            circle(state.apple, 7, '#f35378', 8);
            ctx.fillStyle = '#b8ea95';
            ctx.fillRect(state.apple.x * cell + 10, state.apple.y * cell + 1, 4, 3);
        }
        if (state.orb) {
            circle(state.orb, 8, '#af70ef', 17);
            circle(state.orb, 4, '#fae8ff');
        }
        if (state.projectile) circle(state.projectile.point, 6, '#f7d5ff', 18);
        state.snake.slice().reverse().forEach((point, index) =>
            square(point, index === state.snake.length - 1 ? '#d7ffa4' :
                index % 2 ? '#77c37f' : '#65a96f', 2));
        const head = state.snake[0];
        const direction = engine.directions[state.direction];
        ctx.fillStyle = '#304335';
        for (const side of [-1, 1]) {
            ctx.fillRect(head.x * cell + 9 + direction.x * 4 + direction.y * 4 * side,
                head.y * cell + 9 + direction.y * 4 + direction.x * 4 * side, 2, 2);
        }
        if (state.shield) {
            ctx.strokeStyle = '#ebc6ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(head.x * cell + cell / 2, head.y * cell + cell / 2, 11, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    function playSound(effect) {
        if (!soundEnabled) return;
        const audio = $('audio-' + effect);
        audio.volume = .34;
        audio.currentTime = 0;
        audio.play().catch(() => {});
    }

    function showStatus(message) {
        $('status').textContent = message;
    }

    function update() {
        $('score').textContent = String(state.apples * 100);
        $('level').textContent = String(state.level);
        $('best').textContent = String(best());
        $('charges').textContent = state.charges + (state.charges === 1 ? ' carga' : ' cargas');
        $('shield-state').textContent = state.mode === 'classic' ? 'O modo clássico usa as regras sem poderes.' :
            state.shield ? 'Escudo ativo. Protege contra a próxima colisão.' :
                'Colete o Orbe Lunar para ganhar 2 cargas.';
        $('shot').disabled = phase !== 'running' || state.mode !== 'lunar' || state.charges === 0 || !!state.projectile;
        $('shield').disabled = phase !== 'running' || state.mode !== 'lunar' || state.charges === 0 || state.shield;
        $('pause').disabled = phase !== 'running' && phase !== 'paused';
        $('pause').textContent = phase === 'paused' ? 'Retomar' : 'Pausar';
        const pose = state.shield ? 'shield' : performance.now() < poseUntil ? 'shot' : '';
        $('portrait').dataset.pose = pose;
        draw();
    }

    function showScreen(title, detail, primary, secondary) {
        $('screen').hidden = false;
        $('screen-title').textContent = title;
        $('screen-detail').textContent = detail;
        $('start').textContent = primary;
        $('classic').textContent = secondary ?? 'Outro modo';
        $('classic').hidden = !secondary;
    }

    function run(mode) {
        clearTimeout(timer);
        phase = 'running';
        state = engine.create(mode);
        poseUntil = 0;
        configureBoard();
        $('screen').hidden = true;
        showStatus(mode === 'lunar' ? 'O primeiro orbe está logo à frente.' : 'Partida clássica iniciada.');
        update();
        schedule();
    }

    function schedule() {
        if (phase !== 'running') return;
        const interval = Math.max(50, 185 - (state.level > 1 ? state.level * 10 : 0));
        timer = setTimeout(tick, interval);
    }

    function tick() {
        const events = engine.step(state);
        if (events.includes('wall-broken')) showStatus('Disparo lunar abriu caminho.');
        if (events.includes('orb')) showStatus('Orbe coletado. Use Q para disparar ou E para defender.');
        if (events.includes('shield-used')) showStatus('O escudo absorveu a colisão. Vire se o caminho estiver bloqueado.');
        if (events.includes('level')) {
            showStatus('Fase ' + state.level + '. Novas paredes surgiram.');
            playSound('level');
        } else if (events.includes('apple')) {
            playSound('apple');
        }
        if (state.ended) {
            phase = 'ended';
            if (!state.won) playSound('ended');
            save();
            showStatus(state.won ? 'Tabuleiro completo!' : 'Partida encerrada.');
            showScreen(state.won ? 'Tabuleiro completo!' : 'Fim de jogo', 'Pontuação final: ' +
                state.apples * 100 + ' · Fase ' + state.level,
                state.mode === 'lunar' ? 'Jogar Lunar de novo' : 'Jogar Clássico de novo',
                state.mode === 'lunar' ? 'Jogar Clássico' : 'Jogar Lunar');
            $('start').focus();
        }
        update();
        schedule();
    }

    function pause() {
        if (phase === 'running') {
            clearTimeout(timer);
            phase = 'paused';
            showStatus('Partida pausada.');
            showScreen('Partida pausada', 'Retome de onde parou.', 'Retomar');
            $('start').focus();
        } else if (phase === 'paused') {
            phase = 'running';
            $('screen').hidden = true;
            showStatus('Partida retomada.');
            schedule();
        }
        update();
    }

    function activate(power) {
        if (phase !== 'running') return;
        if (engine.cast(state, power)) {
            if (power === 'shot') poseUntil = performance.now() + 420;
            showStatus(power === 'shot' ? 'Disparo lançado na direção da cabeça.' : 'Guarda de Obsidiana ativada.');
            update();
        }
    }

    $('start').addEventListener('click', () => phase === 'paused' ? pause() : run(state.mode));
    $('classic').addEventListener('click', () => run(state.mode === 'lunar' ? 'classic' : 'lunar'));
    $('shot').addEventListener('click', () => activate('shot'));
    $('shield').addEventListener('click', () => activate('shield'));
    $('pause').addEventListener('click', pause);
    $('sound').addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        $('sound').setAttribute('aria-pressed', soundEnabled);
        $('sound').textContent = soundEnabled ? 'Som ligado' : 'Som desligado';
        if (soundEnabled) playSound('apple');
    });
    for (const button of document.querySelectorAll('[data-direction]')) {
        button.addEventListener('click', () => {
            if (phase === 'running') engine.steer(state, button.dataset.direction);
        });
    }
    document.addEventListener('keydown', (event) => {
        if ($('records').open || event.ctrlKey || event.metaKey || event.altKey) return;
        const command = keys[event.key] ?? keys[event.key.toLowerCase()];
        if (command && phase === 'running') {
            event.preventDefault();
            engine.steer(state, command);
        } else if (!event.repeat && (event.key === ' ' || event.key === 'Escape') &&
            (phase === 'running' || phase === 'paused') &&
            (event.key === 'Escape' || event.target?.tagName !== 'BUTTON')) {
            event.preventDefault();
            pause();
        } else if (!event.repeat && ['q', 'e'].includes(event.key.toLowerCase())) {
            activate(event.key.toLowerCase() === 'q' ? 'shot' : 'shield');
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && phase === 'running') pause();
    });
    arena.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse') {
            swipeOrigin = { x: event.clientX, y: event.clientY, id: event.pointerId };
            arena.setPointerCapture(event.pointerId);
        }
    });
    arena.addEventListener('pointerup', (event) => {
        if (swipeOrigin?.id !== event.pointerId) return;
        const x = event.clientX - swipeOrigin.x;
        const y = event.clientY - swipeOrigin.y;
        swipeOrigin = null;
        if (phase !== 'running' || Math.max(Math.abs(x), Math.abs(y)) < 14) return;
        engine.steer(state, Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up');
    });
    arena.addEventListener('pointercancel', () => { swipeOrigin = null; });
    $('records-button').addEventListener('click', () => {
        if (phase === 'running') pause();
        for (const mode of ['lunar', 'classic']) {
            const list = $(mode + '-list');
            list.replaceChildren();
            const scores = entries(mode);
            if (!scores.length) {
                const line = document.createElement('li');
                line.textContent = mode === 'classic' && Number(read('recordSalvo')) > 0
                    ? 'Recorde anterior: ' + Number(read('recordSalvo')) + ' pontos.' : 'Nenhum recorde ainda.';
                list.append(line);
            }
            for (const score of scores) {
                const line = document.createElement('li');
                const label = typeof score.nome === 'string' ? score.nome : 'Jogador';
                line.textContent = label + ' · ' + score.pontuacao + ' pontos';
                if (Number(score.nivel) > 0) line.textContent += ' · fase ' + score.nivel;
                list.append(line);
            }
        }
        $('records').showModal();
    });
    $('close-records').addEventListener('click', () => $('records').close());
    if (new URLSearchParams(location.search).get('recordes') === '1') $('records-button').click();
    configureBoard();
    update();
}());
