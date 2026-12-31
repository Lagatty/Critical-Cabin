import type { EmployeeRank, GameModeKind, Language } from './types';

export type QuipEvent =
  | 'shift_start'
  | 'daily_start'
  | 'nightmare_start'
  | 'fault_leak'
  | 'fault_fuse'
  | 'fault_valve'
  | 'fault_breaker'
  | 'repair_fast'
  | 'wrench_bonk'
  | 'combo_3'
  | 'combo_5'
  | 'coffee_splash'
  | 'chaos_zero_g'
  | 'chaos_meteor'
  | 'chaos_overdrive'
  | 'chaos_blackout'
  | 'chaos_reverse_g'
  | 'final_countdown'
  | 'low_hull'
  | 'noise_spike'
  | 'victory'
  | 'collapse';

type Mood = 'calm' | 'panic' | 'hype' | 'sarcastic';

const QUIP_BANK: Record<Language, Record<QuipEvent, { mood: Mood; lines: string[] }>> = {
  es: {
    shift_start: {
      mood: 'sarcastic',
      lines: [
        'Bienvenido, pasante. El seguro no cubre explosiones.',
        'Turno iniciado. Intenta no destruir la nave hoy.',
        'Recuerda: la cinta adhesiva arregla el 90 % del universo.',
      ],
    },
    daily_start: {
      mood: 'hype',
      lines: [
        'Reto Diario activo. Todos sufren el mismo caos que tú.',
        'Misma nave, mismas averías. Demuestra que mereces café.',
      ],
    },
    nightmare_start: {
      mood: 'panic',
      lines: [
        'Modo Pesadilla activado. Fue un honor conocerte.',
        'Todo se rompe el doble de rápido. Puntos ×1.5 si sobrevives.',
      ],
    },
    fault_leak: {
      mood: 'panic',
      lines: [
        '¡Fuga en el casco! Ponle cinta antes de salir volando.',
        'Se escapa el oxígeno barato. ¡Tápalo con cinta!',
      ],
    },
    fault_fuse: {
      mood: 'sarcastic',
      lines: [
        '¡El fusible escapó! Atrápalo como si fuera tu sueldo.',
        'Sin fusible no hay luz ni cafetera. ¡Enchúfalo!',
      ],
    },
    fault_valve: {
      mood: 'panic',
      lines: [
        'La válvula está furiosa. ¡Gírala antes de que silbe!',
        'Mucho vapor. Esto parece sauna espacial.',
      ],
    },
    fault_breaker: {
      mood: 'sarcastic',
      lines: [
        'Se cayó el disyuntor. Primero la tapa, luego la palanca.',
        'Apagón clásico. Baja esa palanca naranja con fe.',
      ],
    },
    repair_fast: {
      mood: 'hype',
      lines: [
        'Nada mal para alguien sin manual.',
        'Reparación aprobada por ingeniería dudosa.',
        '¡Eso! Tal vez no explote todavía.',
      ],
    },
    wrench_bonk: {
      mood: 'sarcastic',
      lines: [
        '¿Arreglándolo a golpes con la llave? Increíblemente funcionó.',
        'Mantenimiento percusivo certificado por la NASA.',
      ],
    },
    combo_3: {
      mood: 'hype',
      lines: [
        '¡Racha ×3! Tus neuronas están en llamas.',
        'Impresionante. Casi pareces un profesional.',
      ],
    },
    combo_5: {
      mood: 'hype',
      lines: [
        '¡COMBO EXTREMO! Eres la leyenda de la cinta.',
        '¡Nivel dios orbital! Ni yo puedo seguirte.',
      ],
    },
    coffee_splash: {
      mood: 'sarcastic',
      lines: [
        '¡CAFÉ EN EL VISOR! Sabía que esa taza era un peligro.',
        'Espresso directo a la cara. Limpia el visor ya.',
        'Gran idea dejar café caliente en gravedad cero.',
      ],
    },
    chaos_zero_g: {
      mood: 'panic',
      lines: [
        '¡GRAVEDAD CERO TOTAL! Agarra tus cosas o despídete.',
        'Flota todo. Aprovecha el +50 % de puntos.',
      ],
    },
    chaos_meteor: {
      mood: 'panic',
      lines: [
        '¡LLUVIA DE METEORITOS! Quién estacionó aquí.',
        'Piedras espaciales gratis. ¡Sujeta la consola!',
      ],
    },
    chaos_overdrive: {
      mood: 'hype',
      lines: [
        '¡SOBRECARGA ×2! Cada arreglo vale el doble.',
        '¡Modo turbo! Exprime ese combo al máximo.',
      ],
    },
    chaos_blackout: {
      mood: 'panic',
      lines: [
        '¡APAGÓN TOTAL! Enciendo tu linterna. +75 % puntos a oscuras.',
        'Se cortó la luz. Sigue las balizas brillantes.',
      ],
    },
    chaos_reverse_g: {
      mood: 'sarcastic',
      lines: [
        '¡GRAVEDAD INVERTIDA! Ahora el techo es tu escritorio.',
        'Todo se estrelló arriba. ¡+60 % puntos mientras dure!',
      ],
    },
    final_countdown: {
      mood: 'hype',
      lines: [
        '¡Diez segundos finales! Aguanta el casco como sea.',
        '¡Recta final! Ya huelo la hora de salida.',
      ],
    },
    low_hull: {
      mood: 'panic',
      lines: [
        'Casco crítico. Empiezo a redactar tu carta de despido.',
        '¡Queda menos del 30 % de casco! ¡Muévete!',
      ],
    },
    noise_spike: {
      mood: 'sarcastic',
      lines: [
        'Tus gritos acaban de despegar toda la consola.',
        'En el espacio nadie te oye… excepto las tuercas.',
      ],
    },
    victory: {
      mood: 'hype',
      lines: [
        '¡Sobreviviste el turno! La nave sigue casi entera.',
        'Turno completado. Te ganaste 3 segundos de descanso.',
      ],
    },
    collapse: {
      mood: 'sarcastic',
      lines: [
        'Cabina perdida. Al menos el café llegó a órbita.',
        'Descompresión total. Reinténtalo antes de que llegue el jefe.',
      ],
    },
  },
  en: {
    shift_start: {
      mood: 'sarcastic',
      lines: [
        'Welcome, intern. Insurance does not cover explosions.',
        'Shift started. Please try not to break the ship today.',
        'Remember: duct tape holds 90% of the universe together.',
      ],
    },
    daily_start: {
      mood: 'hype',
      lines: [
        'Daily Challenge live. Everyone suffers this exact chaos.',
        'Same ship, same faults. Prove you deserve coffee.',
      ],
    },
    nightmare_start: {
      mood: 'panic',
      lines: [
        'Nightmare Mode engaged. It was nice knowing you.',
        'Everything breaks twice as fast. ×1.5 score if you survive.',
      ],
    },
    fault_leak: {
      mood: 'panic',
      lines: [
        'Hull leak! Slap tape on it before we get sucked out.',
        'Our cheap oxygen is escaping. Patch it now!',
      ],
    },
    fault_fuse: {
      mood: 'sarcastic',
      lines: [
        'The fuse escaped! Catch it like your paycheck depends on it.',
        'No fuse, no coffee maker. Plug it back in!',
      ],
    },
    fault_valve: {
      mood: 'panic',
      lines: [
        'Steam valve is furious. Crank it shut!',
        'Too much steam. This is turning into an orbital sauna.',
      ],
    },
    fault_breaker: {
      mood: 'sarcastic',
      lines: [
        'Breaker tripped. Lift the cover first, then slam the lever.',
        'Classic power trip. Flip that orange lever with confidence.',
      ],
    },
    repair_fast: {
      mood: 'hype',
      lines: [
        'Not bad for someone who skipped the manual.',
        'Repair certified by questionable engineering.',
        'Nice! Maybe we will not explode yet.',
      ],
    },
    wrench_bonk: {
      mood: 'sarcastic',
      lines: [
        'Fixing aerospace hardware with a wrench toss? Somehow it worked.',
        'Percussive maintenance: officially approved.',
      ],
    },
    combo_3: {
      mood: 'hype',
      lines: [
        '×3 Streak! Your neurons are officially on fire.',
        'Impressive. You almost look like a real engineer.',
      ],
    },
    combo_5: {
      mood: 'hype',
      lines: [
        'EXTREME COMBO! You are the duct tape legend.',
        'Orbital god tier! Even my sensors cannot keep up.',
      ],
    },
    coffee_splash: {
      mood: 'sarcastic',
      lines: [
        'COFFEE ON VISOR! I knew that mug was a hazard.',
        'Fresh espresso straight to your face. Wipe it fast!',
        'Brilliant idea leaving hot coffee in zero gravity.',
      ],
    },
    chaos_zero_g: {
      mood: 'panic',
      lines: [
        'TOTAL ZERO-G! Grab your gear or say goodbye.',
        'Everything is floating! Enjoy +50% repair score.',
      ],
    },
    chaos_meteor: {
      mood: 'panic',
      lines: [
        'METEOR SHOWER! Who parked the station here?',
        'Free space rocks inbound. Hang onto the console!',
      ],
    },
    chaos_overdrive: {
      mood: 'hype',
      lines: [
        'OVERDRIVE ×2! Every repair pays double right now.',
        'Turbo mode! Milk that combo multiplier!',
      ],
    },
    chaos_blackout: {
      mood: 'panic',
      lines: [
        'TOTAL BLACKOUT! Headlamp online. +75% score in the dark.',
        'Lights out! Follow the glowing beacons.',
      ],
    },
    chaos_reverse_g: {
      mood: 'sarcastic',
      lines: [
        'INVERTED GRAVITY! The ceiling is your new desk.',
        'Everything slammed upward. +60% repair score!',
      ],
    },
    final_countdown: {
      mood: 'hype',
      lines: [
        'Final ten seconds! Hold the hull together!',
        'Home stretch! I can almost smell clock-out time.',
      ],
    },
    low_hull: {
      mood: 'panic',
      lines: [
        'Hull critical. Drafting your termination notice now.',
        'Under 30% hull left! Move those hands!',
      ],
    },
    noise_spike: {
      mood: 'sarcastic',
      lines: [
        'Your yelling just launched the entire console.',
        'In space no one hears you scream… except the bolts.',
      ],
    },
    victory: {
      mood: 'hype',
      lines: [
        'You survived the shift! The ship is mostly intact.',
        'Shift complete. You earned a 3-second break.',
      ],
    },
    collapse: {
      mood: 'sarcastic',
      lines: [
        'Cabin lost. At least the coffee reached stable orbit.',
        'Total decompression. Retry before management notices.',
      ],
    },
  },
};

