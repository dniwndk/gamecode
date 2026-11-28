// 픽셀 스프라이트를 코드로 찍는다. 16×16 격자에 그린 뒤 정수 배율로만 키운다.

type Weapon = 'sword' | 'twin' | 'bow' | 'crossbow' | 'staff' | 'gun' | 'shield' | 'club' | 'sling';
type Build = 'human' | 'dwarf' | 'robe';
type Hat = 'helmet' | 'hood' | 'hair' | 'pointy' | 'crown' | 'horns' | 'none';

interface Look {
  build: Build;
  skin: string;
  body: string;
  shade: string;
  legs?: string;
  hat: Hat;
  hatColor: string;
  weapon: Weapon;
  /** 지팡이 보석·방패 문장·수염 같은 강조색. */
  accent: string;
  ears?: boolean;
  skull?: boolean;
  /** 정수 배율(큰 적). */
  scale?: number;
}

const BONE = '#e6e0c8';
const STEEL = '#c3cad6';
const WOOD = '#8a5a34';
const DARK = '#1c1826';

const LOOKS: Record<string, Look> = {
  militia: { build: 'human', skin: '#e8b88a', body: '#4a6fa5', shade: '#35507a', legs: '#3b3b4f', hat: 'helmet', hatColor: '#9aa5b1', weapon: 'sword', accent: '#f2d15c' },
  crossbow: { build: 'human', skin: '#e8b88a', body: '#8a5340', shade: '#643a2c', legs: '#3b3b4f', hat: 'hood', hatColor: '#5e3b2c', weapon: 'crossbow', accent: '#f2d15c' },
  emberwitch: { build: 'robe', skin: '#f0c49a', body: '#b3362c', shade: '#7f211c', hat: 'pointy', hatColor: '#6e1c18', weapon: 'staff', accent: '#ffb347' },
  woodarcher: { build: 'human', skin: '#f3d3a6', body: '#3f8f4f', shade: '#2c6a3a', legs: '#5a4630', hat: 'hair', hatColor: '#ecd67c', weapon: 'bow', accent: '#ecd67c', ears: true },
  thorndancer: { build: 'human', skin: '#f3d3a6', body: '#2f6f6a', shade: '#1f4f4c', legs: '#27353d', hat: 'hair', hatColor: '#d0496c', weapon: 'twin', accent: '#9be3a5', ears: true },
  moonmage: { build: 'robe', skin: '#f3d3a6', body: '#5a6fd0', shade: '#3c4c9c', hat: 'hair', hatColor: '#dfe6f5', weapon: 'staff', accent: '#a8ecff', ears: true },
  shieldbearer: { build: 'dwarf', skin: '#e2a878', body: '#8a909b', shade: '#646a76', legs: '#3d3a40', hat: 'helmet', hatColor: '#b4bac4', weapon: 'shield', accent: '#c8722a' },
  runepriest: { build: 'dwarf', skin: '#e2a878', body: '#e4dcc0', shade: '#b8ae8e', legs: '#6a6250', hat: 'hood', hatColor: '#e4dcc0', weapon: 'staff', accent: '#6ad0ff' },
  musketeer: { build: 'dwarf', skin: '#e2a878', body: '#6e4c2c', shade: '#4c3420', legs: '#2e2a30', hat: 'helmet', hatColor: '#4c4c56', weapon: 'gun', accent: '#3a2a1c' },
  skeleton: { build: 'human', skin: BONE, body: '#cfc8ae', shade: '#8e886f', legs: BONE, hat: 'none', hatColor: BONE, weapon: 'sword', accent: '#a7b0a0', skull: true },
  necromancer: { build: 'robe', skin: BONE, body: '#4e2c70', shade: '#351c50', hat: 'hood', hatColor: '#351c50', weapon: 'staff', accent: '#7dff8e', skull: true },
  gravesinger: { build: 'robe', skin: BONE, body: '#2c4152', shade: '#1c2c3a', hat: 'hood', hatColor: '#1c2c3a', weapon: 'staff', accent: '#ffd86a', skull: true },

  goblin: { build: 'dwarf', skin: '#7fb04a', body: '#7a5a3a', shade: '#553c26', legs: '#4a3a2a', hat: 'none', hatColor: '#7fb04a', weapon: 'sword', accent: '#7fb04a', ears: true },
  slinger: { build: 'dwarf', skin: '#7fb04a', body: '#5c4a6a', shade: '#40324c', legs: '#4a3a2a', hat: 'hood', hatColor: '#40324c', weapon: 'sling', accent: '#7fb04a', ears: true },
  orc: { build: 'human', skin: '#5f8a3c', body: '#5a3a30', shade: '#3c2620', legs: '#33282a', hat: 'horns', hatColor: '#d8d0b8', weapon: 'club', accent: '#5f8a3c' },
  shaman: { build: 'robe', skin: '#6f9a54', body: '#3c5a4a', shade: '#264034', hat: 'horns', hatColor: '#d8d0b8', weapon: 'staff', accent: '#ff6adf', skull: true },
  ogre: { build: 'human', skin: '#c89a6a', body: '#6a4a3a', shade: '#48302a', legs: '#4a3a34', hat: 'none', hatColor: '#c89a6a', weapon: 'club', accent: '#c89a6a', scale: 2 },
  trollchief: { build: 'human', skin: '#6a8aa0', body: '#7a3030', shade: '#541e1e', legs: '#3a3440', hat: 'horns', hatColor: '#f0e8d0', weapon: 'club', accent: '#f2d15c', scale: 3 },
  bonelord: { build: 'robe', skin: BONE, body: '#5a2a7a', shade: '#3a1a54', hat: 'crown', hatColor: '#f2d15c', weapon: 'staff', accent: '#9dff6a', skull: true, scale: 3 },
};

