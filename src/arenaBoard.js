import { ARENA } from './config.js';
import { amount } from './format.js';
import { capacityOf, lastRound, nextAt, nextStart, roundName, standingsOf } from './arena.js';
import { onStage } from './arenaReplay.js';
import { closable } from './dialog.js';
import { clockText } from './clock.js';
import { PLAYER } from './inventory.js';

export const BOARD_SIZE = { width: 2048, height: 1200 };

export const PALETTES = {
  board: { ornate: true, font: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Noto Serif", serif', title: '#ffe9a8', text: '#eef4ff', dim: '#8fa3bf', win: '#ffe08a', winBox: 'rgba(255, 214, 120, 0.16)', line: '#e2c27a', glow: 'rgba(255, 214, 120, 0.85)', live: '#9ad8ff', box: 'rgba(160, 200, 255, 0.08)', you: '#9ad8ff' },
  paper: { bg: null, title: '#2b1c12', text: '#2b1c12', dim: '#a8998a', win: '#9a2418', line: '#8a7a68', live: '#2f6f8e', box: 'rgba(43, 28, 18, 0.06)', you: '#2f6f8e' },
};

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const END_REASONS = {
  ko: 'Hạ gục',
  turns: `Hết ${ARENA.turns} lượt, so máu`,
  time: 'Hết giờ, so máu',
  empty: 'Không còn từ chung để ra đề',
  forfeit: 'Vắng mặt',
  bye: 'Không có đối thủ',
};

export const countdown = (minutes) => {
  const seconds = Math.max(0, Math.ceil(minutes * 60));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export function waitText(event, now) {
  const next = nextAt(event);
  if (next === null) return null;
  if (event.round < 0) return `Khai mạc sau ${countdown(next - now)}`;
  return lastRound(event) ? `Trao thưởng sau ${countdown(next - now)}` : `${roundName(event, event.round + 1)} sau ${countdown(next - now)}`;
}

export function bracketKey(event, now) {
  if (!event) return 'none';
  const parts = [event.at, event.phase, event.round, event.entrants.length, waitText(event, now)];
  for (const round of event.rounds) for (const match of round) parts.push(`${match.a}|${match.b}|${match.winner ?? ''}|${onStage(match, now) ? 1 : 0}`);
  return parts.join(';');
}

function fit(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function headline(event, now) {
  if (!event) return `Lôi đài ${clockText(nextStart(now))}`;
  const time = `Lôi đài ${clockText(event.at)}`;
  if (event.phase === 'open') return `${time} · Ghi danh ${event.entrants.length}/${capacityOf(event)}`;
  if (event.phase === 'done') return `${time} · Đã kết thúc`;
  return `${time} · ${waitText(event, now) ?? roundName(event, event.round)}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cloudCurl(ctx, x, y, size, flipX, flipY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.5, Math.PI, Math.PI * 2.4);
  ctx.moveTo(size * 0.2, size * 0.5);
  ctx.arc(size * 0.5, size * 0.5, size * 0.3, Math.PI, Math.PI * 2.1);
  ctx.moveTo(size, size * 0.5);
  ctx.quadraticCurveTo(size * 1.6, size * 0.1, size * 2.4, size * 0.4);
  ctx.stroke();
  ctx.restore();
}

function paintPanel(ctx, width, height, s, palette) {
  const inset = 6 * s;
  roundRect(ctx, inset, inset, width - inset * 2, height - inset * 2, 34 * s);
  const fill = ctx.createLinearGradient(0, 0, 0, height);
  fill.addColorStop(0, 'rgba(22, 40, 62, 0.95)');
  fill.addColorStop(1, 'rgba(10, 18, 34, 0.95)');
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  ctx.shadowColor = palette.glow;
  ctx.shadowBlur = 16 * s;
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 4 * s;
  roundRect(ctx, 16 * s, 16 * s, width - 32 * s, height - 32 * s, 26 * s);
  ctx.stroke();
  ctx.lineWidth = 1.5 * s;
  roundRect(ctx, 28 * s, 28 * s, width - 56 * s, height - 56 * s, 20 * s);
  ctx.stroke();
  ctx.lineWidth = 2.5 * s;
  const curl = 30 * s;
  const edge = 34 * s;
  cloudCurl(ctx, edge, edge, curl, 1, 1);
  cloudCurl(ctx, width - edge, edge, curl, -1, 1);
  cloudCurl(ctx, edge, height - edge, curl, 1, -1);
  cloudCurl(ctx, width - edge, height - edge, curl, -1, -1);
  ctx.restore();
}

export function drawBracket(ctx, { width, height }, event, { nameOf, now, palette }) {
  const s = width / 1024;
  const font = palette.font ?? FONT;
  ctx.clearRect(0, 0, width, height);
  if (palette.ornate) paintPanel(ctx, width, height, s, palette);
  else if (palette.bg) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.save();
  if (palette.glow) {
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 14 * s;
  }
  ctx.fillStyle = palette.title;
  ctx.font = `bold ${36 * s}px ${font}`;
  ctx.fillText(headline(event, now), width / 2, (palette.ornate ? 66 : 40) * s);
  ctx.restore();
  if (!event?.rounds.length) return;
  const counted = (match) => !!match.winner && !onStage(match, now);
  const rows = standingsOf(event, counted);
  const index = Math.max(0, event.round);
  const round = event.rounds[index];
  const live = new Set(round.filter((match) => onStage(match, now)).flatMap((match) => [match.a, match.b]));
  const label = (id) => (id === PLAYER ? 'Bạn' : id ? nameOf(id) : '—');
  const margin = (palette.ornate ? 64 : 28) * s;
  const top = (palette.ornate ? 130 : 96) * s;
  const bottom = height - (palette.ornate ? 60 : 24) * s;
  const gap = 36 * s;
  const tableW = (width - margin * 2 - gap) * 0.6;
  const pairX = margin + tableW + gap;
  const pairW = width - margin - pairX;
  const headH = 40 * s;
  const rowH = Math.min(58 * s, (bottom - top - headH) / Math.max(1, rows.length));
  const textSize = Math.min(24 * s, rowH * 0.6);
  const cols = { rank: margin + 34 * s, name: margin + 70 * s, wins: margin + tableW * 0.62, losses: margin + tableW * 0.76, damage: margin + tableW * 0.91 };
  ctx.font = `bold ${20 * s}px ${font}`;
  ctx.fillStyle = palette.dim;
  ctx.fillText('Hạng', cols.rank, top + headH / 2);
  ctx.textAlign = 'left';
  ctx.fillText('Đấu thủ', cols.name, top + headH / 2);
  ctx.textAlign = 'center';
  ctx.fillText('Thắng', cols.wins, top + headH / 2);
  ctx.fillText('Thua', cols.losses, top + headH / 2);
  ctx.fillText('⚔️', cols.damage, top + headH / 2);
  rows.forEach((row, i) => {
    const y = top + headH + i * rowH;
    const mid = y + rowH / 2;
    const leader = row.rank === 1 && row.wins > 0;
    ctx.fillStyle = leader && palette.winBox ? palette.winBox : palette.box;
    roundRect(ctx, margin, y + 3 * s, tableW, rowH - 6 * s, 8 * s);
    ctx.fill();
    const playing = live.has(row.id);
    if (playing || row.id === PLAYER) {
      ctx.strokeStyle = playing ? palette.live : palette.you;
      ctx.lineWidth = 2.5 * s;
      roundRect(ctx, margin + 1.5 * s, y + 4.5 * s, tableW - 3 * s, rowH - 9 * s, 7 * s);
      ctx.stroke();
    }
    ctx.fillStyle = leader ? palette.win : playing ? palette.live : palette.text;
    ctx.font = `${leader ? 'bold ' : ''}${textSize}px ${font}`;
    ctx.fillText(String(row.rank), cols.rank, mid);
    ctx.textAlign = 'left';
    ctx.fillText(fit(ctx, label(row.id), cols.wins - cols.name - 40 * s), cols.name, mid);
    ctx.textAlign = 'center';
    ctx.fillText(String(row.wins), cols.wins, mid);
    ctx.fillText(String(row.losses), cols.losses, mid);
    ctx.fillText(amount(row.damage), cols.damage, mid);
  });
  ctx.font = `bold ${20 * s}px ${font}`;
  ctx.fillStyle = palette.dim;
  ctx.fillText(roundName(event, index), pairX + pairW / 2, top + headH / 2);
  const pairH = Math.min(96 * s, (bottom - top - headH) / Math.max(1, round.length));
  const nameSize = Math.min(24 * s, pairH * 0.26);
  round.forEach((match, i) => {
    const y = top + headH + i * pairH;
    const done = counted(match);
    const playing = onStage(match, now);
    ctx.fillStyle = palette.box;
    roundRect(ctx, pairX, y + 4 * s, pairW, pairH - 8 * s, 8 * s);
    ctx.fill();
    if (playing || match.a === PLAYER || match.b === PLAYER) {
      ctx.strokeStyle = playing ? palette.live : palette.you;
      ctx.lineWidth = 2.5 * s;
      roundRect(ctx, pairX + 1.5 * s, y + 5.5 * s, pairW - 3 * s, pairH - 11 * s, 7 * s);
      ctx.stroke();
    }
    [['a', 0.32], ['b', 0.68]].forEach(([side, at]) => {
      const id = match[side];
      const won = done && match.a && match.b && match.winner === id;
      const lost = done && match.a && match.b && match.winner !== id;
      ctx.font = `${won ? 'bold ' : ''}${nameSize}px ${font}`;
      ctx.fillStyle = won ? palette.win : lost ? palette.dim : playing ? palette.live : palette.text;
      ctx.textAlign = 'left';
      ctx.fillText(fit(ctx, `${label(id)}${done && match.forfeit === id ? ' (vắng)' : ''}`, pairW - 24 * s), pairX + 14 * s, y + pairH * at);
    });
    ctx.textAlign = 'center';
  });
}

export function createBracketDialog({ arena, nameOf, now }) {
  const dialog = document.getElementById('bracketDialog');
  const canvas = document.getElementById('bracketCanvas');
  const ctx = canvas.getContext('2d');
  canvas.width = BOARD_SIZE.width;
  canvas.height = BOARD_SIZE.height;
  closable(dialog);
  let timer = null;
  let shown = null;

  function paint() {
    const key = bracketKey(arena.event, now());
    if (key === shown) return;
    shown = key;
    drawBracket(ctx, BOARD_SIZE, arena.event, { nameOf, now: now(), palette: PALETTES.paper });
  }

  dialog.addEventListener('close', () => {
    clearInterval(timer);
    timer = null;
  });

  return {
    get isOpen() {
      return dialog.open;
    },
    open() {
      shown = null;
      paint();
      if (!dialog.open) dialog.showModal();
      clearInterval(timer);
      timer = setInterval(paint, 1000);
    },
  };
}
