// 전장 캔버스. 규칙은 모르고, 전투 상태와 사건(BattleEvent)을 받아 그리기만 한다.
import type { Squad } from '../core/army';
import type { Battle, BattleEvent, Fighter } from '../core/battle';
import { FIELD } from '../core/data';
import { Rng } from '../core/rng';
import { sprite } from './sprites';

export const VIEW_W = FIELD.width;
export const VIEW_H = 200;
const ROW_Y = [156, 166, 176];
const rowY = (row: number) => (row < 0 ? 96 : ROW_Y[row] ?? ROW_Y[1]!);

interface Effect {
  kind: 'shot' | 'slash' | 'burst' | 'number' | 'puff' | 'plus';
  t0: number;
  dur: number;
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  color: string;
  text?: string;
  radius?: number;
}

// 3×5 숫자 글꼴
const DIGITS: Record<string, string[]> = {
  '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
  '+': ['000', '010', '111', '010', '000'], '-': ['000', '000', '111', '000', '000'],
};

function buildBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const g = c.getContext('2d')!;
  const rng = new Rng(20261128);
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // 해 질 녘 하늘: 색 띠
  const sky = ['#2a2350', '#3a2c62', '#553470', '#7d4278', '#b05a78', '#dc8070', '#f0a874', '#f8cf8c'];
  sky.forEach((color, i) => rect(0, i * 14, VIEW_W, 14, color));
  rect(0, sky.length * 14, VIEW_W, VIEW_H, '#f8cf8c');
  // 별과 해
  for (let i = 0; i < 26; i++) rect(rng.int(VIEW_W), rng.int(38), 1, 1, '#f4e8ff');
  rect(330, 78, 26, 26, '#ffe9a8');
  rect(326, 82, 34, 18, '#ffe9a8');
  rect(334, 74, 18, 34, '#ffe9a8');

  // 계단식 산줄기 두 겹
  const ridge = (baseY: number, amp: number, color: string, seedStep: number) => {
    let h = amp / 2;
    for (let x = 0; x < VIEW_W; x += 4) {
      h += (rng.next() - 0.5) * seedStep;
      h = Math.max(4, Math.min(amp, h));
      rect(x, baseY - h, 4, h + 60, color);
    }
  };
  ridge(118, 44, '#5a3f72', 10);
  ridge(128, 26, '#3f3058', 7);

  // 먼 숲
  for (let x = -4; x < VIEW_W; x += 7) {
    const h = 8 + rng.int(8);
    rect(x, 138 - h, 7, h, '#27304a');
    rect(x + 2, 135 - h, 3, 3, '#27304a');
  }

  // 들판과 길
  rect(0, 136, VIEW_W, 64, '#3d6a48');
  rect(0, 136, VIEW_W, 2, '#5c8f58');
  rect(0, 150, VIEW_W, 34, '#7a6248');
  rect(0, 150, VIEW_W, 1, '#93795a');
  rect(0, 183, VIEW_W, 1, '#55432f');
  rect(0, 184, VIEW_W, 16, '#335a3e');
  for (let i = 0; i < 120; i++) {
    const x = rng.int(VIEW_W);
    const y = 151 + rng.int(31);
    rect(x, y, 1 + rng.int(3), 1, rng.next() < 0.5 ? '#8c7354' : '#665039');
  }
  for (let i = 0; i < 70; i++) {
    const x = rng.int(VIEW_W);
    const y = rng.next() < 0.5 ? 138 + rng.int(10) : 186 + rng.int(12);
    rect(x, y, 1, 2, '#6fa860');
    if (rng.next() < 0.18) rect(x, y - 1, 1, 1, rng.next() < 0.5 ? '#f4e27a' : '#f09ab0');
  }

  // 적이 나오는 무너진 문
  rect(462, 104, 18, 48, '#2c2438');
  rect(458, 98, 22, 8, '#3a3048');
  rect(466, 114, 14, 38, '#120e1c');
  rect(468, 118, 2, 2, '#b04ae0');
  rect(474, 128, 2, 2, '#b04ae0');
  rect(470, 138, 2, 2, '#7a30a8');
  return c;
}

