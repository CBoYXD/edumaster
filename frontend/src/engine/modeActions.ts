import { createRng } from './prng';

// ==================== 1. SAPPER: REAL BOMB DEFUSAL LOGIC ====================

export type WireColor = 'red' | 'blue' | 'yellow' | 'emerald' | 'white';

export interface WireSpec {
  id: number;
  color: WireColor;
  labelUk: string;
  hex: string;
  cut: boolean;
}

export interface BombHardwareState {
  serialNumber: string; // e.g. "UA-482B"
  lastDigit: number;
  lastDigitEven: boolean;
  batteries: number; // 1..3
  indicator: 'FRK' | 'CAR' | 'SIG';
  strikes: number;
  maxStrikes: number;
  modulesDefused: number;
  totalModules: number;
  bombTimerSec: number;
}

export interface SapperWireChallenge {
  kind: 'wires';
  wires: WireSpec[];
  ruleText: string;
  correctWireIndex: number;
}

export interface SapperSwitchChallenge {
  kind: 'switches';
  targetBits: [boolean, boolean, boolean, boolean];
  targetVoltage: number;
  weights: [8, 4, 2, 1];
  labels: [string, string, string, string];
  hintText: string;
}

export const SAPPER_MANUAL_RULES: string[] = [
  '1. Якщо є 2+ червоні дроти і остання цифра серійника НЕПАРНА → ріжте ОСТАННІЙ червоний.',
  '2. Інакше, якщо рівно ОДИН синій дріт → ріжте саме ЦЕЙ синій.',
  '3. Інакше, якщо є жовтий дріт і остання цифра серійника ПАРНА → ріжте ПЕРШИЙ жовтий.',
  '4. Інакше, якщо червоних дротів НЕМАЄ → ріжте ДРУГИЙ дріт зверху (#2). В інших випадках → ОСТАННІЙ.',
];

export type SapperModuleChallenge = SapperWireChallenge | SapperSwitchChallenge;

const WIRE_PALETTE: Record<WireColor, { labelUk: string; hex: string }> = {
  red: { labelUk: 'Червоний', hex: '#EF4444' },
  blue: { labelUk: 'Синій', hex: '#3B82F6' },
  yellow: { labelUk: 'Жовтий', hex: '#FACC15' },
  emerald: { labelUk: 'Зелений', hex: '#10B981' },
  white: { labelUk: 'Білий', hex: '#E4E4E7' },
};

export function createBombHardware(seed: number, totalModules = 5): BombHardwareState {
  const rng = createRng(seed ^ 0x5a99e7);
  const d1 = rng.int(1, 9);
  const d2 = rng.int(0, 9);
  const d3 = rng.int(0, 9);
  const letter = rng.pick(['A', 'B', 'K', 'M', 'X', 'Z']);
  const indicators: Array<'FRK' | 'CAR' | 'SIG'> = ['FRK', 'CAR', 'SIG'];
  return {
    serialNumber: `UA-${d1}${d2}${d3}${letter}`,
    lastDigit: d3,
    lastDigitEven: d3 % 2 === 0,
    batteries: rng.int(1, 3),
    indicator: rng.pick(indicators),
    strikes: 0,
    maxStrikes: 3,
    modulesDefused: 0,
    totalModules,
    bombTimerSec: 120,
  };
}

/**
 * Authentic deterministic bomb-defusal wire rule (inspired by Keep Talking and Nobody Explodes).
 */
export function resolveCorrectWireIndex(
  wires: WireSpec[],
  bomb: BombHardwareState,
): {
  index: number;
  ruleText: string;
} {
  const redIndices = wires.map((w, i) => (w.color === 'red' ? i : -1)).filter((i) => i >= 0);
  const blueIndices = wires.map((w, i) => (w.color === 'blue' ? i : -1)).filter((i) => i >= 0);
  const yellowIndices = wires.map((w, i) => (w.color === 'yellow' ? i : -1)).filter((i) => i >= 0);

  if (redIndices.length >= 2 && !bomb.lastDigitEven) {
    return {
      index: redIndices[redIndices.length - 1],
      ruleText:
        'Інструкція сапера: якщо є 2+ червоні дроти і остання цифра серійника непарна — переріж ОСТАННІЙ червоний дріт.',
    };
  }
  if (blueIndices.length === 1) {
    return {
      index: blueIndices[0],
      ruleText:
        'Інструкція сапера: якщо на панелі рівно ОДИН синій дріт — негайно переріж саме його.',
    };
  }
  if (yellowIndices.length >= 1 && bomb.lastDigitEven) {
    return {
      index: yellowIndices[0],
      ruleText:
        'Інструкція сапера: остання цифра серійника парна і є жовтий дріт — переріж ПЕРШИЙ жовтий дріт.',
    };
  }
  if (redIndices.length === 0) {
    return {
      index: 1,
      ruleText:
        'Інструкція сапера: якщо червоних дротів немає взагалі — переріж ДРУГИЙ дріт зверху.',
    };
  }
  return {
    index: wires.length - 1,
    ruleText:
      'Інструкція сапера: в усіх інших випадках безпечно перерізати ОСТАННІЙ (нижній) дріт.',
  };
}

