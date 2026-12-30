import type { EmployeeRank, GameModeKind } from './types';

export type QuipEvent =
  | 'shift_start'
  | 'daily_start'
  | 'nightmare_start'
  | 'fault_leak'
  | 'fault_fuse'
  | 'fault_valve'
  | 'fault_breaker'
  | 'repair_fast'
  | 'combo_3'
  | 'combo_5'
  | 'coffee_splash'
  | 'chaos_zero_g'
  | 'chaos_meteor'
  | 'chaos_overdrive'
  | 'low_hull'
  | 'noise_spike'
  | 'victory'
  | 'collapse';

const QUIP_BANK: Record<QuipEvent, { mood: 'calm' | 'panic' | 'hype' | 'sarcastic'; lines: string[] }> = {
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
};

export function pickRobotQuip(event: QuipEvent, rng?: () => number): { text: string; mood: 'calm' | 'panic' | 'hype' | 'sarcastic' } {
  const entry = QUIP_BANK[event];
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
): EmployeeRank {
  if (outcome === 'collapse' && score < 900) {
    return {
      grade: 'F',
      title: 'Despedido en Órbita',
      verdict: 'La cabina se convirtió en chatarra artística. Vuelve a intentarlo.',
      accentColor: '#D63638',
    };
  }
  const thresholdBoost = gameMode === 'nightmare' ? 1.15 : 1.0;
  if (outcome === 'victory' && score >= Math.round(3800 * thresholdBoost)) {
    return {
      grade: 'S+',
      title: 'Leyenda de la Cinta Adhesiva',
      verdict: 'Desafiaste la física y salvaste la cafetera con estilo.',
      accentColor: '#EAB308',
    };
  }
  if (outcome === 'victory' && score >= Math.round(2700 * thresholdBoost)) {
    return {
      grade: 'S',
      title: 'Cirujano Orbital',
      verdict: 'Reflejos sobrehumanos bajo presión extrema.',
      accentColor: '#4ADE80',
    };
  }
  if (score >= 1900 && repairs >= 5) {
    return {
      grade: 'A',
      title: 'Técnico de Milagros',
      verdict: 'La nave cruje, pero sigue volando gracias a ti.',
      accentColor: '#38BDF8',
    };
  }
  if (score >= 1100 || (outcome === 'victory' && integrity >= 30)) {
    return {
      grade: 'B',
      title: 'Pasante Sobreviviente',
      verdict: 'Aprobado con varias tuercas sueltas en la mochila.',
      accentColor: '#F26419',
    };
  }
  return {
    grade: 'C',
    title: 'Peligro con Llave Inglesa',
    verdict: 'Demasiado caos, muy poca cinta. ¡Un turno más!',
    accentColor: '#C9CED3',
  };
}
