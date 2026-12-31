import type { ChaosEventKind, FaultKind, GameModeKind, Language } from './types';

const LANG_KEY = 'cabina_critica_lang_v1';

export function loadLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    // ignore storage errors
  }
  return 'es';
}

export function saveLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const FAULT_COPY: Record<
  Language,
  Record<FaultKind, { label: string; shortLabel: string; actionHint: string; breakerStep2: string }>
> = {
  es: {
    leak: {
      label: 'Fuga de casco',
      shortLabel: 'Fuga',
      actionHint: 'Toma la cinta y mantén sobre la grieta',
      breakerStep2: '',
    },
    fuse: {
      label: 'Fusible eyectado',
      shortLabel: 'Fusible',
      actionHint: 'Atrapa el fusible o toma el repuesto y encájalo',
      breakerStep2: '',
    },
    valve: {
      label: 'Válvula sobrecalentada',
      shortLabel: 'Válvula',
      actionHint: 'Gira o mantén pulsada la válvula roja',
      breakerStep2: '',
    },
    breaker: {
      label: 'Disyuntor disparado',
      shortLabel: 'Disyuntor',
      actionHint: 'Levanta la tapa y baja la palanca naranja',
      breakerStep2: 'Baja la palanca naranja',
    },
  },
  en: {
    leak: {
      label: 'Hull Leak',
      shortLabel: 'Leak',
      actionHint: 'Grab tape and hold over the hull crack',
      breakerStep2: '',
    },
    fuse: {
      label: 'Ejected Fuse',
      shortLabel: 'Fuse',
      actionHint: 'Catch the flying fuse and snap it back in',
      breakerStep2: '',
    },
    valve: {
      label: 'Overheated Valve',
      shortLabel: 'Valve',
      actionHint: 'Turn or hold the red steam valve',
      breakerStep2: '',
    },
    breaker: {
      label: 'Tripped Breaker',
      shortLabel: 'Breaker',
      actionHint: 'Lift the cover and flip the orange lever',
      breakerStep2: 'Flip the orange lever down',
    },
  },
};

export const CHAOS_COPY: Record<
  Language,
  Record<ChaosEventKind, { label: string; subtitle: string }>
> = {
  es: {
    'zero-g': {
      label: 'Gravedad Cero Total',
      subtitle: '¡Todo flota! +50 % puntos por reparar',
    },
    meteor: {
      label: 'Lluvia de Meteoritos',
      subtitle: '¡Sujétate! Impactos en el casco exterior',
    },
    overdrive: {
      label: 'Sobrecarga ×2',
      subtitle: '¡Doble puntaje en todas las reparaciones!',
    },
    blackout: {
      label: 'Apagón Total',
      subtitle: '¡Linterna activa! +75 % puntos reparando a oscuras',
    },
    'reverse-g': {
      label: 'Gravedad Invertida',
      subtitle: '¡Todo cae al techo! +60 % puntos por reparar',
    },
  },
  en: {
    'zero-g': {
      label: 'Total Zero-G',
      subtitle: 'Everything floats! +50% repair score',
    },
    meteor: {
      label: 'Meteor Shower',
      subtitle: 'Brace yourself! Exterior hull impacts',
    },
    overdrive: {
      label: 'Overdrive ×2',
      subtitle: 'Double score on every repair!',
    },
    blackout: {
      label: 'Total Blackout',
      subtitle: 'Headlamp active! +75% score in the dark',
    },
    'reverse-g': {
      label: 'Inverted Gravity',
      subtitle: 'Ceiling slam! +60% repair score',
    },
  },
};

export const MODE_COPY: Record<Language, Record<GameModeKind, { name: string; cta: string; badge: string }>> = {
  es: {
    standard: { name: 'Normal', cta: 'Jugar', badge: 'TURNO ESTÁNDAR' },
    daily: { name: 'Reto Diario', cta: 'Jugar Reto Diario', badge: 'RETO DIARIO' },
    nightmare: { name: 'Pesadilla', cta: 'Entrar a Pesadilla', badge: 'MODO PESADILLA' },
  },
  en: {
    standard: { name: 'Standard', cta: 'Play', badge: 'STANDARD SHIFT' },
    daily: { name: 'Daily Run', cta: 'Play Daily Run', badge: 'DAILY CHALLENGE' },
    nightmare: { name: 'Nightmare', cta: 'Enter Nightmare', badge: 'NIGHTMARE MODE' },
  },
};

