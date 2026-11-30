function isLessVal(a, b) { return Math.min(a, b) === a && a !== b; }

const textures = {};
const knownBullets = new Set();
const muzzleFlashes = {};
let lastMyScore = 0;
let lastMyLevel = 1;

function createTextures() {
    if (typeof Visuals !== 'undefined') Visuals.init();
    if (textures.ready) return;

    const brickCanvas = document.createElement('canvas');
    brickCanvas.width = 64; brickCanvas.height = 32;
    const bCtx = brickCanvas.getContext('2d');
    bCtx.fillStyle = '#5c2c24';
    bCtx.fillRect(0, 0, 64, 32);
    bCtx.strokeStyle = '#2e1a16';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(0, 0, 32, 16);
    bCtx.strokeRect(32, 0, 32, 16);
    bCtx.strokeRect(-16, 16, 32, 16);
    bCtx.strokeRect(16, 16, 32, 16);
    bCtx.strokeRect(48, 16, 32, 16);

    const concCanvas = document.createElement('canvas');
    concCanvas.width = 64; concCanvas.height = 64;
    const cCtx = concCanvas.getContext('2d');
    cCtx.fillStyle = '#52585c';
    cCtx.fillRect(0, 0, 64, 64);
    cCtx.strokeStyle = '#373b3e';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(2, 2, 60, 60);
    cCtx.fillStyle = 'rgba(0,0,0,0.15)';
    cCtx.fillRect(10, 10, 18, 18);
    cCtx.fillRect(36, 36, 18, 18);

    const tempCtx = document.createElement('canvas').getContext('2d');
    textures.brick = tempCtx.createPattern(brickCanvas, 'repeat');
    textures.concrete = tempCtx.createPattern(concCanvas, 'repeat');
    textures.ready = true;
}

