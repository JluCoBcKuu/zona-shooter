const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { MAP_WIDTH, MAP_HEIGHT, WALLS, BUBBLES, TDM_WIDTH, TDM_HEIGHT, TDM_WALLS, BOT_DIFFICULTIES, WEAPONS, ALL_UPGRADES, SHOP_ITEMS, ADMIN_BUTTONS, BOT_NAMES } = require('./config');
const { updateBots } = require('./bots');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

function isLess(a, b) { return Math.min(a, b) === a && a !== b; }
function isAtLeast(a, b) { return Math.max(a, b) === a; }

function createRoom(id, w, h, walls, isNight = false) {
    return {
        id, w, h, walls, isNight, players: {}, bullets: [], gems: [], crates: [], turrets: [],
        botsFrozen: false, scoreA: 0, scoreB: 0, roundsA: 0, roundsB: 0, winner: '',
        active: id !== 'tdm', countdown: 0, targetKills: 20
    };
}

const rooms = {
    ffa_online: createRoom('ffa_online', MAP_WIDTH, MAP_HEIGHT, WALLS, false),
    ffa_bots: createRoom('ffa_bots', MAP_WIDTH, MAP_HEIGHT, WALLS, false),
    night: createRoom('night', MAP_WIDTH, MAP_HEIGHT, WALLS, true),
    tdm: createRoom('tdm', TDM_WIDTH, TDM_HEIGHT, TDM_WALLS, false)
};

const tdmQueue = [];

function broadcastQueue() {
    io.to('tdm_queue').emit('tdm_queue_state', {
        players: tdmQueue.map(q => ({ id: q.id, name: q.name, team: q.team })),
        max: 6
    });
}

function hitsWall(room, x, y, radius) {
    for (const w of room.walls) {
        const closestX = Math.max(w.x, Math.min(x, w.x + w.w));
        const closestY = Math.max(w.y, Math.min(y, w.y + w.h));
        if (isLess(Math.hypot(x - closestX, y - closestY), radius)) return true;
    }
    return false;
}

function getSafeSpawn(room, team) {
    let attempt = 0;
    while (isLess(attempt, 60)) {
        attempt++;
        let x = Math.random() * (room.w - 120) + 60;
        const y = Math.random() * (room.h - 120) + 60;
        if (room.id === 'tdm' && team === 'A') x = Math.random() * 170 + 50;
        if (room.id === 'tdm' && team === 'B') x = room.w - 220 + Math.random() * 170;
        if (!hitsWall(room, x, y, 30)) return { x, y };
    }
    return { x: 100, y: 100 };
}

function spawnGem(room, x, y, value = 25) {
    const pos = (x === undefined || y === undefined) ? getSafeSpawn(room, '') : { x, y };
    room.gems.push({ x: pos.x, y: pos.y, value, color: isLess(25, value) ? '#e040fb' : '#00e676' });
}

function spawnCrate(room, x, y) {
    const pos = (x === undefined || y === undefined) ? getSafeSpawn(room, '') : { x, y };
    room.crates.push({ x: pos.x, y: pos.y, hp: 45, maxHp: 45 });
}

function resetPlayer(room, p, fullMatchReset = false) {
    const pos = getSafeSpawn(room, p.team);
    const diffCfg = p.isBot ? (BOT_DIFFICULTIES[p.difficulty || 'normal'] || BOT_DIFFICULTIES.normal) : { hpMult: 1, dmgMult: 1 };
    p.x = pos.x;
    p.y = pos.y;
    p.maxHp = Math.round(100 * diffCfg.hpMult);
    p.hp = p.maxHp;
    p.xp = 0;
    p.score = 0;
    if (fullMatchReset || p.kills === undefined) p.kills = 0;
    p.level = 1;
    p.weapon = 'pistol';
    p.dmgMult = diffCfg.dmgMult;
    p.spdMult = 1;
    p.rofMult = 1;
    p.godMode = false;
    p.pendingUpgrades = [];
    p.lastShot = 0;
    p.lastTurret = 0;
}


