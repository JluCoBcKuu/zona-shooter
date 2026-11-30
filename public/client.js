const SERVER_URL = window.location.protocol.startsWith('http')
    ? window.location.origin
    : 'https://ваш-будущий-сервер.ru';
const socket = io(SERVER_URL);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const upgradePanel = document.getElementById('upgrade-panel');
const loginScreen = document.getElementById('login-screen');
const lobbyScreen = document.getElementById('lobby-screen');
const shopScreen = document.getElementById('shop-screen');
const settingsScreen = document.getElementById('settings-screen');
const botDiffScreen = document.getElementById('bot-diff-screen');
const lbList = document.getElementById('lb-list');
const leaderboardBox = document.getElementById('leaderboard');
const menuExitBtn = document.getElementById('menu-exit-btn');
const turretBtn = document.getElementById('btn-turret');

function isLessNum(a, b) { return Math.min(a, b) === a && a !== b; }

// Сохранение монет, разблокировок и настройки стрельбы снайперки
let playerCoins = Number(localStorage.getItem('zona_coins') || 0);
let unlockedItems = JSON.parse(localStorage.getItem('zona_unlocked') || '[]');
let sniperReleaseFire = localStorage.getItem('zona_sniper_release') !== 'false';
let serverShopItems = [];

function saveProgress() {
    localStorage.setItem('zona_coins', String(playerCoins));
    localStorage.setItem('zona_unlocked', JSON.stringify(unlockedItems));
    localStorage.setItem('zona_sniper_release', String(sniperReleaseFire));
    document.getElementById('coins-display').textContent = playerCoins;
    document.getElementById('shop-coins').textContent = playerCoins;
    document.getElementById('sniper-mode-label').textContent = sniperReleaseFire
        ? 'Режим: По отпусканию прицела'
        : 'Режим: Обычный (по нажатию)';
}
saveProgress();

let joined = false;
const keys = {};
let mouseDown = false;
let mouseAngle = 0;
let state = { mode: 'ffa_online', isNight: false, countdown: 0, targetKills: 20, players: {}, bullets: [], gems: [], crates: [], turrets: [], bubbles: [], weapons: {}, leaderboard: [], walls: [], map: { w: 2200, h: 2200 }, botsFrozen: false, scoreA: 0, scoreB: 0, roundsA: 0, roundsB: 0, winner: '' };
let lastRenderedUpgradeKey = '';

// Админ-панель
const adminPanel = document.createElement('div');
adminPanel.style.cssText = 'position:absolute; top:44px; left:10px; background:rgba(15,15,25,0.95); border:2px solid #ff1744; border-radius:8px; padding:10px; display:none; flex-direction:column; gap:6px; z-index:50; width:215px; pointer-events:auto;';
document.getElementById('game-container').appendChild(adminPanel);

function toggleAdmin() {
    adminPanel.style.display = adminPanel.style.display === 'none' ? 'flex' : 'none';
}

adminPanel.addEventListener('mousedown', e => e.stopPropagation());
adminPanel.addEventListener('touchstart', e => e.stopPropagation(), { passive: false });
adminPanel.addEventListener('click', e => e.stopPropagation());

socket.on('init_config', cfg => {
    serverShopItems = cfg.shop || [];
    renderShop();

    // Кнопки 4 уровней сложности ботов
    const diffList = document.getElementById('diff-list');
    const diffs = cfg.difficulties || {};
    diffList.innerHTML = Object.entries(diffs).map(([key, d]) => `
        <button type="button" data-diff="${key}" class="mode-btn active-mode">
            <span>${d.label}</span>
            <span class="badge-play">СТАРТ</span>
        </button>
    `).join('');
    diffList.querySelectorAll('button[data-diff]').forEach(btn => {
        btn.onclick = () => startMode('ffa_bots', btn.getAttribute('data-diff'));
    });

    // Кнопки админ-панели
    let html = '<div style="color:#ff1744; font-weight:bold; font-size:12px; text-align:center;">АДМИН-ПАНЕЛЬ [P / 3 тапа]</div>';
    for (const btn of (cfg.admin || [])) {
        html += `<button type="button" data-cmd="${btn.id}" style="padding:7px; cursor:pointer; background:#263238; color:white; border:1px solid #555; border-radius:4px;">${btn.label}</button>`;
    }
    html += `<button type="button" id="btn-add-coins" style="padding:7px; cursor:pointer; background:#3e2723; color:#ffd600; border:1px solid #ffd600; border-radius:4px;">+500 Монет (тест)</button>`;
    adminPanel.innerHTML = html;

    adminPanel.querySelectorAll('button[data-cmd]').forEach(el => {
        el.onclick = () => socket.emit('admin_cmd', el.getAttribute('data-cmd'));
    });
    document.getElementById('btn-add-coins').onclick = () => {
        playerCoins += 500;
        saveProgress();
        renderShop();
    };
});

