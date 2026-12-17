import { WORLD, CRITTERS, MATERIALS, SCORING } from './constants.js?v=5';

// Matter is loaded globally via vendor/matter/matter.min.js (or passed in for headless testing)
function getMatter(injected) {
  const M = injected || (typeof window !== 'undefined' ? window.Matter : null);
  if (!M) throw new Error('Matter.js is not loaded');
  return M;
}

export class PhysicsWorld {
  constructor(callbacks = {}, injectedMatter = null) {
    this.Matter = getMatter(injectedMatter);
    this.cb = callbacks; // { onBlockBreak, onBlockHit, onEnemyPop, onStarfruit, onBounce, onExplosion, onAbility, onScore }

    this.engine = null;
    this.world = null;

    this.blocks = [];       // dynamic & static rect blocks (wood/ice/stone/solid/iceSlope)
    this.bouncyPads = [];   // static trampoline mushrooms
    this.enemies = [];      // cloud imps
    this.boulders = [];     // rolling stones
    this.puffberries = [];  // explosive dandelion berries
    this.starfruits = [];   // collectible sensors { x, y, r, collected, anim }
    this.seesaws = [];      // { body, constraint, pivotX, pivotY, w, h }
    this.pendulums = [];    // { bob, constraint, anchorX, anchorY, length, bobR }
    this.activeCritters = []; // currently launched critter bodies (1, or 3 when split)
    this.retiredCritters = []; // older critters left resting briefly

    this.graceFrames = 0;
    this.stepCount = 0;
    this.lastImpactSoundFrame = -10;
    this.pendingExplosions = [];
    this.pendingRemovals = new Set();
  }

  loadLevel(levelData) {
    const { Engine, World, Bodies, Body, Constraint, Events } = this.Matter;

    if (this.engine) {
      World.clear(this.engine.world, false);
      Engine.clear(this.engine);
    }

    this.engine = Engine.create({
      gravity: { x: 0, y: WORLD.gravityY, scale: 0.001 },
      positionIterations: 10,
      velocityIterations: 8,
      constraintIterations: 4,
    });
    this.world = this.engine.world;

    this.blocks = [];
    this.bouncyPads = [];
    this.enemies = [];
    this.boulders = [];
    this.puffberries = [];
    this.starfruits = [];
    this.seesaws = [];
    this.pendulums = [];
    this.activeCritters = [];
    this.retiredCritters = [];
    this.pendingExplosions = [];
    this.pendingRemovals = new Set();
    this.graceFrames = 45;
    this.stepCount = 0;

    // Ground + far invisible boundaries so objects don't fall off endlessly to the left
    const ground = Bodies.rectangle(
      WORLD.width / 2,
      WORLD.groundY + 60,
      WORLD.width + 600,
      120,
      {
        isStatic: true,
        friction: 0.72,
        frictionStatic: 0.9,
        restitution: 0.22,
        label: 'ground',
      }
    );
    ground.gameData = { kind: 'ground' };

    const leftWall = Bodies.rectangle(-160, WORLD.height / 2, 100, WORLD.height * 2, {
      isStatic: true,
      label: 'wall',
    });
    leftWall.gameData = { kind: 'wall' };

    World.add(this.world, [ground, leftWall]);

    // Populate level items
    for (const item of levelData.items) {
      this._spawnItem(item);
    }

    Events.on(this.engine, 'collisionStart', (ev) => this._handleCollisions(ev.pairs));
  }

