// High-craft 3D-shaded storybook character art for 《星果弹射团 · Critter Slingshot》
// Renders all 5 critters + Cloud Imps with layered gradients, specular rim lighting,
// glossy multi-layered eyes (iris + pupil + dual catchlights + eyelids), and expressive faces.

import { CRITTERS } from './constants.js?v=5';

function drawGlossyEye(ctx, x, y, rx, ry, opts = {}) {
  const {
    irisColor = '#4a2e1b',
    irisLight = '#8f5b34',
    lookX = 0.16,
    lookY = -0.04,
    mood = 'idle',
    side = 1, // -1 left, +1 right
    blinking = false,
    eyelash = false,
    ringColor = null,
  } = opts;

  ctx.save();
  ctx.translate(x, y);

  // Dizzy > < eyes
  if (mood === 'dizzy') {
    ctx.strokeStyle = '#332018';
    ctx.lineWidth = Math.max(2, rx * 0.34);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (side < 0) {
      ctx.moveTo(-rx * 0.65, -ry * 0.55);
      ctx.lineTo(rx * 0.45, 0);
      ctx.lineTo(-rx * 0.65, ry * 0.55);
    } else {
      ctx.moveTo(rx * 0.65, -ry * 0.55);
      ctx.lineTo(-rx * 0.45, 0);
      ctx.lineTo(rx * 0.65, ry * 0.55);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Happy ^ ^ or gentle blink arcs
  if (mood === 'happy' || blinking) {
    ctx.strokeStyle = '#332018';
    ctx.lineWidth = Math.max(2, rx * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (mood === 'happy') {
      ctx.arc(0, ry * 0.25, rx * 0.82, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      ctx.arc(0, -ry * 0.1, rx * 0.8, Math.PI * 0.15, Math.PI * 0.85);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Optional decorative pale eye-ring (e.g., hummingbird)
  if (ringColor) {
    ctx.fillStyle = ringColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.24, ry * 1.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft socket shadow behind sclera
  ctx.fillStyle = 'rgba(48, 26, 12, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.1, rx * 1.08, ry * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sclera with subtle top-shadow gradient for spherical depth
  const scleraGrad = ctx.createLinearGradient(0, -ry, 0, ry);
  scleraGrad.addColorStop(0, '#eef3f7');
  scleraGrad.addColorStop(0.28, '#ffffff');
  scleraGrad.addColorStop(1, '#f4efe8');
  ctx.fillStyle = scleraGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clip iris & pupil inside sclera
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.98, ry * 0.98, 0, 0, Math.PI * 2);
  ctx.clip();

  const ix = lookX * rx * 0.55;
  const iy = lookY * ry * 0.55;
  const irisR = Math.min(rx, ry) * (mood === 'fly' ? 0.78 : 0.74);

  // Colored iris gradient (darker top, luminous lower crescent)
  const irisGrad = ctx.createRadialGradient(
    ix,
    iy + irisR * 0.35,
    irisR * 0.12,
    ix,
    iy,
    irisR
  );
  irisGrad.addColorStop(0, irisLight);
  irisGrad.addColorStop(0.62, irisColor);
  irisGrad.addColorStop(1, '#1c120d');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Deep glossy pupil
  ctx.fillStyle = '#140e0b';
  ctx.beginPath();
  ctx.arc(ix, iy - irisR * 0.04, irisR * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // Luminous lower-iris crescent reflection (Pixar eye glow!)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(ix + irisR * 0.05, iy + irisR * 0.46, irisR * 0.42, irisR * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Primary big crisp upper-left catchlight
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(
    ix - irisR * 0.34,
    iy - irisR * 0.34,
    irisR * 0.3,
    irisR * 0.24,
    -0.4,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Secondary tiny sparkle catchlight
  ctx.beginPath();
  ctx.arc(ix + irisR * 0.34, iy + irisR * 0.24, irisR * 0.13, 0, Math.PI * 2);
  ctx.fill();

  // Upper eyelid shadow when aiming/determined
  if (mood === 'aim' || mood === 'slam') {
    ctx.fillStyle = 'rgba(54, 30, 16, 0.18)';
    ctx.fillRect(-rx, -ry, rx * 2, ry * 0.42);
  }
  ctx.restore();

  // Crisp upper eyelid line (thicker on top for storybook polish)
  ctx.strokeStyle = '#2d1c13';
  ctx.lineWidth = Math.max(1.4, rx * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // Delicate thin lower rim
  ctx.strokeStyle = 'rgba(45, 28, 19, 0.45)';
  ctx.lineWidth = Math.max(0.9, rx * 0.13);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();

  // Cute tiny outer eyelash flick
  if (eyelash) {
    ctx.strokeStyle = '#2d1c13';
    ctx.lineWidth = Math.max(1.3, rx * 0.2);
    ctx.beginPath();
    ctx.moveTo(side * rx * 0.86, -ry * 0.42);
    ctx.lineTo(side * rx * 1.18, -ry * 0.64);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBlush(ctx, x, y, rx, ry, color = 'rgba(255, 126, 148, 0.48)') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255, 126, 148, 0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlossyNose(ctx, x, y, rx, ry, fill = '#3d2215', outline = '#24120a') {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(-rx * 0.25, -ry * 0.3, rx * 0.1, 0, 0, rx * 1.2);
  g.addColorStop(0, '#6c422c');
  g.addColorStop(0.55, fill);
  g.addColorStop(1, outline);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-rx, -ry * 0.2);
  ctx.quadraticCurveTo(0, -ry * 1.15, rx, -ry * 0.2);
  ctx.quadraticCurveTo(rx * 0.85, ry * 0.9, 0, ry);
  ctx.quadraticCurveTo(-rx * 0.85, ry * 0.9, -rx, -ry * 0.2);
  ctx.closePath();
  ctx.fill();

  // Shiny nose highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-rx * 0.28, -ry * 0.34, rx * 0.32, ry * 0.22, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEyebrows(ctx, lx, rx, y, w, mood, color = '#4a2812') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.2, w * 0.28);
  ctx.lineCap = 'round';
  if (mood === 'aim' || mood === 'slam') {
    // Determined heroic V-brows
    ctx.beginPath();
    ctx.moveTo(lx - w * 0.65, y - 2.5);
    ctx.quadraticCurveTo(lx, y - 0.5, lx + w * 0.55, y + 2.2);
    ctx.moveTo(rx + w * 0.65, y - 2.5);
    ctx.quadraticCurveTo(rx, y - 0.5, rx - w * 0.55, y + 2.2);
    ctx.stroke();
  } else if (mood === 'fly') {
    // Excited raised brows
    ctx.beginPath();
    ctx.arc(lx, y + 2, w * 0.55, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, y + 2, w * 0.55, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  } else {
    // Soft friendly arched brows
    ctx.lineWidth = Math.max(1.6, w * 0.2);
    ctx.beginPath();
    ctx.arc(lx, y + 3, w * 0.5, Math.PI * 1.2, Math.PI * 1.78);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, y + 3, w * 0.5, Math.PI * 1.22, Math.PI * 1.8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSphereBody(ctx, r, cLight, cMid, cDark, rimColor, strokeColor) {
  // Base 3D radial shading (key light from top-left)
  const g = ctx.createRadialGradient(-r * 0.34, -r * 0.38, r * 0.12, 0, 0, r * 1.06);
  g.addColorStop(0, cLight);
  g.addColorStop(0.56, cMid);
  g.addColorStop(1, cDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Warm ambient bounce light on bottom-right edge
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.clip();
  const rim = ctx.createRadialGradient(r * 0.35, r * 0.62, r * 0.1, r * 0.2, r * 0.5, r * 0.85);
  rim.addColorStop(0, rimColor);
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Soft glossy top-left sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.52, r * 0.42, r * 0.22, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clean storybook ink outline
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(2.1, r * 0.1);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Master storybook critter renderer used both in-world and in UI portrait canvases.
 */
export function drawDetailedCritter(ctx, critterId, x, y, opts = {}) {
  const spec = CRITTERS[critterId] || CRITTERS.squirrel;
  const r = spec.radius * 1.06; // slightly lush silhouette over physics circle
  const scale = opts.scale || 1;
  const mood = opts.mood || 'idle';
  const time = opts.time || 0;
  const blinking = mood === 'idle' && Math.sin(time * 1.7 + x * 0.03) > 0.965;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.angle || 0);
  ctx.scale(scale, scale);
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;

  // Ability active glowing halo
  if (opts.aura) {
    const auraG = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.55);
    auraG.addColorStop(0, opts.aura);
    auraG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = auraG;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fill();
  }

  if (critterId === 'squirrel') {
    drawSquirrel(ctx, r, mood, time, blinking);
  } else if (critterId === 'frog') {
    drawFrog(ctx, r, mood, time, blinking);
  } else if (critterId === 'bear') {
    drawBear(ctx, r, mood, time, blinking);
  } else if (critterId === 'hummingbird') {
    drawHummingbird(ctx, r, mood, time, blinking);
  } else if (critterId === 'hedgehog') {
    drawHedgehog(ctx, r, mood, time, blinking);
  }

  ctx.restore();
}

// ============================================================================
// 1. 栗子松鼠 · Acorn Squirrel
// ============================================================================
function drawSquirrel(ctx, r, mood, time, blinking) {
  const wag = Math.sin(time * 5.2) * 0.1;

  // Lush S-curved fluffy striped tail behind body
  ctx.save();
  ctx.rotate(wag);
  const tailGrad = ctx.createLinearGradient(-r * 1.6, -r * 1.1, -r * 0.4, r * 0.6);
  tailGrad.addColorStop(0, '#f4a85e');
  tailGrad.addColorStop(0.55, '#c96726');
  tailGrad.addColorStop(1, '#843c12');
  ctx.fillStyle = tailGrad;
  ctx.strokeStyle = '#5c280b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.4, r * 0.45);
  ctx.bezierCurveTo(-r * 1.55, r * 0.55, -r * 1.75, -r * 0.55, -r * 1.05, -r * 1.18);
  ctx.bezierCurveTo(-r * 0.65, -r * 1.48, -r * 0.25, -r * 0.82, -r * 0.68, -r * 0.52);
  ctx.bezierCurveTo(-r * 0.92, -r * 0.35, -r * 0.78, r * 0.02, -r * 0.45, r * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream tail highlight stripe
  ctx.fillStyle = '#ffe5bf';
  ctx.beginPath();
  ctx.ellipse(-r * 1.05, -r * 0.95, r * 0.24, r * 0.15, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sculpted pointed ears with warm pink inner hollows + cute fur tufts
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * r * 0.56, -r * 0.72);
    ctx.rotate(sx * 0.26);
    const earG = ctx.createLinearGradient(0, -12, 0, 10);
    earG.addColorStop(0, '#f09c50');
    earG.addColorStop(1, '#b85c20');
    ctx.fillStyle = earG;
    ctx.strokeStyle = '#5e2b0d';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.quadraticCurveTo(-8, -8, 0, -13);
    ctx.quadraticCurveTo(8, -8, 6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner pink ear bowl
    ctx.fillStyle = '#ffc1b6';
    ctx.beginPath();
    ctx.ellipse(0, -2, 3.2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3D Spherical hazelnut-orange body
  drawSphereBody(ctx, r, '#f8b267', '#db7a32', '#994616', 'rgba(255, 224, 170, 0.45)', '#5c280b');

  // Forehead fluffy fur tuft
  ctx.fillStyle = '#ea8d40';
  ctx.strokeStyle = '#5c280b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -r * 0.92);
  ctx.quadraticCurveTo(0, -r * 1.24, 6, -r * 0.94);
  ctx.quadraticCurveTo(10, -r * 1.12, 9, -r * 0.82);
  ctx.stroke();
  ctx.fill();

  // Warm cream belly & plump overlapping squirrel cheek pads!
  const bellyG = ctx.createRadialGradient(2, r * 0.25, 2, 2, r * 0.35, r * 0.72);
  bellyG.addColorStop(0, '#fff7e8');
  bellyG.addColorStop(1, '#f3d4aa');
  ctx.fillStyle = bellyG;
  ctx.beginPath();
  ctx.ellipse(2, r * 0.42, r * 0.62, r * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chubby cheek puffs (make squirrel look extra adorable!)
  ctx.fillStyle = '#fff3dd';
  ctx.beginPath();
  ctx.ellipse(-r * 0.24, r * 0.22, r * 0.38, r * 0.28, 0.1, 0, Math.PI * 2);
  ctx.ellipse(r * 0.42, r * 0.22, r * 0.38, r * 0.28, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek blushes
  drawBlush(ctx, -r * 0.48, r * 0.2, r * 0.22, r * 0.14);
  drawBlush(ctx, r * 0.62, r * 0.2, r * 0.22, r * 0.14);

  // Expressive glossy eyes (amber-chestnut iris!)
  const ex1 = -r * 0.22;
  const ex2 = r * 0.44;
  const ey = -r * 0.14;
  drawGlossyEye(ctx, ex1, ey, r * 0.26, r * 0.3, {
    irisColor: '#5c2d10',
    irisLight: '#c4742d',
    mood,
    side: -1,
    blinking,
    eyelash: true,
  });
  drawGlossyEye(ctx, ex2, ey, r * 0.26, r * 0.3, {
    irisColor: '#5c2d10',
    irisLight: '#c4742d',
    mood,
    side: 1,
    blinking,
    eyelash: true,
  });
  drawEyebrows(ctx, ex1, ex2, ey - r * 0.36, r * 0.44, mood, '#59270b');

  // Glossy dark chestnut nose
  drawGlossyNose(ctx, r * 0.12, r * 0.12, r * 0.16, r * 0.12, '#472212', '#261006');

  // Cute w-mouth + tiny squirrel bucktooth!
  ctx.strokeStyle = '#4f240e';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  if (mood === 'fly') {
    ctx.fillStyle = '#c84b52';
    ctx.beginPath();
    ctx.arc(r * 0.12, r * 0.3, r * 0.18, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
    // Tiny white bucktooth
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(r * 0.06, r * 0.3, r * 0.12, r * 0.1);
  } else {
    ctx.beginPath();
    ctx.arc(r * 0.02, r * 0.24, r * 0.11, 0.15, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.22, r * 0.24, r * 0.11, Math.PI * 0.1, Math.PI * 0.85);
    ctx.stroke();
    // Little charming bucktooth
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#6c3a1d';
    ctx.lineWidth = 1;
    ctx.fillRect(r * 0.07, r * 0.31, r * 0.1, r * 0.1);
    ctx.strokeRect(r * 0.07, r * 0.31, r * 0.1, r * 0.1);
  }

  // Delicate whiskers
  ctx.strokeStyle = 'rgba(92, 40, 11, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.56, r * 0.18);
  ctx.lineTo(-r * 0.94, r * 0.13);
  ctx.moveTo(-r * 0.55, r * 0.29);
  ctx.lineTo(-r * 0.9, r * 0.34);
  ctx.moveTo(r * 0.72, r * 0.18);
  ctx.lineTo(r * 1.05, r * 0.13);
  ctx.moveTo(r * 0.7, r * 0.29);
  ctx.lineTo(r * 1.02, r * 0.34);
  ctx.stroke();
}

// ============================================================================
// 2. 弹弹蛙 · Hoppy Frog
// ============================================================================
function drawFrog(ctx, r, mood, time, blinking) {
  // Cute tucked springy webbed feet underneath
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#48aa3f';
    ctx.strokeStyle = '#205e1e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(sx * r * 0.58, r * 0.86, r * 0.28, r * 0.14, sx * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Prominent sculpted frog eye-domes on top of head
  for (const sx of [-1, 1]) {
    const dx = sx * r * 0.44;
    const dy = -r * 0.68;
    const domeG = ctx.createRadialGradient(dx - 3, dy - 4, 2, dx, dy, r * 0.44);
    domeG.addColorStop(0, '#9cf07c');
    domeG.addColorStop(0.65, '#59c74c');
    domeG.addColorStop(1, '#318a2a');
    ctx.fillStyle = domeG;
    ctx.strokeStyle = '#1f5e1c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(dx, dy, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3D Glossy emerald-lime elastic body
  drawSphereBody(ctx, r, '#a4f27e', '#58c74a', '#2c8426', 'rgba(218, 255, 180, 0.55)', '#1f5e1c');

  // Plump bouncy cream-mint belly with elastic shine
  const bellyG = ctx.createRadialGradient(0, r * 0.22, 2, 0, r * 0.34, r * 0.76);
  bellyG.addColorStop(0, '#f5ffdb');
  bellyG.addColorStop(0.75, '#d5f29d');
  bellyG.addColorStop(1, '#a9de72');
  ctx.fillStyle = bellyG;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.36, r * 0.72, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wet jelly specular highlight on frog's forehead
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.32, r * 0.26, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rosy coral-pink cheeks
  drawBlush(ctx, -r * 0.56, r * 0.04, r * 0.24, r * 0.15, 'rgba(255, 118, 140, 0.58)');
  drawBlush(ctx, r * 0.56, r * 0.04, r * 0.24, r * 0.15, 'rgba(255, 118, 140, 0.58)');

  // Huge sparkling golden-amber frog eyes perched on the domes!
  drawGlossyEye(ctx, -r * 0.44, -r * 0.68, r * 0.3, r * 0.32, {
    irisColor: '#9e620c',
    irisLight: '#ffcf40',
    mood,
    side: -1,
    blinking,
  });
  drawGlossyEye(ctx, r * 0.44, -r * 0.68, r * 0.3, r * 0.32, {
    irisColor: '#9e620c',
    irisLight: '#ffcf40',
    mood,
    side: 1,
    blinking,
  });

  // Tiny cute frog nostrils
  ctx.fillStyle = '#256922';
  ctx.beginPath();
  ctx.ellipse(-r * 0.14, -r * 0.12, 2.2, 1.5, -0.3, 0, Math.PI * 2);
  ctx.ellipse(r * 0.14, -r * 0.12, 2.2, 1.5, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Wide joyful frog grin + playful pink tongue when flying!
  ctx.strokeStyle = '#1f5c1c';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  if (mood === 'fly' || mood === 'happy') {
    ctx.fillStyle = '#c93c54';
    ctx.beginPath();
    ctx.arc(0, r * 0.04, r * 0.42, 0.12, Math.PI - 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cute pink tongue
    ctx.fillStyle = '#ff8ea5';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.28, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, -r * 0.04, r * 0.45, 0.22, Math.PI - 0.22);
    ctx.stroke();
  }
}

// ============================================================================
// 3. 胖墩熊 · Heavy Bear
// ============================================================================
function drawBear(ctx, r, mood, time, blinking) {
  // Plump round bear ears with warm peach-cream bowls
  for (const sx of [-1, 1]) {
    const ex = sx * r * 0.66;
    const ey = -r * 0.66;
    const earG = ctx.createRadialGradient(ex - 2, ey - 3, 2, ex, ey, r * 0.36);
    earG.addColorStop(0, '#b57b52');
    earG.addColorStop(0.7, '#824d2c');
    earG.addColorStop(1, '#542f18');
    ctx.fillStyle = earG;
    ctx.strokeStyle = '#3d1f0e';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.33, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f2caa3';
    ctx.beginPath();
    ctx.arc(ex, ey + 1, r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3D Velvet cocoa-brown hefty body
  drawSphereBody(ctx, r, '#b87c52', '#8a5232', '#522c17', 'rgba(235, 188, 140, 0.35)', '#3d1f0e');

  // Soft warm belly patch
  const bellyG = ctx.createRadialGradient(2, r * 0.45, 2, 2, r * 0.5, r * 0.56);
  bellyG.addColorStop(0, '#f3d8b6');
  bellyG.addColorStop(1, '#d3a87c');
  ctx.fillStyle = bellyG;
  ctx.beginPath();
  ctx.ellipse(2, r * 0.52, r * 0.54, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted 3D protruding bear snout / muzzle!
  const muzzleG = ctx.createRadialGradient(2, r * 0.04, 2, 3, r * 0.16, r * 0.46);
  muzzleG.addColorStop(0, '#fff4e3');
  muzzleG.addColorStop(0.75, '#ebd0ae');
  muzzleG.addColorStop(1, '#cfa47a');
  ctx.fillStyle = muzzleG;
  ctx.strokeStyle = 'rgba(72, 39, 18, 0.38)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(3, r * 0.16, r * 0.44, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm rosy cheeks
  drawBlush(ctx, -r * 0.48, r * 0.1, r * 0.2, r * 0.13);
  drawBlush(ctx, r * 0.58, r * 0.1, r * 0.2, r * 0.13);

  // Expressive glossy honey-brown bear eyes + thick eyebrows!
  const ex1 = -r * 0.28;
  const ex2 = r * 0.4;
  const ey = -r * 0.22;
  drawGlossyEye(ctx, ex1, ey, r * 0.21, r * 0.24, {
    irisColor: '#3d200e',
    irisLight: '#9c5c2e',
    mood,
    side: -1,
    blinking,
  });
  drawGlossyEye(ctx, ex2, ey, r * 0.21, r * 0.24, {
    irisColor: '#3d200e',
    irisLight: '#9c5c2e',
    mood,
    side: 1,
    blinking,
  });
  drawEyebrows(ctx, ex1, ex2, ey - r * 0.3, r * 0.42, mood === 'idle' ? 'idle' : mood, '#381b0b');

  // Big shiny chocolate bear nose + warm mouth
  drawGlossyNose(ctx, 3, r * 0.05, r * 0.2, r * 0.14, '#361a0e', '#1c0c05');

  ctx.strokeStyle = '#3d1f0e';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3, r * 0.19);
  ctx.lineTo(3, r * 0.26);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(3 - r * 0.11, r * 0.25, r * 0.11, 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(3 + r * 0.11, r * 0.25, r * 0.11, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  // Heroic crimson-red bandana scarf with fluttering tails & golden knot!
  const flutter = Math.sin(time * 7) * 2.5;
  ctx.fillStyle = '#e03e36';
  ctx.strokeStyle = '#7a1914';
  ctx.lineWidth = 1.9;
  // Scarf fluttering tails on left side
  ctx.beginPath();
  ctx.moveTo(-r * 0.65, r * 0.56);
  ctx.quadraticCurveTo(-r * 1.05, r * 0.55 + flutter, -r * 1.18, r * 0.78 + flutter);
  ctx.lineTo(-r * 0.88, r * 0.88 + flutter * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main scarf wrap around neck
  const scarfG = ctx.createLinearGradient(0, r * 0.45, 0, r * 0.78);
  scarfG.addColorStop(0, '#ff6359');
  scarfG.addColorStop(1, '#bf261e');
  ctx.fillStyle = scarfG;
  ctx.beginPath();
  ctx.moveTo(-r * 0.84, r * 0.46);
  ctx.quadraticCurveTo(0, r * 0.68, r * 0.84, r * 0.46);
  ctx.quadraticCurveTo(r * 0.78, r * 0.74, 0, r * 0.84);
  ctx.quadraticCurveTo(-r * 0.78, r * 0.74, -r * 0.84, r * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden star clasp at front of scarf
  ctx.fillStyle = '#ffe059';
  ctx.strokeStyle = '#99650b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(3, r * 0.68, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// ============================================================================
// 4. 分裂蜂鸟 · Triple Hummingbird
// ============================================================================
function drawHummingbird(ctx, r, mood, time, blinking) {
  const flap = Math.sin(time * 28) * 0.42;

  // Fan-shaped teal tail feathers on the back
  ctx.fillStyle = '#1d82b8';
  ctx.strokeStyle = '#114d70';
  ctx.lineWidth = 1.8;
  for (const ang of [-0.35, -0.08, 0.2]) {
    ctx.save();
    ctx.translate(-r * 0.75, r * 0.15);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(-r * 0.45, 0, r * 0.44, r * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Layered multi-feather crown crest!
  const crestG = ctx.createLinearGradient(-4, -r * 1.55, 6, -r * 0.8);
  crestG.addColorStop(0, '#85f3ff');
  crestG.addColorStop(1, '#1d8fc9');
  ctx.fillStyle = crestG;
  ctx.strokeStyle = '#125378';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5, -r * 0.85);
  ctx.quadraticCurveTo(-14, -r * 1.58, -2, -r * 1.38);
  ctx.quadraticCurveTo(4, -r * 1.65, 8, -r * 1.18);
  ctx.quadraticCurveTo(10, -r * 0.92, 3, -r * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sleek 3D golden-amber beak pointing right
  const beakG = ctx.createLinearGradient(r * 0.7, -5, r * 1.6, 5);
  beakG.addColorStop(0, '#ffe373');
  beakG.addColorStop(0.55, '#ffa726');
  beakG.addColorStop(1, '#d96b0b');
  ctx.fillStyle = beakG;
  ctx.strokeStyle = '#7d3d06';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(r * 0.76, -r * 0.26);
  ctx.quadraticCurveTo(r * 1.32, -r * 0.18, r * 1.62, r * 0.02);
  ctx.quadraticCurveTo(r * 1.25, r * 0.22, r * 0.76, r * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Beak top specular gleam
  ctx.strokeStyle = 'rgba(255, 255, 240, 0.7)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(r * 0.88, -r * 0.13);
  ctx.lineTo(r * 1.35, -r * 0.04);
  ctx.stroke();

  // 3D Iridescent turquoise-sky spherical body
  drawSphereBody(ctx, r, '#8ef4ff', '#31b3e8', '#156ca6', 'rgba(130, 255, 232, 0.5)', '#10496e');

  // Pearly sky-white feathered chest
  const chestG = ctx.createRadialGradient(r * 0.2, r * 0.3, 2, r * 0.16, r * 0.34, r * 0.65);
  chestG.addColorStop(0, '#ffffff');
  chestG.addColorStop(1, '#bcefff');
  ctx.fillStyle = chestG;
  ctx.beginPath();
  ctx.ellipse(r * 0.18, r * 0.36, r * 0.58, r * 0.44, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek dot
  drawBlush(ctx, r * 0.44, r * 0.16, r * 0.22, r * 0.15, 'rgba(255, 130, 165, 0.55)');

  // Big sparkling jewel eyes with pale cream eye-ring!
  drawGlossyEye(ctx, -r * 0.16, -r * 0.14, r * 0.28, r * 0.31, {
    irisColor: '#123e73',
    irisLight: '#4cb5ff',
    mood,
    side: -1,
    blinking,
    ringColor: 'rgba(225, 250, 255, 0.85)',
  });
  drawGlossyEye(ctx, r * 0.44, -r * 0.14, r * 0.28, r * 0.31, {
    irisColor: '#123e73',
    irisLight: '#4cb5ff',
    mood,
    side: 1,
    blinking,
    eyelash: true,
    ringColor: 'rgba(225, 250, 255, 0.85)',
  });
  drawEyebrows(ctx, -r * 0.16, r * 0.44, -r * 0.52, r * 0.42, mood, '#0f476b');

  // Sculpted fluttering layered wing on the side!
  ctx.save();
  ctx.translate(-r * 0.36, r * 0.05);
  ctx.rotate(-0.35 + flap);
  const wingG = ctx.createLinearGradient(-r * 0.8, -r * 0.4, 0, r * 0.3);
  wingG.addColorStop(0, '#9ef7ff');
  wingG.addColorStop(0.6, '#2eaee6');
  wingG.addColorStop(1, '#146fa8');
  ctx.fillStyle = wingG;
  ctx.strokeStyle = '#10496e';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.15);
  ctx.quadraticCurveTo(-r * 0.95, -r * 0.52, -r * 0.95, r * 0.06);
  ctx.quadraticCurveTo(-r * 0.72, r * 0.38, -r * 0.42, r * 0.26);
  ctx.quadraticCurveTo(-r * 0.22, r * 0.36, 0, r * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 5. 泡泡刺猬 · Puff Hedgehog
// ============================================================================
function drawHedgehog(ctx, r, mood, time, blinking) {
  // Plush scalloped lavender-plum quills arranged in a dimensional radial crown
  const quillCount = 12;
  for (let i = 0; i < quillCount; i++) {
    const a = (i / quillCount) * Math.PI * 2 - 0.15;
    const qx = Math.cos(a) * r * 0.88;
    const qy = Math.sin(a) * r * 0.88;
    ctx.save();
    ctx.translate(qx, qy);
    ctx.rotate(a);
    const qG = ctx.createLinearGradient(-4, 0, 10, 0);
    qG.addColorStop(0, '#783ca6');
    qG.addColorStop(0.6, '#b06ee0');
    qG.addColorStop(1, '#e0b8ff');
    ctx.fillStyle = qG;
    ctx.strokeStyle = '#481d69';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(2, 0, r * 0.34, r * 0.23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3D Spherical velvety violet body
  drawSphereBody(ctx, r * 0.96, '#d8a6f7', '#a663d1', '#693491', 'rgba(246, 212, 255, 0.45)', '#481d69');

  // Cute tiny round ears tucked at edges of the face mask
  for (const sx of [-1, 1]) {
    const ex = sx * r * 0.56 + 2;
    const ey = -r * 0.52;
    ctx.fillStyle = '#f2d9f7';
    ctx.strokeStyle = '#5a2b7d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffbdd6';
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heart-shaped plush cream face mask with soft 3D shading!
  const maskG = ctx.createRadialGradient(2, -2, 2, 3, 4, r * 0.78);
  maskG.addColorStop(0, '#fffaff');
  maskG.addColorStop(0.75, '#f9e8ff');
  maskG.addColorStop(1, '#e4c4f2');
  ctx.fillStyle = maskG;
  ctx.beginPath();
  ctx.moveTo(3, -r * 0.48);
  ctx.bezierCurveTo(-r * 0.48, -r * 0.72, -r * 0.72, r * 0.15, -r * 0.42, r * 0.56);
  ctx.quadraticCurveTo(3, r * 0.84, r * 0.5, r * 0.56);
  ctx.bezierCurveTo(r * 0.8, r * 0.15, r * 0.56, -r * 0.72, 3, -r * 0.48);
  ctx.closePath();
  ctx.fill();

  // Rosy lavender-pink blush puffs
  drawBlush(ctx, -r * 0.38, r * 0.18, r * 0.22, r * 0.14, 'rgba(255, 130, 178, 0.55)');
  drawBlush(ctx, r * 0.52, r * 0.18, r * 0.22, r * 0.14, 'rgba(255, 130, 178, 0.55)');

  // Big dreamy amethyst-dark sparkling eyes!
  const ex1 = -r * 0.22;
  const ex2 = r * 0.36;
  const ey = -r * 0.12;
  drawGlossyEye(ctx, ex1, ey, r * 0.25, r * 0.29, {
    irisColor: '#4c1d73',
    irisLight: '#b978ff',
    mood,
    side: -1,
    blinking,
    eyelash: true,
  });
  drawGlossyEye(ctx, ex2, ey, r * 0.25, r * 0.29, {
    irisColor: '#4c1d73',
    irisLight: '#b978ff',
    mood,
    side: 1,
    blinking,
    eyelash: true,
  });
  drawEyebrows(ctx, ex1, ex2, ey - r * 0.34, r * 0.4, mood, '#522275');

  // Shiny berry-dark button nose + adorable tiny smile
  drawGlossyNose(ctx, r * 0.08, r * 0.12, r * 0.17, r * 0.13, '#3b1c4f', '#1d0a29');

  ctx.strokeStyle = '#522275';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  if (mood === 'fly') {
    ctx.fillStyle = '#e06396';
    ctx.beginPath();
    ctx.arc(r * 0.08, r * 0.32, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(r * 0.08, r * 0.24, r * 0.15, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Cute tiny tucked paws
  ctx.fillStyle = '#f2c8e8';
  ctx.strokeStyle = '#68308f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(-r * 0.26, r * 0.64, r * 0.17, r * 0.12, 0.2, 0, Math.PI * 2);
  ctx.ellipse(r * 0.4, r * 0.64, r * 0.17, r * 0.12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// ============================================================================
// 6. 贪吃小云怪 · Adorable Greedy Cloud Imps (upgraded to match 3D storybook polish!)
// ============================================================================
export function drawDetailedCloudImp(ctx, body, time) {
  const d = body.gameData;
  const r = d.r * 1.05;
  const wobble = 1 + Math.sin(d.wobblePhase) * 0.045;
  const blinking = Math.sin(time * 1.6 + d.blinkTimer) > 0.96;

  ctx.save();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle * 0.38);
  ctx.scale(wobble, 2 - wobble);

  const isKing = d.variant === 'king';
  const isSleepy = d.variant === 'sleepy';
  const cTop = '#ffffff';
  const cMid = isKing ? '#f2e6ff' : isSleepy ? '#e6faf8' : '#f4f0ff';
  const cShadow = isKing ? '#ccb2f2' : isSleepy ? '#a9dfd9' : '#c6bee8';
  const rim = isKing ? '#7a4fb8' : isSleepy ? '#428f8b' : '#6c60a3';

  // Fluffy multi-lobe cloud silhouette with soft 3D shadow
  const puffs = [
    [-r * 0.64, -r * 0.24, r * 0.48],
    [r * 0.64, -r * 0.24, r * 0.48],
    [0, -r * 0.64, r * 0.52],
    [-r * 0.44, r * 0.36, r * 0.44],
    [r * 0.44, r * 0.36, r * 0.44],
    [0, 0, r * 0.9],
  ];

  // Outer stroke pass
  ctx.fillStyle = rim;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(ox, oy, pr + 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft 3D cloud gradient fill pass
  const cloudG = ctx.createRadialGradient(-r * 0.25, -r * 0.45, r * 0.15, 0, r * 0.1, r * 1.25);
  cloudG.addColorStop(0, cTop);
  cloudG.addColorStop(0.62, cMid);
  cloudG.addColorStop(1, cShadow);
  ctx.fillStyle = cloudG;
  for (const [ox, oy, pr] of puffs) {
    ctx.beginPath();
    ctx.arc(ox, oy, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy pillowy highlight on top cloud puff
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.15, -r * 0.72, r * 0.26, r * 0.12, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Golden jewel crown for King Cloud Imp
  if (isKing) {
    const crownG = ctx.createLinearGradient(0, -r * 1.55, 0, -r * 0.92);
    crownG.addColorStop(0, '#fff199');
    crownG.addColorStop(0.55, '#ffd038');
    crownG.addColorStop(1, '#d18a0c');
    ctx.fillStyle = crownG;
    ctx.strokeStyle = '#7d4d07';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-11, -r * 0.96);
    ctx.lineTo(-14, -r * 1.48);
    ctx.lineTo(-5, -r * 1.18);
    ctx.lineTo(0, -r * 1.58);
    ctx.lineTo(5, -r * 1.18);
    ctx.lineTo(14, -r * 1.48);
    ctx.lineTo(11, -r * 0.96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Little ruby gem in crown center
    ctx.fillStyle = '#ff4f7b';
    ctx.beginPath();
    ctx.arc(0, -r * 1.13, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1, -r * 1.16, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy cloud cheeks
  drawBlush(ctx, -r * 0.52, r * 0.16, r * 0.22, r * 0.14, 'rgba(255, 138, 178, 0.58)');
  drawBlush(ctx, r * 0.52, r * 0.16, r * 0.22, r * 0.14, 'rgba(255, 138, 178, 0.58)');

  // Expressive glossy Cloud Imp eyes
  const mood = d.dizzy > 0.2 ? 'dizzy' : isSleepy ? 'idle' : 'idle';
  const eyeBlink = isSleepy || blinking;
  drawGlossyEye(ctx, -r * 0.3, -r * 0.06, r * 0.23, r * 0.26, {
    irisColor: isKing ? '#5b2896' : '#3a306e',
    irisLight: isKing ? '#b982ff' : '#8578e0',
    mood,
    side: -1,
    blinking: eyeBlink,
  });
  drawGlossyEye(ctx, r * 0.3, -r * 0.06, r * 0.23, r * 0.26, {
    irisColor: isKing ? '#5b2896' : '#3a306e',
    irisLight: isKing ? '#b982ff' : '#8578e0',
    mood,
    side: 1,
    blinking: eyeBlink,
  });

  // Mischievous cheeky mouth or surprised 'o'
  ctx.strokeStyle = '#3f3066';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if (d.dizzy > 0.2) {
    ctx.fillStyle = '#ff85a8';
    ctx.beginPath();
    ctx.arc(0, r * 0.26, r * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isSleepy) {
    // Cute tiny sleeping bubble!
    const bubR = 3.5 + Math.sin(time * 3) * 1.3;
    ctx.fillStyle = 'rgba(180, 238, 255, 0.78)';
    ctx.strokeStyle = '#5ba8c4';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(r * 0.12, r * 0.28, bubR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, r * 0.14, r * 0.2, 0.18, Math.PI - 0.18);
    ctx.stroke();
  }

  ctx.restore();
}