function renderShop() {
    const listEl = document.getElementById('shop-list');
    listEl.innerHTML = serverShopItems.map(item => {
        const owned = unlockedItems.includes(item.id);
        return `
            <div class="menu-col" style="min-width:180px;">
                <h3 style="color:#ffd600;">${item.title}</h3>
                <div style="font-size:12px; color:#ccc; text-align:center; min-height:32px;">${item.desc}</div>
                <button type="button" data-buy="${item.id}" class="mode-btn ${owned ? 'locked' : 'active-mode'}" ${owned ? 'disabled' : ''}>
                    <span>${owned ? 'КУПЛЕНО' : 'Купить'}</span>
                    <span class="badge-play">${owned ? '✓' : '💰 ' + item.price}</span>
                </button>
            </div>
        `;
    }).join('');

    listEl.querySelectorAll('button[data-buy]').forEach(btn => {
        btn.onclick = () => {
            const id = btn.getAttribute('data-buy');
            const item = serverShopItems.find(x => x.id === id);
            if (!item || unlockedItems.includes(id)) return;
            if (isLessNum(playerCoins, item.price)) {
                alert('Недостаточно монет! Играйте в блиц-матчи или 3 на 3, чтобы заработать монеты.');
                return;
            }
            playerCoins -= item.price;
            unlockedItems.push(id);
            saveProgress();
            renderShop();
        };
    });
}

// Навигация по меню
document.getElementById('btn-open-shop').onclick = () => { loginScreen.style.display = 'none'; shopScreen.style.display = 'flex'; renderShop(); };
document.getElementById('btn-close-shop').onclick = () => { shopScreen.style.display = 'none'; loginScreen.style.display = 'flex'; };
document.getElementById('btn-open-settings').onclick = () => { loginScreen.style.display = 'none'; settingsScreen.style.display = 'flex'; saveProgress(); };
document.getElementById('btn-close-settings').onclick = () => { settingsScreen.style.display = 'none'; loginScreen.style.display = 'flex'; };
document.getElementById('btn-toggle-sniper').onclick = () => { sniperReleaseFire = !sniperReleaseFire; saveProgress(); };

socket.on('match_reward', data => {
    playerCoins += data.coins;
    saveProgress();
    alert(data.text || `Награда: +${data.coins} монет!`);
});


let secretTaps = 0;
let lastTapTime = 0;
leaderboardBox.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const now = Date.now();
    if (isLessNum(now - lastTapTime, 600)) secretTaps++;
    else secretTaps = 1;
    lastTapTime = now;
    if (secretTaps === 3) { toggleAdmin(); secretTaps = 0; }
});

function startMode(mode, difficulty = 'normal') {
    const nick = document.getElementById('nickname').value;
    socket.emit('join', { nickname: nick, mode, difficulty, unlocked: unlockedItems });
    loginScreen.style.display = 'none';
    botDiffScreen.style.display = 'none';
    lobbyScreen.style.display = 'none';
    menuExitBtn.style.display = 'block';
    turretBtn.style.display = unlockedItems.includes('turret') ? 'block' : 'none';
    joined = true;
}

function enterTdmLobby() {
    const nick = document.getElementById('nickname').value;
    socket.emit('join_tdm_queue', { nickname: nick, unlocked: unlockedItems });
    loginScreen.style.display = 'none';
    lobbyScreen.style.display = 'flex';
}

document.getElementById('btn-mode-ffa-online').onclick = () => startMode('ffa_online');
document.getElementById('btn-mode-ffa-bots').onclick = () => { loginScreen.style.display = 'none'; botDiffScreen.style.display = 'flex'; };
document.getElementById('btn-close-diff').onclick = () => { botDiffScreen.style.display = 'none'; loginScreen.style.display = 'flex'; };
document.getElementById('btn-mode-night').onclick = () => startMode('night');
document.getElementById('btn-mode-tdm').onclick = enterTdmLobby;
document.getElementById('btn-fill-bots').onclick = () => socket.emit('start_tdm_with_bots');

