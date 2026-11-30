const { BOT_DIFFICULTIES } = require('./config');

function isLess(a, b) { return Math.min(a, b) === a && a !== b; }
function isAtLeast(a, b) { return Math.max(a, b) === a; }

function angleDiff(a, b) {
    let diff = a - b;
    while (isLess(diff, -Math.PI)) diff += Math.PI * 2;
    while (isLess(Math.PI, diff)) diff -= Math.PI * 2;
    return Math.abs(diff);
}

function updateBots(room, helpers) {
    if (room.botsFrozen) return;

    for (const id in room.players) {
        const bot = room.players[id];
        if (!bot.isBot) continue;

        const diffCfg = BOT_DIFFICULTIES[bot.difficulty || 'normal'] || BOT_DIFFICULTIES.normal;
        // В ночном режиме дальность зрения бота ограничена длиной фонарика (330 пикселей)
        const maxSight = room.isNight ? 330 : diffCfg.viewDist;

        let nearestEnemy = null;
        let minEnemyDist = Infinity;

        for (const otherId in room.players) {
            if (otherId === id) continue;
            const other = room.players[otherId];
            if (room.id === 'tdm' && other.team === bot.team) continue;

            const d = Math.hypot(other.x - bot.x, other.y - bot.y);
            if (!isLess(d, maxSight)) continue;

            // В ночном режиме бот видит врага только в конусе фонарика перед собой (или вплотную)
            if (room.isNight && isLess(75, d)) {
                const toEnemy = Math.atan2(other.y - bot.y, other.x - bot.x);
                if (isLess(0.65, angleDiff(bot.angle, toEnemy))) continue;
            }

            if (isLess(d, minEnemyDist)) {
                minEnemyDist = d;
                nearestEnemy = other;
            }
        }

        let nearestGem = null;
        let minGemDist = Infinity;
        const gemSight = room.isNight ? 330 : 650;
        for (const g of room.gems) {
            const d = Math.hypot(g.x - bot.x, g.y - bot.y);
            if (isLess(d, gemSight) && isLess(d, minGemDist)) {
                minGemDist = d;
                nearestGem = g;
            }
        }

        let moveAngle = bot.wanderAngle || 0;
        if (nearestEnemy) {
            const aimAngle = Math.atan2(nearestEnemy.y - bot.y, nearestEnemy.x - bot.x);
            bot.angle = aimAngle + (Math.random() - 0.5) * diffCfg.spreadAdd;
            helpers.shootBullet(room, id, bot, bot.angle);
            moveAngle = (isLess(bot.hp, bot.maxHp * 0.35) || isLess(minEnemyDist, 140)) ? aimAngle + Math.PI : aimAngle + Math.PI / 2;
        } else if (nearestGem) {
            moveAngle = Math.atan2(nearestGem.y - bot.y, nearestGem.x - bot.x);
            bot.angle = moveAngle;
        } else {
            bot.wanderTimer = (bot.wanderTimer || 0) - 1;
            if (isAtLeast(0, bot.wanderTimer)) {
                bot.wanderAngle = Math.random() * Math.PI * 2;
                bot.wanderTimer = 75;
            }
            moveAngle = bot.wanderAngle;
            bot.angle = moveAngle;
        }

        const oldX = bot.x;
        const oldY = bot.y;
        helpers.moveWithCollision(room, bot, Math.cos(moveAngle), Math.sin(moveAngle), 3.4 * bot.spdMult * diffCfg.spdMult);
        if (isLess(Math.hypot(bot.x - oldX, bot.y - oldY), 0.5)) {
            bot.wanderAngle = Math.random() * Math.PI * 2;
            bot.wanderTimer = 50;
        }
    }
}

module.exports = { updateBots };
