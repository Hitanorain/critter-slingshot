import { WORLD, CHAPTERS, CRITTERS, MATERIALS } from './constants.js?v=5';
import { drawDetailedCritter, drawDetailedCloudImp } from './critters.js?v=5';

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawStarPath(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

export class StorybookRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.time = 0;

    // Ambient floating storybook motes (pollen, leaves, fireflies)
    this.motes = Array.from({ length: 28 }, () => ({
      x: Math.random() * WORLD.width,
      y: 80 + Math.random() * (WORLD.groundY - 120),
      r: 2 + Math.random() * 3.5,
      spdX: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
    }));

    // Twinkling stars for Chapter 3
    this.stars = Array.from({ length: 60 }, (_, i) => ({
      x: (i * 197.3) % WORLD.width,
      y: 25 + ((i * 89.7) % 300),
      r: 1.1 + (i % 3) * 0.8,
      phase: i * 1.13,
    }));

    // Clouds
    this.clouds = [
      { x: 180, y: 120, s: 1.0, spd: 5.5 },
      { x: 560, y: 85, s: 0.8, spd: 4.2 },
      { x: 980, y: 145, s: 1.15, spd: 6.1 },
      { x: 1380, y: 100, s: 0.9, spd: 4.8 },
    ];

    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = this.canvas.clientWidth || window.innerWidth;
    this.viewH = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
  }

  /**
   * Computes camera transform from camera { x, y, zoom } into screen pixels.
   */
  getCameraTransform(cam) {
    const baseScale = Math.min(this.viewW / 1220, this.viewH / 680);
    const scale = baseScale * cam.zoom;
    const offsetX = this.viewW * 0.5 - cam.x * scale;
    const offsetY = this.viewH * 0.54 - cam.y * scale;
    return { scale, offsetX, offsetY };
  }

  screenToWorld(sx, sy, cam) {
    const { scale, offsetX, offsetY } = this.getCameraTransform(cam);
    return {
      x: (sx - offsetX) / scale,
      y: (sy - offsetY) / scale,
    };
  }

  render(state, dt) {
    this.time += dt;
    const ctx = this.ctx;
    const chapter = CHAPTERS[state.level.chapter] || CHAPTERS[0];

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Sky backdrop (screen-space fill)
    this._drawSky(ctx, chapter);

    // Camera transform + gentle shake
    const { scale, offsetX, offsetY } = this.getCameraTransform(state.camera);
    const shakeX = state.fx.shake ? (Math.random() - 0.5) * state.fx.shake : 0;
    const shakeY = state.fx.shake ? (Math.random() - 0.5) * state.fx.shake : 0;

    // 2. Parallax distant hills & landmarks
    this._drawParallaxLandscape(ctx, chapter, state.camera, scale, offsetX, offsetY);

    // Enter world space
    ctx.save();
    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    // 3. Ambient floating motes behind gameplay
    this._drawMotes(ctx, chapter, dt);

    // 4. Ground earth & grass
    this._drawGround(ctx, chapter);

    // 5. Previous shot ghost breadcrumb trail
    this._drawGhostTrail(ctx, state.fx.lastShotTrail);

    // 6. Waiting critter queue behind slingshot
    this._drawWaitingQueue(ctx, state.queue, state.phase);

    // 7. Slingshot back fork + back rubber band
    const pouchPos = state.aim.active
      ? { x: state.aim.x, y: state.aim.y }
      : { x: WORLD.slingshotX, y: WORLD.slingshotY };
    this._drawSlingshotBack(ctx, pouchPos, state.aim.active, state.currentCritter);

    // 8. Aiming trajectory dots (when pulling)
    if (state.aim.active && state.aim.trajectory.length > 0) {
      this._drawTrajectory(ctx, state.aim.trajectory, state.easyMode);
    }

    // 9. Ready critter sitting inside the slingshot pouch
    if (state.currentCritter && (state.phase === 'ready' || state.phase === 'aiming')) {
      const lookAngle = state.aim.active
        ? Math.atan2(WORLD.slingshotY - pouchPos.y, WORLD.slingshotX - pouchPos.x)
        : 0;
      this.drawCritter(ctx, state.currentCritter, pouchPos.x, pouchPos.y, {
        angle: lookAngle * 0.25,
        mood: state.aim.active ? 'aim' : 'idle',
        time: this.time,
      });
    }

    // 10. Slingshot front rubber band & front fork prong
    this._drawSlingshotFront(ctx, pouchPos, state.aim.active, state.currentCritter);

    // 11. World objects: pendulums, seesaws, blocks, bouncy pads, boulders, puffberries, starfruits, enemies, flying critters
    this._drawPendulums(ctx, state.physics.pendulums);
    this._drawSeesaws(ctx, state.physics.seesaws);
    this._drawBlocks(ctx, state.physics.blocks);
    this._drawBouncyPads(ctx, state.physics.bouncyPads);
    this._drawBoulders(ctx, state.physics.boulders);
    this._drawPuffberries(ctx, state.physics.puffberries);
    this._drawStarfruits(ctx, state.physics.starfruits);
    this._drawEnemies(ctx, state.physics.enemies);
    this._drawFlyingCritters(ctx, state.physics);

    // 12. Optional Physics X-Ray overlay (科学透视模式!)
    if (state.scienceMode) {
      this._drawScienceOverlay(ctx, state);
    }

    // 13. Particle FX, shockwave rings & comic popups
    this._drawFx(ctx, state.fx);

    // 14. Subtle foreground grass blades along bottom edge
    this._drawForegroundGrass(ctx, chapter);

    ctx.restore();
    ctx.restore();
  }

  _drawSky(ctx, chapter) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.viewH);
    grad.addColorStop(0, chapter.skyTop);
    grad.addColorStop(0.58, chapter.skyMid);
    grad.addColorStop(1, chapter.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Sun or crescent moon
    const sx = this.viewW * 0.8;
    const sy = this.viewH * 0.19;
    const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 130);
    halo.addColorStop(0, chapter.sunColor);
    halo.addColorStop(0.4, chapter.id === 'starlight' ? 'rgba(200,225,255,0.22)' : 'rgba(255,240,190,0.38)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sx, sy, 130, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = chapter.sunColor;
    ctx.beginPath();
    ctx.arc(sx, sy, chapter.id === 'starlight' ? 28 : 38, 0, Math.PI * 2);
    ctx.fill();

    if (chapter.id === 'starlight') {
      // Twinkling starfield + pastel aurora
      for (const st of this.stars) {
        const px = (st.x / WORLD.width) * this.viewW;
        const py = (st.y / WORLD.height) * this.viewH;
        const tw = 0.45 + 0.55 * Math.sin(this.time * 2.2 + st.phase);
        ctx.fillStyle = `rgba(255, 252, 230, ${tw.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.globalAlpha = 0.22;
      const aur = ctx.createLinearGradient(0, 40, this.viewW, 240);
      aur.addColorStop(0, '#5ce1e6');
      aur.addColorStop(0.5, '#b685ff');
      aur.addColorStop(1, '#7cf2c2');
      ctx.strokeStyle = aur;
      ctx.lineWidth = 42;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = 0; x <= this.viewW; x += 60) {
        const y = 110 + Math.sin(x * 0.005 + this.time * 0.6) * 34;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Soft drifting storybook clouds
    ctx.save();
    for (const c of this.clouds) {
      const cx = ((c.x + this.time * c.spd) % (this.viewW + 260)) - 130;
      const cy = c.y * (this.viewH / 760);
      ctx.fillStyle = chapter.id === 'starlight' ? 'rgba(180, 190, 245, 0.22)' : 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(cx, cy, 26 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 24 * c.s, cy - 10 * c.s, 32 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 54 * c.s, cy - 2 * c.s, 24 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 26 * c.s, cy + 8 * c.s, 26 * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawParallaxLandscape(ctx, chapter, cam, scale, offsetX, offsetY) {
    const groundScreenY = offsetY + WORLD.groundY * scale;

    const drawHillLayer = (parallax, color, baseOffset, amp, freq, phase) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, this.viewH);
      for (let sx = 0; sx <= this.viewW + 40; sx += 40) {
        const wx = sx + cam.x * parallax * scale;
        const h =
          Math.sin(wx * freq + phase) * amp +
          Math.cos(wx * freq * 0.52 + phase * 1.7) * (amp * 0.55);
        ctx.lineTo(sx, groundScreenY - baseOffset * scale + h * scale);
      }
      ctx.lineTo(this.viewW, this.viewH);
      ctx.closePath();
      ctx.fill();
    };

    drawHillLayer(0.18, chapter.hillFar, 130, 48, 0.0022, 0.5);
    drawHillLayer(0.34, chapter.hillMid, 72, 34, 0.0031, 2.1);

    // Chapter-specific charming mid-ground landmarks!
    ctx.save();
    if (chapter.id === 'windmill') {
      // Gently turning storybook windmills on the hills
      const mills = [
        { wx: 520, s: 0.72 },
        { wx: 1120, s: 0.92 },
        { wx: 1550, s: 0.65 },
      ];
      for (const m of mills) {
        const mx = offsetX + (m.wx - cam.x * 0.55 + cam.x * 0.55) * scale * 0.75 + this.viewW * 0.1;
        const my = groundScreenY - 62 * scale;
        this._drawWindmill(ctx, mx, my, scale * m.s);
      }
    } else if (chapter.id === 'meadow') {
      // Storybook oak silhouettes on hills
      const trees = [220, 610, 960, 1420];
      for (const tx of trees) {
        const sx = (tx - cam.x * 0.35) * scale + this.viewW * 0.35;
        const sy = groundScreenY - 52 * scale;
        ctx.fillStyle = '#5c422c';
        ctx.fillRect(sx - 5 * scale, sy - 26 * scale, 10 * scale, 34 * scale);
        ctx.fillStyle = '#4f9c58';
        ctx.beginPath();
        ctx.arc(sx, sy - 38 * scale, 26 * scale, 0, Math.PI * 2);
        ctx.arc(sx - 18 * scale, sy - 28 * scale, 18 * scale, 0, Math.PI * 2);
        ctx.arc(sx + 18 * scale, sy - 28 * scale, 18 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (chapter.id === 'starlight') {
      // Glowing distant crystal spires
      const crystals = [
        { x: 340, h: 95, w: 32 },
        { x: 820, h: 120, w: 40 },
        { x: 1290, h: 88, w: 30 },
      ];
      for (const cr of crystals) {
        const sx = (cr.x - cam.x * 0.3) * scale + this.viewW * 0.32;
        const sy = groundScreenY - 56 * scale;
        ctx.fillStyle = 'rgba(130, 228, 255, 0.25)';
        ctx.beginPath();
        ctx.moveTo(sx - cr.w * scale * 0.5, sy + 20 * scale);
        ctx.lineTo(sx, sy - cr.h * scale);
        ctx.lineTo(sx + cr.w * scale * 0.5, sy + 20 * scale);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    drawHillLayer(0.55, chapter.hillNear, 22, 16, 0.0044, 4.0);
  }

  _drawWindmill(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Tower
    ctx.fillStyle = '#b47451';
    ctx.beginPath();
    ctx.moveTo(-18, 26);
    ctx.lineTo(-10, -48);
    ctx.lineTo(10, -48);
    ctx.lineTo(18, 26);
    ctx.closePath();
    ctx.fill();
    // Roof
    ctx.fillStyle = '#754132';
    ctx.beginPath();
    ctx.arc(0, -48, 12, Math.PI, 0);
    ctx.fill();
    // Rotating blades
    ctx.translate(0, -46);
    ctx.rotate(this.time * 0.55);
    ctx.strokeStyle = '#f5dfb8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -44);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 244, 214, 0.72)';
      ctx.fillRect(2, -42, 10, 30);
    }
    ctx.restore();
  }

  _drawMotes(ctx, chapter, dt) {
    ctx.save();
    for (const m of this.motes) {
      m.x += m.spdX * dt;
      if (m.x > WORLD.width + 40) m.x = -40;
      const my = m.y + Math.sin(this.time * 1.8 + m.phase) * 14;
      if (chapter.id === 'starlight') {
        const alpha = 0.35 + 0.55 * Math.sin(this.time * 3 + m.phase);
        ctx.fillStyle = `rgba(170, 245, 255, ${alpha.toFixed(2)})`;
      } else if (chapter.id === 'windmill') {
        ctx.fillStyle = 'rgba(255, 198, 112, 0.55)';
      } else {
        ctx.fillStyle = 'rgba(255, 252, 224, 0.65)';
      }
      ctx.beginPath();
      ctx.arc(m.x, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawGround(ctx, chapter) {
    // Rich soil block extending deeply so tall/portrait screens never expose a bottom gap
    const soilGrad = ctx.createLinearGradient(0, WORLD.groundY, 0, WORLD.groundY + 340);
    soilGrad.addColorStop(0, chapter.groundSoil);
    soilGrad.addColorStop(1, chapter.groundDeep);
    ctx.fillStyle = soilGrad;
    ctx.fillRect(-700, WORLD.groundY, WORLD.width + 1600, 1600);

    // Subtle decorative pebbles in soil
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = -200; x < WORLD.width + 300; x += 88) {
      ctx.beginPath();
      ctx.ellipse(x + 22, WORLD.groundY + 34 + ((x * 7) % 24), 12, 6, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lush grass top crust
    ctx.fillStyle = chapter.groundTop;
    ctx.fillRect(-700, WORLD.groundY - 4, WORLD.width + 1600, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-700, WORLD.groundY - 4, WORLD.width + 1600, 5);

    // Slingshot hill mound under the slingshot
    ctx.fillStyle = chapter.groundTop;
    ctx.beginPath();
    ctx.ellipse(WORLD.slingshotX, WORLD.groundY + 2, 74, 18, 0, Math.PI, 0);
    ctx.fill();
  }

  _drawForegroundGrass(ctx, chapter) {
    ctx.save();
    ctx.strokeStyle = chapter.groundTop;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let x = 60; x < WORLD.width; x += 64) {
      const sway = Math.sin(this.time * 2.2 + x * 0.05) * 3;
      ctx.beginPath();
      ctx.moveTo(x, WORLD.groundY + 1);
      ctx.quadraticCurveTo(x + sway, WORLD.groundY - 9, x + sway * 1.5 - 3, WORLD.groundY - 13);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGhostTrail(ctx, points) {
    if (!points || points.length === 0) return;
    ctx.save();
    for (let i = 0; i < points.length; i += 2) {
      const p = points[i];
      const alpha = Math.max(0.1, 0.36 * (1 - i / points.length));
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWaitingQueue(ctx, queue, phase) {
    if (!queue || queue.length === 0) return;
    const baseX = WORLD.slingshotX - 58;
    const spacing = queue.length > 4 ? 32 : 42;
    const scale = queue.length > 4 ? 0.8 : 0.84;
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i];
      const spec = CRITTERS[id] || CRITTERS.squirrel;
      const qx = baseX - i * spacing;
      // Playful idle hop!
      const hopPhase = this.time * 4 + i * 1.7;
      const hop = Math.max(0, Math.sin(hopPhase)) > 0.82 ? Math.sin((hopPhase % Math.PI)) * 10 : 0;
      const qy = WORLD.groundY - spec.radius * scale - hop;
      this.drawCritter(ctx, id, qx, qy, {
        scale,
        mood: phase === 'won' ? 'happy' : 'idle',
        time: this.time + i,
      });
    }
  }

  _drawSlingshotBack(ctx, pouch, isAiming, hasCritter) {
    const sx = WORLD.slingshotX;
    const sy = WORLD.slingshotY;
    const baseY = WORLD.groundY + 2;

    ctx.save();
    // Main trunk + back fork prong
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6d4121';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.lineTo(sx, sy + 44);
    ctx.lineTo(sx + 18, sy - 6);
    ctx.stroke();

    ctx.strokeStyle = '#925b31';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(sx, baseY - 2);
    ctx.lineTo(sx, sy + 44);
    ctx.lineTo(sx + 18, sy - 6);
    ctx.stroke();

    // Back rubber band
    if (hasCritter) {
      const stretch = Math.hypot(pouch.x - sx, pouch.y - sy);
      const bandWidth = Math.max(4, 8 - stretch * 0.028);
      ctx.strokeStyle = '#3b2416';
      ctx.lineWidth = bandWidth + 2;
      ctx.beginPath();
      ctx.moveTo(sx + 17, sy - 4);
      ctx.lineTo(pouch.x, pouch.y);
      ctx.stroke();

      ctx.strokeStyle = '#7c4324';
      ctx.lineWidth = bandWidth;
      ctx.beginPath();
      ctx.moveTo(sx + 17, sy - 4);
      ctx.lineTo(pouch.x, pouch.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSlingshotFront(ctx, pouch, isAiming, hasCritter) {
    const sx = WORLD.slingshotX;
    const sy = WORLD.slingshotY;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Leather pouch pad when aiming
    if (hasCritter && isAiming) {
      const ang = Math.atan2(sy - pouch.y, sx - pouch.x);
      ctx.save();
      ctx.translate(pouch.x, pouch.y);
      ctx.rotate(ang);
      ctx.fillStyle = '#5a321a';
      ctx.strokeStyle = '#2d180c';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -18, -11, 14, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Front rubber band
    if (hasCritter) {
      const stretch = Math.hypot(pouch.x - sx, pouch.y - sy);
      const bandWidth = Math.max(4, 8 - stretch * 0.028);
      ctx.strokeStyle = '#3b2416';
      ctx.lineWidth = bandWidth + 2;
      ctx.beginPath();
      ctx.moveTo(sx - 18, sy - 2);
      ctx.lineTo(pouch.x, pouch.y);
      ctx.stroke();

      ctx.strokeStyle = '#9a542d';
      ctx.lineWidth = bandWidth;
      ctx.beginPath();
      ctx.moveTo(sx - 18, sy - 2);
      ctx.lineTo(pouch.x, pouch.y);
      ctx.stroke();
    }

    // Front fork prong
    ctx.strokeStyle = '#5c351a';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 44);
    ctx.lineTo(sx - 18, sy - 4);
    ctx.stroke();

    ctx.strokeStyle = '#a8693b';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 44);
    ctx.lineTo(sx - 18, sy - 4);
    ctx.stroke();

    // Cute leaf sprout on the slingshot trunk
    ctx.fillStyle = '#6ec25c';
    ctx.beginPath();
    ctx.ellipse(sx - 12, sy + 64, 11, 5.5, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawTrajectory(ctx, points, easyMode) {
    ctx.save();
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const t = i / points.length;
      const radius = Math.max(2.6, (easyMode ? 6.5 : 5.8) * (1 - t * 0.52));
      const alpha = Math.max(0.22, 0.95 * (1 - t * 0.65));
      ctx.fillStyle = p.bounced
        ? `rgba(255, 130, 170, ${alpha.toFixed(2)})`
        : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.strokeStyle = `rgba(60, 40, 20, ${(alpha * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPendulums(ctx, pendulums) {
    for (const p of pendulums) {
      const bx = p.bob.position.x;
      const by = p.bob.position.y;

      ctx.save();
      // Vine rope
      ctx.strokeStyle = '#587844';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(p.anchorX, p.anchorY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = '#8cc267';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(p.anchorX, p.anchorY);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);

      // Anchor metal ring
      ctx.fillStyle = '#e0b04b';
      ctx.strokeStyle = '#735116';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.anchorX, p.anchorY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Giant Acorn Wrecking Bob!
      ctx.translate(bx, by);
      ctx.rotate(p.bob.angle);
      const r = p.bobR;
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r);
      grad.addColorStop(0, '#d99a5b');
      grad.addColorStop(0.75, '#8c5426');
      grad.addColorStop(1, '#5c3312');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#43240c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Acorn textured cap on top
      ctx.fillStyle = '#5f3a1c';
      ctx.beginPath();
      ctx.arc(0, 0, r + 1, Math.PI * 1.12, Math.PI * 1.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Highlight gleam
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, r * 0.1, r * 0.16, r * 0.3, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawSeesaws(ctx, seesaws) {
    for (const s of seesaws) {
      const body = s.body;
      const d = body.gameData;
      // Plank visual center from compound body transform
      const cos = Math.cos(body.angle);
      const sin = Math.sin(body.angle);
      const cx = body.position.x + d.localOffsetX * cos - d.localOffsetY * sin;
      const cy = body.position.y + d.localOffsetX * sin + d.localOffsetY * cos;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(body.angle);

      // Wooden lever plank
      const grad = ctx.createLinearGradient(0, -s.h / 2, 0, s.h / 2);
      grad.addColorStop(0, '#e3b26d');
      grad.addColorStop(1, '#b67d3b');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#6c451c';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, -s.w / 2, -s.h / 2, s.w, s.h, 6);
      ctx.fill();
      ctx.stroke();

      // Right cradle lip
      ctx.fillStyle = '#99652d';
      roundRectPath(ctx, s.w / 2 - 11, -s.h / 2 - 13, 11, 16, 4);
      ctx.fill();
      ctx.stroke();

      // Left "HIT HERE" target chevrons for kid clarity!
      ctx.fillStyle = '#ff6b4a';
      ctx.beginPath();
      ctx.arc(-s.w / 2 + 24, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5df';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-s.w / 2 + 24, 0, 8.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      // Golden brass pivot pin
      ctx.save();
      ctx.fillStyle = '#ffd15c';
      ctx.strokeStyle = '#805612';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.pivotX, s.pivotY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#805612';
      ctx.beginPath();
      ctx.arc(s.pivotX, s.pivotY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawBlocks(ctx, blocks) {
    for (const b of blocks) {
      const d = b.gameData;
      const mat = MATERIALS[d.material] || MATERIALS.wood;
      const w = d.w;
      const h = d.h;

      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);

      const x = -w / 2;
      const y = -h / 2;

      if (d.material === 'wood') {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, '#dfae6f');
        g.addColorStop(1, '#ba8444');
        ctx.fillStyle = g;
        ctx.strokeStyle = mat.stroke;
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, x, y, w, h, 4);
        ctx.fill();
        ctx.stroke();

        // Wood grain stripes
        ctx.strokeStyle = 'rgba(122, 74, 28, 0.28)';
        ctx.lineWidth = 1.4;
        if (w >= h) {
          ctx.beginPath();
          ctx.moveTo(x + 6, -h * 0.18);
          ctx.lineTo(x + w - 6, -h * 0.18);
          ctx.moveTo(x + 10, h * 0.22);
          ctx.lineTo(x + w - 10, h * 0.22);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(-w * 0.18, y + 6);
          ctx.lineTo(-w * 0.18, y + h - 6);
          ctx.moveTo(w * 0.2, y + 10);
          ctx.lineTo(w * 0.2, y + h - 10);
          ctx.stroke();
        }
      } else if (d.material === 'ice' || d.material === 'iceSlope') {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, 'rgba(218, 250, 255, 0.92)');
        g.addColorStop(0.5, 'rgba(148, 230, 255, 0.84)');
        g.addColorStop(1, 'rgba(105, 206, 242, 0.90)');
        ctx.fillStyle = g;
        ctx.strokeStyle = mat.stroke;
        ctx.lineWidth = 2.2;
        roundRectPath(ctx, x, y, w, h, 5);
        ctx.fill();
        ctx.stroke();

        // Crystal diagonal sheen
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 3);
        ctx.lineTo(x + Math.min(w - 4, 28), y + 3);
        ctx.lineTo(x + 4, y + Math.min(h - 4, 24));
        ctx.closePath();
        ctx.fill();

        if (d.material === 'iceSlope') {
          // Slippery directional shimmer chevrons!
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.lineWidth = 2.5;
          const shift = (this.time * 42) % 36;
          for (let cx = x + 20 + shift; cx < x + w - 20; cx += 36) {
            ctx.beginPath();
            ctx.moveTo(cx - 5, -5);
            ctx.lineTo(cx + 3, 0);
            ctx.lineTo(cx - 5, 5);
            ctx.stroke();
          }
        }
      } else if (d.material === 'stone') {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, '#b2bcc6');
        g.addColorStop(1, '#7d8792');
        ctx.fillStyle = g;
        ctx.strokeStyle = mat.stroke;
        ctx.lineWidth = 2.4;
        roundRectPath(ctx, x, y, w, h, 5);
        ctx.fill();
        ctx.stroke();

        // Stone highlight + chisel detail
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(x + 4, y + 3, w - 8, 4);
      } else {
        // Static solid terrain / rock ledges
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, '#809188');
        g.addColorStop(1, '#53625b');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#394640';
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, x, y, w, h, 7);
        ctx.fill();
        ctx.stroke();

        // Mossy grass crust on top if horizontal-ish
        if (Math.abs(b.angle) < 0.35 && w > h) {
          ctx.fillStyle = '#70bf60';
          roundRectPath(ctx, x + 2, y + 1, w - 4, Math.min(7, h * 0.35), 4);
          ctx.fill();
        }
      }

      // Hit flash
      if (d.hitFlash > 0.05) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(d.hitFlash * 0.45).toFixed(2)})`;
        roundRectPath(ctx, x, y, w, h, 4);
        ctx.fill();
      }

      // Dynamic damage cracks
      if (d.hp < Infinity && d.hp < d.maxHp * 0.72) {
        ctx.strokeStyle = d.material === 'ice' ? 'rgba(255,255,255,0.9)' : 'rgba(42, 26, 12, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-w * 0.2, -h * 0.25);
        ctx.lineTo(0, 0);
        ctx.lineTo(w * 0.18, h * 0.22);
        if (d.hp < d.maxHp * 0.4) {
          ctx.moveTo(0, 0);
          ctx.lineTo(-w * 0.25, h * 0.28);
          ctx.moveTo(w * 0.08, -h * 0.05);
          ctx.lineTo(w * 0.28, -h * 0.24);
        }
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  _drawBouncyPads(ctx, pads) {
    for (const pad of pads) {
      const d = pad.gameData;
      const sq = d.bounceAnim || 0;
      const scaleX = 1 + Math.sin(sq * Math.PI * 2) * 0.16 * sq;
      const scaleY = 1 - Math.sin(sq * Math.PI * 2) * 0.22 * sq;

      ctx.save();
      ctx.translate(pad.position.x, pad.position.y);
      ctx.rotate(pad.angle);
      ctx.scale(scaleX, scaleY);

      // Cream mushroom stem
      ctx.fillStyle = '#fae7c8';
      ctx.strokeStyle = '#b98f63';
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, -d.w * 0.22, 2, d.w * 0.44, d.h * 0.75, 5);
      ctx.fill();
      ctx.stroke();

      // Coral-pink bouncy cap!
      const capGrad = ctx.createLinearGradient(0, -d.h * 0.9, 0, d.h * 0.4);
      capGrad.addColorStop(0, '#ff89a6');
      capGrad.addColorStop(1, '#e64970');
      ctx.fillStyle = capGrad;
      ctx.strokeStyle = '#9e2647';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -2, d.w * 0.52, d.h * 0.62, 0, Math.PI, 0);
      ctx.quadraticCurveTo(d.w * 0.52, 6, 0, 6);
      ctx.quadraticCurveTo(-d.w * 0.52, 6, -d.w * 0.52, -2);
      ctx.fill();
      ctx.stroke();

      // Cute white toadstool spots
      ctx.fillStyle = 'rgba(255, 248, 250, 0.9)';
      ctx.beginPath();
      ctx.ellipse(-d.w * 0.24, -4, 7, 4.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(0, -8, 9, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(d.w * 0.25, -4, 7, 4.5, 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawBoulders(ctx, boulders) {
    for (const b of boulders) {
      const r = b.gameData.r;
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);

      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 3, 0, 0, r);
      g.addColorStop(0, '#c9c1b6');
      g.addColorStop(0.7, '#8d857b');
      g.addColorStop(1, '#5b554e');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#433e39';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spiral swirl rune so kids can clearly see it rolling!
      ctx.strokeStyle = 'rgba(255, 245, 220, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 1.35);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.32, r * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawPuffberries(ctx, berries) {
    for (const b of berries) {
      const r = b.gameData.r;
      const pulse = 1 + Math.sin(this.time * 5 + b.gameData.pulse) * 0.07;

      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      ctx.scale(pulse, pulse);

      // Soft golden energy aura
      const aura = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.75);
      aura.addColorStop(0, 'rgba(255, 232, 110, 0.55)');
      aura.addColorStop(1, 'rgba(255, 232, 110, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Silky dandelion spikes
      ctx.strokeStyle = '#fff9d6';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (r * 0.7), Math.sin(ang) * (r * 0.7));
        ctx.lineTo(Math.cos(ang) * (r + 7), Math.sin(ang) * (r + 7));
        ctx.stroke();
      }

      // Berry body
      const g = ctx.createRadialGradient(-5, -5, 3, 0, 0, r);
      g.addColorStop(0, '#fff7b2');
      g.addColorStop(0.65, '#ffd447');
      g.addColorStop(1, '#e69819');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#9c620a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little sparkle emblem inside
      ctx.fillStyle = '#ffffff';
      drawStarPath(ctx, 0, 0, 4, r * 0.45, r * 0.18);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawStarfruits(ctx, starfruits) {
    for (const sf of starfruits) {
      if (sf.collected) continue;
      const bob = Math.sin(this.time * 3.2 + sf.phase) * 5;
      const rot = Math.sin(this.time * 1.8 + sf.phase) * 0.16;

      ctx.save();
      ctx.translate(sf.x, sf.y + bob);
      ctx.rotate(rot);

      // Glow halo
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, sf.r * 1.9);
      halo.addColorStop(0, 'rgba(255, 232, 102, 0.65)');
      halo.addColorStop(1, 'rgba(255, 232, 102, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, sf.r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Golden 5-point Starfruit
      ctx.fillStyle = '#ffe14d';
      ctx.strokeStyle = '#c47b10';
      ctx.lineWidth = 2.4;
      drawStarPath(ctx, 0, 0, 5, sf.r, sf.r * 0.48);
      ctx.fill();
      ctx.stroke();

      // Glossy inner star highlight
      ctx.fillStyle = '#fff9cc';
      drawStarPath(ctx, -2, -2, 5, sf.r * 0.42, sf.r * 0.2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawEnemies(ctx, enemies) {
    for (const e of enemies) {
      drawDetailedCloudImp(ctx, e, this.time);
    }
  }

  _drawFlyingCritters(ctx, physics) {
    // Active trails first
    for (const c of physics.activeCritters) {
      const trail = c.gameData.trail;
      if (!trail || trail.length < 2) continue;
      ctx.save();
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i];
        const a = (i / trail.length) * 0.72;
        ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5 + (i / trail.length) * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Retired critters (slightly softer)
    for (const c of physics.retiredCritters) {
      this.drawCritter(ctx, c.gameData.critterId, c.position.x, c.position.y, {
        angle: c.angle,
        scale: c.gameData.isClone ? 0.9 : 1,
        mood: 'dizzy',
        alpha: 0.78,
        time: this.time,
      });
    }

    // Active flying critters
    for (const c of physics.activeCritters) {
      const d = c.gameData;
      const puffBoost = d.puffTimer > 0 ? 1 + Math.sin(d.puffTimer * Math.PI) * 0.68 : 1;
      const bounceBoost = d.superBounce ? 1.14 : 1;
      this.drawCritter(ctx, d.critterId, c.position.x, c.position.y, {
        angle: c.angle,
        scale: (d.isClone ? 0.9 : 1) * puffBoost * bounceBoost,
        mood: d.slamActive ? 'slam' : d.hasCollided ? 'dizzy' : 'fly',
        time: this.time,
        aura: d.slamActive
          ? '#ff944d'
          : d.powerDash
            ? '#ffb74d'
            : d.superBounce
              ? '#70f570'
              : d.puffTimer > 0
                ? '#d8a6ff'
                : null,
      });
    }
  }

  drawCritter(ctx, critterId, x, y, opts = {}) {
    drawDetailedCritter(ctx, critterId, x, y, opts);
  }

  _drawScienceOverlay(ctx, state) {
    ctx.save();

    // 1. Slingshot angle arc & launch speed readout when aiming
    if (state.aim.active && state.aim.launch) {
      const { angleDeg, speed } = state.aim.launch;
      const sx = WORLD.slingshotX;
      const sy = WORLD.slingshotY;

      // Angle protractor arc
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 78, sy);
      ctx.stroke();

      const rad = (-angleDeg * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(sx, sy, 52, Math.min(0, rad), Math.max(0, rad));
      ctx.stroke();

      // Launch velocity vector arrow
      this._drawVectorArrow(ctx, sx, sy, state.aim.launch.vx * 6.5, state.aim.launch.vy * 6.5, '#38e8ff', `v = ${speed.toFixed(1)}`);

      // Pill badge
      ctx.fillStyle = 'rgba(18, 32, 56, 0.84)';
      roundRectPath(ctx, sx - 58, sy - 92, 134, 30, 10);
      ctx.fill();
      ctx.fillStyle = '#7bf0ff';
      ctx.font = '700 13px "Nunito", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`角度 ${angleDeg}° · 初速 ${speed.toFixed(1)}`, sx + 9, sy - 72);
    }

    // 2. Real-time velocity & gravity vectors on active critters and boulders
    const tracked = [
      ...state.physics.activeCritters,
      ...state.physics.boulders,
      ...state.physics.pendulums.map((p) => p.bob),
    ];
    for (const body of tracked) {
      const spd = Math.hypot(body.velocity.x, body.velocity.y);
      if (spd > 1.0) {
        this._drawVectorArrow(
          ctx,
          body.position.x,
          body.position.y,
          body.velocity.x * 5.2,
          body.velocity.y * 5.2,
          '#38e8ff',
          'v'
        );
      }
      // Gravity vector g
      this._drawVectorArrow(ctx, body.position.x, body.position.y, 0, 36, '#ffb84d', 'g');
    }

    // 3. Center of mass crosshairs on seesaws & dynamic blocks
    for (const s of state.physics.seesaws) {
      ctx.strokeStyle = '#ff6b9d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.pivotX, s.pivotY, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff6b9d';
      ctx.font = '700 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('支点', s.pivotX, s.pivotY + 32);
    }

    ctx.restore();
  }

  _drawVectorArrow(ctx, x, y, dx, dy, color, label) {
    const len = Math.hypot(dx, dy);
    if (len < 6) return;
    const ex = x + dx;
    const ey = y + dy;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(ang - 0.45) * 10, ey - Math.sin(ang - 0.45) * 10);
    ctx.lineTo(ex - Math.cos(ang + 0.45) * 10, ey - Math.sin(ang + 0.45) * 10);
    ctx.closePath();
    ctx.fill();

    if (label) {
      ctx.font = '700 12px sans-serif';
      ctx.fillText(label, ex + 8, ey - 4);
    }
    ctx.restore();
  }

  _drawFx(ctx, fx) {
    // Rings
    for (const r of fx.rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * a;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of fx.particles) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      if (p.kind === 'bubble') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'star') {
        ctx.fillStyle = p.color;
        drawStarPath(ctx, 0, 0, 5, p.size, p.size * 0.45);
        ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size * 0.8);
        ctx.lineTo(-p.size * 0.6, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'chip') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating score & comic popups
    for (const pop of fx.popups) {
      const a = Math.max(0, Math.min(1, pop.life / pop.maxLife * 1.4));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `${pop.bold ? '900' : '800'} ${pop.size}px "Nunito", "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = pop.stroke;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
}

/**
 * Draws charming kid-friendly SVG-like diagrams inside the Physics Discovery Card canvas.
 */
export function drawScienceDiagram(canvas, kind) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Soft parchment card sky
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#eef9ff');
  bg.addColorStop(1, '#fff9ea');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ground stripe
  ctx.fillStyle = '#8fd47c';
  ctx.fillRect(0, h - 22, w, 22);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'parabola') {
    ctx.strokeStyle = '#ff8c3b';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(42, h - 32);
    ctx.quadraticCurveTo(w * 0.5, 10, w - 42, h - 32);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d97b38';
    ctx.beginPath();
    ctx.arc(w * 0.5, 42, 13, 0, Math.PI * 2);
    ctx.fill();
    // Gravity arrow
    ctx.strokeStyle = '#e84a5f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 58);
    ctx.lineTo(w * 0.5, 88);
    ctx.stroke();
    ctx.fillStyle = '#e84a5f';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('重力 g ↓', w * 0.5 + 8, 82);
  } else if (kind === 'gravity') {
    // Leaning tower + center of mass line
    ctx.save();
    ctx.translate(w * 0.45, h - 22);
    ctx.rotate(0.24);
    ctx.fillStyle = '#d9a462';
    ctx.strokeStyle = '#8a5d2e';
    ctx.lineWidth = 2;
    ctx.fillRect(-16, -88, 32, 88);
    ctx.strokeRect(-16, -88, 32, 88);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, -48, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ff4d6d';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.45 + 12, h - 68);
    ctx.lineTo(w * 0.45 + 12, h - 22);
    ctx.stroke();
    ctx.fillStyle = '#b9384f';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('重心偏出 → 倾倒!', w * 0.52, 46);
  } else if (kind === 'domino') {
    const xs = [60, 100, 142, 188];
    const angs = [0.65, 0.42, 0.2, 0];
    xs.forEach((x, i) => {
      ctx.save();
      ctx.translate(x, h - 22);
      ctx.rotate(angs[i]);
      ctx.fillStyle = '#d9a462';
      ctx.strokeStyle = '#8a5d2e';
      ctx.lineWidth = 2;
      ctx.fillRect(-6, -62, 12, 62);
      ctx.strokeRect(-6, -62, 12, 62);
      ctx.restore();
    });
    ctx.fillStyle = '#8e867c';
    ctx.beginPath();
    ctx.arc(232, h - 38, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'bounce') {
    ctx.fillStyle = '#ff6d8c';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h - 22, 34, 14, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#45b849';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(48, 34);
    ctx.lineTo(w * 0.5, h - 34);
    ctx.lineTo(w - 48, 34);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#2d7529';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('入射角 = 反射角', w * 0.5 - 46, 30);
  } else if (kind === 'momentum') {
    ctx.fillStyle = '#8e5a3b';
    ctx.beginPath();
    ctx.arc(w * 0.38, 44, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff7034';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.38, 70);
    ctx.lineTo(w * 0.38, 102);
    ctx.stroke();
    ctx.fillStyle = '#97a1ab';
    ctx.fillRect(w * 0.25, h - 38, 78, 16);
    ctx.fillStyle = '#6b3b1e';
    ctx.font = '700 13px sans-serif';
    ctx.fillText('p = m × v', w * 0.58, 56);
    ctx.font = '700 12px sans-serif';
    ctx.fillText('越重越快越有力!', w * 0.54, 78);
  } else if (kind === 'split') {
    ctx.strokeStyle = '#2ca9e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, h * 0.48);
    ctx.lineTo(120, h * 0.48);
    ctx.moveTo(120, h * 0.48);
    ctx.lineTo(228, 28);
    ctx.moveTo(120, h * 0.48);
    ctx.lineTo(234, h * 0.48);
    ctx.moveTo(120, h * 0.48);
    ctx.lineTo(228, h - 34);
    ctx.stroke();
    for (const [bx, by] of [[228, 28], [234, h * 0.48], [228, h - 34]]) {
      ctx.fillStyle = '#3eb6e8';
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'lever') {
    // Fulcrum triangle
    ctx.fillStyle = '#75827c';
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 16, h - 22);
    ctx.lineTo(w * 0.5, h - 52);
    ctx.lineTo(w * 0.5 + 16, h - 22);
    ctx.closePath();
    ctx.fill();
    // Tilted plank
    ctx.save();
    ctx.translate(w * 0.5, h - 52);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#d9a462';
    ctx.fillRect(-85, -6, 170, 12);
    ctx.restore();
    ctx.fillStyle = '#8e5a3b';
    ctx.beginPath();
    ctx.arc(w * 0.5 - 66, 46, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8e867c';
    ctx.beginPath();
    ctx.arc(w * 0.5 + 68, 36, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c45b20';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('↓ 下压', 34, 48);
    ctx.fillText('↑ 撬飞!', w - 72, 34);
  } else if (kind === 'friction') {
    ctx.strokeStyle = '#44a9d8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(52, 42);
    ctx.lineTo(w - 54, h - 26);
    ctx.stroke();
    ctx.fillStyle = '#8e867c';
    ctx.beginPath();
    ctx.arc(118, 52, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b7da8';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('低摩擦 · 加速滑行 >>>', 112, 34);
  } else if (kind === 'pendulum') {
    ctx.strokeStyle = '#6b944f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 16);
    ctx.lineTo(w * 0.5 + 48, 86);
    ctx.stroke();
    ctx.strokeStyle = '#ff9d3b';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(w * 0.5, 16, 86, 0.65, 2.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8c5426';
    ctx.beginPath();
    ctx.arc(w * 0.5 + 48, 86, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'pressure') {
    ctx.fillStyle = '#b574d8';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.48, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b574d8';
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + Math.cos(a) * 24, h * 0.48 + Math.sin(a) * 24);
      ctx.lineTo(w * 0.5 + Math.cos(a) * 44, h * 0.48 + Math.sin(a) * 44);
      ctx.stroke();
    }
  } else if (kind === 'chain') {
    for (const [cx, cy] of [[84, 72], [148, 56], [212, 72]]) {
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#d99a1e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 185, 45, 0.5)';
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Finale badge!
    ctx.fillStyle = '#ffe14d';
    ctx.strokeStyle = '#c47b10';
    ctx.lineWidth = 3;
    drawStarPath(ctx, w * 0.5, h * 0.46, 5, 34, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6b4212';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('小小物理探险家 · 毕业勋章!', w * 0.5, h - 32);
  }

  ctx.restore();
}
