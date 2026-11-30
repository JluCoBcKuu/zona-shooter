const lightCanvas = document.createElement('canvas');
const lightCtx = lightCanvas.getContext('2d');

function renderNightOverlay(ctx, canvas, state, me, camX, camY) {
    if (!state.isNight || !me) return;

    if (lightCanvas.width !== canvas.width || lightCanvas.height !== canvas.height) {
        lightCanvas.width = canvas.width;
        lightCanvas.height = canvas.height;
    }

    // Заливаем экран непроглядной ночной темнотой
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.fillStyle = 'rgba(4, 6, 8, 0.96)';
    lightCtx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    // Режим "вырезания" света из темноты
    lightCtx.globalCompositeOperation = 'destination-out';

    const myScreenX = me.x - camX;
    const myScreenY = me.y - camY;

    // 1. Ближний рассеянный свет вокруг сталкера
    const nearGrad = lightCtx.createRadialGradient(myScreenX, myScreenY, 15, myScreenX, myScreenY, 85);
    nearGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    nearGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lightCtx.fillStyle = nearGrad;
    lightCtx.beginPath();
    lightCtx.arc(myScreenX, myScreenY, 85, 0, Math.PI * 2);
    lightCtx.fill();

    // 2. Направленный конус фонарика (длина 350px)
    const beamLen = 350;
    const beamSpread = 0.48;
    const beamGrad = lightCtx.createRadialGradient(myScreenX, myScreenY, 20, myScreenX, myScreenY, beamLen);
    beamGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    beamGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.85)');
    beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    lightCtx.fillStyle = beamGrad;
    lightCtx.beginPath();
    lightCtx.moveTo(myScreenX, myScreenY);
    lightCtx.arc(myScreenX, myScreenY, beamLen, me.angle - beamSpread, me.angle + beamSpread);
    lightCtx.closePath();
    lightCtx.fill();

    // 3. Светящиеся аномалии "Пузырь" на карте
    if (state.bubbles) {
        for (const b of state.bubbles) {
            const bx = b.x - camX;
            const by = b.y - camY;
            const bGrad = lightCtx.createRadialGradient(bx, by, b.r * 0.2, bx, by, b.r);
            bGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
            bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            lightCtx.fillStyle = bGrad;
            lightCtx.beginPath();
            lightCtx.arc(bx, by, b.r, 0, Math.PI * 2);
            lightCtx.fill();
        }
    }

    // Накладываем маску темноты поверх игрового поля
    ctx.drawImage(lightCanvas, 0, 0);

    // Рисуем голубоватую оболочку аномалий "Пузырь"
    if (state.bubbles) {
        ctx.save();
        for (const b of state.bubbles) {
            const bx = b.x - camX;
            const by = b.y - camY;
            ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(bx, by, b.r * 0.85, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();
    }
}

// Красный лазерный прицел при удержании выстрела со снайперкой
function renderSniperLaser(ctx, canvas, me, isAiming, angle) {
    if (!me || !isAiming) return;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 23, 68, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 35, cy + Math.sin(angle) * 35);
    ctx.lineTo(cx + Math.cos(angle) * 520, cy + Math.sin(angle) * 520);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
}