function drawCastle(g: CanvasRenderingContext2D, ratio: number, shake: number): void {
  const ox = shake;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x + ox, y, w, h);
  };
  // 성벽
  rect(0, 112, 34, 72, '#8d8a9a');
  rect(0, 112, 34, 2, '#b4b1c2');
  rect(30, 112, 4, 72, '#6a6778');
  for (let x = 0; x < 34; x += 8) rect(x, 106, 5, 6, '#8d8a9a');
  // 탑
  rect(4, 70, 22, 44, '#9a97a8');
  rect(22, 70, 4, 44, '#737082');
  for (let x = 2; x < 28; x += 7) rect(x, 63, 5, 7, '#9a97a8');
  rect(2, 68, 26, 3, '#b4b1c2');
  rect(11, 82, 6, 10, '#2a2438');
  // 벽돌 줄눈
  for (let y = 120; y < 184; y += 8) for (let x = (y / 8) % 2 === 0 ? 2 : 6; x < 30; x += 9) rect(x, y, 4, 1, '#737082');
  // 성문
  rect(10, 150, 16, 34, '#4a3524');
  rect(10, 150, 16, 2, '#2a2438');
  rect(17, 152, 1, 32, '#2f2116');
  // 깃발
  rect(14, 42, 1, 22, '#3a3048');
  rect(15, 43, 12, 8, '#c8364a');
  rect(15, 43, 12, 1, '#e86478');
  rect(19, 45, 3, 3, '#f2d15c');
  // 피해가 쌓이면 금이 간다
  if (ratio < 0.67) { rect(8, 96, 1, 8, '#2a2438'); rect(9, 102, 1, 6, '#2a2438'); }
  if (ratio < 0.34) { rect(20, 124, 1, 10, '#2a2438'); rect(21, 132, 1, 8, '#2a2438'); rect(6, 136, 6, 1, '#2a2438'); }
}

