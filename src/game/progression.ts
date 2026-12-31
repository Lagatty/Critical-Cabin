import type { GameModeKind, Language, PlayerProfile, UnlockableSticker } from './types';

const PROFILE_KEY = 'cabina_critica_profile_v1';

export const STICKER_CATALOG: UnlockableSticker[] = [
  {
    id: 'tape_pro',
    name: 'Cinta Pro',
    nameEn: 'Tape Pro',
    shortText: 'CINTA PRO',
    accentHex: '#102338',
    bgHex: '#EAB308',
    requirementText: 'Completa tu primer turno',
    requirementTextEn: 'Complete your first shift',
  },
  {
    id: 'zero_g_coffee',
    name: 'Café Cero-G',
    nameEn: 'Zero-G Coffee',
    shortText: 'CAFÉ 0-G',
    accentHex: '#F4F2EC',
    bgHex: '#7C3AED',
    requirementText: 'Sufre una salpicadura de café en el visor',
    requirementTextEn: 'Get splashed by zero-G coffee',
  },
  {
    id: 'combo_king',
    name: 'Rey del Combo',
    nameEn: 'Combo King',
    shortText: 'COMBO x5',
    accentHex: '#102338',
    bgHex: '#4ADE80',
    requirementText: 'Alcanza un combo ×5 en cualquier turno',
    requirementTextEn: 'Reach a ×5 repair combo',
  },
  {
    id: 'daily_pilot',
    name: 'Piloto Diario',
    nameEn: 'Daily Pilot',
    shortText: 'RETO HOY',
    accentHex: '#F4F2EC',
    bgHex: '#2B6CB0',
    requirementText: 'Completa un Reto Diario',
    requirementTextEn: 'Finish a Daily Challenge shift',
  },
  {
    id: 'blackout_hero',
    name: 'Visión Nocturna',
    nameEn: 'Night Vision',
    shortText: 'APAGÓN',
    accentHex: '#F4F2EC',
    bgHex: '#1E293B',
    requirementText: 'Repara una avería durante un Apagón Total',
    requirementTextEn: 'Complete a repair during Total Blackout',
  },
  {
    id: 'wrench_tech',
    name: 'Llave Maestra',
    nameEn: 'Percussive Tech',
    shortText: 'BONK PRO',
    accentHex: '#102338',
    bgHex: '#FB923C',
    requirementText: 'Lanza la llave inglesa contra una avería activa',
    requirementTextEn: 'Toss the wrench at an active fault',
  },
  {
    id: 'orbital_ace',
    name: 'As Orbital',
    nameEn: 'Orbital Ace',
    shortText: 'AS 2500+',
    accentHex: '#F4F2EC',
    bgHex: '#F26419',
    requirementText: 'Supera 2,500 puntos en un turno',
    requirementTextEn: 'Score over 2,500 pts in a shift',
  },
  {
    id: 'nightmare_survivor',
    name: 'Sobreviviente Pesadilla',
    nameEn: 'Nightmare Survivor',
    shortText: 'PESADILLA',
    accentHex: '#F4F2EC',
    bgHex: '#D63638',
    requirementText: 'Sobrevive al Modo Pesadilla',
    requirementTextEn: 'Survive a Nightmare Mode shift',
  },
];

export interface EmployeeTitleOption {
  id: string;
  label: string;
  labelEn: string;
  unlockHint: string;
  unlockHintEn: string;
  isUnlocked: (p: PlayerProfile) => boolean;
}