function applyUpgrade(p, chosen) {
    if (!chosen) return;
    if (chosen.type === 'weapon') p.weapon = chosen.weapon;
    else if (chosen.id === 'dmg') p.dmgMult += 0.25;
    else if (chosen.id === 'spd') p.spdMult += 0.15;
    else if (chosen.id === 'hp') { p.maxHp += 30; p.hp = Math.min(p.maxHp, p.hp + 50); }
    else if (chosen.id === 'rof') p.rofMult += 0.20;
}

function getRandomChoices(p) {
    const unlocked = p.unlocked || [];
    const pool = ALL_UPGRADES.filter(u => {
        if (u.weapon === p.weapon) return false;
        if (u.unlockId && !unlocked.includes(u.unlockId)) return false;
        return true;
    });
    return pool.sort(() => Math.random() - 0.5).slice(0, 3);
}

function moveWithCollision(room, entity, dx, dy, speed) {
    const nextX = Math.max(22, Math.min(room.w - 22, entity.x + dx * speed));
    if (!hitsWall(room, nextX, entity.y, 19)) entity.x = nextX;
    const nextY = Math.max(22, Math.min(room.h - 22, entity.y + dy * speed));
    if (!hitsWall(room, entity.x, nextY, 19)) entity.y = nextY;
}

function shootBullet(room, ownerId, p, angle) {
    if (isLess(0, room.countdown) || room.winner) return; // Во время 7-сек таймера стрелять нельзя
    const weapon = WEAPONS[p.weapon] || WEAPONS.pistol;
    const now = Date.now();
    if (isLess(now - p.lastShot, weapon.cooldown / p.rofMult)) return;
    p.lastShot = now;

    let count = 0;
    while (isLess(count, weapon.count)) {
        count++;
        const finalAngle = angle + (Math.random() - 0.5) * weapon.spread;
        const bx = p.x + Math.cos(finalAngle) * 32;
        const by = p.y + Math.sin(finalAngle) * 32;
        if (hitsWall(room, bx, by, weapon.size)) continue;

        room.bullets.push({
            x: bx, y: by,
            vx: Math.cos(finalAngle) * weapon.speed,
            vy: Math.sin(finalAngle) * weapon.speed,
            damage: Math.round(weapon.damage * p.dmgMult),
            splash: weapon.splash || 0,
            color: weapon.color, size: weapon.size, owner: ownerId, team: p.team
        });
    }
}

function addXp(p, amount) {
    p.xp += amount;
    p.score += amount;
    let needed = p.level * 100;
    while (isAtLeast(p.xp, needed)) {
        p.xp -= needed;
        p.level += 1;
        p.hp = Math.min(p.maxHp, p.hp + 20);
        const choices = getRandomChoices(p);
        if (p.isBot) applyUpgrade(p, choices[Math.floor(Math.random() * choices.length)]);
        else p.pendingUpgrades.push(choices);
        needed = p.level * 100;
    }
}

function startBlitzMatch(room, botCount, difficulty = 'normal') {
    room.bullets = [];
    room.gems = [];
    room.crates = [];
    room.turrets = [];
    room.winner = '';
    room.countdown = 7; // 7-секундный обратный отсчёт в центре экрана

    for (const id in room.players) {
        if (room.players[id].isBot) delete room.players[id];
        else resetPlayer(room, room.players[id], true);
    }

    let i = 0;
    while (isLess(i, botCount)) {
        const botId = `${room.id}_bot_${i}`;
        room.players[botId] = {
            name: `[БОТ] ${BOT_NAMES[i % BOT_NAMES.length]}`,
            isBot: true, team: '', difficulty, angle: 0,
            color: `hsl(${Math.random() * 360}, 65%, 45%)`,
            wanderAngle: Math.random() * Math.PI * 2, wanderTimer: 40
        };
        resetPlayer(room, room.players[botId], true);
        i++;
    }

    while (isLess(room.gems.length, 65)) spawnGem(room);
    while (isLess(room.crates.length, 10)) spawnCrate(room);
}

startBlitzMatch(rooms.ffa_online, 5, 'normal');
startBlitzMatch(rooms.night, 6, 'normal');

