/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Bot,
  Box,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flame,
  Glasses,
  Lock,
  Mic,
  Music,
  Pause,
  Play,
  RotateCcw,
  Skull,
  Smartphone,
  Square,
  Sticker,
  Trophy,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CoffeeSplashOverlay } from './components/CoffeeSplashOverlay';
import { GlbLoaderModal } from './components/GlbLoaderModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProgressionModal } from './components/ProgressionModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RankingModal } from './components/RankingModal';
import { TitleLockup } from './components/TitleLockup';
import { VoicePanel } from './components/VoicePanel';
import { ClipRecorder } from './game/clipRecorder';
import { CabinaGameEngine } from './game/engine';
import {
  getDailyChallengeInfo,
  loadProfile,
  selectEmployeeTitle,
  toggleEquippedSticker,
} from './game/progression';
import { clearRankings, loadRankings } from './game/ranking';
import { buildChallengeShareText, downloadEmployeeReportCard } from './game/reportCard';
import {
  CHAOS_META,
  FAULT_META,
  type ClipRecorderState,
  type CustomGlbInfo,
  type FaultKind,
  type GameModeKind,
  type GameSnapshot,
  type PlayerProfile,
  type RankingEntry,
  type ShiftDuration,
  type VoiceState,
} from './game/types';
import { VoiceController } from './game/voice';

const INITIAL_DAILY = getDailyChallengeInfo();

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'title',
  gameMode: 'standard',
  dailyCode: INITIAL_DAILY.code,
  durationSec: 75,
  timeLeft: 75,
  integrity: 100,
  pressure: 100,
  score: 0,
  combo: 0,
  maxCombo: 0,
  repairs: 0,
  mode: 'desktop',
  vrSupported: false,
  vrActive: false,
  cameraMode: 'first-person',
  aspect916: false,
  hudHidden: false,
  muted: false,
  musicEnabled: true,
  holdingItem: null,
  focusedStation: null,
  activeFaults: [],
  activeChaos: null,
  robotQuip: null,
  coffeeSplash: 0,
  coffeeSplashesThisRun: 0,
  alertMessage: null,
  outcome: null,
  rank: null,
  isNewRecord: false,
  lastRunId: null,
  newlyUnlocked: [],
};

const INITIAL_VOICE: VoiceState = {
  enabled: false,
  supportedSpeech: false,
  supportedMic: false,
  noiseReaction: true,
  level: 0,
  lastCommand: null,
  error: null,
};

const INITIAL_CLIP: ClipRecorderState = {
  supported: false,
  recording: false,
  elapsedSec: 0,
  lastClipName: null,
  error: null,
};

const CAMERA_LABELS: Record<GameSnapshot['cameraMode'], string> = {
  'first-person': '1P',
  'spectator-cabin': 'Estabilizada',
  'spectator-orbit': 'Órbita',
};

function formatClipTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CabinaGameEngine | null>(null);
  const voiceRef = useRef<VoiceController | null>(null);
  const recorderRef = useRef<ClipRecorder | null>(null);

  const [snap, setSnap] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [rankings, setRankings] = useState<RankingEntry[]>(() => loadRankings());
  const [voiceState, setVoiceState] = useState<VoiceState>(INITIAL_VOICE);
  const [clipState, setClipState] = useState<ClipRecorderState>(INITIAL_CLIP);
  const [glbInfo, setGlbInfo] = useState<CustomGlbInfo | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const [dockOpen, setDockOpen] = useState(true);
  const [showRanking, setShowRanking] = useState(false);
  const [showGlb, setShowGlb] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [showProgression, setShowProgression] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [nightmareHint, setNightmareHint] = useState(false);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new CabinaGameEngine(mount, {
      onSnapshot: (next) => setSnap(next),
      onRankingSaved: () => setRankings(loadRankings()),
      onProfileUpdated: () => setProfile(loadProfile()),
      onGlbChange: (info, err) => {
        setGlbInfo(info);
        setGlbError(err);
      },
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    // Apply saved 3D cockpit stickers immediately on load
    const initialProfile = loadProfile();
    engine.applyEquippedStickers(initialProfile.equippedStickers);

    const voice = new VoiceController(
      (action) => {
        const eng = engineRef.current;
        if (!eng) return;
        if (action.type === 'station') eng.handleVoiceStation(action.station);
        else if (action.type === 'pause') eng.togglePause();
        else if (action.type === 'restart') eng.startShift();
        else if (action.type === 'spectator') eng.cycleCameraMode();
        else if (action.type === 'noiseSpike') eng.triggerNoiseChaos(action.level);
      },
      (vs) => setVoiceState(vs),
    );
    voiceRef.current = voice;
    setVoiceState(voice.getState());

    const recorder = new ClipRecorder((cs) => setClipState(cs));
    recorderRef.current = recorder;
    setClipState(recorder.getState());

    return () => {
      recorder.dispose();
      recorderRef.current = null;
      voice.stop();
      voiceRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectMode = (mode: GameModeKind) => {
    if (mode === 'nightmare' && !profile.nightmareUnlocked) {
      setNightmareHint(true);
      window.setTimeout(() => setNightmareHint(false), 3200);
      return;
    }
    setNightmareHint(false);
    engineRef.current?.setGameMode(mode);
  };

  const handleSelectDuration = (d: ShiftDuration) => engineRef.current?.setDuration(d);
  const handleStart = () => engineRef.current?.startShift();
  const handleTogglePause = () => engineRef.current?.togglePause();
  const handleFocusStation = (k: FaultKind) => engineRef.current?.focusStation(k);
  const handleClearRanking = () => {
    clearRankings();
    setRankings([]);
  };

  const handleToggleSticker = (stickerId: string) => {
    const updated = toggleEquippedSticker(stickerId);
    setProfile(updated);
    engineRef.current?.applyEquippedStickers(updated.equippedStickers);
  };

  const handleSelectTitle = (titleId: string) => {
    const updated = selectEmployeeTitle(titleId);
    setProfile(updated);
  };

  const handleToggleRecord = () => {
    const rec = recorderRef.current;
    const eng = engineRef.current;
    if (!rec || !eng) return;
    if (clipState.recording) {
      rec.stop();
    } else {
      const target = eng.getCaptureTarget();
      rec.start(target.canvas, target.audioStream);
    }
  };

  const handleCopyDailyInvite = () => {
    const text = `CABINA CRÍTICA · Reto Diario ${snap.dailyCode} (75s) — ¡Mismas averías, mismo caos! ¿Puedes superar mi turno?`;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2200);
  };

  const handleCopyResultShare = () => {
    const text = buildChallengeShareText(snap, profile);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2400);
  };

  const integrityColor =
    snap.integrity > 55 ? '#16A34A' : snap.integrity > 25 ? '#EAB308' : '#D63638';

  const bestForDuration = rankings
    .filter((r) => r.durationSec === snap.durationSec)
    .reduce((max, r) => Math.max(max, r.score), 0);

  const robotMoodAccent =
    snap.robotQuip?.mood === 'panic'
      ? '#D63638'
      : snap.robotQuip?.mood === 'hype'
        ? '#4ADE80'
        : snap.robotQuip?.mood === 'sarcastic'
          ? '#F26419'
          : '#38BDF8';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#102338]">
      {/* Isolated WebGL Canvas Container (never re-rendered by React HUD updates) */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* Physical Espresso Splash on Visor Overlay */}
      {snap.phase === 'playing' && (
        <CoffeeSplashOverlay
          intensity={snap.coffeeSplash}
          onWipe={() => engineRef.current?.wipeCoffee()}
        />
      )}

      {/* 9:16 Vertical Framing Guide for TikTok/Shorts/Reels */}
      {snap.aspect916 && (
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center">
          <div
            className="h-[92vh] border-2 border-dashed border-[#EAB308]/80 rounded-lg relative"
            style={{ aspectRatio: '9 / 16' }}
          >
            <span className="absolute top-2 left-2 text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-[#141C24]/90 text-[#EAB308]">
              9:16
            </span>
          </div>
        </div>
      )}

      {/* Offline cached indicator */}
      <OfflineIndicator />

      {/* Context Lost fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102338] p-6 text-center">
          <div className="max-w-sm rounded-xl bg-[#1F2A36] border border-white/15 p-6">
            <h2 className="font-display text-xl font-bold text-[#F4F2EC] mb-2">Contexto 3D pausado</h2>
            <p className="text-sm text-[#C9CED3] mb-4">
              El navegador liberó temporalmente los gráficos. Recarga o espera un instante para recuperar la cabina.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#F26419] text-white text-sm font-semibold cursor-pointer"
            >
              Recargar
            </button>
          </div>
        </div>
      )}

      {/* Minimal Restore HUD button when user activates clean Spectator Clip View (V) */}
      {snap.hudHidden && (
        <div className="fixed top-4 right-4 z-30 pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleRecord}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono-num font-semibold cursor-pointer ${
              clipState.recording
                ? 'bg-[#D63638] border-white/30 text-white'
                : 'bg-[#141C24]/85 border-white/15 text-[#E7E5DF] hover:bg-[#1F2A36]'
            }`}
          >
            {clipState.recording ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>REC {formatClipTime(clipState.elapsedSec)}</span>
              </>
            ) : (
              <>
                <Circle className="w-3 h-3 fill-[#D63638] text-[#D63638]" />
                <span>Grabar</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.cycleCameraMode()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141C24]/85 border border-white/15 text-xs font-medium text-[#E7E5DF] hover:bg-[#1F2A36] cursor-pointer"
          >
            <Video className="w-3.5 h-3.5" />
            <span>{CAMERA_LABELS[snap.cameraMode]}</span>
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.setHudHidden(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141C24]/85 border border-white/15 text-xs font-medium text-[#E7E5DF] hover:bg-[#1F2A36] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Mostrar HUD (V)</span>
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* TITLE SCREEN (Full-viewport Game Shell over live orbital cabin)   */}
      {/* ================================================================= */}
      {snap.phase === 'title' && !snap.hudHidden && (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-between py-8 px-4">
          <div className="flex flex-col items-center gap-2.5 mt-2 sm:mt-6 pointer-events-auto">
            <TitleLockup />
            <p
              className="text-sm sm:text-base text-[#E7E5DF] text-center max-w-md"
              style={{ textShadow: '0 2px 10px rgba(0,0,0,0.75)' }}
            >
              Repara fugas, atrapa fusibles flotantes y sobrevive al caos orbital antes de quedarte sin casco.
            </p>
            <div
              className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono-num text-[#EAB308]"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.85)' }}
            >
              {bestForDuration > 0 && (
                <span>
                  Récord {snap.durationSec} s · {bestForDuration.toLocaleString('es-ES')} pts
                </span>
              )}
              {profile.dailyStreak > 0 && (
                <span className="inline-flex items-center gap-1 text-[#F26419]">
                  <Flame className="w-3.5 h-3.5" />
                  Racha {profile.dailyStreak} d
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center gap-3 mb-20 pointer-events-auto">
            {/* Game Mode Selector: Normal | Reto Diario | Pesadilla */}
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#141C24]/92 border border-white/15">
              <button
                type="button"
                onClick={() => handleSelectMode('standard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  snap.gameMode === 'standard'
                    ? 'bg-[#E7E5DF] text-[#102338]'
                    : 'text-[#C9CED3] hover:text-white'
                }`}
              >
                <span>Normal</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('daily')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  snap.gameMode === 'daily'
                    ? 'bg-[#2B6CB0] text-white'
                    : 'text-[#C9CED3] hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Reto Diario</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('nightmare')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  snap.gameMode === 'nightmare'
                    ? 'bg-[#D63638] text-white'
                    : profile.nightmareUnlocked
                      ? 'text-[#fca5a5] hover:text-white'
                      : 'text-[#7B8A98]'
                }`}
                title={
                  profile.nightmareUnlocked
                    ? 'Modo Pesadilla (×1.5 puntos)'
                    : 'Completa 2 turnos o supera 1,500 pts para desbloquear'
                }
              >
                {profile.nightmareUnlocked ? (
                  <Skull className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>Pesadilla</span>
              </button>
            </div>

            {nightmareHint && (
              <div className="text-xs text-[#fca5a5] bg-[#141C24]/95 border border-[#D63638]/40 rounded-lg px-3 py-1">
                Desbloquea Modo Pesadilla completando 2 turnos o superando 1,500 pts.
              </div>
            )}

            {/* Shift duration selector (or Daily Challenge deterministic banner) */}
            {snap.gameMode === 'daily' ? (
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg bg-[#141C24]/92 border border-[#2B6CB0]/60 text-xs">
                <span className="font-mono-num font-bold text-[#7dd3fc]">{snap.dailyCode}</span>
                <span className="text-[#C9CED3]">· 75 s · Secuencia mundial hoy</span>
                <button
                  type="button"
                  onClick={handleCopyDailyInvite}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2B6CB0] hover:bg-[#1e5a96] text-white font-semibold cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCode ? 'Copiado' : 'Retar'}</span>
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#141C24]/90 border border-white/15">
                {([60, 75, 90] as ShiftDuration[]).map((d) => {
                  const active = snap.durationSec === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleSelectDuration(d)}
                      className={`px-3.5 py-1.5 text-xs font-mono-num font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'bg-[#E7E5DF] text-[#102338]' : 'text-[#C9CED3] hover:text-white'
                      }`}
                    >
                      {d} s
                    </button>
                  );
                })}
              </div>
            )}

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStart}
                className={`inline-flex items-center gap-2 px-7 py-3 rounded-xl text-white font-display text-lg font-bold tracking-wide shadow-lg transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                  snap.gameMode === 'nightmare'
                    ? 'bg-[#D63638] hover:bg-[#b91c1c]'
                    : snap.gameMode === 'daily'
                      ? 'bg-[#2B6CB0] hover:bg-[#1e5a96]'
                      : 'bg-[#F26419] hover:bg-[#ea580c]'
                }`}
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {snap.gameMode === 'daily'
                    ? 'Jugar Reto Diario'
                    : snap.gameMode === 'nightmare'
                      ? 'Entrar a Pesadilla'
                      : 'Jugar'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void engineRef.current?.toggleVR()}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl font-display text-base font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  snap.vrSupported
                    ? 'bg-[#2B6CB0] hover:bg-[#1e5a96] text-white border-white/20'
                    : 'bg-[#141C24]/90 hover:bg-[#1F2A36] text-[#E7E5DF] border-white/20'
                }`}
              >
                <Glasses className="w-5 h-5" />
                <span>{snap.vrActive ? 'Salir VR' : 'Entrar en VR'}</span>
              </button>
            </div>

            <div
              className="text-xs text-[#D6DBE0] text-center max-w-xl"
              style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}
            >
              Arrastra para mirar · 1–4 Estaciones · Click y mantén · F Limpiar café · C Cámara · Esc Pausa
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ACTIVE PLAYING HUD (Low-occlusion perimeter, ≥85% free viewport)  */}
      {/* ================================================================= */}
      {(snap.phase === 'playing' || snap.phase === 'paused') && !snap.hudHidden && (
        <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
          {/* Top Perimeter Row */}
          <div className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              {/* Top-Left: Timer & Hull Integrity */}
              <div className="rounded-xl bg-[#141C24]/90 border border-white/15 px-3.5 py-2.5 flex items-center gap-4">
                <div>
                  <div className="text-[10px] font-medium text-[#9AA7B4]">
                    {snap.gameMode === 'daily'
                      ? snap.dailyCode
                      : snap.gameMode === 'nightmare'
                        ? 'Pesadilla'
                        : 'Turno'}
                  </div>
                  <div
                    className={`font-mono-num text-2xl sm:text-3xl font-bold leading-none ${
                      snap.timeLeft <= 15 ? 'text-[#F26419]' : 'text-[#F4F2EC]'
                    }`}
                  >
                    {Math.max(0, Math.ceil(snap.timeLeft))}s
                  </div>
                </div>
                <div className="w-px h-8 bg-white/15" />
                <div className="min-w-[96px] sm:min-w-[120px]">
                  <div className="flex items-center justify-between text-[10px] text-[#C9CED3] mb-1">
                    <span>Casco</span>
                    <span className="font-mono-num font-semibold text-white">
                      {Math.round(snap.integrity)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#25313E] overflow-hidden">
                    <div
                      className="h-full transition-transform duration-150 origin-left"
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(1, snap.integrity / 100))})`,
                        backgroundColor: integrityColor,
                      }}
                    />
                  </div>
                  <div className="text-[10px] text-[#9AA7B4] mt-1 font-mono-num">
                    Presión {Math.round(snap.pressure)}%
                  </div>
                </div>
              </div>

              {/* Top-Center: Active Fault Buttons (clickable quick-focus) */}
              {snap.activeFaults.length > 0 && (
                <div className="hidden md:flex items-center gap-2 pointer-events-auto">
                  {snap.activeFaults.map((f) => {
                    const meta = FAULT_META[f.id];
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleFocusStation(f.id)}
                        className="rounded-lg bg-[#141C24]/92 border border-white/20 hover:border-[#F26419] px-3 py-1.5 text-left transition-colors cursor-pointer min-w-[118px]"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                          <span>
                            {meta.key}. {f.label}
                          </span>
                          <span className="font-mono-num text-[10px]" style={{ color: meta.color }}>
                            {Math.round(f.progress * 100)}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#25313E] mt-1 overflow-hidden">
                          <div
                            className="h-full transition-transform duration-100 origin-left"
                            style={{
                              transform: `scaleX(${Math.max(0.03, f.progress)})`,
                              backgroundColor: meta.color,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Top-Right: Score, Combo, Pause */}
              <div className="flex items-center gap-2">
                <div className="rounded-xl bg-[#141C24]/90 border border-white/15 px-3.5 py-2 flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[10px] text-[#9AA7B4]">Puntos</div>
                    <div className="font-mono-num text-xl sm:text-2xl font-bold leading-none text-[#F4F2EC]">
                      {snap.score.toLocaleString('es-ES')}
                    </div>
                  </div>
                  {snap.combo > 1 && (
                    <div className="font-mono-num text-sm font-bold text-[#EAB308] border-l border-white/15 pl-3">
                      x{snap.combo}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="pointer-events-auto p-3 rounded-xl bg-[#141C24]/90 hover:bg-[#1F2A36] border border-white/15 text-[#E7E5DF] cursor-pointer"
                  aria-label="Pausar juego"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Chaos Micro-Event Strip (top center, slim) */}
            {snap.activeChaos && (
              <div className="flex justify-center">
                <div
                  className="rounded-lg bg-[#141C24]/95 border-2 px-3.5 py-1.5 flex items-center gap-3 shadow-xl max-w-md w-full sm:w-auto"
                  style={{ borderColor: CHAOS_META[snap.activeChaos.kind].color }}
                >
                  <Zap
                    className="w-4 h-4 shrink-0"
                    style={{ color: CHAOS_META[snap.activeChaos.kind].color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className="font-display text-xs sm:text-sm font-bold tracking-wide"
                        style={{ color: CHAOS_META[snap.activeChaos.kind].color }}
                      >
                        {snap.activeChaos.label}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#F4F2EC]">
                        {Math.ceil(snap.activeChaos.timeLeft)}s
                      </span>
                    </div>
                    <div className="text-[11px] text-[#D6DBE0] leading-tight">
                      {snap.activeChaos.subtitle}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Mobile compact fault buttons */}
            {snap.activeFaults.length > 0 && (
              <div className="md:hidden flex flex-wrap justify-center gap-1.5 pointer-events-auto">
                {snap.activeFaults.map((f) => {
                  const meta = FAULT_META[f.id];
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleFocusStation(f.id)}
                      className="rounded-md bg-[#141C24]/92 border border-white/20 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      {meta.key}. {f.label} · {Math.round(f.progress * 100)}%
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Lower Perimeter: Sarcastic Boya-Bot speech strip + transient action feedback */}
          <div className="flex flex-col items-center mb-16 gap-1.5">
            {snap.robotQuip && (
              <div
                key={snap.robotQuip.id}
                className="flex items-center gap-2.5 rounded-lg bg-[#141C24]/94 border border-white/15 border-l-4 px-3.5 py-2 shadow-xl max-w-lg"
                style={{ borderLeftColor: robotMoodAccent }}
              >
                <Bot className="w-4 h-4 shrink-0" style={{ color: robotMoodAccent }} />
                <span className="text-xs sm:text-sm font-medium text-[#F4F2EC]">
                  {snap.robotQuip.text}
                </span>
              </div>
            )}
            {snap.holdingItem && (
              <div className="text-xs font-medium text-[#EAB308] bg-[#141C24]/90 border border-[#EAB308]/40 rounded-lg px-3 py-1">
                Sosteniendo: {snap.holdingItem}
              </div>
            )}
            {snap.alertMessage && (
              <div className="text-xs font-semibold text-[#D6DBE0] bg-[#141C24]/88 border border-white/12 rounded-lg px-3 py-1 shadow-md">
                {snap.alertMessage}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* PAUSE MODAL                                                       */}
      {/* ================================================================= */}
      {snap.phase === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#1F2A36] border border-white/15 p-6 text-center text-[#E7E5DF] shadow-2xl">
            <h2 className="font-display text-2xl font-bold mb-1">Turno en pausa</h2>
            <p className="text-xs text-[#9AA7B4] font-mono-num mb-5">
              Restan {Math.max(0, Math.ceil(snap.timeLeft))} s · Casco {Math.round(snap.integrity)}% ·{' '}
              {snap.score.toLocaleString('es-ES')} pts
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="w-full py-2.5 rounded-lg bg-[#F26419] hover:bg-[#ea580c] text-white text-sm font-semibold cursor-pointer"
              >
                Reanudar
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="w-full py-2.5 rounded-lg bg-[#2D3A47] hover:bg-[#3A4A5A] text-[#E7E5DF] text-sm font-semibold cursor-pointer"
              >
                Reiniciar turno
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="w-full py-2 rounded-lg text-[#C9CED3] hover:text-white text-xs font-medium cursor-pointer"
              >
                Volver al inicio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* END OF SHIFT MODAL (Employee Rank + Report Card PNG + Share)      */}
      {/* ================================================================= */}
      {snap.phase === 'ended' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-xl bg-[#1F2A36] border border-white/15 p-5 sm:p-6 text-[#E7E5DF] shadow-2xl">
            <div className="flex items-center gap-4 mb-4">
              {/* Employee Grade Stamp */}
              <div
                className="w-20 h-20 rounded-xl bg-[#141C24] border-2 flex flex-col items-center justify-center shrink-0"
                style={{ borderColor: snap.rank?.accentColor ?? '#F26419' }}
              >
                <span className="text-[9px] font-mono-num text-[#9AA7B4]">RANGO</span>
                <span
                  className="font-display text-4xl font-bold leading-none"
                  style={{ color: snap.rank?.accentColor ?? '#F26419' }}
                >
                  {snap.rank?.grade ?? 'B'}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div
                  className={`font-display text-xs font-semibold ${
                    snap.outcome === 'victory' ? 'text-[#4ade80]' : 'text-[#fca5a5]'
                  }`}
                >
                  {snap.outcome === 'victory' ? 'Turno completado' : 'Integridad perdida'}
                  {snap.gameMode === 'daily'
                    ? ` · ${snap.dailyCode}`
                    : snap.gameMode === 'nightmare'
                      ? ' · Pesadilla'
                      : ''}
                </div>
                <h2 className="font-display text-3xl font-bold text-[#F4F2EC] leading-tight">
                  {snap.score.toLocaleString('es-ES')} pts
                </h2>
                <div
                  className="text-sm font-display font-bold"
                  style={{ color: snap.rank?.accentColor ?? '#EAB308' }}
                >
                  {snap.rank?.title ?? 'Técnico Orbital'}
                </div>
                {snap.isNewRecord && (
                  <div className="text-xs font-semibold text-[#EAB308] mt-0.5">
                    Nuevo récord local en {snap.durationSec} s
                  </div>
                )}
              </div>
            </div>

            {/* Sarcastic Boya-Bot Final Verdict */}
            {snap.rank && (
              <div className="rounded-lg bg-[#141C24] border border-white/10 border-l-4 border-l-[#F26419] px-3.5 py-2.5 mb-4 flex items-start gap-2.5">
                <Bot className="w-4 h-4 text-[#F26419] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-[#E7E5DF] leading-snug">
                  “{snap.rank.verdict}”
                </p>
              </div>
            )}

            {/* Newly Unlocked Rewards Notice */}
            {snap.newlyUnlocked.length > 0 && (
              <div className="rounded-lg bg-[#16A34A]/15 border border-[#4ADE80]/40 px-3.5 py-2.5 mb-4">
                <div className="text-[11px] font-display font-bold text-[#4ADE80] mb-1">
                  ¡DESBLOQUEADO!
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {snap.newlyUnlocked.map((item) => (
                    <span
                      key={item}
                      className="text-xs font-semibold text-[#F4F2EC] bg-[#141C24]/90 px-2.5 py-0.5 rounded border border-white/15"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Metrics Grid */}
            <div className="grid grid-cols-4 gap-2 mb-5 text-center rounded-lg bg-[#141C24] border border-white/10 p-3">
              <div>
                <div className="text-[10px] text-[#9AA7B4]">Rep.</div>
                <div className="font-mono-num text-lg font-bold text-white">{snap.repairs}</div>
              </div>
              <div>
                <div className="text-[10px] text-[#9AA7B4]">Combo</div>
                <div className="font-mono-num text-lg font-bold text-[#EAB308]">
                  x{snap.maxCombo || 1}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#9AA7B4]">Casco</div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {Math.round(snap.integrity)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[#9AA7B4]">Café</div>
                <div className="font-mono-num text-lg font-bold text-[#D97706]">
                  {snap.coffeeSplashesThisRun}
                </div>
              </div>
            </div>

            {/* Viral Share Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              <button
                type="button"
                onClick={() => downloadEmployeeReportCard(snap, profile)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2B6CB0] hover:bg-[#1e5a96] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Tarjeta PNG</span>
              </button>
              <button
                type="button"
                onClick={handleCopyResultShare}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2D3A47] hover:bg-[#3A4A5A] text-[#F4F2EC] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {copiedShare ? <Check className="w-4 h-4 text-[#4ADE80]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedShare ? '¡Reto copiado!' : 'Copiar reto'}</span>
              </button>
            </div>

            {/* Primary Replay & Navigation Actions */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F26419] hover:bg-[#ea580c] text-white text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Jugar de nuevo</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRanking(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#141C24] hover:bg-[#2D3A47] border border-white/15 text-[#E7E5DF] text-sm font-semibold cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-[#EAB308]" />
                <span>Ranking</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="px-3 py-2.5 rounded-lg text-[#C9CED3] hover:text-white text-xs font-medium cursor-pointer"
              >
                Inicio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* COLLAPSIBLE BOTTOM CONTROL DOCK (Zero side-panel occlusion)       */}
      {/* ================================================================= */}
      {!snap.hudHidden && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 pointer-events-none"
          style={{ maxWidth: 'min(1040px, 96vw)' }}
        >
          {/* Floating Voice Panel right above dock when opened */}
          {showVoice && dockOpen && (
            <VoicePanel
              state={voiceState}
              onToggleMic={() => void voiceRef.current?.toggle()}
              onToggleNoiseReaction={(enabled) => voiceRef.current?.setNoiseReaction(enabled)}
              onClose={() => setShowVoice(false)}
            />
          )}

          {/* Clip status error if browser blocks recording */}
          {clipState.error && (
            <div className="pointer-events-auto text-xs text-[#fca5a5] bg-[#141C24]/95 border border-[#D63638]/50 rounded-lg px-3 py-1">
              {clipState.error}
            </div>
          )}

          {/* Collapse / Expand toggle tab */}
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#141C24]/90 border border-white/15 text-[11px] font-medium text-[#C9CED3] hover:text-white transition-colors cursor-pointer"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Ocultar controles' : 'Controles'}</span>
          </button>

          {/* Main dock strip */}
          <div
            className={`pointer-events-auto flex items-center gap-1.5 overflow-x-auto rounded-xl bg-[#141C24]/92 border border-white/15 px-2.5 py-2 shadow-2xl transition-transform duration-200 ${
              dockOpen ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0 pointer-events-none'
            }`}
            style={{ maxWidth: '96vw' }}
          >
            <button
              type="button"
              onClick={() => void engineRef.current?.toggleVR()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                snap.vrActive
                  ? 'bg-[#2B6CB0] text-white'
                  : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
              }`}
              title={snap.vrSupported ? 'Iniciar sesión WebXR VR' : 'WebXR no disponible en este navegador'}
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>{snap.vrActive ? 'Salir VR' : 'VR'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleRecord}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                clipState.recording
                  ? 'bg-[#D63638] text-white'
                  : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
              }`}
              title="Grabar clip de video WebM con audio del juego"
            >
              {clipState.recording ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span className="font-mono-num">{formatClipTime(clipState.elapsedSec)}</span>
                </>
              ) : (
                <>
                  <Circle className="w-3 h-3 fill-[#D63638] text-[#D63638]" />
                  <span>Clip</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.cycleCameraMode()}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                snap.cameraMode !== 'first-person'
                  ? 'bg-[#2B6CB0] text-white'
                  : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
              }`}
              title="Cambiar ángulo de cámara espectador (C)"
            >
              <Video className="w-3.5 h-3.5" />
              <span>{CAMERA_LABELS[snap.cameraMode]}</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.setAspect916(!snap.aspect916)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                snap.aspect916
                  ? 'bg-[#EAB308] text-[#102338]'
                  : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
              }`}
              title="Guía de encuadre vertical 9:16 para clips"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>9:16</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.setHudHidden(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Ocultar HUD para grabar clips limpios (V)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Limpio</span>
            </button>

            <div className="w-px h-6 bg-white/15 shrink-0 mx-0.5" />

            <button
              type="button"
              onClick={() => setShowProgression(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Stickers 3D, títulos y progreso"
            >
              <Sticker className="w-3.5 h-3.5 text-[#F26419]" />
              <span>Taller</span>
            </button>

            <button
              type="button"
              onClick={() => setShowVoice((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                voiceState.enabled
                  ? 'bg-[#D63638] text-white'
                  : showVoice
                    ? 'bg-[#F26419] text-white'
                    : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
              }`}
              title="Comandos de voz y detector de ruido"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Voz</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGlb(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                glbInfo ? 'bg-[#16A34A] text-white' : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
              }`}
              title="Cargar modelo 3D .glb propio"
            >
              <Box className="w-3.5 h-3.5" />
              <span>GLB</span>
            </button>

            <button
              type="button"
              onClick={() => setShowRanking(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Ranking local"
            >
              <Trophy className="w-3.5 h-3.5 text-[#EAB308]" />
              <span>Ranking</span>
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleMusic()}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                snap.musicEnabled
                  ? 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
                  : 'bg-[#141C24] text-[#7B8A98]'
              }`}
              title={snap.musicEnabled ? 'Desactivar música adaptativa' : 'Activar música adaptativa'}
              aria-label={snap.musicEnabled ? 'Desactivar música' : 'Activar música'}
            >
              <Music className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Silenciar audio (M)"
              aria-label={snap.muted ? 'Activar audio' : 'Silenciar audio'}
            >
              {snap.muted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#fca5a5]" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>

            <PWAInstallButton />
          </div>
        </div>
      )}

      {/* Modals */}
      {showProgression && (
        <ProgressionModal
          profile={profile}
          onToggleSticker={handleToggleSticker}
          onSelectTitle={handleSelectTitle}
          onClose={() => setShowProgression(false)}
        />
      )}

      {showRanking && (
        <RankingModal
          entries={rankings}
          highlightId={snap.lastRunId}
          onClose={() => setShowRanking(false)}
          onClear={handleClearRanking}
        />
      )}

      {showGlb && (
        <GlbLoaderModal
          info={glbInfo}
          error={glbError}
          onSelectFile={(file) => engineRef.current?.loadCustomGlbFile(file)}
          onClear={() => engineRef.current?.clearCustomGlb()}
          onClose={() => setShowGlb(false)}
        />
      )}
    </div>
  );
}
