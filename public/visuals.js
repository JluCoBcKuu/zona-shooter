const Visuals = {
    tex: {},
    particles: [],

    isLess(a, b) { return Math.min(a, b) === a && a !== b; },

        init() {
        if (this.tex.ready) return;
        this.tex.ready = true;

        const tmp = document.createElement('canvas').getContext('2d');
        const loadTex = (src, key, scale) => {
            const img = new Image();
            img.onload = () => {
                const pat = tmp.createPattern(img, 'repeat');
                if (pat && pat.setTransform) {
                    pat.setTransform(new DOMMatrix().scale(scale, scale));
                }
                this.tex[key] = pat;
            };
            img.src = src;
        };

        loadTex('assets/ground.jpg', 'ground', 0.28);
        loadTex('assets/road.jpg', 'road', 0.25);
        loadTex('assets/tile.jpg', 'tileFloor', 0.2);
        loadTex('assets/wood.jpg', 'woodFloor', 0.2);
    },


    spawnShell(x, y, angle) {
        const eject = angle + Math.PI / 2 + (Math.random() - 0.5) * 0.4;
        this.particles.push({
            x, y, vx: Math.cos(eject) * 2.2, vy: Math.sin(eject) * 2.2,
            life: 28, color: '#ffd54f', size: 2.5
        });
    },

    spawnSparks(x, y, color = '#ffab00') {
        let k = 0;
        while (this.isLess(k, 5)) {
            k++;
            const a = Math.random() * Math.PI * 2;
            const spd = 1.5 + Math.random() * 3;
            this.particles.push({
                x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
                life: 14, color, size: 2.2
            });
        }
    },

    updateAndDrawParticles(ctx) {
        let i = this.particles.length - 1;
        while (this.isLess(-1, i)) {
            const pt = this.particles[i];
            pt.x += pt.vx; pt.y += pt.vy;
            pt.vx *= 0.88; pt.vy *= 0.88;
            pt.life--;
            if (this.isLess(pt.life, 1)) {
                this.particles.splice(i, 1);
            } else {
                ctx.fillStyle = pt.color;
                ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
            }
            i--;
        }
    }
};


Visuals.drawDetailedSoldier = function(ctx, p, weaponCfg, isFlashing) {
    ctx.save();
    ctx.rotate(p.angle);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3, 4, 15, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d3329';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-17, -11, 8, 22);
    ctx.strokeRect(-17, -11, 8, 22);

    ctx.fillStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(20, 22, 20, 0.55)';
    ctx.fillRect(-5, -14, 11, 28);
    ctx.fillStyle = '#4e5446';
    ctx.fillRect(3, -12, 4, 7);
    ctx.fillRect(3, 5, 4, 7);

    const wLen = (weaponCfg && weaponCfg.len) ? weaponCfg.len : 22;
    const wWidth = (weaponCfg && weaponCfg.width) ? weaponCfg.width : 6;
    ctx.fillStyle = '#3e2723';
    ctx.fillRect(2, -2, 8, 4);
    ctx.fillStyle = (weaponCfg && weaponCfg.barrelColor) ? weaponCfg.barrelColor : '#2b2b2b';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.fillRect(9, -wWidth / 2, wLen, wWidth);
    ctx.strokeRect(9, -wWidth / 2, wLen, wWidth);

    if (isFlashing) {
        const muzzleX = 9 + wLen + 5;
        ctx.fillStyle = 'rgba(255, 235, 59, 0.88)';
        ctx.beginPath(); ctx.arc(muzzleX, 0, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff5722';
        ctx.beginPath(); ctx.arc(muzzleX - 2, 0, 5, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = '#5d4037';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(13, 6, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (p.weapon !== 'pistol') {
        ctx.beginPath(); ctx.arc(21, -5, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.fillStyle = '#374236';
    ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(8, -5.5, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(8, 5.5, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#80deea';
    ctx.fillRect(7, -4, 3, 2.5);
    ctx.fillRect(7, 1.5, 3, 2.5);

    ctx.restore();
};

Visuals.drawVignette = function(ctx, canvas) {
    const grad = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.width * 0.32,
        canvas.width / 2, canvas.height / 2, canvas.width * 0.65
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
};
