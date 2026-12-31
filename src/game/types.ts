export type GamePhase = 'title' | 'playing' | 'paused' | 'ended';

export type Language = 'es' | 'en';

export type ShiftDuration = 60 | 75 | 90;

export type GameModeKind = 'standard' | 'daily' | 'nightmare';

export type SessionMode = 'desktop' | 'vr';

export type CameraMode = 'first-person' | 'spectator-cabin' | 'spectator-orbit';

export type FaultKind = 'leak' | 'fuse' | 'valve' | 'breaker';

export type ChaosEventKind = 'zero-g' | 'meteor' | 'overdrive' | 'blackout' | 'reverse-g';

export type EmployeeGrade = 'S+' | 'S' | 'A' | 'B' | 'C' | 'F';

export interface EmployeeRank {
  grade: EmployeeGrade;
  title: string;
  verdict: string;
  accentColor: string;
}

export interface ActiveChaosEvent {
  kind: ChaosEventKind;
  label: string;
  subtitle: string;
  timeLeft: number;
  duration: number;
}

export interface RobotQuip {
  text: string;
  mood: 'calm' | 'panic' | 'hype' | 'sarcastic';
  id: number;
}

export interface ScorePopup {
  id: number;
  points: number;
  label: string;
  accent: string;
}

export interface OffscreenFaultHint {
  id: FaultKind;
  side: 'left' | 'right';
  label: string;
}

export interface ActiveFaultSummary {
  id: FaultKind;
  label: string;
  actionHint: string;
  severity: number; // 0..1
  progress: number; // 0..1
}

export interface GameSnapshot {
  phase: GamePhase;
  language: Language;
  gameMode: GameModeKind;
  dailyCode: string;
  durationSec: ShiftDuration;
  timeLeft: number;
  integrity: number; // 0..100
  pressure: number; // 0..100
  score: number;
  combo: number;
  maxCombo: number;
  repairs: number;
  mode: SessionMode;
  vrSupported: boolean;
  vrActive: boolean;
  cameraMode: CameraMode;
  aspect916: boolean;
  hudHidden: boolean;
  muted: boolean;
  musicEnabled: boolean;
  holdingItem: string | null;
  hoverLabel: string | null;
  hoverAction: string | null;
  focusedStation: FaultKind | null;
  activeFaults: ActiveFaultSummary[];
  offscreenFaults: OffscreenFaultHint[];
  activeChaos: ActiveChaosEvent | null;
  robotQuip: RobotQuip | null;
  scorePopup: ScorePopup | null;
  coffeeSplash: number; // 0..1 intensity of espresso on visor
  coffeeSplashesThisRun: number;
  tutorialStep: number; // 0 = off, 1..3 = active guided steps
  alertMessage: string | null;
  outcome: 'victory' | 'collapse' | null;
  rank: EmployeeRank | null;
  isNewRecord: boolean;
  lastRunId: string | null;
  newlyUnlocked: string[];
}

export interface RankingEntry {
  id: string;
  score: number;
  repairs: number;
  maxCombo: number;
  integrityLeft: number;
  durationSec: ShiftDuration;
  gameMode?: GameModeKind;
  mode: SessionMode;
  outcome: 'victory' | 'collapse';
  createdAt: string;
}

export interface UnlockableSticker {
  id: string;
  name: string;
  nameEn: string;
  shortText: string;
  accentHex: string;
  bgHex: string;
  requirementText: string;
  requirementTextEn: string;
}

export interface PlayerProfile {
  totalRuns: number;
  totalRepairs: number;
  totalCoffeeSplashes: number;
  blackoutRepairs: number;
  wrenchBonks: number;
  bestScore: number;
  bestCombo: number;
  dailyStreak: number;
  lastDailyDate: string | null;
  dailyBestDate: string | null;
  dailyBestScore: number;
  unlockedStickers: string[];
  equippedStickers: string[];
  nightmareUnlocked: boolean;
  tutorialCompleted: boolean;
  selectedTitleId: string;
}

export interface CustomGlbInfo {
  fileName: string;
  hasAnimations: boolean;
  animationCount: number;
  meshCount: number;
  vertexCountApprox: number;
}

export interface VoiceState {
  enabled: boolean;
  supportedSpeech: boolean;
  supportedMic: boolean;
  noiseReaction: boolean;
  level: number; // 0..1
  lastCommand: string | null;
  error: string | null;
}

export interface ClipRecorderState {
  supported: boolean;
  recording: boolean;
  elapsedSec: number;
  lastClipName: string | null;
  error: string | null;
}

export const FAULT_META: Record<
  FaultKind,
  {
    label: string;
    shortLabel: string;
    key: string;
    color: string;
    actionHint: string;
  }
> = {
  leak: {
    label: 'Fuga de casco',
    shortLabel: 'Fuga',
    key: '1',
    color: '#EAB308',
    actionHint: 'Toma la cinta y mantén sobre la grieta',
  },
  fuse: {
    label: 'Fusible eyectado',
    shortLabel: 'Fusible',
    key: '2',
    color: '#2B6CB0',
    actionHint: 'Atrapa el fusible o toma uno de la bandeja y encájalo',
  },
  valve: {
    label: 'Válvula sobrecalentada',
    shortLabel: 'Válvula',
    key: '3',
    color: '#D63638',
    actionHint: 'Gira o mantén pulsada la válvula roja',
  },
  breaker: {
    label: 'Disyuntor disparado',
    shortLabel: 'Disyuntor',
    key: '4',
    color: '#F26419',
    actionHint: 'Levanta la tapa y baja la palanca naranja',
  },
};

export const CHAOS_META: Record<
  ChaosEventKind,
  { label: string; subtitle: string; color: string; duration: number; multiplier: number }
> = {
  'zero-g': {
    label: 'Gravedad Cero Total',
    subtitle: '¡Todo flota! +50 % puntos por reparar',
    color: '#38BDF8',
    duration: 9.5,
    multiplier: 1.5,
  },
  meteor: {
    label: 'Lluvia de Meteoritos',
    subtitle: '¡Sujétate! Impactos en el casco exterior',
    color: '#F26419',
    duration: 8.5,
    multiplier: 1.25,
  },
  overdrive: {
    label: 'Sobrecarga ×2',
    subtitle: '¡Doble puntaje en todas las reparaciones!',
    color: '#EAB308',
    duration: 10,
    multiplier: 2.0,
  },
  blackout: {
    label: 'Apagón Total',
    subtitle: '¡Linterna activa! +75 % puntos reparando a oscuras',
    color: '#F87171',
    duration: 9.5,
    multiplier: 1.75,
  },
  'reverse-g': {
    label: 'Gravedad Invertida',
    subtitle: '¡Todo cae al techo! +60 % puntos por reparar',
    color: '#C084FC',
    duration: 9.0,
    multiplier: 1.6,
  },
};