const SIZE = 16;
type Dot = (x: number, y: number, w: number, h: number, color: string) => void;

function drawHumanoid(dot: Dot, look: Look, frame: number): void {
  const dwarf = look.build === 'dwarf';
  const attack = frame === 2;
  const step = frame === 1;
  const headY = dwarf ? 6 : 3;
  const headX = dwarf ? 5 : 6;
  const headW = dwarf ? 6 : 5;
  const bodyY = dwarf ? 10 : 8;
  const bodyX = dwarf ? 5 : 6;
  const bodyW = dwarf ? 6 : 5;
  const handY = bodyY + 1;

  // 다리 또는 로브 자락
  if (look.build === 'robe') {
    dot(6, 8, 5, 5, look.body);
    dot(5, 13, 7, 3, look.body);
    dot(6, 8, 1, 8, look.shade);
    dot(step ? 6 : 5, 15, 6, 1, look.shade);
    dot(8, 9, 1, 6, look.shade);
  } else {
    const legs = look.legs ?? look.shade;
    const legY = dwarf ? 14 : 13;
    const legH = 16 - legY;
    dot(bodyX, legY, 2, step ? legH - 1 : legH, legs);
    dot(bodyX + bodyW - 2, legY, 2, legH, legs);
    dot(bodyX, bodyY, bodyW, legY - bodyY, look.body);
    dot(bodyX, bodyY, 1, legY - bodyY, look.shade);
    dot(bodyX, legY - 1, bodyW, 1, look.shade);
  }
  if (look.skull && look.build !== 'robe') {
    // 갈비뼈
    dot(bodyX + 1, bodyY + 1, bodyW - 2, 1, DARK);
    dot(bodyX + 1, bodyY + 3, bodyW - 2, 1, DARK);
  }

  // 머리
  dot(headX, headY, headW, dwarf ? 4 : 5, look.skin);
  const eyeY = headY + 2;
  if (look.skull) {
    dot(headX + headW - 3, eyeY, 2, 2, DARK);
    dot(headX + 1, headY + (dwarf ? 3 : 4), headW - 1, 1, '#b8b29a');
  } else {
    dot(headX + headW - 2, eyeY, 1, 1, DARK);
  }
  if (look.ears) {
    dot(headX - 1, eyeY, 1, 1, look.skin);
    dot(headX - 2, eyeY - 1, 1, 1, look.skin);
  }
  if (dwarf && look.build === 'dwarf' && !look.ears) {
    // 수염
    dot(headX + 2, headY + 3, 4, 3, look.accent);
    dot(headX + 3, headY + 6, 2, 1, look.accent);
  }

  // 머리 장식
  switch (look.hat) {
    case 'helmet':
      dot(headX, headY - 1, headW, 2, look.hatColor);
      dot(headX + 1, headY - 2, headW - 2, 1, look.hatColor);
      dot(headX + headW - 1, headY + 1, 1, 1, look.hatColor);
      break;
    case 'hood':
      dot(headX, headY - 1, headW, 1, look.hatColor);
      dot(headX - 1, headY, 2, dwarf ? 4 : 5, look.hatColor);
      dot(headX, headY, headW - 1, 1, look.hatColor);
      break;
    case 'hair':
      dot(headX, headY - 1, headW, 2, look.hatColor);
      dot(headX, headY, 2, 6, look.hatColor);
      break;
    case 'pointy':
      dot(headX - 1, headY, headW + 2, 1, look.hatColor);
      dot(headX, headY - 1, headW, 1, look.hatColor);
      dot(headX + 1, headY - 2, 3, 1, look.hatColor);
      dot(headX + 1, headY - 3, 2, 1, look.hatColor);
      break;
    case 'crown':
      dot(headX, headY - 1, headW, 1, look.hatColor);
      dot(headX, headY - 2, 1, 1, look.hatColor);
      dot(headX + 2, headY - 2, 1, 1, look.hatColor);
      dot(headX + 4, headY - 2, 1, 1, look.hatColor);
      dot(headX - 1, headY, 1, 5, look.shade);
      break;
    case 'horns':
      dot(headX - 1, headY - 1, 1, 2, look.hatColor);
      dot(headX + headW, headY - 1, 1, 2, look.hatColor);
      dot(headX - 2, headY - 2, 1, 1, look.hatColor);
      dot(headX + headW + 1, headY - 2, 1, 1, look.hatColor);
      break;
    case 'none':
      break;
  }

  // 팔과 무기 (오른쪽을 본다)
  const ax = bodyX + bodyW;
  dot(ax - 1, handY, 2, 1, look.skin);
  switch (look.weapon) {
    case 'sword':
    case 'twin':
      if (attack) {
        dot(ax + 1, handY, 5, 1, STEEL);
        dot(ax, handY - 1, 1, 3, look.accent);
      } else {
        dot(ax + 1, handY - 6, 1, 6, STEEL);
        dot(ax, handY, 3, 1, look.accent);
      }
      if (look.weapon === 'twin') {
        if (attack) dot(ax + 1, handY + 2, 4, 1, STEEL);
        else dot(bodyX - 2, handY - 3, 1, 5, STEEL);
      }
      break;
    case 'bow':
      dot(ax + 2, handY - 3, 1, 7, WOOD);
      dot(ax + 1, handY - 4, 1, 1, WOOD);
      dot(ax + 1, handY + 4, 1, 1, WOOD);
      if (attack) dot(ax + 3, handY, 3, 1, '#f4f0e0');
      break;
    case 'crossbow':
      dot(ax, handY, 4, 1, WOOD);
      dot(ax + 3, handY - 2, 1, 5, '#4a3a2a');
      if (attack) dot(ax + 4, handY, 2, 1, '#f4f0e0');
      break;
    case 'staff': {
      const sx = attack ? ax + 2 : ax + 1;
      dot(sx, handY - 5, 1, 16 - (handY - 5), WOOD);
      dot(sx - 1, handY - 7, 3, 2, look.accent);
      if (attack) {
        dot(sx - 2, handY - 8, 5, 1, look.accent);
        dot(sx, handY - 9, 1, 1, '#ffffff');
      }
      break;
    }
    case 'gun':
      dot(ax - 1, handY, 6, 1, '#2a2a30');
      dot(ax - 2, handY + 1, 2, 1, WOOD);
      if (attack) {
        dot(ax + 5, handY - 1, 1, 3, '#ffe27a');
        dot(ax + 6, handY, 1, 1, '#ffffff');
      }
      break;
    case 'shield': {
      const sx = attack ? ax + 1 : ax - 1;
      dot(sx, bodyY - 1, 3, 6, STEEL);
      dot(sx + 1, bodyY + 1, 1, 2, look.accent);
      dot(sx, bodyY + 4, 3, 1, '#7c8490');
      break;
    }
    case 'club':
      if (attack) {
        dot(ax + 1, handY - 1, 5, 2, WOOD);
        dot(ax + 4, handY - 2, 2, 4, '#6a4426');
      } else {
        dot(ax + 1, handY - 6, 2, 6, WOOD);
        dot(ax, handY - 8, 4, 3, '#6a4426');
      }
      break;
    case 'sling':
      if (attack) dot(ax + 2, handY - 2, 2, 2, '#a8a8a8');
      else dot(ax + 1, handY + 1, 1, 2, '#c8b890');
      break;
  }
}

