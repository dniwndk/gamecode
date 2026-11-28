// 전투 시뮬레이션. 고정 간격(STEP)으로만 진행하고 난수는 시드 고정이라 같은 입력이면 같은 결과가 나온다.
import {
  ENEMY_BY_ID, FIELD, PRIEST_ATTACK_RATIO, RELIC_BY_ID, REVIVE_HP_RATIO, SPLASH_FALLOFF, STEP, WAVES,
} from './data';
import type { Squad } from './army';
import { Rng } from './rng';

export interface Fighter {
  id: number;
  /** 0 = 아군, 1 = 적. */
  side: 0 | 1;
  /** 유닛 또는 적 id. 그림을 고를 때 쓴다. */
  kind: string;
  star: number;
  x: number;
  /** 보여 주기용 줄(0~2). 판정에는 쓰지 않는다. */
  row: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  interval: number;
  speed: number;
  splash: number;
  dr: number;
  revive: number;
  revived: boolean;
  heals: boolean;
  leak: number;
  boss: boolean;
  cd: number;
  /** 대열이 한 점에 겹치지 않게 개체마다 다른 멈춤 위치 오프셋(px). */
  spread: number;
  moving: boolean;
  /** 마지막으로 공격·치유한 시각(그림용). */
  actedAt: number;
  hitAt: number;
  dead: boolean;
}

export type BattleEvent =
  | { type: 'attack'; from: number; fx: number; frow: number; tx: number; trow: number; style: 'melee' | 'arrow' | 'bolt' | 'heal' | 'beacon'; side: 0 | 1; splash: number }
  | { type: 'damage'; x: number; row: number; amount: number; side: 0 | 1 }
  | { type: 'heal'; x: number; row: number; amount: number }
  | { type: 'death'; x: number; row: number; side: 0 | 1; kind: string }
  | { type: 'revive'; x: number; row: number }
  | { type: 'leak'; amount: number };

interface Spawn {
  time: number;
  enemy: string;
  row: number;
}

export type BattleResult = 'ongoing' | 'won' | 'lost';

export class Battle {
  time = 0;
  fighters: Fighter[] = [];
  events: BattleEvent[] = [];
  castleHp: number;
  result: BattleResult = 'ongoing';
  kills = 0;
  private nextId = 1;
  private spawns: Spawn[] = [];
  private scale: number;
  private rng: Rng;
  private beaconCd = 1;
  private beacon: number;

  constructor(army: readonly Squad[], wave: number, castleHp: number, relics: readonly string[], seed: number) {
    this.castleHp = castleHp;
    this.rng = new Rng(seed);
    this.beacon = relics.includes('beacon') ? RELIC_BY_ID.beacon!.value : 0;
    const def = WAVES[wave - 1]!;
    this.scale = def.scale;
    for (const g of def.groups) {
      for (let i = 0; i < g.count; i++) {
        this.spawns.push({ time: g.start + i * g.gap, enemy: g.enemy, row: this.rng.int(3) });
      }
    }
    this.spawns.sort((a, b) => a.time - b.time);
    for (const s of army) {
      for (let i = 0; i < s.count; i++) {
        this.fighters.push({
          id: this.nextId++, side: 0, kind: s.def.id, star: s.star,
          x: FIELD.allyStartX + s.col * FIELD.allyColGap - i * 7,
          row: s.row,
          hp: s.hp, maxHp: s.hp, atk: s.atk, range: this.jitterRange(s.range), interval: s.interval, speed: s.speed,
          splash: s.splash, dr: s.dr, revive: s.revive, revived: false, heals: s.heals,
          leak: 0, boss: false, cd: 0.3 + this.rng.next() * 0.4, spread: this.rng.next() * 24, moving: false, actedAt: -9, hitAt: -9, dead: false,
        });
      }
    }
  }

  get enemiesLeft(): number {
    return this.spawns.length + this.fighters.filter((f) => f.side === 1 && !f.dead).length;
  }

  /** 고정 간격 한 번 진행. */
  step(): void {
    if (this.result !== 'ongoing') return;
    this.time += STEP;

    while (this.spawns.length > 0 && this.spawns[0]!.time <= this.time) this.spawn(this.spawns.shift()!);

    for (const f of this.fighters) {
      if (f.dead) continue;
      f.cd -= STEP;
      if (f.heals && this.tryHeal(f)) continue;
      const target = this.nearestFoe(f);
      if (target && Math.abs(target.x - f.x) <= f.range) {
        f.moving = false;
        if (f.cd <= 0) this.attack(f, target);
        continue;
      }
      this.advance(f);
    }

    if (this.beacon > 0) this.fireBeacon();
    if (this.time >= FIELD.timeLimit) {
      for (const f of this.fighters) if (!f.dead && f.side === 1) this.leak(f);
      this.spawns.length = 0;
    }
    this.fighters = this.fighters.filter((f) => !f.dead);

    if (this.castleHp <= 0) this.result = 'lost';
    else if (this.enemiesLeft === 0) this.result = 'won';
  }

  /** 끝날 때까지 돌린다(테스트·자동 플레이용). */
  runToEnd(): BattleResult {
    while (this.result === 'ongoing') {
      this.step();
      this.events.length = 0;
    }
    return this.result;
  }

