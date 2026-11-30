module.exports = {
    MAP_WIDTH: 2200,
    MAP_HEIGHT: 2200,

    WALLS: [
        { x: 250, y: 250, w: 320, h: 30, kind: 'brick' },
        { x: 250, y: 250, w: 30, h: 320, kind: 'brick' },
        { x: 540, y: 250, w: 30, h: 120, kind: 'brick' },
        { x: 540, y: 450, w: 30, h: 120, kind: 'brick' },
        { x: 250, y: 540, w: 120, h: 30, kind: 'brick' },
        { x: 450, y: 540, w: 120, h: 30, kind: 'brick' },
        { x: 1550, y: 280, w: 380, h: 35, kind: 'concrete' },
        { x: 1550, y: 580, w: 380, h: 35, kind: 'concrete' },
        { x: 1550, y: 280, w: 35, h: 110, kind: 'concrete' },
        { x: 1550, y: 505, w: 35, h: 110, kind: 'concrete' },
        { x: 1895, y: 280, w: 35, h: 335, kind: 'concrete' },
        { x: 300, y: 1550, w: 260, h: 35, kind: 'concrete' },
        { x: 300, y: 1550, w: 35, h: 260, kind: 'concrete' },
        { x: 460, y: 1700, w: 140, h: 35, kind: 'concrete' },
        { x: 1550, y: 1550, w: 340, h: 30, kind: 'brick' },
        { x: 1550, y: 1850, w: 340, h: 30, kind: 'brick' },
        { x: 1860, y: 1550, w: 30, h: 330, kind: 'brick' },
        { x: 1550, y: 1550, w: 30, h: 100, kind: 'brick' },
        { x: 1550, y: 1780, w: 30, h: 100, kind: 'brick' },
        { x: 920, y: 880, w: 140, h: 35, kind: 'concrete' },
        { x: 1140, y: 880, w: 140, h: 35, kind: 'concrete' },
        { x: 920, y: 1285, w: 140, h: 35, kind: 'concrete' },
        { x: 1140, y: 1285, w: 140, h: 35, kind: 'concrete' },
        { x: 880, y: 920, w: 35, h: 140, kind: 'concrete' },
        { x: 880, y: 1140, w: 35, h: 140, kind: 'concrete' },
        { x: 1285, y: 920, w: 35, h: 140, kind: 'concrete' },
        { x: 1285, y: 1140, w: 35, h: 140, kind: 'concrete' }
    ],

    // Аномалии "Пузырь" для ночного режима (подсвечивают область вокруг себя)
    BUBBLES: [
        { x: 1100, y: 1100, r: 210 },
        { x: 410, y: 410, r: 165 },
        { x: 1740, y: 445, r: 175 },
        { x: 430, y: 1680, r: 165 },
        { x: 1720, y: 1710, r: 175 },
        { x: 1100, y: 420, r: 140 },
        { x: 1100, y: 1780, r: 140 }
    ],

    TDM_WIDTH: 1600,
    TDM_HEIGHT: 1100,
    TDM_WALLS: [
        { x: 260, y: 220, w: 35, h: 180, kind: 'concrete' },
        { x: 260, y: 700, w: 35, h: 180, kind: 'concrete' },
        { x: 1305, y: 220, w: 35, h: 180, kind: 'concrete' },
        { x: 1305, y: 700, w: 35, h: 180, kind: 'concrete' },
        { x: 640, y: 360, w: 110, h: 35, kind: 'brick' },
        { x: 850, y: 360, w: 110, h: 35, kind: 'brick' },
        { x: 640, y: 705, w: 110, h: 35, kind: 'brick' },
        { x: 850, y: 705, w: 110, h: 35, kind: 'brick' },
        { x: 782, y: 470, w: 36, h: 160, kind: 'concrete' }
    ],


        BOT_DIFFICULTIES: {
        easy: { label: '1. Новичок', hpMult: 0.75, dmgMult: 0.65, spdMult: 0.85, spreadAdd: 0.35, viewDist: 340 },
        normal: { label: '2. Сталкер', hpMult: 1.0, dmgMult: 0.9, spdMult: 1.0, spreadAdd: 0.18, viewDist: 440 },
        hard: { label: '3. Ветеран', hpMult: 1.25, dmgMult: 1.15, spdMult: 1.12, spreadAdd: 0.08, viewDist: 520 },
        master: { label: '4. Мастер Зоны', hpMult: 1.5, dmgMult: 1.35, spdMult: 1.22, spreadAdd: 0.02, viewDist: 620 }
    },

    WEAPONS: {
        pistol: { name: 'ПМ', cooldown: 350, speed: 11, damage: 20, count: 1, spread: 0, color: '#ffeb3b', size: 5, len: 18, width: 6, barrelColor: '#2b2b2b' },
        shotgun: { name: 'ТОЗ', cooldown: 750, speed: 10, damage: 14, count: 5, spread: 0.35, color: '#ff9800', size: 4, len: 26, width: 8, barrelColor: '#5d4037' },
        rifle: { name: 'АК-74', cooldown: 130, speed: 13, damage: 11, count: 1, spread: 0.12, color: '#00e5ff', size: 4, len: 28, width: 7, barrelColor: '#222' },
        sniper: { name: 'СВД', cooldown: 1050, speed: 54, damage: 70, count: 1, spread: 0, color: '#ff1744', size: 6, len: 38, width: 6, barrelColor: '#2e4a36', isSniper: true },
        minigun: { name: 'ПКМ', cooldown: 75, speed: 12, damage: 7, count: 1, spread: 0.25, color: '#e040fb', size: 4, len: 28, width: 12, barrelColor: '#37474f' },
        rpg: { name: 'РПГ-7', cooldown: 1350, speed: 9, damage: 75, splash: 115, count: 1, spread: 0.04, color: '#ff5722', size: 8, len: 34, width: 9, barrelColor: '#4e5d38', locked: true },
        gauss: { name: 'Гаусс-пушка', cooldown: 850, speed: 28, damage: 55, count: 1, spread: 0, color: '#00e5ff', size: 6, len: 36, width: 8, barrelColor: '#006064', locked: true }
    },

    SHOP_ITEMS: [
        { id: 'rpg', title: 'РПГ-7 (Взрыв)', desc: 'Открывает РПГ в прокачке и ящиках', price: 120 },
        { id: 'gauss', title: 'Гаусс-пушка', desc: 'Сверхбыстрые плазменные заряды', price: 180 },
        { id: 'turret', title: 'Боевая турель [E]', desc: 'Позволяет ставить турель в бою', price: 150 }
    ],

    ALL_UPGRADES: [
        { id: 'dmg', title: '+25% Урон', desc: 'Бронебойные патроны', type: 'stat' },
        { id: 'spd', title: '+15% Скорость', desc: 'Лёгкая экипировка сталкера', type: 'stat' },
        { id: 'hp', title: '+30 Макс. HP', desc: 'Укреплённый бронежилет', type: 'stat' },
        { id: 'rof', title: '+20% Скорострельность', desc: 'Ускоренный затвор', type: 'stat' },
        { id: 'w_shotgun', title: 'Оружие: ТОЗ', desc: '5 дробин веером вблизи', type: 'weapon', weapon: 'shotgun' },
        { id: 'w_rifle', title: 'Оружие: АК-74', desc: 'Надёжная очередь', type: 'weapon', weapon: 'rifle' },
        { id: 'w_sniper', title: 'Оружие: СВД', desc: 'Сверхбыстрая пуля (прицел)', type: 'weapon', weapon: 'sniper' },
        { id: 'w_minigun', title: 'Оружие: ПКМ', desc: 'Шквал свинца', type: 'weapon', weapon: 'minigun' },
        { id: 'w_rpg', title: 'Оружие: РПГ-7', desc: 'Ракеты со взрывом по площади', type: 'weapon', weapon: 'rpg', unlockId: 'rpg' },
        { id: 'w_gauss', title: 'Оружие: Гаусс-пушка', desc: 'Смертоносный луч', type: 'weapon', weapon: 'gauss', unlockId: 'gauss' }
    ],

    ADMIN_BUTTONS: [
        { id: 'freeze', label: 'Заморозить / Разморозить ботов' },
        { id: 'lvlup', label: '+1 Уровень' },
        { id: 'god', label: 'Бессмертие (Вкл/Выкл)' },
        { id: 'spawn_crate', label: 'Сбросить ящик рядом' },
        { id: 'killbots', label: 'Убить всех ботов' }
    ],

    BOT_NAMES: ['Стрелок', 'Призрак', 'Клык', 'Монолит', 'Хищник', 'Шрам', 'Дегтярёв', 'Бродяга']
};