function drawWolf(dot: Dot, frame: number): void {
  const fur = '#8a8794';
  const dark = '#5a5764';
  const step = frame === 1;
  dot(3, 9, 9, 4, fur);
  dot(3, 9, 9, 1, dark);
  dot(11, 7, 4, 4, fur);
  dot(14, 9, frame === 2 ? 2 : 1, 2, fur);
  dot(12, 6, 1, 1, dark);
  dot(13, 8, 1, 1, '#ff5a4a');
  dot(1, 7, 1, 1, dark);
  dot(2, 8, 2, 2, dark);
  dot(step ? 5 : 4, 13, 1, 3, dark);
  dot(step ? 6 : 7, 13, 1, 3, fur);
  dot(step ? 10 : 9, 13, 1, 3, dark);
  dot(step ? 11 : 12, 13, 1, 3, fur);
  if (frame === 2) dot(15, 11, 1, 1, '#ffffff');
}

export interface Sprite {
  /** [걷기 A, 걷기 B, 공격] */
  frames: HTMLCanvasElement[];
  /** 맞았을 때 번쩍이는 흰 실루엣. */
  flash: HTMLCanvasElement[];
  size: number;
}

function makeFrame(kind: string, frame: number, flip: boolean): HTMLCanvasElement {
  const look = LOOKS[kind];
  const scale = look?.scale ?? 1;
  const base = document.createElement('canvas');
  base.width = base.height = SIZE;
  const bctx = base.getContext('2d')!;
  const dot: Dot = (x, y, w, h, color) => {
    bctx.fillStyle = color;
    bctx.fillRect(x, y, w, h);
  };
  if (kind === 'wolf') drawWolf(dot, frame);
  else drawHumanoid(dot, look!, frame);

  // 1px 어두운 외곽선: 불투명 픽셀의 빈 이웃을 칠한다.
  const src = bctx.getImageData(0, 0, SIZE, SIZE);
  const out = bctx.createImageData(SIZE, SIZE);
  out.data.set(src.data);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && src.data[(y * SIZE + x) * 4 + 3]! > 0;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        const i = (y * SIZE + x) * 4;
        out.data[i] = 0x1c; out.data[i + 1] = 0x18; out.data[i + 2] = 0x26; out.data[i + 3] = 255;
      }
    }
  }
  bctx.putImageData(out, 0, 0);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  if (flip) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(base, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function whiten(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

const cache = new Map<string, Sprite>();

/** flip이 true면 왼쪽을 보는 그림(적). */
export function sprite(kind: string, flip = false): Sprite {
  const key = `${kind}:${flip}`;
  let s = cache.get(key);
  if (!s) {
    const frames = [0, 1, 2].map((f) => makeFrame(kind, f, flip));
    s = { frames, flash: frames.map(whiten), size: frames[0]!.width };
    cache.set(key, s);
  }
  return s;
}
