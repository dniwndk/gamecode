// 진영판 → 전투에 나갈 부대 수치. 시너지·인접 보너스·유물을 여기서 한 번에 계산한다.
import {
  ADJACENCY_BONUS, BOARD_COLS, BOARD_ROWS, STAR_MULT, SYNERGIES, UNIT_BY_ID, RELIC_BY_ID,
  type Trait, type UnitDef,
} from './data';

export interface Piece {
  unit: string;
  star: number;
}

export type Board = (Piece | null)[];

export interface SynergyState {
  trait: Trait;
  /** 진영판 위 이 특성을 가진 서로 다른 유닛 종류 수. */
  count: number;
  /** 켜진 단계(0이면 꺼짐). */
  level: number;
  /** 켜진 단계의 수치(꺼졌으면 0). */
  value: number;
  /** 다음 단계에 필요한 수(최고 단계면 null). */
  next: number | null;
}

/** 특성별 시너지 상태. 같은 유닛을 여러 칸에 놓아도 한 종류로 센다. */
export function synergyStates(board: Board): SynergyState[] {
  const kinds = new Set(board.filter((p): p is Piece => p !== null).map((p) => p.unit));
  return SYNERGIES.map((syn) => {
    let count = 0;
    for (const id of kinds) {
      const def = UNIT_BY_ID[id]!;
      if (def.race === syn.trait || def.role === syn.trait) count++;
    }
    let level = 0;
    for (const t of syn.thresholds) if (count >= t) level++;
    return {
      trait: syn.trait,
      count,
      level,
      value: level > 0 ? syn.values[level - 1]! : 0,
      next: level < syn.thresholds.length ? syn.thresholds[level]! : null,
    };
  });
}

/** 상하좌우 이웃 칸 가운데 종족이나 병과가 같은 유닛 수. */
export function adjacencyCount(board: Board, slot: number): number {
  const me = board[slot];
  if (!me) return 0;
  const def = UNIT_BY_ID[me.unit]!;
  const row = Math.floor(slot / BOARD_COLS);
  const col = slot % BOARD_COLS;
  let n = 0;
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= BOARD_ROWS || c < 0 || c >= BOARD_COLS) continue;
    const other = board[r * BOARD_COLS + c];
    if (!other) continue;
    const od = UNIT_BY_ID[other.unit]!;
    if (od.race === def.race || od.role === def.role) n++;
  }
  return n;
}

export interface Squad {
  slot: number;
  row: number;
  col: number;
  def: UnitDef;
  star: number;
  count: number;
  hp: number;
  atk: number;
  range: number;
  interval: number;
  speed: number;
  splash: number;
  /** 받는 피해 감소율(0~1). */
  dr: number;
  /** 부활 확률(0~1). */
  revive: number;
  heals: boolean;
  adjacency: number;
}

/** 칸 하나의 최종 수치. 비어 있으면 null. */
export function squadAt(board: Board, slot: number, relics: readonly string[]): Squad | null {
  const piece = board[slot];
  if (!piece) return null;
  const def = UNIT_BY_ID[piece.unit]!;
  const syn = Object.fromEntries(synergyStates(board).map((s) => [s.trait, s.value])) as Record<Trait, number>;
  const has = (id: string) => relics.includes(id);
  const relic = (id: string) => RELIC_BY_ID[id]!.value;
  const adjacency = adjacencyCount(board, slot);
  const star = STAR_MULT[piece.star - 1]!;
  const adj = 1 + ADJACENCY_BONUS * adjacency;
  const row = Math.floor(slot / BOARD_COLS);
  const col = slot % BOARD_COLS;

  let hp = def.hp * star * adj;
  let atk = def.atk * star * adj;
  let range = def.range;
  let interval = def.interval / (1 + syn.human);
  let speed = def.speed;
  let splash = def.splash ?? 0;
  let count = def.squad;

  if (def.race === 'elf' && syn.elf > 0) { atk *= 1 + syn.elf; speed *= 1.2; }
  if (def.race === 'dwarf') hp *= 1 + syn.dwarf;
  if (def.role === 'ranger' && syn.ranger > 0) { atk *= 1 + syn.ranger; range += 15; }
  if (def.role === 'mage') atk *= 1 + syn.mage;
  if (def.role === 'priest') atk *= 1 + syn.priest;

  if (def.role === 'priest') { if (has('holywater')) atk *= 1 + relic('holywater'); }
  else if (has('wardrum')) atk *= 1 + relic('wardrum');
  if (has('reserves') && col === BOARD_COLS - 1) count += relic('reserves');
  if (has('crystal')) splash *= 1 + relic('crystal');
  if (has('warhorn')) { speed *= 1 + relic('warhorn'); hp *= 1.1; }

  return {
    slot, row, col, def, star: piece.star, count,
    hp: Math.round(hp), atk: Math.round(atk * 10) / 10, range, interval, speed, splash,
    dr: def.role === 'warrior' ? syn.warrior : 0,
    revive: def.race === 'undead' ? syn.undead : 0,
    heals: def.role === 'priest',
    adjacency,
  };
}

export function buildArmy(board: Board, relics: readonly string[]): Squad[] {
  const out: Squad[] = [];
  for (let i = 0; i < board.length; i++) {
    const s = squadAt(board, i, relics);
    if (s) out.push(s);
  }
  return out;
}