export const EMPLOYEE_TITLES: EmployeeTitleOption[] = [
  {
    id: 'pasante',
    label: 'Pasante Orbital',
    labelEn: 'Orbital Intern',
    unlockHint: 'Disponible desde el inicio',
    unlockHintEn: 'Available from the start',
    isUnlocked: () => true,
  },
  {
    id: 'cinta',
    label: 'Maestro de la Cinta',
    labelEn: 'Duct Tape Master',
    unlockHint: 'Realiza 10 reparaciones acumuladas',
    unlockHintEn: 'Complete 10 total repairs',
    isUnlocked: (p) => p.totalRepairs >= 10,
  },
  {
    id: 'cafe',
    label: 'Barista en Gravedad Cero',
    labelEn: 'Zero-G Barista',
    unlockHint: 'Recibe 1 salpicadura de café',
    unlockHintEn: 'Survive 1 visor coffee splash',
    isUnlocked: (p) => p.totalCoffeeSplashes >= 1,
  },
  {
    id: 'nocturno',
    label: 'Electricista a Oscuras',
    labelEn: 'Blackout Electrician',
    unlockHint: 'Repara durante un Apagón Total',
    unlockHintEn: 'Repair a fault during Total Blackout',
    isUnlocked: (p) => p.blackoutRepairs >= 1,
  },
  {
    id: 'diario',
    label: 'Guardia del Reto Diario',
    labelEn: 'Daily Shift Warden',
    unlockHint: 'Completa 1 Reto Diario',
    unlockHintEn: 'Complete 1 Daily Challenge',
    isUnlocked: (p) => p.dailyStreak >= 1,
  },
  {
    id: 'leyenda',
    label: 'Leyenda del Caos',
    labelEn: 'Chaos Legend',
    unlockHint: 'Supera 2,500 puntos en un turno',
    unlockHintEn: 'Score 2,500+ points in a shift',
    isUnlocked: (p) => p.bestScore >= 2500,
  },
];

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyChallengeInfo(): { dateKey: string; code: string; seed: number } {
  const dateKey = getTodayDateKey();
  const [, mm, dd] = dateKey.split('-');
  let hash = 2166136261;
  const raw = `CABINA-CRITICA-${dateKey}`;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = hash >>> 0;
  const suffix = ((seed % 900) + 100).toString();
  return {
    dateKey,
    code: `CC-${dd}${mm}-${suffix}`,
    seed,
  };
}

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function defaultProfile(): PlayerProfile {
  return {
    totalRuns: 0,
    totalRepairs: 0,
    totalCoffeeSplashes: 0,
    blackoutRepairs: 0,
    wrenchBonks: 0,
    bestScore: 0,
    bestCombo: 0,
    dailyStreak: 0,
    lastDailyDate: null,
    dailyBestDate: null,
    dailyBestScore: 0,
    unlockedStickers: [],
    equippedStickers: [],
    nightmareUnlocked: false,
    tutorialCompleted: false,
    selectedTitleId: 'pasante',
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...defaultProfile(),
      ...parsed,
      unlockedStickers: Array.isArray(parsed.unlockedStickers) ? parsed.unlockedStickers : [],
      equippedStickers: Array.isArray(parsed.equippedStickers) ? parsed.equippedStickers : [],
    };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function markTutorialCompleted(): PlayerProfile {
  const profile = loadProfile();
  if (!profile.tutorialCompleted) {
    profile.tutorialCompleted = true;
    saveProfile(profile);
  }
  return profile;
}

export function recordRunProgression(params: {
  score: number;
  repairs: number;
  maxCombo: number;
  coffeeSplashes: number;
  blackoutRepairs: number;
  wrenchBonks: number;
  gameMode: GameModeKind;
  outcome: 'victory' | 'collapse';
  lang?: Language;
}): { profile: PlayerProfile; newlyUnlocked: string[] } {
  const prev = loadProfile();
  const isEn = params.lang === 'en';
  const next: PlayerProfile = {
    ...prev,
    totalRuns: prev.totalRuns + 1,
    totalRepairs: prev.totalRepairs + params.repairs,
    totalCoffeeSplashes: prev.totalCoffeeSplashes + params.coffeeSplashes,
    blackoutRepairs: prev.blackoutRepairs + params.blackoutRepairs,
    wrenchBonks: prev.wrenchBonks + params.wrenchBonks,
    bestScore: Math.max(prev.bestScore, params.score),
    bestCombo: Math.max(prev.bestCombo, params.maxCombo),
    tutorialCompleted: true,
    unlockedStickers: [...prev.unlockedStickers],
    equippedStickers: [...prev.equippedStickers],
  };

  const newlyUnlocked: string[] = [];
  const unlockSticker = (id: string) => {
    if (!next.unlockedStickers.includes(id)) {
      next.unlockedStickers.push(id);
      if (next.equippedStickers.length < 4) {
        next.equippedStickers.push(id);
      }
      const meta = STICKER_CATALOG.find((s) => s.id === id);
      const label = meta ? (isEn ? meta.nameEn : meta.name) : id;
      newlyUnlocked.push(`Sticker: ${label}`);
    }
  };

  // Daily challenge tracking & streak
  if (params.gameMode === 'daily') {
    const today = getTodayDateKey();
    if (next.dailyBestDate !== today) {
      next.dailyBestDate = today;
      next.dailyBestScore = params.score;
    } else {
      next.dailyBestScore = Math.max(next.dailyBestScore, params.score);
    }
    if (next.lastDailyDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
      next.dailyStreak = next.lastDailyDate === yKey ? next.dailyStreak + 1 : 1;
      next.lastDailyDate = today;
    }
    unlockSticker('daily_pilot');
  }

  // Nightmare mode unlock (after 2 runs OR >= 1500 pts)
  if (!next.nightmareUnlocked && (next.totalRuns >= 2 || next.bestScore >= 1500)) {
    next.nightmareUnlocked = true;
    newlyUnlocked.push(isEn ? 'Nightmare Mode (×1.5 pts)' : 'Modo Pesadilla (×1.5 pts)');
  }

  // Sticker unlocks
  if (next.totalRuns >= 1) unlockSticker('tape_pro');
  if (next.totalCoffeeSplashes >= 1) unlockSticker('zero_g_coffee');
  if (next.bestCombo >= 5) unlockSticker('combo_king');
  if (next.blackoutRepairs >= 1) unlockSticker('blackout_hero');
  if (next.wrenchBonks >= 1) unlockSticker('wrench_tech');
  if (next.bestScore >= 2500) unlockSticker('orbital_ace');
  if (params.gameMode === 'nightmare' && params.outcome === 'victory') {
    unlockSticker('nightmare_survivor');
  }

  saveProfile(next);
  return { profile: next, newlyUnlocked };
}

export function toggleEquippedSticker(stickerId: string): PlayerProfile {
  const profile = loadProfile();
  if (!profile.unlockedStickers.includes(stickerId)) return profile;
  const idx = profile.equippedStickers.indexOf(stickerId);
  if (idx >= 0) {
    profile.equippedStickers.splice(idx, 1);
  } else {
    if (profile.equippedStickers.length >= 4) {
      profile.equippedStickers.shift();
    }
    profile.equippedStickers.push(stickerId);
  }
  saveProfile(profile);
  return profile;
}

export function selectEmployeeTitle(titleId: string): PlayerProfile {
  const profile = loadProfile();
  const found = EMPLOYEE_TITLES.find((t) => t.id === titleId && t.isUnlocked(profile));
  if (found) {
    profile.selectedTitleId = found.id;
    saveProfile(profile);
  }
  return profile;
}