  _spawnItem(item) {
    const { World, Bodies, Body, Constraint } = this.Matter;

    if (item.type === 'block') {
      const mat = MATERIALS[item.material] || MATERIALS.wood;
      const body = Bodies.rectangle(item.x, item.y, item.w, item.h, {
        isStatic: Boolean(item.isStatic || item.pinned || mat.hp === Infinity),
        angle: item.angle || 0,
        density: mat.density,
        friction: mat.friction,
        frictionStatic: mat.frictionStatic,
        restitution: mat.restitution,
        chamfer: { radius: 2 },
        label: 'block',
      });
      const maxHp = item.hp != null ? item.hp : mat.hp;
      body.gameData = {
        kind: 'block',
        material: item.material,
        w: item.w,
        h: item.h,
        hp: maxHp,
        maxHp,
        pinned: Boolean(item.pinned),
        hitFlash: 0,
      };
      World.add(this.world, body);
      this.blocks.push(body);
    } else if (item.type === 'bouncy') {
      const mat = MATERIALS.bouncy;
      const body = Bodies.rectangle(item.x, item.y, item.w, item.h, {
        isStatic: true,
        angle: item.angle || 0,
        friction: mat.friction,
        restitution: mat.restitution,
        chamfer: { radius: 8 },
        label: 'bouncy',
      });
      body.gameData = {
        kind: 'bouncy',
        material: 'bouncy',
        w: item.w,
        h: item.h,
        bounceAnim: 0,
      };
      World.add(this.world, body);
      this.bouncyPads.push(body);
    } else if (item.type === 'enemy') {
      const body = Bodies.circle(item.x, item.y, item.r, {
        density: 0.0022,
        friction: 0.55,
        frictionStatic: 0.75,
        restitution: 0.35,
        label: 'enemy',
      });
      const maxHp = item.variant === 'king' ? 16 : 10;
      body.gameData = {
        kind: 'enemy',
        r: item.r,
        variant: item.variant || 'cloud',
        hp: maxHp,
        maxHp,
        blinkTimer: Math.random() * 4,
        dizzy: 0,
        wobblePhase: Math.random() * Math.PI * 2,
      };
      World.add(this.world, body);
      this.enemies.push(body);
    } else if (item.type === 'boulder') {
      const mat = MATERIALS.boulder;
      const body = Bodies.circle(item.x, item.y, item.r, {
        density: item.density != null ? item.density : mat.density,
        friction: item.friction != null ? item.friction : mat.friction,
        frictionAir: 0.002,
        restitution: mat.restitution,
        label: 'boulder',
      });
      body.gameData = {
        kind: 'boulder',
        r: item.r,
        material: 'boulder',
      };
      World.add(this.world, body);
      this.boulders.push(body);
    } else if (item.type === 'puffberry') {
      const mat = MATERIALS.puffberry;
      const body = Bodies.circle(item.x, item.y, item.r, {
        density: mat.density,
        friction: mat.friction,
        frictionStatic: mat.frictionStatic,
        restitution: mat.restitution,
        label: 'puffberry',
      });
      body.gameData = {
        kind: 'puffberry',
        r: item.r,
        hp: mat.hp,
        maxHp: mat.hp,
        pulse: Math.random() * Math.PI * 2,
      };
      World.add(this.world, body);
      this.puffberries.push(body);
    } else if (item.type === 'starfruit') {
      this.starfruits.push({
        x: item.x,
        y: item.y,
        r: item.r || 19,
        collected: false,
        phase: Math.random() * Math.PI * 2,
      });
    } else if (item.type === 'seesaw') {
      const mat = MATERIALS[item.material] || MATERIALS.wood;
      // Compound body: main plank + small stopper lip on right tip so a resting boulder won't roll off before launch
      const plank = Bodies.rectangle(item.x, item.y, item.w, item.h, {
        density: 0.0032,
        friction: 0.55,
        restitution: 0.2,
      });
      const rightLip = Bodies.rectangle(
        item.x + item.w / 2 - 5,
        item.y - item.h / 2 - 7,
        10,
        14,
        {
          density: 0.001,
          friction: 0.5,
        }
      );
      const compound = Body.create({
        parts: [plank, rightLip],
        frictionAir: 0.014,
        label: 'seesaw',
      });
      // Pin at exact plank center (not compound centroid) so lever arms remain balanced
      const localOffsetX = item.x - compound.position.x;
      const localOffsetY = item.y - compound.position.y;
      const pivot = Constraint.create({
        pointA: { x: item.x, y: item.y },
        bodyB: compound,
        pointB: { x: localOffsetX, y: localOffsetY },
        stiffness: 1,
        length: 0,
      });
      compound.gameData = {
        kind: 'seesaw',
        material: item.material || 'wood',
        w: item.w,
        h: item.h,
        pivotX: item.x,
        pivotY: item.y,
        localOffsetX,
        localOffsetY,
      };
      World.add(this.world, [compound, pivot]);
      this.seesaws.push({
        body: compound,
        constraint: pivot,
        pivotX: item.x,
        pivotY: item.y,
        w: item.w,
        h: item.h,
      });
    } else if (item.type === 'pendulum') {
      const ang = item.startAngle || 0;
      const bobX = item.anchorX + Math.sin(ang) * item.length;
      const bobY = item.anchorY + Math.cos(ang) * item.length;
      const bob = Bodies.circle(bobX, bobY, item.bobR, {
        density: 0.012,
        friction: 0.25,
        frictionAir: 0.0015,
        restitution: 0.45,
        label: 'pendulum',
      });
      bob.gameData = {
        kind: 'pendulum',
        r: item.bobR,
        anchorX: item.anchorX,
        anchorY: item.anchorY,
      };
      const rope = Constraint.create({
        pointA: { x: item.anchorX, y: item.anchorY },
        bodyB: bob,
        stiffness: 0.98,
        length: item.length,
      });
      World.add(this.world, [bob, rope]);
      this.pendulums.push({
        bob,
        constraint: rope,
        anchorX: item.anchorX,
        anchorY: item.anchorY,
        length: item.length,
        bobR: item.bobR,
      });
    }
  }