  private spawn(s: Spawn): void {
    const def = ENEMY_BY_ID[s.enemy]!;
    const hp = Math.round(def.hp * this.scale);
    this.fighters.push({
      id: this.nextId++, side: 1, kind: def.id, star: 1, x: FIELD.enemySpawnX, row: def.boss ? 1 : s.row,
      hp, maxHp: hp, atk: def.atk * this.scale, range: def.boss ? def.range : this.jitterRange(def.range), interval: def.interval, speed: def.speed,
      splash: def.splash ?? 0, dr: 0, revive: 0, revived: false, heals: false,
      leak: def.leak, boss: def.boss ?? false, cd: def.interval * 0.5, spread: 0, moving: true, actedAt: -9, hitAt: -9, dead: false,
    });
  }

  /** 사거리를 개체마다 조금씩 다르게 해 같은 유닛이 한 점에 포개지지 않게 한다. */
  private jitterRange(range: number): number {
    return range + (this.rng.next() - 0.5) * (range > 30 ? 16 : 6);
  }

  private nearestFoe(f: Fighter): Fighter | null {
    let best: Fighter | null = null;
    let bestD = Infinity;
    for (const o of this.fighters) {
      if (o.dead || o.side === f.side) continue;
      const d = Math.abs(o.x - f.x);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  private tryHeal(f: Fighter): boolean {
    let best: Fighter | null = null;
    let bestRatio = 1;
    for (const o of this.fighters) {
      if (o.dead || o.side !== f.side || o.hp >= o.maxHp) continue;
      if (Math.abs(o.x - f.x) > f.range) continue;
      const ratio = o.hp / o.maxHp;
      if (ratio < bestRatio) { bestRatio = ratio; best = o; }
    }
    if (!best) return false;
    f.moving = false;
    if (f.cd > 0) return true;
    f.cd = f.interval;
    f.actedAt = this.time;
    const amount = Math.min(best.maxHp - best.hp, f.atk);
    best.hp += amount;
    this.events.push({ type: 'attack', from: f.id, fx: f.x, frow: f.row, tx: best.x, trow: best.row, style: 'heal', side: f.side, splash: 0 });
    this.events.push({ type: 'heal', x: best.x, row: best.row, amount: Math.round(amount) });
    return true;
  }

  private attack(f: Fighter, target: Fighter): void {
    f.cd = f.interval;
    f.actedAt = this.time;
    const power = f.heals ? f.atk * PRIEST_ATTACK_RATIO : f.atk;
    const style = f.splash > 0 && f.range > 30 ? 'bolt' : f.range > 30 ? 'arrow' : 'melee';
    this.events.push({ type: 'attack', from: f.id, fx: f.x, frow: f.row, tx: target.x, trow: target.row, style, side: f.side, splash: f.splash });
    if (f.splash > 0) {
      const cx = target.x;
      for (const o of this.fighters) {
        if (o.dead || o.side === f.side || o === target) continue;
        if (Math.abs(o.x - cx) <= f.splash) this.damage(o, power * SPLASH_FALLOFF);
      }
    }
    this.damage(target, power);
  }

  private damage(o: Fighter, raw: number): void {
    const amount = Math.max(1, raw * (1 - o.dr));
    o.hp -= amount;
    o.hitAt = this.time;
    this.events.push({ type: 'damage', x: o.x, row: o.row, amount: Math.round(amount), side: o.side });
    if (o.hp > 0) return;
    if (o.revive > 0 && !o.revived && this.rng.next() < o.revive) {
      o.revived = true;
      o.hp = Math.round(o.maxHp * REVIVE_HP_RATIO);
      this.events.push({ type: 'revive', x: o.x, row: o.row });
      return;
    }
    o.dead = true;
    if (o.side === 1) this.kills++;
    this.events.push({ type: 'death', x: o.x, row: o.row, side: o.side, kind: o.kind });
  }

  private advance(f: Fighter): void {
    if (f.side === 0) {
      const hold = FIELD.allyHoldX - f.spread;
      f.moving = f.x < hold;
      if (f.moving) f.x = Math.min(hold, f.x + f.speed * STEP);
      return;
    }
    f.moving = true;
    f.x -= f.speed * STEP;
    if (f.x <= FIELD.castleX) this.leak(f);
  }

  private leak(f: Fighter): void {
    f.dead = true;
    this.castleHp -= f.leak;
    this.events.push({ type: 'leak', amount: f.leak });
  }

  private fireBeacon(): void {
    this.beaconCd -= STEP;
    if (this.beaconCd > 0) return;
    let best: Fighter | null = null;
    for (const o of this.fighters) {
      if (o.dead || o.side !== 1 || o.x - FIELD.castleX > FIELD.beaconRange) continue;
      if (!best || o.x < best.x) best = o;
    }
    if (!best) return;
    this.beaconCd = 1;
    this.events.push({ type: 'attack', from: 0, fx: FIELD.castleX - 12, frow: -4, tx: best.x, trow: best.row, style: 'beacon', side: 0, splash: 0 });
    this.damage(best, this.beacon);
  }
}