export function generateSapperChallenge(
  bomb: BombHardwareState,
  roundIndex: number,
  seed: number,
): SapperModuleChallenge {
  const rng = createRng(seed + roundIndex * 7919);
  if (roundIndex % 2 === 1) {
    const targetVoltage = rng.int(3, 14);
    const bits: [boolean, boolean, boolean, boolean] = [
      Boolean(targetVoltage & 8),
      Boolean(targetVoltage & 4),
      Boolean(targetVoltage & 2),
      Boolean(targetVoltage & 1),
    ];
    return {
      kind: 'switches',
      targetBits: bits,
      targetVoltage,
      weights: [8, 4, 2, 1],
      labels: ['+8V', '+4V', '+2V', '+1V'],
      hintText: `Зберіть напругу ${targetVoltage}V на шині, перемикаючи 3D-тумблери (+8V, +4V, +2V, +1V).`,
    };
  }

  const colors: WireColor[] = ['red', 'blue', 'yellow', 'emerald', 'white'];
  const count = rng.int(4, 5);
  const wires: WireSpec[] = Array.from({ length: count }, (_, idx) => {
    const c = rng.pick(colors);
    return {
      id: idx,
      color: c,
      labelUk: WIRE_PALETTE[c].labelUk,
      hex: WIRE_PALETTE[c].hex,
      cut: false,
    };
  });

  const { index, ruleText } = resolveCorrectWireIndex(wires, bomb);
  return {
    kind: 'wires',
    wires,
    ruleText,
    correctWireIndex: index,
  };
}