  computeLaunchVelocity(pullDx, pullDy) {
    // pullDx, pullDy is vector from slingshot center TO dragged pouch (usually negative X)
    // Launch is opposite to pull!
    const dist = Math.hypot(pullDx, pullDy);
    const clamped = Math.min(dist, WORLD.maxPull);
    if (dist < 0.001) return { vx: 0, vy: 0, speed: 0, angleDeg: 0 };
    const vx = (-pullDx / dist) * clamped * WORLD.launchSpeedScale;
    const vy = (-pullDy / dist) * clamped * WORLD.launchSpeedScale;
    const speed = Math.hypot(vx, vy);
    const angleDeg = Math.round((-Math.atan2(vy, vx) * 180) / Math.PI);
    return { vx, vy, speed, angleDeg };
  }

  /**
   * Predicts exact Matter.js ballistic trajectory for the given critter & launch velocity.
   * Matches Matter.Body.update sub-stepped gravity + air drag closely.
   */
  predictTrajectory(critterId, startX, startY, vx, vy, steps = 42, allowBouncePreview = false) {
    const spec = CRITTERS[critterId] || CRITTERS.squirrel;
    const points = [];
    let x = startX;
    let y = startY;
    let cvx = vx;
    let cvy = vy;

    const subDt = WORLD.fixedDt / WORLD.subSteps;
    const timeScale = subDt / (1000 / 60);
    const airFactor = 1 - spec.frictionAir * timeScale;
    const gPerSub = WORLD.gravityY * 0.001 * subDt * subDt;

    let bounced = false;
    for (let i = 0; i < steps; i++) {
      for (let s = 0; s < WORLD.subSteps; s++) {
        cvx *= airFactor;
        cvy = cvy * airFactor + gPerSub;
        x += cvx * timeScale;
        y += cvy * timeScale;

        // Ground or bouncy pad check
        if (y + spec.radius >= WORLD.groundY) {
          if (allowBouncePreview && !bounced) {
            bounced = true;
            y = WORLD.groundY - spec.radius;
            // Check if hitting a bouncy pad near ground
            let bounceMult = Math.max(0.45, spec.restitution);
            for (const pad of this.bouncyPads) {
              if (Math.abs(x - pad.position.x) < pad.gameData.w * 0.6 && Math.abs(y - pad.position.y) < 42) {
                bounceMult = 1.18;
                break;
              }
            }
            cvy = -Math.abs(cvy) * bounceMult;
            cvx *= 0.9;
          } else {
            return points;
          }
        }
      }
      if (i % 2 === 0) {
        points.push({ x, y, bounced });
      }
    }
    return points;
  }

  launchCritter(critterId, startX, startY, vx, vy) {
    const { World, Bodies, Body } = this.Matter;
    const spec = CRITTERS[critterId] || CRITTERS.squirrel;

    // Move previous active critters to retired list
    this.retireActiveCritters();

    const body = Bodies.circle(startX, startY, spec.radius, {
      density: spec.density,
      restitution: spec.restitution,
      friction: spec.friction,
      frictionAir: spec.frictionAir,
      label: 'critter',
    });
    body.gameData = {
      kind: 'critter',
      critterId,
      r: spec.radius,
      abilityUsed: false,
      hasCollided: false,
      trail: [],
      age: 0,
      puffTimer: 0,
      slamActive: false,
      powerDash: false,
      superBounce: false,
      isClone: false,
    };

    World.add(this.world, body);
    Body.setVelocity(body, { x: vx, y: vy });
    this.activeCritters.push(body);
    return body;
  }

