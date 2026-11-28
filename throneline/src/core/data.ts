// 게임 수치는 전부 이 파일에 둔다. 규칙 코드(battle.ts, run.ts)는 여기 값을 읽기만 한다.

export type Race = 'human' | 'elf' | 'dwarf' | 'undead';
export type Role = 'warrior' | 'ranger' | 'mage' | 'priest';
export type Trait = Race | Role;

export interface UnitDef {
  id: string;
  name: string;
  race: Race;
  role: Role;
  /** 상점 가격이자 등급(1~3). */
  cost: 1 | 2 | 3;
  hp: number;
  /** 공격력. 사제는 치유량. */
  atk: number;
  /** 사거리(px). 전사는 근접. */
  range: number;
  /** 공격 간격(초). */
  interval: number;
  /** 이동 속도(px/초). */
  speed: number;
  /** 칸 하나가 웨이브마다 내보내는 병사 수. */
  squad: number;
  /** 광역 반경(px). 마도사만. */
  splash?: number;
  desc: string;
}

export const TRAIT_NAME: Record<Trait, string> = {
  human: '인간', elf: '엘프', dwarf: '드워프', undead: '망자',
  warrior: '전사', ranger: '궁수', mage: '마도사', priest: '사제',
};

export const UNITS: UnitDef[] = [
  { id: 'militia', name: '민병', race: 'human', role: 'warrior', cost: 1, hp: 60, atk: 9, range: 14, interval: 0.9, speed: 26, squad: 2, desc: '값싸고 무난한 방패막이.' },
  { id: 'skeleton', name: '해골병', race: 'undead', role: 'warrior', cost: 1, hp: 32, atk: 7, range: 14, interval: 0.8, speed: 30, squad: 3, desc: '약하지만 셋이 한 조로 나온다.' },
  { id: 'woodarcher', name: '숲궁수', race: 'elf', role: 'ranger', cost: 1, hp: 30, atk: 8, range: 95, interval: 1.0, speed: 28, squad: 2, desc: '멀리서 꾸준히 쏜다.' },
  { id: 'crossbow', name: '석궁수', race: 'human', role: 'ranger', cost: 2, hp: 44, atk: 17, range: 110, interval: 1.5, speed: 24, squad: 2, desc: '느리지만 묵직한 한 발.' },
  { id: 'shieldbearer', name: '방패지기', race: 'dwarf', role: 'warrior', cost: 2, hp: 150, atk: 10, range: 14, interval: 1.1, speed: 20, squad: 2, desc: '전열을 오래 붙든다.' },
  { id: 'thorndancer', name: '가시춤꾼', race: 'elf', role: 'warrior', cost: 2, hp: 70, atk: 15, range: 14, interval: 0.6, speed: 36, squad: 2, desc: '빠르게 파고들어 연타한다.' },
  { id: 'emberwitch', name: '불씨마녀', race: 'human', role: 'mage', cost: 2, hp: 44, atk: 15, range: 80, interval: 1.4, speed: 22, squad: 1, splash: 20, desc: '뭉친 적을 한꺼번에 태운다.' },
  { id: 'runepriest', name: '룬사제', race: 'dwarf', role: 'priest', cost: 2, hp: 70, atk: 12, range: 70, interval: 1.2, speed: 20, squad: 1, desc: '가장 다친 아군을 치유한다.' },
  { id: 'moonmage', name: '달빛술사', race: 'elf', role: 'mage', cost: 3, hp: 55, atk: 26, range: 88, interval: 1.6, speed: 24, squad: 1, splash: 24, desc: '넓은 달빛 폭발.' },
  { id: 'musketeer', name: '화승총병', race: 'dwarf', role: 'ranger', cost: 3, hp: 70, atk: 42, range: 125, interval: 2.0, speed: 20, squad: 1, desc: '전장 끝에서 꿰뚫는 저격.' },
  { id: 'necromancer', name: '망령술사', race: 'undead', role: 'mage', cost: 3, hp: 60, atk: 22, range: 82, interval: 1.5, speed: 22, squad: 1, splash: 22, desc: '망령의 불길을 퍼붓는다.' },
  { id: 'gravesinger', name: '장송가수', race: 'undead', role: 'priest', cost: 3, hp: 80, atk: 20, range: 78, interval: 1.1, speed: 22, squad: 1, desc: '죽음의 노래로 아군을 일으켜 세운다.' },
];

export const UNIT_BY_ID: Record<string, UnitDef> = Object.fromEntries(UNITS.map((u) => [u.id, u]));

/** ★ 등급별 체력·공격력 배율. 합성은 같은 유닛 3장 → 다음 등급. */
export const STAR_MULT = [1, 1.8, 3.2] as const;
export const MERGE_COUNT = 3;
export const MAX_STAR = 3;

export interface SynergyDef {
  trait: Trait;
  /** 진영판 위 서로 다른 유닛 종류 수 기준. */
  thresholds: number[];
  /** 단계별 수치. effect 설명의 {v}에 들어간다. */
  values: number[];
  effect: string;
}

