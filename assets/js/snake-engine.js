(function (root) {
    'use strict';

    const directions = {
        up: { x: 0, y: -1 },
        down: { x: 0, y: 1 },
        left: { x: -1, y: 0 },
        right: { x: 1, y: 0 },
    };
    const key = (point) => point.y + ':' + point.x;
    const equal = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y;
    const advance = (point, step) => ({ x: point.x + step.x, y: point.y + step.y });
    const inside = (state, point) => point.x >= 0 && point.y >= 0 &&
        point.x < state.cols && point.y < state.rows;

    function freeCell(state) {
        const occupied = new Set([...state.snake, ...state.walls, state.apple, state.orb].filter(Boolean).map(key));
        const free = [];
        for (let y = 0; y < state.rows; y++) {
            for (let x = 0; x < state.cols; x++) {
                const point = { x, y };
                if (!occupied.has(key(point))) free.push(point);
            }
        }
        return free[Math.floor(state.random() * free.length)] ?? null;
    }

    function addWalls(state) {
        state.walls = [];
        if (state.level === 1 && state.mode === 'classic') return;

        const safe = new Set([...state.snake, state.apple, state.orb].filter(Boolean).map(key));
        for (let i = 1; i <= 4; i++) {
            const head = state.snake[0];
            for (const direction of Object.values(directions)) {
                safe.add(key({ x: head.x + direction.x * i, y: head.y + direction.y * i }));
            }
        }
        const walls = new Map();
        const lines = state.level === 1 ? 2 : Math.min(state.level * 3, 25);
        for (let i = 0; i < lines; i++) {
            for (const direction of [directions.right, directions.down]) {
                const size = 2 + Math.floor(state.random() * 4);
                let point = {
                    x: Math.floor(state.random() * (state.cols - direction.x * size + direction.x)),
                    y: Math.floor(state.random() * (state.rows - direction.y * size + direction.y)),
                };
                for (let j = 0; j < size; j++) {
                    if (!safe.has(key(point))) walls.set(key(point), point);
                    point = advance(point, direction);
                }
            }
        }
        state.walls = [...walls.values()];
    }

    function create(mode = 'lunar', random = Math.random) {
        const [cols, rows] = mode === 'classic' ? [86, 48] : [60, 36];
        const x = Math.floor(cols / 2);
        const y = Math.floor(rows / 2) - 2;
        const state = {
            mode, cols, rows, random, snake: Array.from({ length: 5 }, (_, i) => ({ x, y: y - i })),
            direction: 'down', pending: null, walls: [], apple: null, orb: null, projectile: null,
            charges: 0, shield: false, level: 1, apples: 0, tick: 0, ended: false, won: false,
        };
        if (mode === 'lunar') state.orb = { x, y: y + 3 };
        addWalls(state);
        state.apple = freeCell(state);
        return state;
    }

    function steer(state, direction) {
        const proposed = directions[direction];
        const current = directions[state.direction];
        if (!proposed || state.pending || state.ended ||
            (proposed.x + current.x === 0 && proposed.y + current.y === 0) ||
            direction === state.direction) return false;
        state.pending = direction;
        return true;
    }

    function cast(state, power) {
        if (state.mode !== 'lunar' || state.ended || state.charges < 1) return null;
        if (power === 'shield' && !state.shield) {
            state.shield = true;
        } else if (power === 'shot' && !state.projectile) {
            state.projectile = { point: state.snake[0], direction: state.pending ?? state.direction };
        } else {
            return null;
        }
        state.charges--;
        return power;
    }

    function stepProjectile(state, events) {
        if (!state.projectile) return;
        const shot = state.projectile;
        for (let i = 0; i < 2; i++) {
            shot.point = advance(shot.point, directions[shot.direction]);
            if (!inside(state, shot.point)) {
                state.projectile = null;
                return;
            }
            const wall = state.walls.findIndex((point) => equal(point, shot.point));
            if (wall !== -1) {
                state.walls.splice(wall, 1);
                events.push('wall-broken');
                state.projectile = null;
                return;
            }
        }
    }

    function step(state) {
        if (state.ended) return [];
        const events = [];
        state.tick++;
        stepProjectile(state, events);
        state.direction = state.pending ?? state.direction;
        state.pending = null;
        const next = advance(state.snake[0], directions[state.direction]);
        const eats = equal(next, state.apple);
        const wall = state.walls.findIndex((point) => equal(point, next));
        const hitsBody = state.snake.some((point, index) =>
            (eats || index < state.snake.length - 1) && equal(point, next));
        const hitsEdge = !inside(state, next);
        if (hitsEdge || hitsBody || wall !== -1) {
            if (!state.shield) {
                state.ended = true;
                return [...events, 'ended'];
            }
            state.shield = false;
            events.push('shield-used');
            if (hitsEdge || hitsBody) return events;
            state.walls.splice(wall, 1);
        }

        state.snake.unshift(next);
        if (!eats) state.snake.pop();
        if (equal(next, state.orb)) {
            state.orb = null;
            state.charges = Math.min(state.charges + 2, 4);
            events.push('orb');
        }
        if (eats) {
            state.apples++;
            state.apple = null;
            if (state.apples === 10 + (state.level - 1) * 20) {
                state.level++;
                addWalls(state);
                events.push('level');
            }
            state.apple = freeCell(state);
            if (!state.apple) {
                state.ended = state.won = true;
                events.push('won');
            }
            events.push('apple');
        }
        if (state.mode === 'lunar' && !state.orb && state.charges <= 2 && !state.ended && state.tick % 24 === 0) {
            state.orb = freeCell(state);
        }
        return events;
    }

    const api = { directions, create, steer, cast, step };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SnakeEngine = api;
}(globalThis));