  activateAbility() {
    const { World, Bodies, Body } = this.Matter;
    if (this.activeCritters.length === 0) return false;
    const lead = this.activeCritters[0];
    const data = lead.gameData;
    if (!data || data.abilityUsed) return false;

    const id = data.critterId;
    // Hedgehog can puff even after landing; Frog can super-bounce anytime while moving; others are mid-air abilities
    if (id !== 'hedgehog' && id !== 'frog' && data.hasCollided) return false;

    data.abilityUsed = true;
    const pos = lead.position;
    const vel = lead.velocity;

    if (id === 'squirrel') {
      const speed = Math.hypot(vel.x, vel.y) || 1;
      const nx = vel.x / speed;
      const ny = vel.y / speed;
      data.powerDash = true;
      Body.setVelocity(lead, {
        x: vel.x + nx * 8.4,
        y: vel.y + ny * 5.0 - 1.35,
      });
      this.cb.onAbility?.('squirrel', pos.x, pos.y);
      return true;
    }

    if (id === 'frog') {
      lead.restitution = 1.06;
      data.superBounce = true;
      Body.setVelocity(lead, {
        x: vel.x * 1.18,
        y: vel.y + 3.2,
      });
      this.cb.onAbility?.('frog', pos.x, pos.y);
      return true;
    }

    if (id === 'bear') {
      data.slamActive = true;
      Body.setVelocity(lead, {
        x: vel.x * 0.18,
        y: Math.max(vel.y + 14, 19.5),
      });
      this.cb.onAbility?.('bear', pos.x, pos.y);
      return true;
    }

    if (id === 'hummingbird') {
      const baseAngle = Math.atan2(vel.y, vel.x);
      const baseSpeed = Math.max(Math.hypot(vel.x, vel.y) * 1.18, 12.2);
      const spec = CRITTERS.hummingbird;
      const offsets = [-0.18, 0.18];

      // Slight forward boost for center bird too
      Body.setVelocity(lead, {
        x: Math.cos(baseAngle) * baseSpeed,
        y: Math.sin(baseAngle) * baseSpeed,
      });

      for (const dAng of offsets) {
        const ang = baseAngle + dAng;
        const clone = Bodies.circle(
          pos.x + Math.cos(ang) * 8,
          pos.y + Math.sin(ang) * 18,
          spec.radius * 0.96,
          {
            density: spec.density,
            restitution: spec.restitution,
            friction: spec.friction,
            frictionAir: spec.frictionAir,
            label: 'critter',
          }
        );
        clone.gameData = {
          kind: 'critter',
          critterId: 'hummingbird',
          r: spec.radius * 0.96,
          abilityUsed: true,
          hasCollided: false,
          trail: [],
          age: 0,
          puffTimer: 0,
          slamActive: false,
          powerDash: false,
          superBounce: false,
          isClone: true,
        };
        World.add(this.world, clone);
        Body.setVelocity(clone, {
          x: Math.cos(ang) * baseSpeed,
          y: Math.sin(ang) * baseSpeed,
        });
        this.activeCritters.push(clone);
      }
      this.cb.onAbility?.('hummingbird', pos.x, pos.y);
      return true;
    }

    if (id === 'hedgehog') {
      data.puffTimer = 1.0;
      this.triggerShockwave(pos.x, pos.y, 255, 0.112, 54, 'hedgehog');
      this.cb.onAbility?.('hedgehog', pos.x, pos.y);
      return true;
    }

    return false;
  }

  triggerShockwave(cx, cy, radius, forceMag, maxDamage, source = 'puffberry') {
    const { Body } = this.Matter;
    const targets = [
      ...this.blocks.filter((b) => !b.isStatic),
      ...this.enemies,
      ...this.boulders,
      ...this.puffberries,
    ];

    for (const body of targets) {
      if (this.pendingRemovals.has(body)) continue;
      const dx = body.position.x - cx;
      const dy = body.position.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 1) continue;

      const falloff = 1 - dist / radius;
      const nx = dx / dist;
      const ny = dy / dist;
      const impulse = forceMag * (0.45 + 0.55 * falloff) * body.mass;
      Body.setVelocity(body, {
        x: body.velocity.x + nx * impulse * 5.2,
        y: body.velocity.y + (ny - 0.35) * impulse * 5.2,
      });

      const dmg = maxDamage * (0.4 + 0.6 * falloff);
      if (body.gameData?.kind === 'block') {
        this._damageBlock(body, dmg);
      } else if (body.gameData?.kind === 'enemy') {
        this._damageEnemy(body, dmg * 1.35);
      } else if (body.gameData?.kind === 'puffberry' && dist > 5) {
        this._damagePuffberry(body, dmg * 1.65);
      }
    }