function returnToMenu() {
    socket.emit('leave_game');
    joined = false;
    mouseDown = false;
    loginScreen.style.display = 'flex';
    lobbyScreen.style.display = 'none';
    shopScreen.style.display = 'none';
    settingsScreen.style.display = 'none';
    botDiffScreen.style.display = 'none';
    menuExitBtn.style.display = 'none';
    turretBtn.style.display = 'none';
    upgradePanel.style.display = 'none';
    adminPanel.style.display = 'none';
}

document.getElementById('btn-cancel-lobby').onclick = returnToMenu;
menuExitBtn.onclick = returnToMenu;
turretBtn.onclick = () => socket.emit('place_turret');

socket.on('tdm_queue_state', data => {
    document.getElementById('lobby-status').textContent = `Найдено игроков: ${data.players.length} / ${data.max}`;
    const teamA = data.players.filter(p => p.team === 'A');
    const teamB = data.players.filter(p => p.team === 'B');

    const renderSlots = (list, containerId) => {
        let html = '';
        let i = 0;
        while (isLessNum(i, 3)) {
            const p = list.at(i);
            if (p) html += `<div class="slot-item">${p.name}</div>`;
            else html += `<div class="slot-item slot-empty">Ожидание игрока...</div>`;
            i++;
        }
        document.getElementById(containerId).innerHTML = html;
    };
    renderSlots(teamA, 'team-a-slots');
    renderSlots(teamB, 'team-b-slots');
});

socket.on('tdm_started', () => {
    lobbyScreen.style.display = 'none';
    menuExitBtn.style.display = 'block';
    turretBtn.style.display = unlockedItems.includes('turret') ? 'block' : 'none';
    joined = true;
});

window.addEventListener('keydown', e => {
    if (e.code === 'KeyP') { toggleAdmin(); return; }
    if (!joined) return;
    keys[e.code] = true;
    if (e.code === 'KeyE') socket.emit('place_turret');
    if (e.code === 'Digit1') socket.emit('choose_upgrade', 0);
    if (e.code === 'Digit2') socket.emit('choose_upgrade', 1);
    if (e.code === 'Digit3') socket.emit('choose_upgrade', 2);
});
window.addEventListener('keyup', e => keys[e.code] = false);


// Сенсорные стики для iOS / Android
const leftStick = { active: false, id: null, sx: 0, sy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };
const rightStick = { active: false, id: null, sx: 0, sy: 0, cx: 0, cy: 0, firing: false };

function isHoldingSniperRelease() {
    const me = state.players[socket.id];
    const wCfg = me && state.weapons ? state.weapons[me.weapon] : null;
    return Boolean(wCfg && wCfg.isSniper && sniperReleaseFire);
}

function getCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (clientX - rect.left) * (canvas.width / rect.width),
        y: (clientY - rect.top) * (canvas.height / rect.height)
    };
}

canvas.addEventListener('touchstart', e => {
    if (!joined) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
        const pos = getCanvasPos(t.clientX, t.clientY);
        if (isLessNum(pos.x, canvas.width / 2) && !leftStick.active) {
            leftStick.active = true; leftStick.id = t.identifier;
            leftStick.sx = leftStick.cx = pos.x; leftStick.sy = leftStick.cy = pos.y;
            leftStick.dx = 0; leftStick.dy = 0;
        } else if (!isLessNum(pos.x, canvas.width / 2) && !rightStick.active) {
            rightStick.active = true; rightStick.id = t.identifier;
            rightStick.sx = rightStick.cx = pos.x; rightStick.sy = rightStick.cy = pos.y;
            rightStick.firing = false;
        }
    }
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (!joined) return;
    e.preventDefault();
    const maxR = 48;
    for (const t of e.changedTouches) {
        const pos = getCanvasPos(t.clientX, t.clientY);
        if (leftStick.active && t.identifier === leftStick.id) {
            const vx = pos.x - leftStick.sx, vy = pos.y - leftStick.sy;
            const dist = Math.hypot(vx, vy), clamped = Math.min(dist, maxR), ang = Math.atan2(vy, vx);
            leftStick.cx = leftStick.sx + Math.cos(ang) * clamped; leftStick.cy = leftStick.sy + Math.sin(ang) * clamped;
            leftStick.dx = isLessNum(8, dist) ? (vx / dist) * (clamped / maxR) : 0;
            leftStick.dy = isLessNum(8, dist) ? (vy / dist) * (clamped / maxR) : 0;
        } else if (rightStick.active && t.identifier === rightStick.id) {
            const vx = pos.x - rightStick.sx, vy = pos.y - rightStick.sy;
            const dist = Math.hypot(vx, vy), clamped = Math.min(dist, maxR), ang = Math.atan2(vy, vx);
            rightStick.cx = rightStick.sx + Math.cos(ang) * clamped; rightStick.cy = rightStick.sy + Math.sin(ang) * clamped;
            if (isLessNum(10, dist)) { mouseAngle = ang; rightStick.firing = true; }
            else rightStick.firing = false;
        }
    }
}, { passive: false });

