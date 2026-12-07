// The painting: a night match under floodlights. Deep indigo stands full of
// tiny supporters surround an emerald striped pitch; the two kits — sunset
// orange against ocean blue — are the information system, so the eye always
// knows who has the ball. The scoreboard, the clock and the banners are the
// only words on the field; everything else is shape and colour.

import { GOAL, PITCH, TEAMS, VIEW } from './config.js';
import { PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#f4f1e8', '#ffd166', '#ff7a2e', '#1f8fff', '#e5534b', '#7ee0ff', '#c084fc', '#aab3d6'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  // The crowd is one fixed seating plan, drawn from a seeded shuffle so every
  // frame shows the same supporters in the same seats.
  const crowd = [];
  let seed = 20261207;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  function crowdRow(x0, y0, x1, y1, n) {
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      crowd.push({
        x: x0 + (x1 - x0) * t + (rand() - 0.5) * 7,
        y: y0 + (y1 - y0) * t + (rand() - 0.5) * 5,
        color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
        phase: rand() * Math.PI * 2,
        size: 2.2 + rand() * 1.8,
      });
    }
  }
  crowdRow(130, 24, 1150, 24, 150);
  crowdRow(130, 48, 1150, 48, 150);
  crowdRow(130, 72, 1150, 72, 150);
  crowdRow(130, 648, 1150, 648, 150);
  crowdRow(130, 672, 1150, 672, 150);
  crowdRow(130, 696, 1150, 696, 150);
  crowdRow(28, 140, 28, 580, 60);
  crowdRow(54, 140, 54, 580, 60);
  crowdRow(80, 140, 80, 580, 60);
  crowdRow(1252, 140, 1252, 580, 60);
  crowdRow(1226, 140, 1226, 580, 60);
  crowdRow(1200, 140, 1200, 580, 60);

  const confetti = [];
  const trail = [];
  let time = 0;

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.night);
    g.addColorStop(1, PALETTE.nightDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Floodlight glow from the four corners.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of [[140, 90], [1140, 90], [140, 630], [1140, 630]]) {
      const glow = ctx.createRadialGradient(x, y, 10, x, y, 260);
      glow.addColorStop(0, 'rgba(255,236,170,0.10)');
      glow.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 260, y - 260, 520, 520);
    }
    ctx.restore();
  }

  function drawStands(world) {
    ctx.fillStyle = PALETTE.stand;
    roundRect(ctx, 110, 8, 1060, 88, 10);
    ctx.fill();
    roundRect(ctx, 110, 632, 1060, 80, 10);
    ctx.fill();
    roundRect(ctx, 8, 116, 92, 488, 10);
    ctx.fill();
    roundRect(ctx, 1180, 116, 92, 488, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.standEdge;
    ctx.lineWidth = 2;
    for (const [x, y, w, h] of [[110, 8, 1060, 88], [110, 632, 1060, 80], [8, 116, 92, 488], [1180, 116, 92, 488]]) {
      roundRect(ctx, x, y, w, h, 10);
      ctx.stroke();
    }
    const excite = world ? world.crowdExcite : 0.25;
    for (const dot of crowd) {
      const jump = Math.abs(Math.sin(time * 5 + dot.phase)) * excite * 9;
      const wave = Math.sin(time * 2.2 - dot.x * 0.012) * excite * 3;
      ctx.fillStyle = dot.color;
      ctx.globalAlpha = 0.55 + excite * 0.45;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump + wave * 0.4, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBoards() {
    ctx.save();
    ctx.fillStyle = PALETTE.board;
    ctx.fillRect(PITCH.x - 2, PITCH.y - 16, PITCH.w + 4, 12);
    ctx.fillRect(PITCH.x - 2, PITCH.y + PITCH.h + 4, PITCH.w + 4, 12);
    ctx.fillStyle = PALETTE.boardText;
    ctx.font = '700 9px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★  SENJA DERBY  •  LIMA LAWAN LIMA  •  MAKE.FUN  ★', PITCH.x + PITCH.w / 2, PITCH.y - 10);
    ctx.fillText('★  SENJA DERBY  •  LIMA LAWAN LIMA  •  MAKE.FUN  ★', PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h + 10);
    ctx.restore();
  }

  function drawPitch() {
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, spots and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const s = side === 0 ? 1 : -1;
      const cy = PITCH.y + PITCH.h / 2;
      ctx.strokeRect(Math.min(x0, x0 + s * 150), cy - 150, 150, 300);
      ctx.strokeRect(Math.min(x0, x0 + s * 70), cy - 95, 70, 190);
      ctx.beginPath();
      ctx.arc(x0 + s * 105, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + s * 105, cy, 105, side === 0 ? -0.96 : Math.PI - 0.96, side === 0 ? 0.96 : Math.PI + 0.96);
      ctx.stroke();
    }
    // Corner arcs.
    ctx.lineWidth = 2;
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
      [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const s = side === 0 ? -1 : 1;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(x0, x0 + s * GOAL.depth), cy - GOAL.mouth / 2 - 6, GOAL.depth, GOAL.mouth + 12);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 6; i += 1) {
        const y = cy - GOAL.mouth / 2 - 6 + ((GOAL.mouth + 12) * i) / 6;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + s * GOAL.depth, y);
        ctx.stroke();
      }
      for (let i = 0; i <= 3; i += 1) {
        const x = x0 + (s * GOAL.depth * i) / 3;
        ctx.beginPath();
        ctx.moveTo(x, cy - GOAL.mouth / 2 - 6);
        ctx.lineTo(x, cy + GOAL.mouth / 2 + 6);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = PALETTE.post;
      ctx.beginPath();
      ctx.arc(x0, cy - GOAL.mouth / 2, GOAL.post + 1, 0, Math.PI * 2);
      ctx.arc(x0, cy + GOAL.mouth / 2, GOAL.post + 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShadow(x, y, r, lift) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(world, player, screen) {
    const team = TEAMS[player.team];
    const shirt = player.role === 'GK' ? team.gkShirt : team.shirt;
    const trim = player.role === 'GK' ? team.gkTrim : team.trim;
    const isControlled = world && world.players[world.controlled] === player;
    drawShadow(player.x, player.y + 10, 13, 0);
    // Controlled-player ring, gently pulsing.
    if (isControlled && screen === SCREEN_PLAY) {
      ctx.strokeStyle = `rgba(255,209,102,${0.65 + 0.3 * Math.sin(time * 5)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body: shirt disc, trim ring, number, facing tick.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = player.role === 'GK' ? '#2b2b2b' : '#ffffff';
    ctx.font = '700 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.num), player.x, player.y + 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(player.dir) * 13, player.y + Math.sin(player.dir) * 13);
    ctx.lineTo(player.x + Math.cos(player.dir) * 18, player.y + Math.sin(player.dir) * 18);
    ctx.stroke();
    // Stamina arc under the controlled player.
    if (isControlled && screen === SCREEN_PLAY) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = player.stamina > 30 ? '#7ee787' : '#ffb224';
      ctx.beginPath();
      ctx.arc(player.x, player.y, 22, -Math.PI / 2, -Math.PI / 2 + (player.stamina / 100) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBall(world) {
    const ball = world.ball;
    drawShadow(ball.x, ball.y + 6, 8, ball.z);
    // Motion trail, fading behind the ball.
    trail.push({ x: ball.x, y: ball.y - ball.z * 0.55, z: ball.z });
    if (trail.length > 9) trail.shift();
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 260) {
      for (let i = 0; i < trail.length; i += 1) {
        const t = trail[i];
        ctx.globalAlpha = (i / trail.length) * 0.3;
        ctx.fillStyle = PALETTE.ball;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 5 + t.z / 120, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const r = 7 + ball.z / 90;
    const by = ball.y - ball.z * 0.55;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,41,59,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ball.x, by, r, 0, Math.PI * 2);
    ctx.stroke();
    // Pentagon marks so the ball reads at speed.
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x, by, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    for (const a of [0.4, 2.2, 3.9, 5.3]) {
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * r * 0.72, by + Math.sin(a) * r * 0.72, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawConfetti(dt) {
    for (let i = confetti.length - 1; i >= 0; i -= 1) {
      const c = confetti[i];
      c.vy += 320 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
      if (c.life <= 0 || c.y > VIEW.height + 10) {
        confetti.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, c.life * 2);
      ctx.fillStyle = c.color;
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(world, screen) {
    const w = 420;
    const h = 52;
    const x = (VIEW.width - w) / 2;
    const y = 10;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Home chip.
    ctx.fillStyle = TEAMS[0].shirt;
    roundRect(ctx, x + 10, y + 10, 62, 32, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(TEAMS[0].short, x + 41, y + 27);
    // Away chip.
    ctx.fillStyle = TEAMS[1].shirt;
    roundRect(ctx, x + w - 72, y + 10, 62, 32, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(TEAMS[1].short, x + w - 41, y + 27);
    // Score.
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 26px ' + FONT;
    ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, x + w / 2, y + 22);
    // Clock and phase.
    ctx.font = '700 12px ' + FONT;
    ctx.fillStyle = world.goldenGoal ? PALETTE.gold : PALETTE.muted;
    const phase = world.phase === 'fulltime' ? 'SELESAI' : world.goldenGoal ? 'GOL EMAS' : formatClock(world.clock);
    ctx.fillText(phase, x + w / 2, y + 43);
    // "SENJA DERBY" label above the board on the title screen only.
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '700 11px ' + FONT;
      ctx.fillText('MAKE.FUN  •  LIMA LAWAN LIMA  •  2 MENIT', x + w / 2, y + h + 14);
    }
  }

  function drawStaminaBar(world) {
    const p = world.players[world.controlled];
    const x = 24;
    const y = VIEW.height - 34;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, 190, 24, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '700 10px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STAMINA', x + 10, y + 13);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, x + 72, y + 8, 106, 8, 4);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#7ee787' : '#ffb224';
    roundRect(ctx, x + 72, y + 8, Math.max(8, 106 * (p.stamina / 100)), 8, 4);
    ctx.fill();
  }

  function drawHints() {
    const text = 'WASD gerak  •  Spasi oper / tahan untuk tembak  •  Shift lari  •  Klik oper ke titik  •  Q ganti pemain  •  P jeda  •  M bisu';
    ctx.font = '600 11px ' + FONT;
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(7,10,30,0.72)';
    roundRect(ctx, VIEW.width - 24 - w - 16, VIEW.height - 34, w + 16, 22, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(244,241,232,0.85)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, VIEW.width - 32, VIEW.height - 22);
  }

  function drawBanner(world) {
    if (!world.message || world.messageTimer <= 0) return;
    const big = world.message.startsWith('GOOOL');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const alpha = Math.min(1, world.messageTimer * 2);
    ctx.globalAlpha = alpha;
    ctx.font = big ? '900 64px ' + FONT : '800 30px ' + FONT;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = big ? PALETTE.gold : PALETTE.text;
    ctx.fillText(world.message, VIEW.width / 2, big ? 300 : 170);
    ctx.restore();
  }

  function drawCharge(world, charge) {
    if (charge === null || charge === undefined || charge <= 0) return;
    const p = world.players[world.controlled];
    const w = 64;
    const x = p.x - w / 2;
    const y = p.y - 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, w, 9, 4);
    ctx.fill();
    ctx.fillStyle = charge < 0.6 ? '#7ee787' : charge < 0.9 ? '#ffd166' : '#ff5a3c';
    roundRect(ctx, x, y, Math.max(9, w * Math.min(1, charge)), 9, 4);
    ctx.fill();
  }

  function drawTitle(world, view) {
    ctx.fillStyle = 'rgba(7,10,30,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 84px ' + FONT;
    ctx.shadowColor = 'rgba(255,122,46,0.55)';
    ctx.shadowBlur = 34;
    ctx.fillText('SENJA DERBY', VIEW.width / 2, 218);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 22px ' + FONT;
    ctx.fillText('Lima lawan lima di bawah lampu sorot — oper, tekan, tembak.', VIEW.width / 2, 292);
    // Team cards.
    for (const side of [0, 1]) {
      const cx = VIEW.width / 2 + (side === 0 ? -190 : 190);
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, cx - 130, 330, 260, 96, 12);
      ctx.fill();
      ctx.strokeStyle = TEAMS[side].shirt;
      ctx.lineWidth = 2;
      roundRect(ctx, cx - 130, 330, 260, 96, 12);
      ctx.stroke();
      ctx.fillStyle = TEAMS[side].shirt;
      ctx.beginPath();
      ctx.arc(cx, 368, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 13px ' + FONT;
      ctx.fillText(TEAMS[side].short, cx, 369);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '800 20px ' + FONT;
      ctx.fillText(TEAMS[side].name + ' FC', cx, 402);
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 30px ' + FONT;
    ctx.fillText('VS', VIEW.width / 2, 380);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px ' + FONT;
    ctx.fillText('WASD / panah — gerak      Spasi — oper, tahan — tembak      Shift — lari      Klik — oper ke titik      Q — ganti pemain', VIEW.width / 2, 462);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 20px ' + FONT;
    const blink = 0.65 + 0.35 * Math.sin(time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('Tekan SPASI atau klik untuk mulai', VIEW.width / 2, 512);
    ctx.globalAlpha = 1;
    if (view.wins > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 14px ' + FONT;
      ctx.fillText(`Kemenanganmu sejauh ini: ${view.wins}`, VIEW.width / 2, 548);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7,10,30,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 56px ' + FONT;
    ctx.fillText('JEDA', VIEW.width / 2, 330);
    ctx.font = '600 18px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Tekan P atau Spasi untuk lanjut', VIEW.width / 2, 384);
  }

  function drawOver(world) {
    ctx.fillStyle = 'rgba(7,10,30,0.74)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 560;
    const h = 330;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const title = world.winner === null ? 'SERI!' : world.winner === 0 ? 'SENJA MENANG!' : 'OMBAK MENANG!';
    ctx.fillStyle = world.winner === 0 ? PALETTE.gold : PALETTE.text;
    ctx.font = '900 44px ' + FONT;
    ctx.fillText(title, VIEW.width / 2, y + 58);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 30px ' + FONT;
    ctx.fillText(`${TEAMS[0].short}  ${world.score[0]}  –  ${world.score[1]}  ${TEAMS[1].short}`, VIEW.width / 2, y + 112);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px ' + FONT;
    ctx.fillText(world.goldenGoal ? 'Diputuskan oleh gol emas.' : 'Peluit panjang berbunyi.', VIEW.width / 2, y + 148);
    // Stats table.
    ctx.font = '700 15px ' + FONT;
    ctx.textAlign = 'left';
    const rows = [
      ['Tembakan', world.stats.shots[0], world.stats.shots[1]],
      ['Operan', world.stats.passes[0], world.stats.passes[1]],
      ['Tekel', world.stats.tackles[0], world.stats.tackles[1]],
    ];
    let ry = y + 188;
    for (const [label, home, away] of rows) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, x + 60, ry);
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(String(home), VIEW.width / 2 - 70, ry);
      ctx.fillText(String(away), VIEW.width / 2 + 70, ry);
      ctx.textAlign = 'left';
      ry += 26;
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 18px ' + FONT;
    const blink = 0.65 + 0.35 * Math.sin(time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('Tekan R untuk main lagi', VIEW.width / 2, y + h - 34);
    ctx.globalAlpha = 1;
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  return {
    /** A goal just happened: confetti over the celebrating end. */
    celebrate() {
      const colors = ['#ffd166', '#ff7a2e', '#1f8fff', '#f4f1e8', '#7ee787'];
      for (let i = 0; i < 160; i += 1) {
        confetti.push({
          x: VIEW.width / 2 + (Math.random() - 0.5) * 700,
          y: 60 + Math.random() * 120,
          vx: (Math.random() - 0.5) * 160,
          vy: 40 + Math.random() * 120,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 9,
          color: colors[i % colors.length],
          life: 2.2 + Math.random() * 1.4,
        });
      }
    },
    draw(world, screen, view, dt) {
      time += dt;
      drawBackground();
      drawStands(world);
      drawBoards();
      drawPitch();
      drawGoals();
      for (const p of world.players) drawPlayer(world, p, screen);
      drawBall(world);
      drawConfetti(dt);
      drawScoreboard(world, screen);
      if (screen === SCREEN_PLAY) {
        drawStaminaBar(world);
        drawHints();
        drawCharge(world, view.charge);
      }
      if (screen !== SCREEN_OVER) drawBanner(world);
      if (screen === SCREEN_TITLE) drawTitle(world, view);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(world);
      drawVignette();
    },
  };
}