export class FieldView {
  private g: CanvasRenderingContext2D;
  private bg = buildBackground();
  private effects: Effect[] = [];
  private castleHitAt = -9;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    this.g = canvas.getContext('2d')!;
    this.g.imageSmoothingEnabled = false;
  }

  clearEffects(): void {
    this.effects.length = 0;
    this.castleHitAt = -9;
  }

  /** 전투 사건을 화면 효과로 바꾼다. */
  consume(events: readonly BattleEvent[], now: number): void {
    for (const e of events) {
      switch (e.type) {
        case 'attack': {
          const y = rowY(e.frow) - 9;
          const ty = rowY(e.trow) - 8;
          if (e.style === 'melee') {
            this.effects.push({ kind: 'slash', t0: now, dur: 0.14, x: e.tx + (e.side === 0 ? -5 : 5), y: ty, color: e.side === 0 ? '#ffffff' : '#ffb0a0' });
            if (e.splash > 0) this.effects.push({ kind: 'burst', t0: now, dur: 0.22, x: e.tx, y: ty + 6, color: '#ffb0a0', radius: e.splash });
          } else {
            const dur = Math.max(0.08, Math.abs(e.tx - e.fx) / 420);
            const color = e.style === 'heal' ? '#8dffa0' : e.style === 'bolt' ? (e.side === 0 ? '#a8ecff' : '#ff6adf') : e.side === 0 ? '#fff6d8' : '#d8c8a0';
            this.effects.push({ kind: 'shot', t0: now, dur, x: e.fx, y, tx: e.tx, ty, color, text: e.style });
            if (e.style === 'bolt') this.effects.push({ kind: 'burst', t0: now + dur, dur: 0.25, x: e.tx, y: ty + 6, color, radius: e.splash });
          }
          break;
        }
        case 'damage':
          if (this.effects.length < 160) {
            this.effects.push({ kind: 'number', t0: now, dur: 0.6, x: e.x, y: rowY(e.row) - 22, color: e.side === 0 ? '#ff7a6a' : '#ffffff', text: String(e.amount) });
          }
          break;
        case 'heal':
          this.effects.push({ kind: 'number', t0: now, dur: 0.7, x: e.x, y: rowY(e.row) - 22, color: '#8dffa0', text: `+${e.amount}` });
          break;
        case 'revive':
          this.effects.push({ kind: 'plus', t0: now, dur: 0.6, x: e.x, y: rowY(e.row) - 10, color: '#c8a0ff' });
          break;
        case 'death':
          this.effects.push({ kind: 'puff', t0: now, dur: 0.4, x: e.x, y: rowY(e.row) - 6, color: e.side === 0 ? '#c8d8ff' : '#b8a8c8' });
          break;
        case 'leak':
          this.castleHitAt = now;
          this.effects.push({ kind: 'number', t0: now, dur: 0.9, x: 22, y: 56, color: '#ff5a4a', text: `-${e.amount}` });
          break;
      }
    }
  }

  private text(text: string, cx: number, y: number, color: string): void {
    const g = this.g;
    let x = Math.round(cx - (text.length * 4 - 1) / 2);
    for (const ch of text) {
      const glyph = DIGITS[ch];
      if (glyph) {
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 3; c++) {
            if (glyph[r]![c] !== '1') continue;
            g.fillStyle = '#1c1826';
            g.fillRect(x + c + 1, y + r + 1, 1, 1);
            g.fillStyle = color;
            g.fillRect(x + c, y + r, 1, 1);
          }
        }
      }
      x += 4;
    }
  }

  private body(kind: string, side: 0 | 1, x: number, row: number, frame: number, flash: boolean, star: number, dy = 0): void {
    const s = sprite(kind, side === 1);
    const img = (flash ? s.flash : s.frames)[frame]!;
    const left = Math.round(x - s.size / 2);
    const top = rowY(row) + dy - s.size;
    // 그림자
    this.g.fillStyle = 'rgba(28,24,38,0.35)';
    this.g.fillRect(left + s.size * 0.2, rowY(row) + dy - 1, s.size * 0.6, 2);
    this.g.drawImage(img, left, top);
    if (side === 0 && star > 1) {
      const colors = ['', '#c3cad6', '#f2d15c'];
      for (let i = 0; i < star; i++) {
        this.g.fillStyle = '#1c1826';
        this.g.fillRect(Math.round(x) - star * 2 + i * 4 - 1, top - 5, 4, 4);
        this.g.fillStyle = colors[star - 1]!;
        this.g.fillRect(Math.round(x) - star * 2 + i * 4, top - 4, 2, 2);
      }
    }
  }

  private bar(f: Fighter): void {
    if (f.hp >= f.maxHp && !f.boss) return;
    const s = sprite(f.kind, f.side === 1);
    const w = f.boss ? 40 : Math.max(10, s.size - 4);
    const x = Math.round(f.x - w / 2);
    const y = rowY(f.row) - s.size - (f.side === 0 && f.star > 1 ? 9 : 4);
    this.g.fillStyle = '#1c1826';
    this.g.fillRect(x - 1, y - 1, w + 2, f.boss ? 5 : 4);
    this.g.fillStyle = f.side === 0 ? '#6fe07a' : f.boss ? '#e0509a' : '#e8604a';
    this.g.fillRect(x, y, Math.max(0, Math.round((w * f.hp) / f.maxHp)), f.boss ? 3 : 2);
  }

  /** 정비 단계: 배치한 부대가 성 앞에 서 있는 모습을 미리 보여 준다. */
  drawPrep(army: readonly Squad[], castleRatio: number, clock: number): void {
    const g = this.g;
    g.drawImage(this.bg, 0, 0);
    drawCastle(g, castleRatio, 0);
    const list = army.flatMap((s) => Array.from({ length: s.count }, (_, i) => ({ s, i })));
    list.sort((a, b) => a.s.row - b.s.row);
    for (const { s, i } of list) {
      const idle = Math.floor(clock * 2 + s.slot) % 4 === 0 ? 1 : 0;
      this.body(s.def.id, 0, FIELD.allyStartX + s.col * FIELD.allyColGap - i * 7, s.row, idle, false, s.star);
    }
  }

  drawBattle(battle: Battle, castleRatio: number): void {
    const g = this.g;
    const now = battle.time;
    g.drawImage(this.bg, 0, 0);
    const sinceHit = now - this.castleHitAt;
    drawCastle(g, castleRatio, sinceHit < 0.25 ? (Math.floor(now * 40) % 2 === 0 ? -1 : 1) : 0);

    // 같은 줄 안에서도 개체마다 1~2px 어긋나게 세워 겹쳐 보이지 않게 한다.
    const dy = (f: Fighter) => (f.boss ? 0 : (f.id % 4) - 2);
    const list = [...battle.fighters].sort((a, b) => a.row * 10 + dy(a) - (b.row * 10 + dy(b)) || a.x - b.x);
    for (const f of list) {
      const frame = now - f.actedAt < 0.18 ? 2 : f.moving ? Math.floor(now * 6 + f.id) % 2 : 0;
      this.body(f.kind, f.side, f.x, f.row, frame, now - f.hitAt < 0.07, f.star, dy(f));
    }
    for (const f of list) this.bar(f);

    this.effects = this.effects.filter((e) => now < e.t0 + e.dur);
    for (const e of this.effects) {
      if (now < e.t0) continue;
      const p = (now - e.t0) / e.dur;
      switch (e.kind) {
        case 'shot': {
          const x = e.x + (e.tx! - e.x) * p;
          const arc = e.text === 'arrow' || e.text === 'beacon' ? Math.sin(p * Math.PI) * -10 : 0;
          const y = e.y + (e.ty! - e.y) * p + arc;
          g.fillStyle = e.color;
          if (e.text === 'bolt' || e.text === 'heal') {
            g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
            g.fillStyle = '#ffffff';
            g.fillRect(Math.round(x), Math.round(y), 1, 1);
          } else {
            const dir = e.tx! > e.x ? 1 : -1;
            g.fillRect(Math.round(x) - (dir > 0 ? 3 : 0), Math.round(y), 4, 1);
            g.fillStyle = '#1c1826';
            g.fillRect(Math.round(x) + (dir > 0 ? 1 : -1), Math.round(y), 1, 1);
          }
          break;
        }
        case 'slash': {
          g.fillStyle = e.color;
          const o = Math.round(p * 4);
          g.fillRect(Math.round(e.x) - 2 + o, Math.round(e.y) - 3 + o, 2, 1);
          g.fillRect(Math.round(e.x) + o, Math.round(e.y) - 2 + o, 2, 1);
          g.fillRect(Math.round(e.x) + 2 + o, Math.round(e.y) - 1 + o, 1, 2);
          break;
        }
        case 'burst': {
          const r = Math.round(e.radius! * (0.4 + 0.6 * p));
          g.fillStyle = e.color;
          g.globalAlpha = 1 - p;
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            g.fillRect(Math.round(e.x + Math.cos(ang) * r), Math.round(e.y + Math.sin(ang) * r * 0.35), 2, 2);
          }
          g.globalAlpha = 1;
          break;
        }
        case 'number':
          this.text(e.text!, e.x, Math.round(e.y - p * 8), e.color);
          break;
        case 'plus':
        case 'puff': {
          g.fillStyle = e.color;
          g.globalAlpha = 1 - p;
          const spread = Math.round(p * 7);
          for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -2]] as const) {
            g.fillRect(Math.round(e.x) + dx * spread, Math.round(e.y) + dy * spread - Math.round(p * 4), 2, 2);
          }
          g.globalAlpha = 1;
          break;
        }
      }
    }
  }
}