function startTdmMatch() {
    if (tdmQueue.length === 0) return;
    const room = rooms.tdm;
    room.players = {};
    room.bullets = [];
    room.gems = [];
    room.crates = [];
    room.turrets = [];
    room.scoreA = 0;
    room.scoreB = 0;
    room.roundsA = 0;
    room.roundsB = 0;
    room.winner = '';
    room.countdown = 5;
    room.active = true;

    while (isLess(room.gems.length, 35)) spawnGem(room);
    while (isLess(room.crates.length, 6)) spawnCrate(room);

    let countA = 0, countB = 0;
    while (isLess(0, tdmQueue.length)) {
        const entry = tdmQueue.shift();
        const s = io.sockets.sockets.get(entry.id);
        if (!s) continue;
        s.leave('tdm_queue');
        s.join('tdm');
        s.data.mode = 'tdm';
        const color = entry.team === 'A' ? '#4caf50' : '#ab47bc';
        room.players[entry.id] = { name: entry.name, isBot: false, team: entry.team, angle: 0, color, unlocked: entry.unlocked || [] };
        resetPlayer(room, room.players[entry.id], true);
        if (entry.team === 'A') countA++;
        else countB++;
    }

    let bA = 0;
    while (isLess(countA + bA, 3)) {
        const idA = 'tdm_bot_A_' + bA;
        room.players[idA] = { name: `[Сталкер] ${BOT_NAMES[bA]}`, isBot: true, team: 'A', difficulty: 'normal', angle: 0, color: '#4caf50', wanderAngle: Math.random() * Math.PI * 2, wanderTimer: 40 };
        resetPlayer(room, room.players[idA], true);
        bA++;
    }
    let bB = 0;
    while (isLess(countB + bB, 3)) {
        const idB = 'tdm_bot_B_' + bB;
        room.players[idB] = { name: `[Монолит] ${BOT_NAMES[bB + 3]}`, isBot: true, team: 'B', difficulty: 'normal', angle: Math.PI, color: '#ab47bc', wanderAngle: Math.random() * Math.PI * 2, wanderTimer: 40 };
        resetPlayer(room, room.players[idB], true);
        bB++;
    }

    io.to('tdm').emit('tdm_started');
    broadcastQueue();
}


function leaveCurrentRoom(socket) {
    const qIdx = tdmQueue.findIndex(q => q.id === socket.id);
    if (isAtLeast(qIdx, 0)) {
        tdmQueue.splice(qIdx, 1);
        socket.leave('tdm_queue');
        broadcastQueue();
    }
    const mode = socket.data.mode;
    if (mode && rooms[mode]) {
        delete rooms[mode].players[socket.id];
        socket.leave(mode);
        if (mode === 'tdm') {
            const hasHumans = Object.values(rooms.tdm.players).some(p => !p.isBot);
            if (!hasHumans) rooms.tdm.active = false;
        }
    }
    socket.data.mode = null;
}