function drawRadiationSign(ctx, x, y, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(255, 214, 0, 0.22)';
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(20, 20, 20, 0.45)';
    let s = 0;
    while (isLessVal(s, 3)) {
        const a = s * (Math.PI * 2 / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, radius * 0.78, a, a + Math.PI / 3); ctx.closePath(); ctx.fill();
        s++;
    }
    ctx.fillStyle = 'rgba(255, 214, 0, 0.35)';
    ctx.beginPath(); ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function drawMinimap(ctx, canvas, state, myId) {
    if (state.isNight) return;
    const mmW = 140;
    const mmH = Math.round(140 * (state.map.h / state.map.w));
    const pad = 14;
    const x0 = pad;
    const y0 = canvas.height - mmH - pad;
    const scaleX = mmW / state.map.w;
    const scaleY = mmH / state.map.h;

    ctx.fillStyle = 'rgba(15, 18, 15, 0.78)';
    ctx.fillRect(x0, y0, mmW, mmH);
    ctx.strokeStyle = '#7cb342';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0, y0, mmW, mmH);

    ctx.fillStyle = '#8d6e63';
    for (const w of state.walls) {
        ctx.fillRect(x0 + w.x * scaleX, y0 + w.y * scaleY, w.w * scaleX, w.h * scaleY);
    }

    for (const id in state.players) {
        const p = state.players[id];
        if (id === myId) ctx.fillStyle = '#76ff03';
        else if (state.mode === 'tdm') ctx.fillStyle = p.team === 'A' ? '#4caf50' : '#e040fb';
        else ctx.fillStyle = '#ff5252';
        ctx.beginPath();
        ctx.arc(x0 + p.x * scaleX, y0 + p.y * scaleY, id === myId ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
    }
}


function renderGame(ctx, canvas, state, myId, aimInfo) {
    createTextures();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const me = state.players[myId];
    if (me && typeof SoundFX !== 'undefined') {
        if (isLessVal(lastMyLevel, me.level)) SoundFX.playPickup(true);
        else if (isLessVal(lastMyScore, me.score)) SoundFX.playPickup(false);
        lastMyLevel = me.level;
        lastMyScore = me.score;
    }

    const camX = me ? me.x - canvas.width / 2 : state.map.w / 2 - canvas.width / 2;
    const camY = me ? me.y - canvas.height / 2 : state.map.h / 2 - canvas.height / 2;

    ctx.save();
    ctx.translate(-camX, -camY);

    // Осенняя земля с жёлтыми листьями из Visuals.js
    ctx.fillStyle = (typeof Visuals !== 'undefined' && Visuals.tex.ground) ? Visuals.tex.ground : '#2a2923';
    ctx.fillRect(0, 0, state.map.w, state.map.h);

    if (state.mode === 'tdm') {
        ctx.fillStyle = 'rgba(76, 175, 80, 0.14)';
        ctx.fillRect(0, 0, 240, state.map.h);
        ctx.fillStyle = 'rgba(171, 71, 188, 0.14)';
        ctx.fillRect(state.map.w - 240, 0, 240, state.map.h);
        drawRadiationSign(ctx, state.map.w / 2, state.map.h / 2, 75);
    } else {
        // Дороги и текстурированные полы внутри домов (паркет и плитка)
             ctx.fillStyle = (typeof Visuals !== 'undefined' && Visuals.tex.road) ? Visuals.tex.road : '#222422';
     ctx.fillRect(0, 1050, state.map.w, 100);
     ctx.fillRect(1050, 0, 100, state.map.h);


        const wood = (typeof Visuals !== 'undefined' && Visuals.tex.woodFloor) ? Visuals.tex.woodFloor : '#3e2d23';
        const tile = (typeof Visuals !== 'undefined' && Visuals.tex.tileFloor) ? Visuals.tex.tileFloor : '#343b3e';

        ctx.fillStyle = wood;
        ctx.fillRect(250, 250, 320, 320);
        ctx.fillRect(1550, 1550, 340, 330);

        ctx.fillStyle = tile;
        ctx.fillRect(1550, 280, 380, 335);
        ctx.fillRect(880, 880, 440, 440);

        drawRadiationSign(ctx, 1100, 1100, 95);
        drawRadiationSign(ctx, 410, 410, 45);
        drawRadiationSign(ctx, 1740, 445, 55);
    }

    ctx.strokeStyle = '#d32f2f';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, state.map.w, state.map.h);

    for (const w of state.walls) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
        ctx.fillRect(w.x + 6, w.y + 6, w.w, w.h);
        ctx.fillStyle = (w.kind === 'brick' ? textures.brick : textures.concrete) || '#52585c';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = '#1b1d1e';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    if (state.crates) {
        for (const cr of state.crates) {
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(cr.x - 13, cr.y - 13, 32, 32);
            ctx.fillStyle = '#6d4c41';
            ctx.fillRect(cr.x - 16, cr.y - 16, 32, 32);
            ctx.strokeStyle = '#ffb300';
            ctx.lineWidth = 2;
            ctx.strokeRect(cr.x - 16, cr.y - 16, 32, 32);
            ctx.beginPath();
            ctx.moveTo(cr.x - 14, cr.y - 14); ctx.lineTo(cr.x + 14, cr.y + 14);
            ctx.stroke();
        }
    }

    if (state.turrets) {
        for (const t of state.turrets) {
            ctx.save();
            ctx.translate(t.x, t.y);
            ctx.fillStyle = '#37474f';
            ctx.strokeStyle = t.team === 'B' ? '#e040fb' : '#00e676';
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#eceff1';
            ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
    }

    for (const g of state.gems) {
        const isBig = isLessVal(25, g.value);
        ctx.fillStyle = isBig ? 'rgba(224, 64, 251, 0.25)' : 'rgba(118, 255, 3, 0.22)';
        ctx.beginPath(); ctx.arc(g.x, g.y, isBig ? 14 : 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = isBig ? '#e040fb' : '#76ff03';
        ctx.beginPath(); ctx.arc(g.x, g.y, isBig ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
    }

    const currentBulletKeys = new Set();
    for (const b of state.bullets) {
        const bKey = `${b.owner}_${Math.round(b.vx * 10)}_${Math.round(b.vy * 10)}`;
        currentBulletKeys.add(bKey);
        if (!knownBullets.has(bKey)) {
            const shooter = state.players[b.owner];
            if (shooter) {
                muzzleFlashes[b.owner] = Date.now() + 55;
                if (typeof Visuals !== 'undefined') Visuals.spawnShell(shooter.x, shooter.y, shooter.angle);
                const dist = me ? Math.hypot(shooter.x - me.x, shooter.y - me.y) : 0;
                if (typeof SoundFX !== 'undefined') SoundFX.playShoot(shooter.weapon, dist);
            }
        }
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2); ctx.fill();
    }
    knownBullets.clear();
    for (const k of currentBulletKeys) knownBullets.add(k);

    if (typeof Visuals !== 'undefined') Visuals.updateAndDrawParticles(ctx);

    for (const id in state.players) {
        const p = state.players[id];
        p.id = id;
        const weapon = state.weapons[p.weapon] || { name: '' };

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(-22, -36, 44, 6);
        ctx.fillStyle = '#76ff03';
        ctx.fillRect(-21, -35, 42 * (p.hp / p.maxHp), 4);

        ctx.fillStyle = id === myId ? '#76ff03' : (p.team === 'B' ? '#e1bee7' : '#eee');
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${p.name} • Ур.${p.level} [${weapon.name}]`, 0, -42);

        const isFlashing = Boolean(muzzleFlashes[p.id] && isLessVal(Date.now(), muzzleFlashes[p.id]));
        if (typeof Visuals !== 'undefined') Visuals.drawDetailedSoldier(ctx, p, weapon, isFlashing);
        ctx.restore();
    }

    ctx.restore();

    if (typeof renderNightOverlay === 'function') renderNightOverlay(ctx, canvas, state, me, camX, camY);
    if (typeof renderSniperLaser === 'function' && aimInfo) renderSniperLaser(ctx, canvas, me, aimInfo.isAiming, aimInfo.angle);
    if (typeof Visuals !== 'undefined' && !state.isNight) Visuals.drawVignette(ctx, canvas);

    if (me) {
        drawMinimap(ctx, canvas, state, myId);

        if (state.mode === 'tdm') {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
            ctx.fillRect(canvas.width / 2 - 175, 8, 350, 44);
            ctx.strokeStyle = '#555';
            ctx.strokeRect(canvas.width / 2 - 175, 8, 350, 44);

            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#76ff03';
            ctx.fillText(`СТАЛКЕРЫ  ${state.scoreA}`, canvas.width / 2 - 75, 25);
            ctx.fillStyle = '#fff';
            ctx.fillText(':', canvas.width / 2, 25);
            ctx.fillStyle = '#e040fb';
            ctx.fillText(`${state.scoreB}  МОНОЛИТ`, canvas.width / 2 + 75, 25);

            ctx.font = 'bold 11px sans-serif';
            ctx.fillStyle = '#ffeb3b';
            ctx.fillText(`РАУНДЫ (ДО 5 ПОБЕД):   ${state.roundsA || 0}  —  ${state.roundsB || 0}`, canvas.width / 2, 43);
        } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
            ctx.fillRect(canvas.width / 2 - 135, 8, 270, 28);
            ctx.strokeStyle = '#555';
            ctx.strokeRect(canvas.width / 2 - 135, 8, 270, 28);
            ctx.fillStyle = '#ffeb3b';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`ВАШИ УБИЙСТВА: ${me.kills || 0} / ${state.targetKills || 20}`, canvas.width / 2, 27);
        }

        if (isLessVal(0, state.countdown)) {
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#76ff03';
            ctx.strokeStyle = '#111';
            ctx.lineWidth = 6;
            ctx.font = 'bold 110px sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeText(String(state.countdown), canvas.width / 2, canvas.height / 2 + 20);
            ctx.fillText(String(state.countdown), canvas.width / 2, canvas.height / 2 + 20);
            ctx.font = 'bold 20px sans-serif';
            ctx.fillStyle = '#fff';
            ctx.fillText('ПОДГОТОВКА К БОЮ...', canvas.width / 2, canvas.height / 2 + 65);
            ctx.restore();
        }

        if (state.winner) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.fillRect(canvas.width / 2 - 240, canvas.height / 2 - 42, 480, 84);
            ctx.strokeStyle = '#ffeb3b';
            ctx.lineWidth = 2;
            ctx.strokeRect(canvas.width / 2 - 240, canvas.height / 2 - 42, 480, 84);
            ctx.fillStyle = '#ffeb3b';
            ctx.font = 'bold 20px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(state.winner, canvas.width / 2, canvas.height / 2 + 8);
        }

        const needed = me.level * 100;
        const barW = 420;
        const barX = (canvas.width - barW) / 2;
        const barY = canvas.height - 34;

        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(barX, barY, barW, 20);
        ctx.fillStyle = '#76ff03';
        ctx.fillRect(barX, barY, barW * (me.xp / needed), 20);
        ctx.strokeStyle = '#555';
        ctx.strokeRect(barX, barY, barW, 20);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Уровень ${me.level} | Фраги: ${me.kills || 0} | Опыт: ${me.xp} / ${needed}`, canvas.width / 2, barY + 15);
    }
}