export const UI_COPY = {
  es: {
    tagline:
      'Repara fugas, atrapa fusibles flotantes y sobrevive al caos orbital antes de quedarte sin casco.',
    record: 'Récord',
    streak: 'Racha',
    daysShort: 'd',
    enterVr: 'Entrar en VR',
    exitVr: 'Salir VR',
    controlsHint:
      'Arrastra para mirar · 1–4 Estaciones · Click y mantén · F Limpiar café · Esc Pausa',
    nightmareLockedHint:
      'Desbloquea Modo Pesadilla completando 2 turnos o superando 1,500 pts.',
    dailyMeta: '75 s · Secuencia mundial hoy',
    challengeBtn: 'Retar',
    copied: 'Copiado',
    copiedChallenge: '¡Reto copiado!',
    shift: 'Turno',
    hull: 'Casco',
    pressure: 'Presión',
    score: 'Puntos',
    holding: 'Sosteniendo',
    cleanVisor: 'Limpiar visor (F)',
    pauseTitle: 'Turno en pausa',
    remaining: 'Restan',
    resume: 'Reanudar',
    restart: 'Reiniciar turno',
    backToTitle: 'Volver al inicio',
    victoryLabel: 'Turno completado',
    collapseLabel: 'Integridad perdida',
    rankLabel: 'RANGO',
    newRecordIn: 'Nuevo récord local en',
    unlockedBanner: '¡DESBLOQUEADO!',
    repairsShort: 'Rep.',
    comboLabel: 'Combo',
    coffeeLabel: 'Café',
    downloadPng: 'Tarjeta PNG',
    copyChallenge: 'Copiar reto',
    playAgain: 'Jugar de nuevo',
    ranking: 'Ranking',
    home: 'Inicio',
    hideControls: 'Ocultar controles',
    controls: 'Controles',
    workshop: 'Taller',
    voice: 'Voz',
    creator: 'Creador',
    creatorTitle: 'Herramientas de Creador',
    recordClip: 'Grabar clip WebM',
    stopClip: 'Detener clip',
    cameraMode: 'Cámara',
    frame916: 'Guía 9:16',
    cleanHud: 'HUD limpio (V)',
    showHud: 'Mostrar HUD (V)',
    customGlb: 'Modelo 3D (.glb)',
    tutorialTitle: 'Guía rápida',
    tutorialSkip: 'Omitir',
    tutorialStep1: '1/3 · Haz click y mantén sobre la Fuga de Casco (tecla 1) para sellarla.',
    tutorialStep2: '2/3 · Puedes agarrar la cinta, fusible o llave inglesa y lanzarlos a las estaciones.',
    tutorialStep3: '3/3 · Si el café mancha tu visor pulsa F (o agita la mano en VR). ¡Sobrevive!',
    contextLostTitle: 'Contexto 3D pausado',
    contextLostBody:
      'El navegador liberó temporalmente los gráficos. Recarga o espera un instante para recuperar la cabina.',
    reload: 'Recargar',
    cam1p: '1P',
    camCabin: 'Estabilizada',
    camOrbit: 'Órbita',
    hoverRepair: 'Click y mantén para reparar',
    hoverBreaker: 'Click para abrir tapa / bajar palanca',
    hoverGrab: 'Click y arrastra para agarrar',
    offscreenLeft: 'Avería a la izquierda',
    offscreenRight: 'Avería a la derecha',
  },
  en: {
    tagline:
      'Seal hull leaks, catch flying fuses, and survive orbital chaos before your cabin gives out.',
    record: 'Best',
    streak: 'Streak',
    daysShort: 'd',
    enterVr: 'Enter VR',
    exitVr: 'Exit VR',
    controlsHint:
      'Drag to look · 1–4 Stations · Click & hold · F Wipe coffee · Esc Pause',
    nightmareLockedHint:
      'Unlock Nightmare Mode by completing 2 shifts or scoring 1,500+ pts.',
    dailyMeta: '75s · Same global seed today',
    challengeBtn: 'Share',
    copied: 'Copied',
    copiedChallenge: 'Challenge copied!',
    shift: 'Shift',
    hull: 'Hull',
    pressure: 'Pressure',
    score: 'Score',
    holding: 'Holding',
    cleanVisor: 'Wipe visor (F)',
    pauseTitle: 'Shift Paused',
    remaining: 'Left',
    resume: 'Resume',
    restart: 'Restart Shift',
    backToTitle: 'Main Menu',
    victoryLabel: 'Shift Completed',
    collapseLabel: 'Hull Integrity Lost',
    rankLabel: 'RANK',
    newRecordIn: 'New local record in',
    unlockedBanner: 'UNLOCKED!',
    repairsShort: 'Fixes',
    comboLabel: 'Combo',
    coffeeLabel: 'Coffee',
    downloadPng: 'Report Card PNG',
    copyChallenge: 'Copy Challenge',
    playAgain: 'Play Again',
    ranking: 'Ranking',
    home: 'Home',
    hideControls: 'Hide controls',
    controls: 'Controls',
    workshop: 'Workshop',
    voice: 'Voice',
    creator: 'Creator',
    creatorTitle: 'Creator Tools',
    recordClip: 'Record WebM Clip',
    stopClip: 'Stop Recording',
    cameraMode: 'Camera',
    frame916: '9:16 Guide',
    cleanHud: 'Clean HUD (V)',
    showHud: 'Show HUD (V)',
    customGlb: 'Custom 3D (.glb)',
    tutorialTitle: 'Quick Guide',
    tutorialSkip: 'Skip',
    tutorialStep1: '1/3 · Click & hold the Hull Leak (key 1) to seal it before air escapes.',
    tutorialStep2: '2/3 · Grab loose tape, fuses, or the wrench and toss them at active faults.',
    tutorialStep3: '3/3 · If coffee splashes your visor press F (or wave in VR). Survive!',
    contextLostTitle: '3D Context Paused',
    contextLostBody:
      'Your browser temporarily released graphics memory. Reload to restore the orbital cabin.',
    reload: 'Reload',
    cam1p: '1P',
    camCabin: 'Stabilized',
    camOrbit: 'Orbit',
    hoverRepair: 'Click & hold to repair',
    hoverBreaker: 'Click to open cover / flip lever',
    hoverGrab: 'Click & drag to grab',
    offscreenLeft: 'Fault to your left',
    offscreenRight: 'Fault to your right',
  },
} as const;