export function pickRobotQuip(
  event: QuipEvent,
  lang: Language,
  rng?: () => number,
): { text: string; mood: Mood } {
  const entry = QUIP_BANK[lang][event];
  const r = rng ? rng() : Math.random();
  const text = entry.lines[Math.floor(r * entry.lines.length) % entry.lines.length];
  return { text, mood: entry.mood };
}

export function computeEmployeeRank(
  score: number,
  repairs: number,
  integrity: number,
  outcome: 'victory' | 'collapse',
  gameMode: GameModeKind,
  lang: Language,
): EmployeeRank {
  if (outcome === 'collapse' && score < 900) {
    return {
      grade: 'F',
      title: lang === 'en' ? 'Fired in Orbit' : 'Despedido en Órbita',
      verdict:
        lang === 'en'
          ? 'The cabin became modern space debris. Give it another run.'
          : 'La cabina se convirtió en chatarra artística. Vuelve a intentarlo.',
      accentColor: '#D63638',
    };
  }
  const thresholdBoost = gameMode === 'nightmare' ? 1.15 : 1.0;
  if (outcome === 'victory' && score >= Math.round(3800 * thresholdBoost)) {
    return {
      grade: 'S+',
      title: lang === 'en' ? 'Duct Tape Legend' : 'Leyenda de la Cinta Adhesiva',
      verdict:
        lang === 'en'
          ? 'You defied physics and saved the coffee maker in style.'
          : 'Desafiaste la física y salvaste la cafetera con estilo.',
      accentColor: '#EAB308',
    };
  }
  if (outcome === 'victory' && score >= Math.round(2700 * thresholdBoost)) {
    return {
      grade: 'S',
      title: lang === 'en' ? 'Orbital Surgeon' : 'Cirujano Orbital',
      verdict:
        lang === 'en'
          ? 'Superhuman reflexes under extreme cabin pressure.'
          : 'Reflejos sobrehumanos bajo presión extrema.',
      accentColor: '#4ADE80',
    };
  }
  if (score >= 1900 && repairs >= 5) {
    return {
      grade: 'A',
      title: lang === 'en' ? 'Miracle Technician' : 'Técnico de Milagros',
      verdict:
        lang === 'en'
          ? 'The hull creaks loudly, yet it still flies thanks to you.'
          : 'La nave cruje, pero sigue volando gracias a ti.',
      accentColor: '#38BDF8',
    };
  }
  if (score >= 1100 || (outcome === 'victory' && integrity >= 30)) {
    return {
      grade: 'B',
      title: lang === 'en' ? 'Surviving Intern' : 'Pasante Sobreviviente',
      verdict:
        lang === 'en'
          ? 'Passed with several suspicious spare bolts in your pocket.'
          : 'Aprobado con varias tuercas sueltas en la mochila.',
      accentColor: '#F26419',
    };
  }
  return {
    grade: 'C',
    title: lang === 'en' ? 'Hazard with a Wrench' : 'Peligro con Llave Inglesa',
    verdict:
      lang === 'en'
        ? 'Too much chaos, not enough tape. One more shift!'
        : 'Demasiado caos, muy poca cinta. ¡Un turno más!',
    accentColor: '#C9CED3',
  };
}
