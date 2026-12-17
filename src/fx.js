// Particle FX, comic bursts, shockwave rings, floating scores & screen shake

export class FxManager {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shake = 0;
    this.lastShotTrail = []; // ghost breadcrumb trail from previous shot
  }

  reset() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shake = 0;
    this.lastShotTrail = [];
  }

  saveGhostTrail(points) {
    if (points && points.length > 3) {
      this.lastShotTrail = points.map((p) => ({ x: p.x, y: p.y }));
    }
  }

  addShake(amount) {
    this.shake = Math.min(18, Math.max(this.shake, amount));
  }

  spawnBlockBreak(x, y, material) {
    const palettes = {
      wood: ['#d8a667', '#b57f40', '#f0cf99', '#8a5d2e'],
      ice: ['#d8f8ff', '#8ee6ff', '#ffffff', '#5cc6e8'],
      stone: ['#a7b0b9', '#7d8791', '#cfd6dc', '#5c656e'],
    };
    const colors = palettes[material] || palettes.wood;
    const count = material === 'ice' ? 16 : 12;

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.6;
      this.particles.push({
        kind: material === 'ice' ? 'shard' : 'chip',
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 20,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.3,
        size: 5 + Math.random() * 7,
        color: colors[i % colors.length],
        life: 0.7 + Math.random() * 0.45,
        maxLife: 1.15,
        gravity: 0.24,
      });
    }
    this.addShake(material === 'stone' ? 6 : 3.5);
  }

  spawnImpactDust(x, y, material, intensity = 0.5) {
    const color = material === 'ice' ? '#dff8ff' : material === 'stone' ? '#d5dce2' : '#f2dfc0';
    const count = Math.max(3, Math.round(intensity * 7));
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2.5 * intensity;
      this.particles.push({
        kind: 'puff',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        size: 5 + Math.random() * 6,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: -0.02,
      });
    }
  }

  spawnEnemyPop(x, y) {
    // Joyful non-violent rainbow bubble burst!
    const bubbleColors = ['#ffb3d9', '#a5f3fc', '#fde68a', '#c4b5fd', '#bbf7d0'];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 1.6 + Math.random() * 4.2;
      this.particles.push({
        kind: 'bubble',
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.0,
        size: 6 + Math.random() * 10,
        color: bubbleColors[i % bubbleColors.length],
        life: 0.9 + Math.random() * 0.55,
        maxLife: 1.45,
        gravity: -0.05,
      });
    }
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 4;
      this.particles.push({
        kind: 'star',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.5,
        rot: Math.random() * Math.PI,
        vrot: 0.15,
        size: 6 + Math.random() * 5,
        color: '#ffe45e',
        life: 0.8 + Math.random() * 0.35,
        maxLife: 1.15,
        gravity: 0.06,
      });
    }
    this.rings.push({ x, y, r: 12, maxR: 78, color: '#ffffff', life: 0.42, maxLife: 0.42, width: 5 });
    this.spawnComicWord(x, y - 26, 'POOF!', '#ff7bb8');
    this.addShake(5.5);
  }

  spawnStarfruitCollect(x, y) {
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const spd = 2.4 + Math.random() * 3.5;
      this.particles.push({
        kind: 'star',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        rot: Math.random() * Math.PI,
        vrot: 0.2,
        size: 6 + Math.random() * 6,
        color: i % 2 === 0 ? '#ffe45e' : '#fff7c2',
        life: 0.85,
        maxLife: 0.85,
        gravity: 0.04,
      });
    }
    this.rings.push({ x, y, r: 10, maxR: 62, color: '#ffe45e', life: 0.38, maxLife: 0.38, width: 4 });
    this.spawnComicWord(x, y - 24, '★ 星果!', '#f59e0b');
  }

  spawnBounce(x, y) {
    this.rings.push({ x, y, r: 14, maxR: 68, color: '#ff7fa1', life: 0.36, maxLife: 0.36, width: 5 });
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI + Math.random() * Math.PI;
      const spd = 2 + Math.random() * 4;
      this.particles.push({
        kind: 'puff',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.5,
        size: 6 + Math.random() * 5,
        color: i % 2 === 0 ? '#ff9db6' : '#fff1f5',
        life: 0.55,
        maxLife: 0.55,
        gravity: 0.05,
      });
    }
    this.spawnComicWord(x, y - 28, 'BOING!', '#ff4f7b');
  }

  spawnExplosion(x, y, radius, source = 'puffberry') {
    const ringColor =
      source === 'hedgehog'
        ? '#d49eff'
        : source === 'slam'
          ? '#ffb366'
          : source === 'dash'
            ? '#ffbe55'
            : '#ffe066';
    this.rings.push({ x, y, r: 16, maxR: radius * 0.95, color: ringColor, life: 0.52, maxLife: 0.52, width: 8 });
    this.rings.push({ x, y, r: 8, maxR: radius * 0.65, color: '#ffffff', life: 0.38, maxLife: 0.38, width: 4 });

    const count = source === 'dash' ? 12 : source === 'slam' ? 18 : 26;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const spd = 2.8 + Math.random() * 6.8;
      this.particles.push({
        kind: source === 'puffberry' ? 'bubble' : 'puff',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        size: 7 + Math.random() * 10,
        color: i % 2 === 0 ? ringColor : '#ffffff',
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1.1,
        gravity: source === 'puffberry' ? -0.04 : 0.06,
      });
    }
    const word = source === 'hedgehog' ? 'PUFF!' : source === 'slam' ? 'THUMP!' : source === 'dash' ? 'POW!' : 'POP!';
    this.spawnComicWord(x, y - 34, word, ringColor);
    this.addShake(source === 'dash' ? 5 : source === 'slam' ? 9 : 11);
  }

  spawnReinforcements(x, y, count = 2) {
    this.rings.push({ x, y, r: 14, maxR: 92, color: '#6ee7b7', life: 0.5, maxLife: 0.5, width: 6 });
    const colors = ['#ffe45e', '#7dd3fc', '#fda4af', '#86efac'];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const spd = 2.0 + Math.random() * 3.8;
      this.particles.push({
        kind: 'star',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.8,
        rot: Math.random() * Math.PI,
        vrot: 0.18,
        size: 6 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 0.85,
        maxLife: 0.85,
        gravity: 0.05,
      });
    }
    this.spawnComicWord(x, y - 42, `援军来啦 +${count}!`, '#22c55e');
  }

  spawnAbility(critterId, x, y) {
    const map = {
      squirrel: { word: 'WHOOSH!', color: '#ff9d3b' },
      frog: { word: 'SUPER BOING!', color: '#45c44f' },
      bear: { word: '千斤坠!', color: '#c46a34' },
      hummingbird: { word: '一分为三!', color: '#2cb3e8' },
      hedgehog: { word: '气球膨胀!', color: '#b56fe0' },
    };
    const info = map[critterId] || { word: 'GO!', color: '#ff9d3b' };
    this.rings.push({ x, y, r: 10, maxR: 65, color: info.color, life: 0.36, maxLife: 0.36, width: 5 });
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const spd = 2.2 + Math.random() * 3.8;
      this.particles.push({
        kind: 'star',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        rot: Math.random() * Math.PI,
        vrot: 0.2,
        size: 5 + Math.random() * 4,
        color: info.color,
        life: 0.55,
        maxLife: 0.55,
        gravity: 0.05,
      });
    }
    this.spawnComicWord(x, y - 30, info.word, info.color);
  }

  spawnScore(points, x, y) {
    this.popups.push({
      text: `+${points}`,
      x,
      y: y - 10,
      vy: -1.15,
      color: '#fff7d6',
      stroke: '#8a4a12',
      size: points >= 1000 ? 22 : 17,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  spawnComicWord(x, y, text, color) {
    this.popups.push({
      text,
      x,
      y,
      vy: -0.9,
      color,
      stroke: '#ffffff',
      size: 24,
      bold: true,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  update(dtSec) {
    const dt = Math.min(dtSec, 0.05);
    const frameScale = dt * 60;

    if (this.shake > 0.1) {
      this.shake *= Math.pow(0.84, frameScale);
    } else {
      this.shake = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * frameScale;
      p.y += p.vy * frameScale;
      p.vy += (p.gravity || 0) * frameScale;
      p.vx *= Math.pow(0.985, frameScale);
      if (p.vrot) p.rot += p.vrot * frameScale;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.r = r.maxR * (1 - Math.pow(1 - t, 3));
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * frameScale;
      pop.vy *= Math.pow(0.95, frameScale);
    }
  }
}