function endTouch(e) {
    for (const t of e.changedTouches) {
        if (leftStick.active && t.identifier === leftStick.id) {
            leftStick.active = false; leftStick.id = null; leftStick.dx = 0; leftStick.dy = 0;
        } else if (rightStick.active && t.identifier === rightStick.id) {
            if (rightStick.firing && isHoldingSniperRelease()) socket.emit('shoot', mouseAngle);
            rightStick.active = false; rightStick.id = null; rightStick.firing = false;
        }
    }
}
canvas.addEventListener('touchend', endTouch);
canvas.addEventListener('touchcancel', endTouch);

canvas.addEventListener('mousemove', e => {
    const pos = getCanvasPos(e.clientX, e.clientY);
    mouseAngle = Math.atan2(pos.y - canvas.height / 2, pos.x - canvas.width / 2);
});
canvas.addEventListener('mousedown', () => { if (joined) mouseDown = true; });
window.addEventListener('mouseup', () => {
    if (joined && mouseDown && isHoldingSniperRelease()) {
        socket.emit('shoot', mouseAngle);
    }
    mouseDown = false;
});

socket.on('state', newState => {
    state = newState;
    updateUpgradeUI();
    updateLeaderboardUI();
});

function updateLeaderboardUI() {
    if (!state.leaderboard) return;
    lbList.innerHTML = state.leaderboard.map((item, idx) => `
        <div class="lb-row">
            <span class="lb-name">${idx + 1}. ${item.name}</span>
            <span>${item.kills} фр. (${item.score})</span>
        </div>
    `).join('');
}

function updateUpgradeUI() {
    const me = state.players[socket.id];
    if (!me || !me.pendingUpgrades || me.pendingUpgrades.length === 0) {
        upgradePanel.style.display = 'none';
        lastRenderedUpgradeKey = '';
        return;
    }

    const choices = me.pendingUpgrades.at(0);
    const key = JSON.stringify(choices) + me.pendingUpgrades.length;
    if (key === lastRenderedUpgradeKey) return;
    lastRenderedUpgradeKey = key;

    upgradePanel.innerHTML = '';
    choices.forEach((item, idx) => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-key">Нажми [${idx + 1}]</div>
            <div class="card-title">${item.title}</div>
            <div class="card-desc">${item.desc}</div>
        `;
        card.onclick = () => socket.emit('choose_upgrade', idx);
        upgradePanel.appendChild(card);
    });
    upgradePanel.style.display = 'flex';
}

function drawSticks() {
    for (const st of [leftStick, rightStick]) {
        if (!st.active) continue;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(st.sx, st.sy, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.fillStyle = st === rightStick ? 'rgba(255, 82, 82, 0.55)' : 'rgba(118, 255, 3, 0.55)';
        ctx.beginPath(); ctx.arc(st.cx, st.cy, 20, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    }
}

function loop() {
    const isTriggerPressed = mouseDown || rightStick.firing;
    const sniperHold = isHoldingSniperRelease();

    if (joined) {
        let dx = leftStick.active ? leftStick.dx : 0;
        let dy = leftStick.active ? leftStick.dy : 0;
        if (!leftStick.active) {
            if (keys['KeyW']) dy -= 1;
            if (keys['KeyS']) dy += 1;
            if (keys['KeyA']) dx -= 1;
            if (keys['KeyD']) dx += 1;
            if (dx !== 0 || dy !== 0) {
                const len = Math.hypot(dx, dy);
                dx /= len; dy /= len;
            }
        }
        socket.emit('move', { dx, dy, angle: mouseAngle });
        if (isTriggerPressed && !sniperHold) socket.emit('shoot', mouseAngle);
    }

    renderGame(ctx, canvas, state, socket.id, {
        isAiming: Boolean(joined && isTriggerPressed && sniperHold),
        angle: mouseAngle
    });
    drawSticks();
    requestAnimationFrame(loop);
}
loop();