export const SYNERGIES: SynergyDef[] = [
  { trait: 'human', thresholds: [2, 3], values: [0.1, 0.2], effect: '모든 아군 공격 속도 +{v}%' },
  { trait: 'elf', thresholds: [2, 3], values: [0.2, 0.4], effect: '엘프 공격력 +{v}%, 이동 속도 +20%' },
  { trait: 'dwarf', thresholds: [2, 3], values: [0.3, 0.6], effect: '드워프 체력 +{v}%' },
  { trait: 'undead', thresholds: [2, 3], values: [0.35, 0.7], effect: '망자가 쓰러질 때 {v}% 확률로 한 번 되살아남' },
  { trait: 'warrior', thresholds: [2, 4], values: [0.15, 0.3], effect: '전사가 받는 피해 -{v}%' },
  { trait: 'ranger', thresholds: [2, 3], values: [0.15, 0.3], effect: '궁수 공격력 +{v}%, 사거리 +15' },
  { trait: 'mage', thresholds: [2, 3], values: [0.25, 0.5], effect: '마도사 공격력 +{v}%' },
  { trait: 'priest', thresholds: [2], values: [0.5], effect: '치유량 +{v}%, 웨이브를 막으면 성채 체력 +2' },
];

/** 이웃한 칸(상하좌우)에 종족이나 병과가 같은 유닛이 있으면 하나당 체력·공격력 보너스. */
export const ADJACENCY_BONUS = 0.08;

export const BOARD_ROWS = 3;
export const BOARD_COLS = 4;
export const BOARD_SIZE = BOARD_ROWS * BOARD_COLS;
export const BENCH_SIZE = 6;
export const SHOP_SIZE = 4;

export const ECONOMY = {
  startGold: 7,
  rerollCost: 1,
  waveBase: 5,
  /** 웨이브 3개마다 보상 +1. */
  waveGrowthEvery: 3,
  interestPer: 5,
  interestMax: 3,
  /** 배치 한도 = base + 깬 웨이브 수, 최대 BOARD_SIZE. */
  boardCapBase: 4,
};

export const CASTLE_HP = 30;
export const PRIEST_CASTLE_HEAL = 2;
export const REVIVE_HP_RATIO = 0.4;
/** 광역 피해에서 주 대상이 아닌 적이 받는 비율. */
export const SPLASH_FALLOFF = 0.6;
/** 사제가 치유할 대상이 없어 공격할 때의 피해 비율. */
export const PRIEST_ATTACK_RATIO = 0.5;

/** 웨이브 구간별 상점 등급 가중치 [1코, 2코, 3코]. */
export const SHOP_ODDS: { untilWave: number; weights: [number, number, number] }[] = [
  { untilWave: 2, weights: [75, 25, 0] },
  { untilWave: 5, weights: [50, 38, 12] },
  { untilWave: 8, weights: [35, 42, 23] },
  { untilWave: 99, weights: [25, 40, 35] },
];

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  atk: number;
  range: number;
  interval: number;
  speed: number;
  splash?: number;
  /** 성채에 닿았을 때 깎는 성채 체력. */
  leak: number;
  boss?: boolean;
}

export const ENEMIES: EnemyDef[] = [
  { id: 'goblin', name: '고블린', hp: 28, atk: 5, range: 14, interval: 0.8, speed: 34, leak: 1 },
  { id: 'wolf', name: '잿빛 늑대', hp: 22, atk: 6, range: 14, interval: 0.6, speed: 58, leak: 1 },
  { id: 'slinger', name: '고블린 투석병', hp: 24, atk: 7, range: 85, interval: 1.3, speed: 28, leak: 1 },
  { id: 'orc', name: '오크 약탈자', hp: 95, atk: 12, range: 14, interval: 1.1, speed: 24, leak: 2 },
  { id: 'shaman', name: '늪 주술사', hp: 60, atk: 13, range: 80, interval: 1.7, speed: 22, splash: 18, leak: 2 },
  { id: 'ogre', name: '오우거', hp: 330, atk: 28, range: 18, interval: 1.6, speed: 16, splash: 14, leak: 4 },
  { id: 'trollchief', name: '트롤 족장', hp: 800, atk: 24, range: 22, interval: 1.7, speed: 14, splash: 14, leak: 15, boss: true },
  { id: 'bonelord', name: '뼈의 군주', hp: 2000, atk: 26, range: 72, interval: 1.8, speed: 11, splash: 22, leak: 30, boss: true },
];

export const ENEMY_BY_ID: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

export interface WaveGroup {
  enemy: string;
  count: number;
  /** 첫 등장 시각(초). */
  start: number;
  /** 등장 간격(초). */
  gap: number;
}

export interface WaveDef {
  /** 적 체력·공격력 배율. */
  scale: number;
  groups: WaveGroup[];
}

