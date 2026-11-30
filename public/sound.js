const SoundFX = {
    ctx: null,
    muted: false,

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    playShoot(weapon, distance = 0) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        // Затухание звука с расстоянием (дальше 900 пикселей не слышно)
        const maxDist = 900;
        if (Math.max(distance, maxDist) === distance) return;
        const vol = Math.max(0.03, (1 - distance / maxDist) * 0.28);

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        let startFreq = 320, endFreq = 60, duration = 0.09, type = 'sawtooth';
        if (weapon === 'shotgun') { startFreq = 180; endFreq = 35; duration = 0.18; type = 'square'; }
        else if (weapon === 'rifle') { startFreq = 420; endFreq = 80; duration = 0.07; type = 'sawtooth'; }
        else if (weapon === 'sniper') { startFreq = 650; endFreq = 45; duration = 0.24; type = 'triangle'; }
        else if (weapon === 'minigun') { startFreq = 360; endFreq = 75; duration = 0.06; type = 'square'; }

        osc.type = type;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
    },

    playPickup(isLevelUp = false) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        if (isLevelUp) {
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.setValueAtTime(554, now + 0.08);
            osc.frequency.setValueAtTime(659, now + 0.16);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            osc.connect(gain); gain.connect(this.ctx.destination);
            osc.start(now); osc.stop(now + 0.35);
        } else {
            osc.frequency.setValueAtTime(620, now);
            osc.frequency.exponentialRampToValueAtTime(980, now + 0.07);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
            osc.connect(gain); gain.connect(this.ctx.destination);
            osc.start(now); osc.stop(now + 0.07);
        }
    }
};