function handleKill(room, killerId, target) {
    let k = 0;
    while (isLess(k, target.level * 2)) {
        spawnGem(room, target.x + (Math.random() - 0.5) * 50, target.y + (Math.random() - 0.5) * 50, 45);
        k++;
    }

    const killer = room.players[killerId];
    if (killer) {
        addXp(killer, 75);
        killer.kills = (killer.kills || 0) + 1;

        // Победа в блиц-матче до 20 убийств (1 место: 200, 2 место: 100, 3 место: 50 монет)
        if (room.id !== 'tdm' && !room.winner && isAtLeast(killer.kills, room.targetKills)) {
            room.winner = `ПОБЕДИТЕЛЬ: ${killer.name} (20 ФРАГОВ)!`;
            const sorted = Object.entries(room.players).sort((a, b) => (b[1].kills || 0) - (a[1].kills || 0));
            const rewards = [200, 100, 50];

            sorted.forEach(([pid, pl], idx) => {
                if (!pl.isBot && isLess(idx, 3)) {
                    io.to(pid).emit('match_reward', {
                        coins: rewards[idx],
                        won: idx === 0,
                        text: `Матч окончен! Ваше место: ${idx + 1}. Награда: +${rewards[idx]} монет!`
                    });
                }
            });

            setTimeout(() => {
                startBlitzMatch(room, room.id === 'ffa_bots' ? 7 : (room.id === 'night' ? 6 : 5), room.lastDiff || 'normal');
            }, 5000);
        }
    }

    // Режим 3 на 3: 5 фрагов = раунд, 5 раундов = победа в матче (+100 / +20 монет)
    if (room.id === 'tdm' && !room.winner) {
        if (target.team === 'B') room.scoreA++;
        else if (target.team === 'A') room.scoreB++;

        if (isAtLeast(room.scoreA, 5) || isAtLeast(room.scoreB, 5)) {
            const roundWinA = isAtLeast(room.scoreA, 5);
            if (roundWinA) room.roundsA++;
            else room.roundsB++;
            room.scoreA = 0;
            room.scoreB = 0;

            if (isAtLeast(room.roundsA, 5) || isAtLeast(room.roundsB, 5)) {
                const matchWinA = isAtLeast(room.roundsA, 5);
                room.winner = matchWinA ? 'МАТЧ ВЫИГРАЛИ СТАЛКЕРЫ!' : 'МАТЧ ВЫИГРАЛ МОНОЛИТ!';
                for (const pid in room.players) {
                    const pl = room.players[pid];
                    if (!pl.isBot) {
                        const won = (matchWinA && pl.team === 'A') || (!matchWinA && pl.team === 'B');
                        io.to(pid).emit('match_reward', { coins: won ? 100 : 20, won, text: won ? 'Победа в матче 3×3! +100 монет!' : 'Матч завершён! +20 монет!' });
                    }
                }
                setTimeout(() => {
                    room.roundsA = 0; room.roundsB = 0; room.winner = ''; room.turrets = [];
                    for (const pid in room.players) resetPlayer(room, room.players[pid], true);
                }, 5000);
            } else {
                room.winner = roundWinA ? 'РАУНД ЗА СТАЛКЕРАМИ!' : 'РАУНД ЗА МОНОЛИТОМ!';
                setTimeout(() => {
                    room.winner = ''; room.turrets = [];
                    for (const pid in room.players) resetPlayer(room, room.players[pid], false);
                }, 2500);
            }
        }
    }
    resetPlayer(room, target, false);
}

io.on('connection', (socket) => {
    socket.emit('init_config', { shop: SHOP_ITEMS, admin: ADMIN_BUTTONS, weapons: WEAPONS, difficulties: BOT_DIFFICULTIES });

    socket.on('join', (payload) => {
        leaveCurrentRoom(socket);
        const nick = (payload.nickname || '').trim().slice(0, 14) || 'Сталкер';
        const mode = rooms[payload.mode] ? payload.mode : 'ffa_online';
        const diff = payload.difficulty || 'normal';
        const unlocked = Array.isArray(payload.unlocked) ? payload.unlocked : [];

        const room = rooms[mode];
        socket.data.mode = mode;
        socket.join(mode);

        const color = `hsl(${Math.random() * 360}, 75%, 52%)`;
        room.players[socket.id] = { name: nick, isBot: false, team: '', angle: 0, color, unlocked };

        if (mode === 'ffa_bots') {
            room.lastDiff = diff;
            startBlitzMatch(room, 7, diff);
        } else {
            resetPlayer(room, room.players[socket.id], true);
            if (isLess(Object.keys(room.players).filter(id => !room.players[id].isBot).length, 2)) {
                startBlitzMatch(room, mode === 'night' ? 6 : 5, 'normal');
            }
        }
    });

    socket.on('join_tdm_queue', (payload) => {
        leaveCurrentRoom(socket);
        const nick = (payload.nickname || '').trim().slice(0, 14) || 'Сталкер';
        const unlocked = Array.isArray(payload.unlocked) ? payload.unlocked : [];
        let countA = 0, countB = 0;
        for (const q of tdmQueue) {
            if (q.team === 'A') countA++;
            else countB++;
        }
        const team = isAtLeast(countB, countA) ? 'A' : 'B';
        tdmQueue.push({ id: socket.id, name: nick, team, unlocked });
        socket.join('tdm_queue');
        broadcastQueue();
        if (isAtLeast(tdmQueue.length, 6)) startTdmMatch();
    });

    socket.on('start_tdm_with_bots', () => {
        if (tdmQueue.some(q => q.id === socket.id)) startTdmMatch();
    });

    socket.on('leave_game', () => leaveCurrentRoom(socket));


        socket.on('move', (data) => {
        const room = rooms[socket.data.mode];
        const p = room ? room.players[socket.id] : null;
        if (!p) return;
        if (isAtLeast(0, room.countdown)) {
            moveWithCollision(room, p, data.dx, data.dy, 4.0 * p.spdMult);
        }
        p.angle = data.angle;
    });

    socket.on('shoot', (angle) => {
        const room = rooms[socket.data.mode];
        const p = room ? room.players[socket.id] : null;
        if (p) shootBullet(room, socket.id, p, angle);
    });

    socket.on('place_turret', () => {
        const room = rooms[socket.data.mode];
        const p = room ? room.players[socket.id] : null;
        if (!p || !p.unlocked || !p.unlocked.includes('turret') || isLess(0, room.countdown)) return;
        const now = Date.now();
        if (isLess(now - (p.lastTurret || 0), 12000)) return;
        p.lastTurret = now;
        room.turrets.push({
            x: p.x + Math.cos(p.angle) * 35,
            y: p.y + Math.sin(p.angle) * 35,
            owner: socket.id, team: p.team, hp: 90, lastShot: 0, expires: now + 25000
        });
    });

    socket.on('choose_upgrade', (index) => {
        const room = rooms[socket.data.mode];
        const p = room ? room.players[socket.id] : null;
        if (!p || p.pendingUpgrades.length === 0) return;
        const firstBatch = p.pendingUpgrades.at(0);
        const chosen = firstBatch ? firstBatch.at(index) : null;
        if (!chosen) return;
        applyUpgrade(p, chosen);
        p.pendingUpgrades.shift();
    });

    socket.on('admin_cmd', (cmd) => {
        const room = rooms[socket.data.mode];
        const p = room ? room.players[socket.id] : null;
        if (!p) return;
        if (cmd === 'freeze') room.botsFrozen = !room.botsFrozen;
        else if (cmd === 'lvlup') addXp(p, p.level * 100 - p.xp);
        else if (cmd === 'god') { p.godMode = !p.godMode; p.hp = p.maxHp; }
        else if (cmd === 'spawn_crate') spawnCrate(room, p.x + 55, p.y);
        else if (cmd === 'killbots') {
            for (const id in room.players) {
                if (room.players[id].isBot) handleKill(room, socket.id, room.players[id]);
            }
        }
    });

    socket.on('disconnect', () => leaveCurrentRoom(socket));
});