export const WAVES: WaveDef[] = [
  { scale: 1.0, groups: [{ enemy: 'goblin', count: 6, start: 1, gap: 1.6 }] },
  { scale: 1.2, groups: [{ enemy: 'goblin', count: 7, start: 1, gap: 1.3 }, { enemy: 'wolf', count: 3, start: 6, gap: 1.5 }] },
  { scale: 1.3, groups: [{ enemy: 'goblin', count: 8, start: 1, gap: 1.1 }, { enemy: 'slinger', count: 4, start: 3, gap: 2 }] },
  { scale: 1.45, groups: [{ enemy: 'orc', count: 4, start: 1, gap: 3 }, { enemy: 'goblin', count: 8, start: 2, gap: 1 }, { enemy: 'wolf', count: 4, start: 8, gap: 1 }] },
  { scale: 1.5, groups: [{ enemy: 'orc', count: 5, start: 1, gap: 2.5 }, { enemy: 'slinger', count: 6, start: 2, gap: 1.6 }, { enemy: 'shaman', count: 2, start: 6, gap: 4 }] },
  { scale: 1.2, groups: [{ enemy: 'trollchief', count: 1, start: 4, gap: 1 }, { enemy: 'goblin', count: 10, start: 1, gap: 1.2 }, { enemy: 'orc', count: 3, start: 8, gap: 3 }] },
  { scale: 1.7, groups: [{ enemy: 'ogre', count: 2, start: 2, gap: 8 }, { enemy: 'wolf', count: 8, start: 1, gap: 1 }, { enemy: 'slinger', count: 6, start: 3, gap: 1.5 }] },
  { scale: 1.85, groups: [{ enemy: 'orc', count: 8, start: 1, gap: 1.8 }, { enemy: 'shaman', count: 4, start: 3, gap: 3 }, { enemy: 'goblin', count: 10, start: 5, gap: 0.8 }] },
  { scale: 2.0, groups: [{ enemy: 'ogre', count: 3, start: 1, gap: 6 }, { enemy: 'orc', count: 6, start: 3, gap: 2 }, { enemy: 'slinger', count: 8, start: 2, gap: 1.4 }] },
  { scale: 1.95, groups: [{ enemy: 'ogre', count: 4, start: 1, gap: 5 }, { enemy: 'shaman', count: 5, start: 2, gap: 2.6 }, { enemy: 'wolf', count: 12, start: 4, gap: 0.8 }] },
  { scale: 1.9, groups: [{ enemy: 'ogre', count: 4, start: 1, gap: 4 }, { enemy: 'orc', count: 10, start: 2, gap: 1.5 }, { enemy: 'shaman', count: 5, start: 4, gap: 2.5 }, { enemy: 'slinger', count: 8, start: 3, gap: 1.2 }] },
  { scale: 1.4, groups: [{ enemy: 'bonelord', count: 1, start: 5, gap: 1 }, { enemy: 'orc', count: 8, start: 1, gap: 2.2 }, { enemy: 'ogre', count: 2, start: 8, gap: 8 }, { enemy: 'shaman', count: 3, start: 8, gap: 4 }] },
];

/** 이 웨이브를 막은 뒤 유물을 고른다. */
export const RELIC_WAVES = [3, 6, 9];
export const RELIC_CHOICES = 3;

export interface RelicDef {
  id: string;
  name: string;
  desc: string;
  /** 규칙 코드가 읽는 수치. */
  value: number;
}

export const RELICS: RelicDef[] = [
  { id: 'wardrum', name: '전쟁 북', desc: '모든 아군 공격력 +15%', value: 0.15 },
  { id: 'irongate', name: '강철 성문', desc: '성채 최대 체력 +10, 즉시 10 회복', value: 10 },
  { id: 'coinpurse', name: '금화 주머니', desc: '웨이브 보상 금화 +2', value: 2 },
  { id: 'reserves', name: '예비대', desc: '맨 앞 열 칸의 부대 인원 +1', value: 1 },
  { id: 'crystal', name: '별빛 수정', desc: '광역 반경 +40%', value: 0.4 },
  { id: 'warhorn', name: '진군 나팔', desc: '모든 아군 이동 속도 +30%, 체력 +10%', value: 0.3 },
  { id: 'holywater', name: '성수병', desc: '치유량 +40%', value: 0.4 },
  { id: 'seal', name: '상인의 인장', desc: '정비 단계마다 첫 새로고침 무료', value: 1 },
  { id: 'beacon', name: '봉화 포대', desc: '성채가 가까운 적에게 화살을 쏜다 (1초마다 12 피해)', value: 12 },
];

export const RELIC_BY_ID: Record<string, RelicDef> = Object.fromEntries(RELICS.map((r) => [r.id, r]));

/** 전장 좌표(px). 1차원 전선이고 y는 보여 주기용 줄이다. */
export const FIELD = {
  width: 480,
  castleX: 40,
  /** 아군 출발 위치 = allyStartX + 열 × allyColGap. 열 3이 맨 앞. */
  allyStartX: 50,
  allyColGap: 20,
  /** 아군은 여기까지만 전진해 전선을 지킨다. */
  allyHoldX: 300,
  enemySpawnX: 492,
  beaconRange: 150,
  /** 이 시간을 넘기면 남은 적이 전부 성채에 닿은 것으로 친다. */
  timeLimit: 150,
};

export const STEP = 1 / 30;
