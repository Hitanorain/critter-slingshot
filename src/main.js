import { WORLD, CHAPTERS, CRITTERS, SCORING } from './constants.js?v=5';
import { LEVELS, getLevelById } from './levels.js?v=5';
import { PhysicsWorld } from './physics.js?v=5';
import { StorybookRenderer, drawScienceDiagram } from './renderer.js?v=5';
import { FxManager } from './fx.js?v=5';
import { SoundEngine } from './audio.js?v=6';
import { VoiceNarrator } from './voice.js?v=6';

const STORAGE_KEY = 'critter_slingshot_save_v1';

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return { stars: {}, scores: {}, easyMode: true, easyDefaultV2: true, scienceMode: false };
}

function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

class CritterSlingshotGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new StorybookRenderer(this.canvas);
    this.fx = new FxManager();
    this.sound = new SoundEngine();
    this.voice = new VoiceNarrator({
      onStateChange: (speaking) => {
        this.sound.setBgmDucking(speaking);
        if (this.el?.btnHint) {
          this.el.btnHint.classList.toggle('speaking', speaking);
        }
      },
      onSubtitle: (text, key) => {
        this.lastVoiceKey = key;
        this._showHintToast(text);
      },
    });
    this.progress = loadProgress();
    if (!this.progress.easyDefaultV2) {
      this.progress.easyMode = true;
      this.progress.easyDefaultV2 = true;
      saveProgress(this.progress);
    }

    this.easyMode = Boolean(this.progress.easyMode);
    this.scienceMode = Boolean(this.progress.scienceMode);
    this.overviewMode = false;

    this.level = LEVELS[0];
    this.score = 0;
    this.continueCount = 0;
    this.lastOneSpoken = false;
    this.initialEnemyCount = 0;
    this.lastVoiceKey = null;
    this.queue = [];
    this.currentCritter = null;
    this.phase = 'menu'; // 'menu' | 'intro' | 'ready' | 'aiming' | 'flying' | 'settling' | 'won' | 'lost'
    this.settleFrames = 0;
    this.resultTimer = 0;
    this.introTimer = 0;

    // Camera state (world coords at viewport center + zoom)
    this.camera = { x: 840, y: 420, zoom: 0.96, targetX: 840, targetY: 420, targetZoom: 0.96 };

    // Aiming state
    this.aim = {
      active: false,
      pointerId: null,
      x: WORLD.slingshotX,
      y: WORLD.slingshotY,
      launch: null,
      trajectory: [],
    };

    // Camera drag state
    this.camDrag = {
      active: false,
      pointerId: null,
      lastX: 0,
      userPanned: false,
    };

    // Physics instance with FX & Audio callbacks
    this.physics = new PhysicsWorld({
      onBlockBreak: (x, y, mat) => {
        this.fx.spawnBlockBreak(x, y, mat);
        this.sound.breakBlock(mat);
      },
      onBlockHit: (mat, intensity, x, y) => {
        this.fx.spawnImpactDust(x, y, mat, intensity);
        this.sound.impact(mat, intensity);
      },
      onEnemyPop: (x, y) => {
        this.fx.spawnEnemyPop(x, y);
        this.sound.enemyPop();
        this._updateHud();
      },
      onStarfruit: (x, y) => {
        this.fx.spawnStarfruitCollect(x, y);
        this.sound.starfruit();
      },
      onBounce: (x, y) => {
        this.fx.spawnBounce(x, y);
        this.sound.bounce();
      },
      onExplosion: (x, y, radius, source) => {
        this.fx.spawnExplosion(x, y, radius, source);
        this.sound.explosion(source);
      },
      onAbility: (critterId, x, y) => {
        this.fx.spawnAbility(critterId, x, y);
        this.sound.ability(critterId);
      },
      onScore: (pts, x, y) => {
        this.score += pts;
        this.fx.spawnScore(pts, x, y);
        this._updateHud();
      },
    });

    this._cacheDom();
    this._bindEvents();
    this._renderModalsData();
    this._syncToggleButtons();

    // Load preview level 1 behind title screen (or jump straight to ?level=N)
    const params = new URLSearchParams(window.location.search);
    const paramLevel = parseInt(params.get('level'), 10);
    if (paramLevel >= 1 && paramLevel <= LEVELS.length) {
      this.startLevel(paramLevel);
    } else {
      this.physics.loadLevel(LEVELS[0]);
      this.queue = [...LEVELS[0].critters];
      this.currentCritter = this.queue.shift();
      this._setOverviewCamera(true);
    }

    this.lastTime = performance.now();
    this.accumulator = 0;
    requestAnimationFrame((t) => this._loop(t));
  }

  _cacheDom() {
    this.el = {
      hud: document.getElementById('hud'),
      levelBadge: document.getElementById('hud-level-badge'),
      levelName: document.getElementById('hud-level-name'),
      enemies: document.getElementById('hud-enemies'),
      score: document.getElementById('hud-score'),
      btnHome: document.getElementById('btn-home'),
      btnBackTitle: document.getElementById('btn-back-title'),
      btnEasy: document.getElementById('btn-easy'),
      btnScience: document.getElementById('btn-science'),
      btnOverview: document.getElementById('btn-overview'),
      btnHint: document.getElementById('btn-hint'),
      btnRestart: document.getElementById('btn-restart'),
      btnMute: document.getElementById('btn-mute'),
      critterBar: document.getElementById('critter-bar'),
      critterBadge: document.getElementById('critter-badge'),
      critterName: document.getElementById('critter-name'),
      critterTag: document.getElementById('critter-tag'),
      critterHint: document.getElementById('critter-ability-hint'),
      hintToast: document.getElementById('hint-toast'),
      hintText: document.getElementById('hint-text'),
      hintReplay: document.getElementById('hint-replay'),
      hintClose: document.getElementById('hint-close'),

      screenTitle: document.getElementById('screen-title'),
      screenLevels: document.getElementById('screen-levels'),
      screenVictory: document.getElementById('screen-victory'),
      screenRetry: document.getElementById('screen-retry'),
      screenNotebook: document.getElementById('screen-notebook'),
      screenCritters: document.getElementById('screen-critters'),

      notebookCount: document.getElementById('notebook-count'),
      titleCritterRow: document.getElementById('title-critter-row'),
      levelChapters: document.getElementById('level-chapters'),
      notebookGrid: document.getElementById('notebook-grid'),
      critterGuideGrid: document.getElementById('critter-guide-grid'),

      victoryStars: document.getElementById('victory-stars'),
      victoryTitle: document.getElementById('victory-title'),
      victoryScore: document.getElementById('victory-score'),
      victoryStarfruits: document.getElementById('victory-starfruits'),
      sciLawName: document.getElementById('sci-law-name'),
      sciLawEn: document.getElementById('sci-law-en'),
      sciDiagram: document.getElementById('sci-diagram-canvas'),
      sciSummary: document.getElementById('sci-summary'),
      sciReallife: document.getElementById('sci-reallife'),
      btnVictoryNext: document.getElementById('btn-victory-next'),
      retryRemaining: document.getElementById('retry-remaining'),
      retryHint: document.getElementById('retry-hint'),
      btnRetryContinue: document.getElementById('btn-retry-continue'),
      btnRetryEasy: document.getElementById('btn-retry-easy'),
    };
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.renderer.resize());

    // Title screen buttons
    document.getElementById('btn-play-now').addEventListener('click', () => {
      this.sound.unlock();
      this.voice.unlock();
      this.sound.uiClick();
      const nextUnfinished = LEVELS.find((l) => !this.progress.stars[l.id]) || LEVELS[0];
      this.startLevel(nextUnfinished.id);
    });
    document.getElementById('btn-open-levels').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.uiClick();
      this._openModal('screenLevels');
    });
    document.getElementById('btn-open-notebook').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.uiClick();
      this._renderModalsData();
      this._openModal('screenNotebook');
    });
    document.getElementById('btn-open-critters').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.uiClick();
      this._openModal('screenCritters');
    });

    // Modal close buttons
    document.getElementById('btn-close-levels').addEventListener('click', () => this._closeSubModal('screenLevels'));
    document.getElementById('btn-close-notebook').addEventListener('click', () => this._closeSubModal('screenNotebook'));
    document.getElementById('btn-close-critters').addEventListener('click', () => this._closeSubModal('screenCritters'));

    // HUD buttons
    this.el.btnBackTitle.addEventListener('click', () => {
      this.sound.uiClick();
      this.goToTitle();
    });
    this.el.btnHome.addEventListener('click', () => {
      this.sound.uiClick();
      this.voice.stop();
      this._renderModalsData();
      this._openModal('screenLevels');
    });
    document.getElementById('btn-levels-title').addEventListener('click', () => {
      this.sound.uiClick();
      this.goToTitle();
    });
    document.getElementById('btn-victory-title').addEventListener('click', () => {
      this.sound.uiClick();
      this.goToTitle();
    });
    document.getElementById('btn-retry-title').addEventListener('click', () => {
      this.sound.uiClick();
      this.goToTitle();
    });
    this.el.btnEasy.addEventListener('click', () => {
      this.sound.uiClick();
      this.easyMode = !this.easyMode;
      this.progress.easyMode = this.easyMode;
      saveProgress(this.progress);
      this._syncToggleButtons();
    });
    this.el.btnScience.addEventListener('click', () => {
      this.sound.uiClick();
      this.scienceMode = !this.scienceMode;
      this.progress.scienceMode = this.scienceMode;
      saveProgress(this.progress);
      this._syncToggleButtons();
    });
    this.el.btnOverview.addEventListener('click', () => {
      this.sound.uiClick();
      this.overviewMode = !this.overviewMode;
      this.camDrag.userPanned = false;
      this._syncToggleButtons();
      if (this.overviewMode) this._setOverviewCamera(false);
      else this._focusSlingshot();
    });
    this.el.btnHint.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.uiClick();
      this.voice.say(`level_${this.level.id}`, { showSubtitle: true });
    });
    this.el.hintReplay.addEventListener('click', () => {
      this.sound.unlock();
      const key = this.lastVoiceKey || `level_${this.level.id}`;
      this.voice.say(key, { showSubtitle: true });
    });
    this.el.hintClose.addEventListener('click', () => {
      this.el.hintToast.classList.add('hidden');
      this.voice.stop();
    });
    this.el.critterBar.addEventListener('click', () => {
      this.sound.unlock();
      this.sound.uiClick();
      const cid = this.currentCritter || this.physics.getLeadCritter()?.gameData?.critterId;
      if (cid) {
        this.voice.say(`critter_${cid}`, { showSubtitle: true });
      }
    });
    this.el.btnRestart.addEventListener('click', () => {
      this.sound.uiClick();
      this.startLevel(this.level.id);
    });
    this.el.btnMute.addEventListener('click', () => {
      this.sound.unlock();
      const nextMuted = !this.sound.muted;
      this.sound.setMuted(nextMuted);
      this.voice.setMuted(nextMuted);
      this.el.btnMute.textContent = nextMuted ? '🔇' : '🔊';
    });

    // Victory buttons
    document.getElementById('btn-victory-replay').addEventListener('click', () => {
      this.sound.uiClick();
      this.startLevel(this.level.id);
    });
    document.getElementById('btn-victory-levels').addEventListener('click', () => {
      this.sound.uiClick();
      this._renderModalsData();
      this._openModal('screenLevels');
    });
    this.el.btnVictoryNext.addEventListener('click', () => {
      this.sound.uiClick();
      const nextId = this.level.id < LEVELS.length ? this.level.id + 1 : 1;
      this.startLevel(nextId);
    });

    // Retry buttons
    this.el.btnRetryContinue.addEventListener('click', () => {
      this.sound.unlock();
      this.continueLevel(false);
    });
    document.getElementById('btn-retry-again').addEventListener('click', () => {
      this.sound.uiClick();
      this.startLevel(this.level.id);
    });
    this.el.btnRetryEasy.addEventListener('click', () => {
      this.sound.unlock();
      this.continueLevel(true);
    });

    // Pointer events on canvas
    this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));

    // Wheel zoom
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.phase === 'menu') return;
        e.preventDefault();
        this.overviewMode = false;
        this._syncToggleButtons();
        const delta = -Math.sign(e.deltaY) * 0.08;
        this.camera.targetZoom = Math.min(1.35, Math.max(0.68, this.camera.targetZoom + delta));
      },
      { passive: false }
    );

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (this.phase === 'menu') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.phase === 'flying' || this.phase === 'settling') {
          this.physics.activateAbility();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        this.startLevel(this.level.id);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this.el.btnOverview.click();
      } else if (e.key === 'm' || e.key === 'M') {
        this.el.btnMute.click();
      } else if (e.key === 'Escape') {
        this.el.btnHome.click();
      }
    });
  }

  _syncToggleButtons() {
    this.el.btnEasy.classList.toggle('active', this.easyMode);
    this.el.btnScience.classList.toggle('active', this.scienceMode);
    this.el.btnOverview.classList.toggle('active', this.overviewMode);
  }

  _hideAllOverlays() {
    this.el.screenTitle.classList.add('hidden');
    this.el.screenLevels.classList.add('hidden');
    this.el.screenVictory.classList.add('hidden');
    this.el.screenRetry.classList.add('hidden');
    this.el.screenNotebook.classList.add('hidden');
    this.el.screenCritters.classList.add('hidden');
  }

  _openModal(key) {
    this._hideAllOverlays();
    this.el[key].classList.remove('hidden');
    document.body.classList.remove('hall-hide');
  }

  _closeSubModal(key) {
    this.sound.uiClick();
    this.el[key].classList.add('hidden');
    if (this.phase === 'menu') {
      this.el.screenTitle.classList.remove('hidden');
      document.body.classList.remove('hall-hide');
    } else if (this.phase !== 'won' && this.phase !== 'lost') {
      document.body.classList.add('hall-hide');
    }
  }

  goToTitle() {
    this.phase = 'menu';
    this.voice.stop();
    this.aim.active = false;
    this.aim.trajectory = [];
    this.camDrag.active = false;
    this.el.hud.classList.add('hidden');
    this.el.critterBar.classList.add('hidden');
    this.el.hintToast.classList.add('hidden');
    this._renderModalsData();
    this._hideAllOverlays();
    this.el.screenTitle.classList.remove('hidden');
    document.body.classList.remove('hall-hide');
    this._setOverviewCamera(false);
  }

  _renderModalsData() {
    // 1. Notebook counter
    const unlockedCount = Object.keys(this.progress.stars).length;
    this.el.notebookCount.textContent = String(unlockedCount);

    // 2. Level map by chapters
    this.el.levelChapters.innerHTML = '';
    for (const ch of CHAPTERS) {
      const wrap = document.createElement('div');
      wrap.className = 'chapter-block';
      wrap.innerHTML = `<div class="chapter-head"><h3>${ch.name}</h3><span>${ch.subtitle}</span></div>`;
      const grid = document.createElement('div');
      grid.className = 'level-grid';

      for (const lvId of ch.levels) {
        const lv = getLevelById(lvId);
        const stars = this.progress.stars[lvId] || 0;
        const starStr = stars > 0 ? '⭐'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆';
        const btn = document.createElement('button');
        btn.className = 'level-tile' + (stars > 0 ? ' cleared' : '');
        btn.innerHTML = `
          <div class="level-tile-top">
            <span class="level-num">第 ${lv.id} 关</span>
            <span class="level-stars">${starStr}</span>
          </div>
          <div class="level-tile-name">${lv.name}</div>
          <div class="level-tile-law">🔬 ${lv.science.law}</div>
        `;
        btn.addEventListener('click', () => {
          this.sound.unlock();
          this.voice.unlock();
          this.sound.uiClick();
          this.startLevel(lv.id);
        });
        grid.appendChild(btn);
      }

      wrap.appendChild(grid);
      this.el.levelChapters.appendChild(wrap);
    }

    // 3. Science Notebook
    this.el.notebookGrid.innerHTML = '';
    for (const lv of LEVELS) {
      const unlocked = Boolean(this.progress.stars[lv.id]);
      const card = document.createElement('div');
      card.className = 'note-card' + (unlocked ? '' : ' locked');
      if (unlocked) {
        card.innerHTML = `
          <div class="note-head">
            <span class="science-pill">第 ${lv.id} 关</span>
            <strong>${lv.science.law}</strong>
          </div>
          <p>${lv.science.summary}</p>
          <p><strong>🌍 例子：</strong>${lv.science.realLife}</p>
        `;
      } else {
        card.innerHTML = `
          <div class="note-head">
            <span class="science-pill">第 ${lv.id} 关</span>
            <strong>🔒 ${lv.science.law}</strong>
          </div>
          <p>通关《${lv.name}》即可解锁这条物理小发现！</p>
        `;
      }
      this.el.notebookGrid.appendChild(card);
    }

    // 4. Title Screen & Critter Field Guide portraits (rendered with live 3D storybook art!)
    if (this.el.titleCritterRow) {
      this.el.titleCritterRow.innerHTML = '';
      for (const spec of Object.values(CRITTERS)) {
        const chip = document.createElement('span');
        chip.className = 'mini-chip';
        const cv = document.createElement('canvas');
        cv.width = 76;
        cv.height = 76;
        const cctx = cv.getContext('2d');
        const fitScale = spec.id === 'bear' ? 0.92 : spec.id === 'hummingbird' ? 1.15 : 1.02;
        this.renderer.drawCritter(cctx, spec.id, 39, 43, { scale: fitScale, mood: 'idle', time: 0 });
        chip.appendChild(cv);
        const lbl = document.createElement('span');
        lbl.textContent = spec.name;
        chip.appendChild(lbl);
        this.el.titleCritterRow.appendChild(chip);
      }
    }

    this.el.critterGuideGrid.innerHTML = '';
    for (const spec of Object.values(CRITTERS)) {
      const card = document.createElement('div');
      card.className = 'guide-card';
      card.innerHTML = `
        <div class="guide-head">
          <canvas class="guide-portrait" width="132" height="132"></canvas>
          <div>
            <strong>${spec.name} · ${spec.title}</strong>
            <div><span class="critter-tag">${spec.physicsTag}</span></div>
          </div>
        </div>
        <p>${spec.description}</p>
        <p><strong>✨ 技能（${spec.abilityName}）：</strong>${spec.abilityHint}</p>
      `;
      const pCanvas = card.querySelector('.guide-portrait');
      const pCtx = pCanvas.getContext('2d');
      const pScale = spec.id === 'bear' ? 1.55 : spec.id === 'hummingbird' ? 1.95 : 1.72;
      this.renderer.drawCritter(pCtx, spec.id, 68, 74, { scale: pScale, mood: 'idle', time: 0 });
      this.el.critterGuideGrid.appendChild(card);
    }
  }

  startLevel(levelId) {
    this.level = getLevelById(levelId);
    this.sound.setChapter(this.level.chapter);
    this.physics.loadLevel(this.level);
    this.fx.reset();

    this.score = 0;
    this.continueCount = 0;
    this.lastOneSpoken = false;
    this.initialEnemyCount = this.physics.getRemainingEnemyCount();
    this.queue = [...this.level.critters];
    this.currentCritter = this.queue.shift() || null;
    this.phase = 'intro';
    this.introTimer = 1.15;
    this.settleFrames = 0;
    this.resultTimer = 0;
    this.overviewMode = false;
    this.camDrag.userPanned = false;
    this.aim.active = false;
    this.aim.trajectory = [];

    this._hideAllOverlays();
    document.body.classList.add('hall-hide');
    this.el.hud.classList.remove('hidden');
    this.el.critterBar.classList.remove('hidden');
    this.el.hintToast.classList.add('hidden');

    // Start camera framing the fortress on the right, then smoothly glide to slingshot!
    this.camera.x = 1140;
    this.camera.y = 435;
    this.camera.zoom = 0.92;
    this.camera.targetX = 1140;
    this.camera.targetY = 435;
    this.camera.targetZoom = 0.92;

    this._syncToggleButtons();
    this._updateHud();
    this._updateCritterBar();

    // Auto-play gentle kid-friendly voice guide & subtitle at the start of every level!
    this.voice.say(`level_${this.level.id}`, { showSubtitle: true, delayMs: 260 });
  }

  _showHintToast(text) {
    this.el.hintText.textContent = text;
    this.el.hintToast.classList.remove('hidden');
  }

  _updateHud() {
    this.el.levelBadge.textContent = `第 ${this.level.id} 关`;
    this.el.levelName.textContent = this.level.name;
    this.el.enemies.textContent = String(this.physics.getRemainingEnemyCount());
    this.el.score.textContent = String(this.score);
  }

  _updateCritterBar() {
    const id = this.currentCritter || this.physics.getLeadCritter()?.gameData?.critterId;
    if (!id) {
      this.el.critterBar.classList.add('hidden');
      return;
    }
    const spec = CRITTERS[id];
    this.el.critterBar.classList.remove('hidden');
    // Draw exact in-game 3D-shaded character avatar into the HUD badge canvas!
    const bctx = this.el.critterBadge.getContext('2d');
    if (bctx) {
      bctx.clearRect(0, 0, 104, 104);
      const bScale = id === 'bear' ? 1.24 : id === 'hummingbird' ? 1.55 : 1.38;
      this.renderer.drawCritter(bctx, id, 54, 58, { scale: bScale, mood: 'idle', time: 0 });
    }
    this.el.critterName.textContent = `${spec.name} · ${spec.title}`;
    this.el.critterTag.textContent = spec.physicsTag;
    this.el.critterHint.textContent =
      this.phase === 'flying'
        ? `⚡ 点击屏幕或按空格：${spec.abilityName}！`
        : `${spec.abilityHint}（还剩 ${this.queue.length + (this.currentCritter ? 1 : 0)} 只萌兽）`;
  }

  _setOverviewCamera(instant = false) {
    this.camera.targetX = 850;
    this.camera.targetY = 415;
    this.camera.targetZoom = 0.72;
    if (instant) {
      this.camera.x = this.camera.targetX;
      this.camera.y = this.camera.targetY;
      this.camera.zoom = this.camera.targetZoom;
    }
  }

  _focusSlingshot() {
    this.camera.targetX = 720;
    this.camera.targetY = 430;
    this.camera.targetZoom = 0.91;
  }

  _onPointerDown(e) {
    if (this.phase === 'menu' || this.phase === 'won' || this.phase === 'lost') return;
    this.sound.unlock();
    this.voice.unlock();

    // Skip intro pan immediately on touch/click
    if (this.phase === 'intro') {
      this.phase = 'ready';
      this._focusSlingshot();
    }

    // Mid-air or settling ability trigger!
    if (this.phase === 'flying' || this.phase === 'settling') {
      const triggered = this.physics.activateAbility();
      if (triggered) {
        this._updateCritterBar();
        return;
      }
    }

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wpos = this.renderer.screenToWorld(sx, sy, this.camera);

    // Check generous slingshot grab zone when ready
    if (this.phase === 'ready' && this.currentCritter) {
      const dist = Math.hypot(wpos.x - WORLD.slingshotX, wpos.y - WORLD.slingshotY);
      if (dist < 136) {
        this.aim.active = true;
        this.aim.pointerId = e.pointerId;
        this.phase = 'aiming';
        this.overviewMode = false;
        this.camDrag.userPanned = false;
        this._syncToggleButtons();
        this._updateAimPosition(wpos.x, wpos.y);
        return;
      }
    }

    // Otherwise start smooth horizontal camera pan
    this.camDrag.active = true;
    this.camDrag.pointerId = e.pointerId;
    this.camDrag.lastX = e.clientX;
    this.camDrag.userPanned = true;
    this.overviewMode = false;
    this._syncToggleButtons();
  }

  _onPointerMove(e) {
    if (this.aim.active && e.pointerId === this.aim.pointerId) {
      const rect = this.canvas.getBoundingClientRect();
      const wpos = this.renderer.screenToWorld(e.clientX - rect.left, e.clientY - rect.top, this.camera);
      this._updateAimPosition(wpos.x, wpos.y);
      return;
    }

    if (this.camDrag.active && e.pointerId === this.camDrag.pointerId) {
      const dx = e.clientX - this.camDrag.lastX;
      this.camDrag.lastX = e.clientX;
      this.camera.targetX = Math.min(1320, Math.max(460, this.camera.targetX - dx * 1.15));
    }
  }

  _onPointerUp(e) {
    if (this.camDrag.active && e.pointerId === this.camDrag.pointerId) {
      this.camDrag.active = false;
      this.camDrag.pointerId = null;
    }

    if (!this.aim.active || e.pointerId !== this.aim.pointerId) return;

    this.aim.active = false;
    this.aim.pointerId = null;

    const pullDist = Math.hypot(this.aim.x - WORLD.slingshotX, this.aim.y - WORLD.slingshotY);
    if (pullDist < WORLD.minPull || !this.aim.launch) {
      // Cancelled pull — snap back gently
      this.phase = 'ready';
      this.aim.x = WORLD.slingshotX;
      this.aim.y = WORLD.slingshotY;
      this.aim.trajectory = [];
      return;
    }

    // LAUNCH!
    const critterId = this.currentCritter;
    this.currentCritter = null;
    this.physics.launchCritter(critterId, this.aim.x, this.aim.y, this.aim.launch.vx, this.aim.launch.vy);
    this.sound.launch(critterId);
    this.phase = 'flying';
    this.settleFrames = 0;
    this.aim.trajectory = [];
    this.el.hintToast.classList.add('hidden');
    this._updateCritterBar();
  }

  _updateAimPosition(wx, wy) {
    let dx = wx - WORLD.slingshotX;
    let dy = wy - WORLD.slingshotY;
    const dist = Math.hypot(dx, dy);
    if (dist > WORLD.maxPull) {
      dx = (dx / dist) * WORLD.maxPull;
      dy = (dy / dist) * WORLD.maxPull;
    }
    // Keep pouch above ground
    const ny = Math.min(WORLD.groundY - 26, WORLD.slingshotY + dy);
    dy = ny - WORLD.slingshotY;

    this.aim.x = WORLD.slingshotX + dx;
    this.aim.y = WORLD.slingshotY + dy;

    const clampedDist = Math.hypot(dx, dy);
    if (clampedDist >= WORLD.minPull) {
      this.sound.stretchTick(clampedDist / WORLD.maxPull);
      this.aim.launch = this.physics.computeLaunchVelocity(dx, dy);
      const previewSteps = this.easyMode ? 76 : 38;
      this.aim.trajectory = this.physics.predictTrajectory(
        this.currentCritter,
        this.aim.x,
        this.aim.y,
        this.aim.launch.vx,
        this.aim.launch.vy,
        previewSteps,
        this.easyMode
      );
    } else {
      this.aim.launch = null;
      this.aim.trajectory = [];
    }

    // Gently frame the field while pulling back so kids see where they're aiming!
    this.camera.targetX = 748;
    this.camera.targetY = 428;
    this.camera.targetZoom = 0.89;
  }

  _updateCamera(dt) {
    if (this.phase === 'intro') {
      this.introTimer -= dt;
      if (this.introTimer <= 0) {
        this.phase = 'ready';
        this._focusSlingshot();
      }
    } else if (this.phase === 'flying' && !this.overviewMode) {
      const lead = this.physics.getLeadCritter();
      if (lead) {
        const targetX = Math.min(1240, Math.max(660, lead.position.x + 150));
        this.camera.targetX = targetX;
        this.camera.targetY = 430;
        this.camera.targetZoom = 0.90;
      }
    } else if (this.phase === 'ready' && !this.overviewMode && !this.camDrag.userPanned) {
      this._focusSlingshot();
    }

    const smooth = 1 - Math.pow(0.015, dt);
    this.camera.x += (this.camera.targetX - this.camera.x) * smooth;
    this.camera.y += (this.camera.targetY - this.camera.y) * smooth;
    this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * smooth;
  }

  _stepGameLogic() {
    this.physics.step();

    if (this.phase === 'flying' || this.phase === 'settling') {
      // Check instant victory once all enemies are popped and things calm down briefly
      if (this.physics.getRemainingEnemyCount() === 0) {
        this.resultTimer++;
        if (this.resultTimer > 55) {
          this._triggerVictory();
        }
        return;
      }

      if (this.physics.isSettled()) {
        this.settleFrames++;
        if (this.settleFrames > 28) {
          // Save ghost breadcrumb trail of the shot that just finished
          const lead = this.physics.getLeadCritter();
          if (lead && lead.gameData.trail.length > 4) {
            this.fx.saveGhostTrail(lead.gameData.trail);
          }

          if (this.queue.length > 0) {
            this.currentCritter = this.queue.shift();
            this.phase = 'ready';
            this.settleFrames = 0;
            this.camDrag.userPanned = false;
            this._focusSlingshot();
            this._updateCritterBar();

            // Gentle voice cheer when down to the very last cloud imp!
            if (
              !this.lastOneSpoken &&
              this.initialEnemyCount >= 2 &&
              this.physics.getRemainingEnemyCount() === 1
            ) {
              this.lastOneSpoken = true;
              this.voice.say('last_one', { showSubtitle: true, delayMs: 180 });
            }
          } else {
            this._triggerRetry();
          }
        }
      } else {
        this.settleFrames = 0;
      }
    }
  }

  _triggerVictory() {
    this.phase = 'won';
    this.sound.victory();

    // Award bonus points for unused critters (on clean clears without reinforcements)!
    const unused = this.queue.length + (this.currentCritter ? 1 : 0);
    if (unused > 0 && this.continueCount === 0) {
      this.score += unused * SCORING.unusedCritter;
      this._updateHud();
    }

    const [t1, t2, t3] = this.level.starThresholds;
    const stars = this.score >= t3 ? 3 : this.score >= t2 ? 2 : 1;

    // Save high score & stars
    this.progress.stars[this.level.id] = Math.max(this.progress.stars[this.level.id] || 0, stars);
    this.progress.scores[this.level.id] = Math.max(this.progress.scores[this.level.id] || 0, this.score);
    saveProgress(this.progress);

    // Populate Victory + Physics Discovery Card!
    this.el.victoryStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    this.el.victoryTitle.textContent =
      this.level.id === LEVELS.length ? '🎉 恭喜通关全部 12 关！' : `第 ${this.level.id} 关 闯关成功！`;
    this.el.victoryScore.textContent = String(this.score);
    this.el.victoryStarfruits.textContent = `${this.physics.getCollectedStarfruitCount()}/${this.physics.starfruits.length}`;

    this.el.sciLawName.textContent = this.level.science.law;
    this.el.sciLawEn.textContent = this.level.science.enTag;
    this.el.sciSummary.textContent = this.level.science.summary;
    this.el.sciReallife.textContent = this.level.science.realLife;
    drawScienceDiagram(this.el.sciDiagram, this.level.science.diagram);

    this.el.btnVictoryNext.textContent = this.level.id < LEVELS.length ? '下一关 ➡️' : '🏆 从头重温';
    document.body.classList.remove('hall-hide');
    this.el.screenVictory.classList.remove('hidden');

    const winKey = `win_${(this.level.id - 1) % 3}`;
    this.voice.say(winKey, { showSubtitle: false, delayMs: 520 });
  }

  _pickReinforcements() {
    const id = this.level.id;
    if (this.continueCount === 0) {
      return this.level.critters.slice(0, 2);
    }
    if (id === 4 || id === 8) {
      return ['frog', 'hedgehog'];
    }
    if (id === 6) {
      return ['hummingbird', 'hedgehog'];
    }
    return this.continueCount % 2 === 1 ? ['bear', 'hedgehog'] : ['hummingbird', 'frog'];
  }

  continueLevel(enableEasy = false) {
    if (this.phase !== 'lost') return;
    if (enableEasy) {
      this.easyMode = true;
      this.progress.easyMode = true;
      saveProgress(this.progress);
      this._syncToggleButtons();
    }

    const reinforcements = this._pickReinforcements();
    this.continueCount++;
    this.physics.retireActiveCritters();

    this.queue = [...reinforcements];
    this.currentCritter = this.queue.shift() || null;
    this.phase = 'ready';
    this.settleFrames = 0;
    this.resultTimer = 0;
    this.overviewMode = false;
    this.camDrag.userPanned = false;
    this.aim.active = false;
    this.aim.trajectory = [];

    this._hideAllOverlays();
    document.body.classList.add('hall-hide');
    this._syncToggleButtons();
    this._focusSlingshot();
    this._updateHud();
    this._updateCritterBar();

    this.sound.reinforce();
    this.fx.spawnReinforcements(WORLD.slingshotX, WORLD.slingshotY - 12, reinforcements.length);
    this.voice.say('reinforce_go', { showSubtitle: true, delayMs: 420 });
  }

  _triggerRetry() {
    this.phase = 'lost';
    this.sound.retry();
    const remain = this.physics.getRemainingEnemyCount();
    const nextPair = this._pickReinforcements();
    const badges = nextPair.map((cid) => CRITTERS[cid]?.badge || '🐾').join('');
    this.el.retryRemaining.textContent = `还剩 ${remain} 只贪吃小云怪，继续派萌兽增援就能通关啦！`;
    this.el.retryHint.textContent = `💡 小提示：${this.level.hint}`;
    this.el.btnRetryContinue.textContent = `🐾 接着打（派 ${badges} +2 援军）`;
    this.el.btnRetryEasy.classList.toggle('hidden', this.easyMode);
    document.body.classList.remove('hall-hide');
    this.el.screenRetry.classList.remove('hidden');
    this.voice.say('retry_encourage', { showSubtitle: false, delayMs: 360 });
  }

  _loop(now) {
    const dtMs = Math.min(50, now - this.lastTime);
    this.lastTime = now;
    const dtSec = dtMs / 1000;

    if (this.phase !== 'menu') {
      this.accumulator += dtMs;
      let guard = 0;
      while (this.accumulator >= WORLD.fixedDt && guard < 4) {
        this._stepGameLogic();
        this.accumulator -= WORLD.fixedDt;
        guard++;
      }
    }

    this.fx.update(dtSec);
    this._updateCamera(dtSec);

    this.renderer.render(
      {
        level: this.level,
        physics: this.physics,
        fx: this.fx,
        camera: this.camera,
        aim: this.aim,
        queue: this.queue,
        currentCritter: this.currentCritter,
        phase: this.phase,
        easyMode: this.easyMode,
        scienceMode: this.scienceMode,
      },
      dtSec
    );

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__critterGame = new CritterSlingshotGame();
});