    this.cb.onExplosion?.(cx, cy, radius, source);
  }

  _handleCollisions(pairs) {
    if (this.graceFrames > 0) return;

    for (const pair of pairs) {
      const a = pair.bodyA.parent || pair.bodyA;
      const b = pair.bodyB.parent || pair.bodyB;
      const da = a.gameData;
      const db = b.gameData;
      if (!da || !db) continue;

      const rvx = a.velocity.x - b.velocity.x;
      const rvy = a.velocity.y - b.velocity.y;
      const relSpeed = Math.hypot(rvx, rvy);

      // Mark critter as having collided + Bear slam / Squirrel dash shockwaves
      for (const [self, other] of [[a, b], [b, a]]) {
        if (self.gameData?.kind === 'critter') {
          if (!self.gameData.hasCollided && other.gameData?.kind !== 'critter' && relSpeed > 1.0) {
            self.gameData.hasCollided = true;
            if (self.gameData.slamActive) {
              self.gameData.slamActive = false;
              this.pendingExplosions.push({
                x: self.position.x,
                y: self.position.y,
                radius: 185,
                force: 0.075,
                dmg: 48,
                source: 'slam',
              });
            }
          }
          if (self.gameData.powerDash && other.gameData?.kind !== 'critter' && relSpeed > 2.0) {
            self.gameData.powerDash = false;
            this.pendingExplosions.push({
              x: self.position.x,
              y: self.position.y,
              radius: 112,
              force: 0.042,
              dmg: 22,
              source: 'dash',
            });
          }
        }
      }

      // Bouncy mushroom pad boost!
      if (da.kind === 'bouncy' || db.kind === 'bouncy') {
        const pad = da.kind === 'bouncy' ? a : b;
        const mover = pad === a ? b : a;
        if (!mover.isStatic && relSpeed > 1.4) {
          this._applyBouncyPad(pad, mover);
        }
        continue;
      }

      if (relSpeed < 1.75) continue;

      // Play velocity-scaled impact sound (rate limited)
      if (relSpeed > 3.2 && this.stepCount - this.lastImpactSoundFrame > 3) {
        this.lastImpactSoundFrame = this.stepCount;
        const mat = da.material || db.material || 'wood';
        this.cb.onBlockHit?.(mat, Math.min(1, relSpeed / 14), (a.position.x + b.position.x) / 2, (a.position.y + b.position.y) / 2);
      }

      // Compute momentum-weighted damage for both bodies
      this._resolveImpact(a, b, relSpeed);
      this._resolveImpact(b, a, relSpeed);
    }
  }

  _applyBouncyPad(pad, mover) {
    const { Body } = this.Matter;
    const ang = pad.angle;
    // Pad upward normal is (sin(ang), -cos(ang))
    const nx = Math.sin(ang);
    const ny = -Math.cos(ang);
    const v = mover.velocity;
    const dot = v.x * nx + v.y * ny;

    // Reflect velocity along normal and boost gently
    let rx = v.x - 2 * dot * nx;
    let ry = v.y - 2 * dot * ny;
    const speed = Math.hypot(rx, ry);
    const boost = mover.gameData?.critterId === 'frog'
      ? (mover.gameData.superBounce ? 1.38 : 1.24)
      : 1.15;
    const targetSpeed = Math.min(Math.max(speed * boost, 11.5), 21);

    // Ensure velocity points outward along normal
    const outDot = rx * nx + ry * ny;
    if (outDot < 2) {
      rx += nx * 6;
      ry += ny * 6;
    }
    const normLen = Math.hypot(rx, ry) || 1;
    Body.setVelocity(mover, {
      x: (rx / normLen) * targetSpeed,
      y: (ry / normLen) * targetSpeed,
    });

    pad.gameData.bounceAnim = 1.0;
    this.cb.onBounce?.(pad.position.x, pad.position.y, mover.gameData?.critterId);
  }

  _resolveImpact(target, striker, relSpeed) {
    const td = target.gameData;
    const sd = striker.gameData;
    if (!td || (target.isStatic && !td.pinned)) return;
    if (td.pinned && sd?.kind === 'boulder' && relSpeed < 4.5) return;

    // Mass multiplier: heavier strikers hit harder; static ground/walls act as heavy immovable surfaces
    const strikerMass = striker.isStatic ? 12 : Math.min(striker.mass, 30);
    const massFactor = Math.sqrt(strikerMass / 4.5);
    let dmg = (relSpeed - 1.5) * 3.55 * massFactor;

    // Physics material affinities & kid-friendly boosted attack power!
    if (sd?.kind === 'critter') {
      dmg *= 1.28;
      if (sd.powerDash) dmg *= 1.35;
      if (sd.superBounce) dmg *= 1.35;
      if (sd.critterId === 'hummingbird' && td.material === 'ice') dmg *= 2.6;
      if (sd.critterId === 'hummingbird' && td.material === 'wood') dmg *= 1.35;
      if (sd.critterId === 'bear' && (td.material === 'stone' || td.material === 'wood')) dmg *= 2.15;
      if (sd.critterId === 'frog' && td.material === 'ice') dmg *= 1.5;
    }
    if (sd?.kind === 'boulder' || sd?.kind === 'pendulum') {
      dmg *= 2.1;
    }

    if (dmg <= 0.5) return;

    if (td.kind === 'block') {
      this._damageBlock(target, dmg);
    } else if (td.kind === 'enemy') {
      this._damageEnemy(target, dmg * 1.45);
    } else if (td.kind === 'puffberry') {
      this._damagePuffberry(target, dmg * 1.6);
    }
  }

  _damageBlock(body, dmg) {
    const d = body.gameData;
    if (!d || d.hp === Infinity || this.pendingRemovals.has(body)) return;
    d.hp -= dmg;
    d.hitFlash = 1.0;
    if (d.hp <= 0) {
      this.pendingRemovals.add(body);
      const mat = MATERIALS[d.material] || MATERIALS.wood;
      this.cb.onBlockBreak?.(body.position.x, body.position.y, d.material, d.w, d.h);
      if (mat.score > 0) this.cb.onScore?.(mat.score, body.position.x, body.position.y);
    }
  }

  _damageEnemy(body, dmg) {
    const d = body.gameData;
    if (!d || this.pendingRemovals.has(body)) return;
    d.hp -= dmg;
    d.dizzy = Math.min(1, d.dizzy + 0.65);
    if (d.hp <= 0) {
      this._popEnemy(body);
    }
  }

  _popEnemy(body) {
    if (this.pendingRemovals.has(body)) return;
    this.pendingRemovals.add(body);
    this.cb.onEnemyPop?.(body.position.x, body.position.y, body.gameData.variant);
    this.cb.onScore?.(SCORING.enemyPop, body.position.x, body.position.y);
  }

  _damagePuffberry(body, dmg) {
    const d = body.gameData;
    if (!d || this.pendingRemovals.has(body)) return;
    d.hp -= dmg;
    if (d.hp <= 0) {
      this.pendingRemovals.add(body);
      this.pendingExplosions.push({
        x: body.position.x,
        y: body.position.y,
        radius: 255,
        force: 0.115,
        dmg: 60,
        source: 'puffberry',
      });
      this.cb.onScore?.(MATERIALS.puffberry.score, body.position.x, body.position.y);
    }
  }

  step() {
    const { Engine, World } = this.Matter;
    const subDt = WORLD.fixedDt / WORLD.subSteps;
    for (let s = 0; s < WORLD.subSteps; s++) {
      Engine.update(this.engine, subDt);
    }

    this.stepCount++;
    if (this.graceFrames > 0) this.graceFrames--;

    // Process queued shockwaves safely outside collision callback
    if (this.pendingExplosions.length > 0) {
      const queue = this.pendingExplosions.splice(0, this.pendingExplosions.length);
      for (const ex of queue) {
        this.triggerShockwave(ex.x, ex.y, ex.radius, ex.force, ex.dmg, ex.source);
      }
    }

    // Flush removals
    if (this.pendingRemovals.size > 0) {
      for (const body of this.pendingRemovals) {
        World.remove(this.world, body);
      }
      this.blocks = this.blocks.filter((b) => !this.pendingRemovals.has(b));
      this.enemies = this.enemies.filter((b) => !this.pendingRemovals.has(b));
      this.puffberries = this.puffberries.filter((b) => !this.pendingRemovals.has(b));
      this.pendingRemovals.clear();
    }

    // Update trails, animations, out-of-bounds checks, and starfruit collection
    for (const c of this.activeCritters) {
      const d = c.gameData;
      d.age++;
      if (d.puffTimer > 0) d.puffTimer = Math.max(0, d.puffTimer - 0.03);
      if (d.age % 2 === 0 && Math.hypot(c.velocity.x, c.velocity.y) > 1.5 && d.trail.length < 90) {
        d.trail.push({ x: c.position.x, y: c.position.y });
      }
    }

    for (const pad of this.bouncyPads) {
      if (pad.gameData.bounceAnim > 0) {
        pad.gameData.bounceAnim = Math.max(0, pad.gameData.bounceAnim - 0.08);
      }
    }

    for (const b of this.blocks) {
      if (b.gameData.hitFlash > 0) {
        b.gameData.hitFlash = Math.max(0, b.gameData.hitFlash - 0.1);
      }
    }

    for (const e of this.enemies) {
      e.gameData.wobblePhase += 0.07;
      if (e.gameData.dizzy > 0) e.gameData.dizzy = Math.max(0, e.gameData.dizzy - 0.015);
      // Out-of-bounds enemy pop!
      if (
        e.position.x > WORLD.width + 90 ||
        e.position.x < -90 ||
        e.position.y > WORLD.height + 60
      ) {
        this._popEnemy(e);
      }
    }

    // Starfruit collection (critters, boulders, pendulum bobs, or flying blocks!)
    const collectors = [
      ...this.activeCritters,
      ...this.boulders,
      ...this.pendulums.map((p) => p.bob),
      ...this.blocks.filter((b) => !b.isStatic && Math.hypot(b.velocity.x, b.velocity.y) > 2.2),
    ];
    for (const sf of this.starfruits) {
      if (sf.collected) continue;
      sf.phase += 0.06;
      for (const body of collectors) {
        const br = body.gameData?.r || Math.min(body.gameData?.w || 20, body.gameData?.h || 20) * 0.5;
        const dist = Math.hypot(body.position.x - sf.x, body.position.y - sf.y);
        if (dist < sf.r + br + 16) {
          sf.collected = true;
          this.cb.onStarfruit?.(sf.x, sf.y);
          this.cb.onScore?.(SCORING.starfruit, sf.x, sf.y);
          break;
        }
      }
    }
  }

  retireActiveCritters() {
    const { World } = this.Matter;
    for (const c of this.activeCritters) {
      this.retiredCritters.push(c);
    }
    this.activeCritters = [];
    while (this.retiredCritters.length > 5) {
      const old = this.retiredCritters.shift();
      World.remove(this.world, old);
    }
  }

  /**
   * Returns true when active critters and moving objects have settled enough to load the next critter.
   */
  isSettled() {
    if (this.pendingExplosions.length > 0) return false;

    let allActiveDone = true;
    for (const c of this.activeCritters) {
      const speed = Math.hypot(c.velocity.x, c.velocity.y);
      const outOfBounds = c.position.x > WORLD.width + 60 || c.position.x < -80 || c.position.y > WORLD.height + 60;
      const waitingForHedgehogPuff =
        c.gameData.critterId === 'hedgehog' && !c.gameData.abilityUsed && c.gameData.age < 135;
      if (!outOfBounds && (speed > 0.55 || c.gameData.age < 38 || waitingForHedgehogPuff)) {
        allActiveDone = false;
      }
      // Hard timeout per shot so nobody ever gets stuck waiting!
      if (c.gameData.age > 340) {
        allActiveDone = true;
      }
    }
    if (!allActiveDone) return false;

    // Also wait while enemies or boulders are still moving fast (chain reactions in progress!)
    for (const e of this.enemies) {
      if (Math.hypot(e.velocity.x, e.velocity.y) > 0.8) return false;
    }
    for (const b of this.boulders) {
      if (
        b.position.x > -40 &&
        b.position.x < WORLD.width + 40 &&
        Math.hypot(b.velocity.x, b.velocity.y) > 1.1
      ) {
        return false;
      }
    }
    for (const p of this.pendulums) {
      if (Math.hypot(p.bob.velocity.x, p.bob.velocity.y) > 3.2) return false;
    }
    return true;
  }

  getLeadCritter() {
    return this.activeCritters[0] || null;
  }

  getRemainingEnemyCount() {
    return this.enemies.length;
  }

  getCollectedStarfruitCount() {
    return this.starfruits.filter((s) => s.collected).length;
  }
}