export function evaluateSapperWireCut(
  challenge: SapperWireChallenge,
  wireIndex: number,
): {
  success: boolean;
  bonusPoints: number;
  timeDeltaSec: number;
  strikeAdded: boolean;
  message: string;
} {
  if (wireIndex === challenge.correctWireIndex) {
    return {
      success: true,
      bonusPoints: 160,
      timeDeltaSec: +8,
      strikeAdded: false,
      message: 'Дріт перерізано чисто! Модуль знешкоджено (+160 очок, +8 с до таймера).',
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    timeDeltaSec: -10,
    strikeAdded: true,
    message: 'ІСКРА! Не той дріт — зафіксовано помилку (−10 с на таймері бомби)!',
  };
}

export function evaluateSapperSwitches(
  challenge: SapperSwitchChallenge,
  playerBits: [boolean, boolean, boolean, boolean],
): {
  success: boolean;
  bonusPoints: number;
  timeDeltaSec: number;
  strikeAdded: boolean;
  message: string;
} {
  const matched = challenge.targetBits.every((b, idx) => b === playerBits[idx]);
  if (matched) {
    return {
      success: true,
      bonusPoints: 175,
      timeDeltaSec: +10,
      strikeAdded: false,
      message: 'Контур розімкнуто! Банк тумблерів знешкоджено (+175 очок, +10 с).',
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    timeDeltaSec: -8,
    strikeAdded: true,
    message: 'Хибна комбінація тумблерів! Перевірте код 1/0 (−8 с).',
  };
}

// ==================== 2. CYBER TERMINAL: REAL HACKING ACTIONS ====================

export interface TerminalNetworkState {
  layers: Array<{ id: string; name: string; breached: boolean }>;
  firewallIntegrity: number; // 100 -> 0
  extractedPackets: number;
  logs: string[];
}

export interface TerminalCommandChallenge {
  kind: 'command';
  targetLayer: string;
  requiredCommand: string;
  quickTokens: string[];
  description: string;
}

export interface TerminalHexChallenge {
  kind: 'hex_grid';
  targetLayer: string;
  targetHex: string;
  cells: string[]; // 9 hex values (3x3)
  targetIndex: number;
  description: string;
}

export type TerminalActionChallenge = TerminalCommandChallenge | TerminalHexChallenge;

const TERMINAL_LAYERS = ['PROXY-01', 'FIREWALL-X', 'KERNEL-RING0', 'DATA-VAULT'];

const EXPLOIT_COMMANDS = [
  {
    cmd: 'bypass --port 443',
    tokens: ['bypass', '--port', '443', '--drop'],
    desc: 'Обійдіть захищений HTTPS-шлюз вузла',
  },
  {
    cmd: 'decrypt --aes 256',
    tokens: ['decrypt', '--aes', '256', '--null'],
    desc: 'Розшифруйте пакет доступу AES-256',
  },
  {
    cmd: 'inject --root ok',
    tokens: ['inject', '--root', 'ok', '--deny'],
    desc: 'Виконайте ін’єкцію root-токена у ядро',
  },
  {
    cmd: 'patch --crc sync',
    tokens: ['patch', '--crc', 'sync', '--halt'],
    desc: 'Синхронізуйте контрольну суму сервера',
  },
  {
    cmd: 'extract --vault all',
    tokens: ['extract', '--vault', 'all', '--lock'],
    desc: 'Вивантажте зашифрований архів даних',
  },
];

export function createTerminalNetwork(): TerminalNetworkState {
  return {
    layers: TERMINAL_LAYERS.map((name, i) => ({ id: `layer-${i}`, name, breached: false })),
    firewallIntegrity: 100,
    extractedPackets: 0,
    logs: [
      '[BOOT] Ініціалізація термінала злому v4.2...',
      '[NET] Знайдено 4 захищені рівні фаєрволу. Розв’яжіть формулу для отримання root-ключа.',
    ],
  };
}

export function generateTerminalChallenge(
  roundIndex: number,
  seed: number,
): TerminalActionChallenge {
  const rng = createRng(seed + roundIndex * 3571);
  const targetLayer = TERMINAL_LAYERS[roundIndex % TERMINAL_LAYERS.length];

  if (roundIndex % 2 === 0) {
    const preset = EXPLOIT_COMMANDS[(roundIndex + rng.int(0, 4)) % EXPLOIT_COMMANDS.length];
    return {
      kind: 'command',
      targetLayer,
      requiredCommand: preset.cmd,
      quickTokens: rng.shuffle([...preset.tokens]),
      description: `${preset.desc}. Введіть у консоль або зберіть команду: ${preset.cmd}`,
    };
  }

  const hexPool = [
    '4A',
    '7F',
    'C2',
    '9E',
    'B1',
    '3D',
    'E8',
    '5C',
    '1F',
    'A4',
    '6B',
    'D0',
    '8E',
    '2A',
    'F3',
  ];
  const picked = rng.shuffle(hexPool).slice(0, 9);
  const targetIndex = rng.int(0, 8);
  const targetHex = picked[targetIndex];
  return {
    kind: 'hex_grid',
    targetLayer,
    targetHex,
    cells: picked,
    targetIndex,
    description: `Вразливий байт у пам’яті ${targetLayer}: знайдіть і активуйте сигнатуру [ 0x${targetHex} ]`,
  };
}

export function evaluateTerminalCommand(
  challenge: TerminalCommandChallenge,
  rawInput: string,
): { success: boolean; bonusPoints: number; integrityDrop: number; logLine: string } {
  const normalized = rawInput.trim().toLowerCase().replace(/\s+/g, ' ');
  const expected = challenge.requiredCommand.trim().toLowerCase();
  if (normalized === expected) {
    return {
      success: true,
      bonusPoints: 165,
      integrityDrop: 25,
      logLine: `[OK] root@${challenge.targetLayer}:~$ ${challenge.requiredCommand} -> ЗЛАМ УСПІШНИЙ (+165 очок)`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    integrityDrop: 0,
    logLine: `[ERR] Синтаксична помилка «${rawInput.trim() || 'порожньо'}». Очікувалось: ${challenge.requiredCommand}`,
  };
}

export type TerminalPuzzleKind = 'process_kill' | 'port_breach' | 'packet_decrypt';

export interface TerminalSmartPuzzle {
  kind: TerminalPuzzleKind;
  targetLayer: string;
  promptLines: string[];
  syntaxHint: string;
  verb: 'kill' | 'breach' | 'decrypt';
  expectedArg: string;
  expectedCommand: string;
  clueText: string;
}

const SAFE_PROC_NAMES = ['systemd', 'sshd_auth', 'net_sync', 'kworker', 'journald', 'udev_bus'];
const ROGUE_PROC_NAMES = ['ice_guard', 'crypt_worm', 'fw_daemon', 'trap_watch'];
const PORT_POOL = ['22', '80', '443', '3306', '5432', '6379', '8080', '8443'];

export function generateTerminalPuzzle(roundIndex: number, seed: number): TerminalSmartPuzzle {
  const rng = createRng(seed + roundIndex * 4099);
  const targetLayer = TERMINAL_LAYERS[roundIndex % TERMINAL_LAYERS.length];
  const variant = roundIndex % 3;

  if (variant === 0) {
    const safeNames = rng.shuffle(SAFE_PROC_NAMES).slice(0, 3);
    const rogueName = rng.pick(ROGUE_PROC_NAMES);
    const rogueIdx = rng.int(0, 3);
    const usedPids = new Set<number>();
    const nextPid = () => {
      let pid = rng.int(1200, 9800);
      while (usedPids.has(pid)) pid += 17;
      usedPids.add(pid);
      return pid;
    };

    let roguePid = 0;
    const rows: string[] = ['PID   NAME         CPU%  STATE'];
    let safeCursor = 0;
    for (let i = 0; i < 4; i++) {
      const pid = nextPid();
      if (i === rogueIdx) {
        roguePid = pid;
        const cpu = rng.int(96, 99);
        rows.push(`${pid}  ${rogueName.padEnd(11, ' ')}  ${cpu}%   ALERT`);
      } else {
        const name = safeNames[safeCursor++];
        const cpu = rng.int(2, 14);
        rows.push(`${pid}  ${name.padEnd(11, ' ')}  ${String(cpu).padStart(2, ' ')}%   OK`);
      }
    }

    const arg = String(roguePid);
    return {
      kind: 'process_kill',
      targetLayer,
      promptLines: ['$ ps --watch', ...rows],
      syntaxHint: 'Синтаксис: kill <PID>',
      verb: 'kill',
      expectedArg: arg,
      expectedCommand: `kill ${arg}`,
      clueText: 'Знайдіть PID перевантаженого захисного процесу (CPU > 90%) і зупиніть його.',
    };
  }

  if (variant === 1) {
    const ports = rng.shuffle(PORT_POOL).slice(0, 4);
    const vulnIdx = rng.int(0, 3);
    const vulnPort = ports[vulnIdx];
    const rows: string[] = ['PORT   PROTO  STATUS'];
    for (let i = 0; i < ports.length; i++) {
      const p = ports[i].padEnd(5, ' ');
      const status = i === vulnIdx ? 'OPEN [VULN]' : i % 2 === 0 ? 'LOCKED' : 'CLOSED';
      rows.push(`${p}  TCP    ${status}`);
    }

    return {
      kind: 'port_breach',
      targetLayer,
      promptLines: [`$ nmap ${targetLayer.toLowerCase()}`, ...rows],
      syntaxHint: 'Синтаксис: breach <PORT>',
      verb: 'breach',
      expectedArg: vulnPort,
      expectedCommand: `breach ${vulnPort}`,
      clueText: 'Знайдіть відкритий вразливий порт [VULN] у скані мережі та пробийте його.',
    };
  }

  const mathPresets: Array<{ line: string; ans: number }> = (() => {
    const r = rng.int(3, 9);
    const i = rng.int(2, 9);
    const m = rng.int(3, 12);
    const a = rng.int(2, 8);
    const t = rng.int(3, 9);
    const v = rng.int(8, 25);
    const base = rng.int(4, 12) * 2;
    const h = rng.int(3, 9);
    return [
      { line: `PKT: U = ${i * r} V, R = ${r} Om  ->  I = U / R = ?`, ans: i },
      { line: `PKT: m = ${m} kg, a = ${a} m/s2  ->  F = m * a = ?`, ans: m * a },
      { line: `PKT: s = ${v * t} m, t = ${t} s  ->  v = s / t = ?`, ans: v },
      { line: `PKT: a = ${base}, h = ${h}  ->  S = (a * h) / 2 = ?`, ans: (base * h) / 2 },
    ];
  })();
  const chosen = rng.pick(mathPresets);
  const arg = String(chosen.ans);

  return {
    kind: 'packet_decrypt',
    targetLayer,
    promptLines: [
      '$ inspect --packet cipher.dat',
      chosen.line,
      'KEY = ціле число результату',
    ],
    syntaxHint: 'Синтаксис: decrypt <KEY>',
    verb: 'decrypt',
    expectedArg: arg,
    expectedCommand: `decrypt ${arg}`,
    clueText: 'Обчисліть числовий ключ із перехопленого пакета та розшифруйте канал.',
  };
}

export function evaluateTerminalPuzzle(
  puzzle: TerminalSmartPuzzle,
  rawInput: string,
): { success: boolean; bonusPoints: number; integrityDrop: number; logLine: string } {
  const normalized = rawInput.trim().toLowerCase().replace(/\s+/g, ' ');
  const expected = puzzle.expectedCommand.trim().toLowerCase();
  if (normalized === expected) {
    return {
      success: true,
      bonusPoints: 175,
      integrityDrop: 25,
      logLine: `[OK] root@${puzzle.targetLayer}:~$ ${puzzle.expectedCommand} -> ВУЗОЛ ПРОБИТО`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    integrityDrop: 0,
    logLine: `[ERR] «${rawInput.trim() || 'порожньо'}» відхилено. Очікувалось: ${puzzle.expectedCommand}`,
  };
}

// ==================== 3. TREASURE TROVE (СКАРБНИЧКА — KAHOOT) ====================

export type TreasureKind = 'coin' | 'emerald' | 'chest' | 'crown' | 'bomb' | 'boot';

export interface TreasureDrop {
  id: string;
  kind: TreasureKind;
  lane: number; // 0..4
  yPct: number; // 0..100
  speedPctPerSec: number;
  spawnAtMs: number;
  basePoints: number;
  isTrap: boolean;
  labelUk: string;
  caught: boolean;
  missed: boolean;
}

export const TREASURE_META: Record<
  TreasureKind,
  { labelUk: string; basePoints: number; isTrap: boolean; colorHex: string }
> = {
  coin: { labelUk: 'Золота монета', basePoints: 40, isTrap: false, colorHex: '#FACC15' },
  emerald: { labelUk: 'Смарагд', basePoints: 80, isTrap: false, colorHex: '#10B981' },
  chest: { labelUk: 'Скриня скарбів', basePoints: 140, isTrap: false, colorHex: '#F59E0B' },
  crown: { labelUk: 'Золота корона', basePoints: 200, isTrap: false, colorHex: '#FBBF24' },
  bomb: { labelUk: 'Пастка-бомба', basePoints: -90, isTrap: true, colorHex: '#EF4444' },
  boot: { labelUk: 'Старий черевик', basePoints: -35, isTrap: true, colorHex: '#78716C' },
};

export function createTreasureWave(seed: number, roundIndex: number, count = 11): TreasureDrop[] {
  const rng = createRng(seed + roundIndex * 4999);
  const safeTreasures: TreasureKind[] = ['coin', 'emerald', 'chest', 'crown'];
  const lootTable: TreasureKind[] = [
    'coin',
    'coin',
    'coin',
    'emerald',
    'emerald',
    'chest',
    'crown',
    'bomb',
    'boot',
  ];

  const openingLanes = rng.shuffle([0, 1, 2, 3, 4]);
  const drops: TreasureDrop[] = [];
  for (let i = 0; i < count; i++) {
    const kind =
      i < 3
        ? safeTreasures[i % safeTreasures.length]
        : i === count - 2
          ? 'chest'
          : rng.pick(lootTable);
    const meta = TREASURE_META[kind];
    drops.push({
      id: `tr-${roundIndex}-${i}`,
      kind,
      lane: i < 3 ? openingLanes[i] : rng.int(0, 4),
      yPct: i === 0 ? 18 : i === 1 ? 8 : i === 2 ? -2 : -12,
      speedPctPerSec: 26 + rng.next() * 18,
      spawnAtMs: i < 3 ? 0 : (i - 2) * 380,
      basePoints: meta.basePoints,
      isTrap: meta.isTrap,
      labelUk: meta.labelUk,
      caught: false,
      missed: false,
    });
  }
  return drops;
}

export function scoreTreasureCatch(
  item: Pick<TreasureDrop, 'basePoints' | 'isTrap' | 'labelUk'>,
  currentCombo: number,
): { deltaPoints: number; nextCombo: number; isTrap: boolean; text: string } {
  if (item.isTrap) {
    return {
      deltaPoints: item.basePoints,
      nextCombo: 0,
      isTrap: true,
      text: `${item.labelUk}! ${item.basePoints}`,
    };
  }
  const nextCombo = currentCombo + 1;
  const mult = nextCombo >= 5 ? 1.5 : nextCombo >= 3 ? 1.25 : 1.0;
  const deltaPoints = Math.round(item.basePoints * mult);
  return {
    deltaPoints,
    nextCombo,
    isTrap: false,
    text: `+${deltaPoints} (${item.labelUk})`,
  };
}

export type TreasureTroveKind =
  | 'coin'
  | 'emerald'
  | 'sapphire'
  | 'crown'
  | 'golden_skull'
  | 'trash_can'
  | 'trash_boot'
  | 'trash_rock';

export interface TreasureTroveItem {
  id: string;
  kind: TreasureTroveKind;
  labelUk: string;
  points: number;
  isTrash: boolean;
  colorHex: string;
  size: number;
}

export interface TreasureTroveConfig {
  durationSec: number;
  spawnIntervalMs: number;
  fallSpeed: number;
  trashChance: number;
}

export const TREASURE_TROVE_DIFFICULTY: Record<'easy' | 'medium' | 'hard', TreasureTroveConfig> = {
  easy: { durationSec: 10, spawnIntervalMs: 620, fallSpeed: 1.55, trashChance: 0.24 },
  medium: { durationSec: 8, spawnIntervalMs: 480, fallSpeed: 2.05, trashChance: 0.34 },
  hard: { durationSec: 7, spawnIntervalMs: 360, fallSpeed: 2.65, trashChance: 0.44 },
};

const TROVE_TREASURES: ReadonlyArray<Omit<TreasureTroveItem, 'id'>> = [
  { kind: 'coin', labelUk: 'Золота монета', points: 15, isTrash: false, colorHex: '#FACC15', size: 0.26 },
  { kind: 'coin', labelUk: 'Золота монета', points: 15, isTrash: false, colorHex: '#FACC15', size: 0.26 },
  { kind: 'emerald', labelUk: 'Смарагд', points: 30, isTrash: false, colorHex: '#10B981', size: 0.28 },
  { kind: 'sapphire', labelUk: 'Сапфір', points: 35, isTrash: false, colorHex: '#38BDF8', size: 0.28 },
  { kind: 'crown', labelUk: 'Корона', points: 45, isTrash: false, colorHex: '#F59E0B', size: 0.32 },
  { kind: 'golden_skull', labelUk: 'Золотий череп', points: 60, isTrash: false, colorHex: '#FBBF24', size: 0.32 },
];

const TROVE_TRASH: ReadonlyArray<Omit<TreasureTroveItem, 'id'>> = [
  { kind: 'trash_can', labelUk: 'Іржава бляшанка', points: -25, isTrash: true, colorHex: '#78716C', size: 0.28 },
  { kind: 'trash_boot', labelUk: 'Старий чобіт', points: -25, isTrash: true, colorHex: '#57534E', size: 0.3 },
  { kind: 'trash_rock', labelUk: 'Камінь-сміття', points: -20, isTrash: true, colorHex: '#64748B', size: 0.28 },
];

export function pickTreasureTroveItem(
  rng: ReturnType<typeof createRng>,
  trashChance: number,
  index: number,
): TreasureTroveItem {
  const isTrash = rng.next() < trashChance;
  const spec = rng.pick(isTrash ? TROVE_TRASH : TROVE_TREASURES);
  return {
    id: `trove-${index}-${spec.kind}`,
    ...spec,
  };
}

export type VaultLootKind = 'coin' | 'emerald' | 'chest' | 'crown' | 'multiplier' | 'bomb';

export interface VaultLootItem {
  id: string;
  kind: VaultLootKind;
  x: number; // -2.8 .. 2.8
  z: number; // -1.2 .. 1.6
  radius: number;
  weight: number; // 1.0 (fast) .. 2.4 (heavy)
  basePoints: number;
  isTrap: boolean;
  isMultiplier?: boolean;
  labelUk: string;
  colorHex: string;
  collected: boolean;
}

export function createTreasureVaultItems(seed: number, roundIndex: number): VaultLootItem[] {
  const rng = createRng(seed + roundIndex * 5381);
  const specs: Array<{
    kind: VaultLootKind;
    radius: number;
    weight: number;
    basePoints: number;
    isTrap: boolean;
    isMultiplier?: boolean;
    labelUk: string;
    colorHex: string;
  }> = [
    { kind: 'crown', radius: 0.28, weight: 2.2, basePoints: 220, isTrap: false, labelUk: 'Золота корона', colorHex: '#FBBF24' },
    { kind: 'chest', radius: 0.3, weight: 2.4, basePoints: 180, isTrap: false, labelUk: 'Скриня злиток', colorHex: '#F59E0B' },
    { kind: 'emerald', radius: 0.21, weight: 1.3, basePoints: 110, isTrap: false, labelUk: 'Смарагд', colorHex: '#10B981' },
    { kind: 'emerald', radius: 0.21, weight: 1.3, basePoints: 110, isTrap: false, labelUk: 'Смарагд', colorHex: '#10B981' },
    { kind: 'coin', radius: 0.19, weight: 1.0, basePoints: 70, isTrap: false, labelUk: 'Золотий злиток', colorHex: '#FACC15' },
    { kind: 'coin', radius: 0.19, weight: 1.0, basePoints: 70, isTrap: false, labelUk: 'Золотий злиток', colorHex: '#FACC15' },
    { kind: 'multiplier', radius: 0.2, weight: 1.1, basePoints: 40, isTrap: false, isMultiplier: true, labelUk: 'Призма ×2', colorHex: '#D946EF' },
    { kind: 'bomb', radius: 0.24, weight: 1.5, basePoints: -100, isTrap: true, labelUk: 'Вибухова бочка', colorHex: '#EF4444' },
    { kind: 'bomb', radius: 0.24, weight: 1.5, basePoints: -100, isTrap: true, labelUk: 'Вибухова бочка', colorHex: '#EF4444' },
  ];

  // Spread across clean non-overlapping slots in the 3D chamber
  const slots: Array<[number, number]> = rng.shuffle([
    [-2.2, 0.3],
    [-1.4, 1.15],
    [-0.65, 0.45],
    [0.05, 1.28],
    [0.72, 0.4],
    [1.48, 1.18],
    [2.18, 0.35],
    [-1.1, -0.35],
    [1.15, -0.32],
  ]);

  return specs.map((spec, idx) => ({
    id: `vault-${roundIndex}-${idx}`,
    ...spec,
    x: slots[idx][0] + (rng.next() - 0.5) * 0.18,
    z: slots[idx][1] + (rng.next() - 0.5) * 0.14,
    collected: false,
  }));
}

// ==================== 4. TALLEST TOWER (ВЕЖА — KAHOOT) ====================

export interface TowerFloor {
  floor: number;
  x: number; // left percentage 0..100
  width: number; // percentage 8..54
  perfect: boolean;
  hue: string;
}

export interface TowerDropOutcome {
  landed: boolean;
  perfect: boolean;
  newFloor: TowerFloor | null;
  pointsAwarded: number;
  overlapRatio: number;
  message: string;
}

const TOWER_HUES = ['#6366F1', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#0EA5E9'];

export function createInitialTower(): TowerFloor[] {
  return [
    {
      floor: 0,
      x: 25,
      width: 50,
      perfect: true,
      hue: '#475569',
    },
  ];
}

/**
 * Computes exact block stacking overlap on top of the previous floor.
 * Perfect alignment within 3.5% snaps cleanly and preserves width with max bonus!
 */
export function evaluateTowerDrop(
  prevFloor: TowerFloor,
  movingX: number,
  movingWidth: number,
): TowerDropOutcome {
  const nextFloorNum = prevFloor.floor + 1;
  const hue = TOWER_HUES[nextFloorNum % TOWER_HUES.length];

  const offset = Math.abs(movingX - prevFloor.x);
  if (offset <= 3.5) {
    return {
      landed: true,
      perfect: true,
      newFloor: {
        floor: nextFloorNum,
        x: prevFloor.x,
        width: Math.min(52, prevFloor.width),
        perfect: true,
        hue,
      },
      pointsAwarded: 190,
      overlapRatio: 1,
      message: `ІДЕАЛЬНЕ СУМІЩЕННЯ! Поверх #${nextFloorNum} (+190 очок)`,
    };
  }

  const left = Math.max(prevFloor.x, movingX);
  const right = Math.min(prevFloor.x + prevFloor.width, movingX + movingWidth);
  const overlapWidth = right - left;

  if (overlapWidth < 7) {
    return {
      landed: false,
      perfect: false,
      newFloor: null,
      pointsAwarded: 0,
      overlapRatio: 0,
      message: 'ПРОМАХ! Блок зірвався з вежі — висота не зросла.',
    };
  }

  const overlapRatio = Number((overlapWidth / prevFloor.width).toFixed(2));
  const pointsAwarded = Math.round(70 + overlapRatio * 90);
  // Keep minimum playable width of 16% so later floors stay fun and fair
  const safeWidth = Math.max(16, Number(overlapWidth.toFixed(1)));
  const clampedX = Math.max(4, Math.min(100 - safeWidth - 4, Number(left.toFixed(1))));

  return {
    landed: true,
    perfect: false,
    newFloor: {
      floor: nextFloorNum,
      x: clampedX,
      width: safeWidth,
      perfect: false,
      hue,
    },
    pointsAwarded,
    overlapRatio,
    message: `Поверх #${nextFloorNum} закріплено (${Math.round(overlapRatio * 100)}% опори, +${pointsAwarded} очок)`,
  };
}

// ==================== 5. BUREAU: FORENSIC EVIDENCE BOARD ====================

export interface BureauBoardChallenge {
  evidenceCode: string;
  clueSummary: string;
  nodes: Array<{ id: string; label: string; tag: string }>;
  correctNodeId: string;
}

const BUREAU_BOARDS: Array<{
  clueSummary: string;
  correctTag: string;
  nodes: Array<{ id: string; label: string; tag: string }>;
}> = [
  {
    clueSummary:
      'Радар зафіксував швидкість 90 км/год на всій дистанції. Знайдіть свідчення, що суперечить фізиці!',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Свідок А · «Я їхав 2 год і подолав 120 км»', tag: 'БРЕХНЯ' },
      { id: 'n2', label: 'Свідок Б · «Я був на станції за 45 км, доїхав за 0,5 год»', tag: 'АЛІБІ Б' },
      { id: 'n3', label: 'Свідок В · «Світло вимкнули рівно о 21:00»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary:
      'Лічильник у лабораторії показав потужність нагрівача 220 Вт при напрузі 220 В. Хто дає хибні дані?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Звіт А · «Струм у колі становив рівно 1 А»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'Звіт Б · «Прилад споживав 0,5 А при 220 В»', tag: 'БРЕХНЯ' },
      { id: 'n3', label: 'Звіт В · «Опір спіралі склав 220 Ом»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary:
      'Креслення свідка описує трикутну раму сейфа. У якій версії порушено нерівність трикутника?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Версія А · «Сторони рами: 5 см, 6 см і 9 см»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'Версія Б · «Сторони рами: 6 см, 8 см і 10 см»', tag: 'АЛІБІ Б' },
      { id: 'n3', label: 'Версія В · «Сторони рами: 3 см, 4 см і 8 см»', tag: 'БРЕХНЯ' },
    ],
  },
  {
    clueSummary:
      'Камера показала, що візок масою 4 кг стояв нерухомо (v = 0). Де в протоколі підробка?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Запис А · «Імпульс візка дорівнював 0 кг·м/с»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'Запис Б · «Кінетична енергія візка була 50 Дж»', tag: 'БРЕХНЯ' },
      { id: 'n3', label: 'Запис В · «Сила тяжіння діяла вертикально вниз»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary:
      'Експертиза виміряла злиток: маса m = 2 кг, об’єм V = 0,002 м³. Яка картка суперечить густині?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'Картка А · «Густина зразка становить 2000 кг/м³»', tag: 'БРЕХНЯ' },
      { id: 'n2', label: 'Картка Б · «Зразок має густину води — 1000 кг/м³»', tag: 'АЛІБІ Б' },
      { id: 'n3', label: 'Картка В · «Сила тяжіння близько 20 Н»', tag: 'АЛІБІ В' },
    ],
  },
  {
    clueSummary:
      'Геодезист перевірив кути трикутної ділянки. Яке свідчення геометрично неможливе?',
    correctTag: 'БРЕХНЯ',
    nodes: [
      { id: 'n1', label: 'План А · «Кути ділянки: 50°, 60° та 70°»', tag: 'АЛІБІ А' },
      { id: 'n2', label: 'План Б · «Кути ділянки: 65°, 75° та 50°»', tag: 'БРЕХНЯ' },
      { id: 'n3', label: 'План В · «Один із кутів прямий — 90°»', tag: 'АЛІБІ В' },
    ],
  },
];

export function generateBureauBoardChallenge(
  roundIndex: number,
  seed: number,
): BureauBoardChallenge {
  const rng = createRng(seed + roundIndex * 2311);
  const template = BUREAU_BOARDS[(roundIndex + rng.int(0, 5)) % BUREAU_BOARDS.length];
  const shuffled = rng.shuffle([...template.nodes]).map((n, idx) => ({
    ...n,
    tag: `АЛІБІ ${['А', 'Б', 'В'][idx]}`,
    _isTarget: n.tag === template.correctTag,
  }));
  const correct = shuffled.find((n) => n._isTarget) ?? shuffled[0];
  return {
    evidenceCode: `ДОКАЗ #${101 + roundIndex}`,
    clueSummary: template.clueSummary,
    nodes: shuffled.map(({ id, label, tag }) => ({ id, label, tag })),
    correctNodeId: correct.id,
  };
}

// ==================== 6. ALCHEMIST: REACTOR PRESSURE STABILIZATION ====================

export interface AlchemistReactorTarget {
  zoneMin: number; // e.g. 42
  zoneMax: number; // e.g. 68
  initialPressure: number;
  elixirName: string;
}

const ELIXIR_NAMES = [
  'Еліксир Точності',
  'Кристал Рівноваги',
  'Есенція Ньютона',
  'Філософський Вектор',
  'Конденсат Кванта',
];

export function generateAlchemistReactor(roundIndex: number, seed: number): AlchemistReactorTarget {
  const rng = createRng(seed + roundIndex * 6133);
  const center = rng.int(44, 62);
  return {
    zoneMin: center - 13,
    zoneMax: center + 13,
    initialPressure: rng.next() > 0.5 ? 20 : 82,
    elixirName: ELIXIR_NAMES[roundIndex % ELIXIR_NAMES.length],
  };
}

export function evaluateReactorStabilize(
  pressure: number,
  target: AlchemistReactorTarget,
): { success: boolean; bonusPoints: number; message: string } {
  if (pressure >= target.zoneMin && pressure <= target.zoneMax) {
    return {
      success: true,
      bonusPoints: 165,
      message: `${target.elixirName} кристалізовано в ідеальному тиску! (+165 очок)`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    message: 'Тиск вийшов за межі золотої зони — пара розсіялася.',
  };
}

export interface AlchemistReagent {
  id: string;
  name: string;
  colorHex: string;
  deltaTemp: number;
  deltaPressure: number;
}

export interface AlchemistSynthesisPuzzle {
  elixirName: string;
  startTemp: number;
  startPressure: number;
  targetTempMin: number;
  targetTempMax: number;
  targetPressureMin: number;
  targetPressureMax: number;
  reagents: [AlchemistReagent, AlchemistReagent, AlchemistReagent];
  maxPours: number;
}

const REAGENT_SETS: Array<[AlchemistReagent, AlchemistReagent, AlchemistReagent]> = [
  [
    { id: 'r1', name: 'Вогняна сіль', colorHex: '#F97316', deltaTemp: 22, deltaPressure: 10 },
    { id: 'r2', name: 'Лід-ефір', colorHex: '#38BDF8', deltaTemp: -16, deltaPressure: 18 },
    { id: 'r3', name: 'Вакуум-крапля', colorHex: '#A855F7', deltaTemp: 6, deltaPressure: -22 },
  ],
  [
    { id: 'r1', name: 'Плазма ртуті', colorHex: '#EF4444', deltaTemp: 24, deltaPressure: -12 },
    { id: 'r2', name: 'Кріо-кварц', colorHex: '#22D3EE', deltaTemp: -18, deltaPressure: -10 },
    { id: 'r3', name: 'Екстракт тиску', colorHex: '#EAB308', deltaTemp: -4, deltaPressure: 24 },
  ],
];

export function generateAlchemistPuzzle(roundIndex: number, seed: number): AlchemistSynthesisPuzzle {
  const rng = createRng(seed + roundIndex * 6133);
  const reagents = REAGENT_SETS[roundIndex % REAGENT_SETS.length];
  const startTemp = rng.int(34, 52);
  const startPressure = rng.int(34, 52);

  // Pick a guaranteed 2-pour combination that keeps target comfortably inside [16..84]
  let solvedTemp = startTemp;
  let solvedPressure = startPressure;
  for (let attempt = 0; attempt < 12; attempt++) {
    const first = reagents[rng.int(0, 2)];
    const second = reagents[rng.int(0, 2)];
    const t = startTemp + first.deltaTemp + second.deltaTemp;
    const p = startPressure + first.deltaPressure + second.deltaPressure;
    if (t >= 20 && t <= 80 && p >= 20 && p <= 80) {
      solvedTemp = t;
      solvedPressure = p;
      break;
    }
  }

  return {
    elixirName: ELIXIR_NAMES[roundIndex % ELIXIR_NAMES.length],
    startTemp,
    startPressure,
    targetTempMin: Math.max(8, solvedTemp - 11),
    targetTempMax: Math.min(92, solvedTemp + 11),
    targetPressureMin: Math.max(8, solvedPressure - 11),
    targetPressureMax: Math.min(92, solvedPressure + 11),
    reagents,
    maxPours: 4,
  };
}

export function evaluateAlchemistSynthesis(
  temp: number,
  pressure: number,
  puzzle: AlchemistSynthesisPuzzle,
): { success: boolean; bonusPoints: number; message: string } {
  const tempOk = temp >= puzzle.targetTempMin && temp <= puzzle.targetTempMax;
  const pressOk = pressure >= puzzle.targetPressureMin && pressure <= puzzle.targetPressureMax;
  if (tempOk && pressOk) {
    return {
      success: true,
      bonusPoints: 185,
      message: `${puzzle.elixirName} синтезовано ідеально (${temp}° / ${pressure} атм)!`,
    };
  }
  return {
    success: false,
    bonusPoints: 0,
    message: `Реакція нестабільна (${temp}° / ${pressure} атм) — суміш не потрапила в золоту зону.`,
  };
}