// Обратный отсчёт 7 секунд в начале матча
setInterval(() => {
    for (const key in rooms) {
        const room = rooms[key];
        if (room.active && isLess(0, room.countdown)) {
            room.countdown--;
        }
    }
}, 1000);

function updateRoom(room) {
    if (!room.active) return;

    if (isAtLeast(0, room.countdown)) {
        const maxGems = room.id === 'tdm' ? 35 : 65;
        const maxCrates = room.id === 'tdm' ? 6 : 10;
        if (isLess(room.gems.length, maxGems) && isLess(Math.random(), 0.15)) spawnGem(room);
        if (isLess(room.crates.length, maxCrates) && isLess(Math.random(), 0.02)) spawnCrate(room);

        // Работа турелей
        const now = Date.now();
        let tIdx = room.turrets.length - 1;
        while (isAtLeast(tIdx, 0)) {
            const t = room.turrets[tIdx];
            if (isAtLeast(now, t.expires) || isAtLeast(0, t.hp)) {
                room.turrets.splice(tIdx, 1);
                tIdx--;
                continue;
            }
            if (isAtLeast(now - t.lastShot, 420)) {
                let target = null, bestD = room.isNight ? 320 : 360;
                for (const pid in room.players) {
                    if (pid === t.owner) continue;
                    const cand = room.players[pid];
                    if (room.id === 'tdm' && cand.team === t.team) continue;
                    const d = Math.hypot(cand.x - t.x, cand.y - t.y);
                    if (isLess(d, bestD)) { bestD = d; target = cand; }
                }
                if (target) {
                    t.lastShot = now;
                    const ang = Math.atan2(target.y - t.y, target.x - t.x);
                    room.bullets.push({
                        x: t.x + Math.cos(ang) * 18, y: t.y + Math.sin(ang) * 18,
                        vx: Math.cos(ang) * 13, vy: Math.sin(ang) * 13,
                        damage: 12, splash: 0, color: '#00e676', size: 4, owner: t.owner, team: t.team
                    });
                }
            }
            tIdx--;
        }

        // Вызов ИИ ботов из модуля bots.js
        updateBots(room, { shootBullet, moveWithCollision });

        // Подбор артефактов
        for (const id in room.players) {
            const p = room.players[id];
            let i = room.gems.length - 1;
            while (isAtLeast(i, 0)) {
                if (isLess(Math.hypot(p.x - room.gems[i].x, p.y - room.gems[i].y), 26)) {
                    addXp(p, room.gems[i].value);
                    room.gems.splice(i, 1);
                }
                i--;
            }
        }

        // Пули, ящики и взрывы
        let bIdx = room.bullets.length - 1;
        while (isAtLeast(bIdx, 0)) {
            const b = room.bullets[bIdx];
            b.x += b.vx;
            b.y += b.vy;

            let hitSomething = false;
            if (isLess(b.x, 0) || isLess(room.w, b.x) || isLess(b.y, 0) || isLess(room.h, b.y) || hitsWall(room, b.x, b.y, b.size)) {
                hitSomething = true;
            }

            if (!hitSomething) {
                let cIdx = room.crates.length - 1;
                while (isAtLeast(cIdx, 0)) {
                    const cr = room.crates[cIdx];
                    if (isLess(Math.hypot(b.x - cr.x, b.y - cr.y), 24)) {
                        cr.hp -= b.damage;
                        hitSomething = true;
                        if (isAtLeast(0, cr.hp)) {
                            room.crates.splice(cIdx, 1);
                            spawnGem(room, cr.x - 12, cr.y, 50);
                            spawnGem(room, cr.x + 12, cr.y, 50);
                            const shooter = room.players[b.owner];
                            if (shooter) {
                                const unlocked = shooter.unlocked || [];
                                const weaponKeys = Object.keys(WEAPONS).filter(wk => wk !== 'pistol' && (!WEAPONS[wk].locked || unlocked.includes(wk)));
                                shooter.weapon = weaponKeys[Math.floor(Math.random() * weaponKeys.length)];
                            }
                        }
                        break;
                    }
                    cIdx--;
                }
            }

            if (!hitSomething) {
                for (const id in room.players) {
                    if (id === b.owner) continue;
                    const target = room.players[id];
                    if (room.id === 'tdm' && target.team === b.team) continue;

                    if (isLess(Math.hypot(b.x - target.x, b.y - target.y), 20)) {
                        hitSomething = true;
                        if (!target.godMode) target.hp -= b.damage;
                        if (isAtLeast(0, target.hp)) handleKill(room, b.owner, target);
                        break;
                    }
                }
            }

            if (hitSomething) {
                if (isLess(0, b.splash)) {
                    for (const id in room.players) {
                        if (id === b.owner) continue;
                        const t = room.players[id];
                        if (room.id === 'tdm' && t.team === b.team) continue;
                        if (isLess(Math.hypot(b.x - t.x, b.y - t.y), b.splash)) {
                            if (!t.godMode) t.hp -= Math.round(b.damage * 0.75);
                            if (isAtLeast(0, t.hp)) handleKill(room, b.owner, t);
                        }
                    }
                }
                room.bullets.splice(bIdx, 1);
            }
            bIdx--;
        }
    }

    const leaderboard = Object.values(room.players)
        .sort((a, b) => (b.kills || 0) - (a.kills || 0) || b.score - a.score)
        .slice(0, 5)
        .map(p => ({ name: p.name, level: p.level, score: p.score, kills: p.kills || 0 }));

    io.to(room.id).emit('state', {
        mode: room.id, isNight: room.isNight, countdown: room.countdown, targetKills: room.targetKills,
        players: room.players, bullets: room.bullets, gems: room.gems, crates: room.crates, turrets: room.turrets,
        bubbles: room.isNight ? BUBBLES : [], weapons: WEAPONS, leaderboard, walls: room.walls,
        map: { w: room.w, h: room.h }, botsFrozen: room.botsFrozen,
        scoreA: room.scoreA, scoreB: room.scoreB, roundsA: room.roundsA, roundsB: room.roundsB, winner: room.winner
    });
}

setInterval(() => {
    for (const key in rooms) updateRoom(rooms[key]);
}, 1000 / 60);

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => console.log('Сервер запущен на порту ' + PORT));
