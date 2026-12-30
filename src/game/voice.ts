import type { FaultKind, VoiceState } from './types';

export type VoiceAction =
  | { type: 'station'; station: FaultKind }
  | { type: 'pause' }
  | { type: 'restart' }
  | { type: 'spectator' }
  | { type: 'noiseSpike'; level: number };

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
  resultIndex: number;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export class VoiceController {
  private recognition: SpeechRecognitionLike | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private meterTimer = 0;
  private active = false;
  private noiseReaction = true;
  private lastSpikeAt = 0;
  private lastCommand: string | null = null;
  private error: string | null = null;
  private level = 0;

  private readonly onAction: (action: VoiceAction) => void;
  private readonly onState: (state: VoiceState) => void;

  constructor(onAction: (action: VoiceAction) => void, onState: (state: VoiceState) => void) {
    this.onAction = onAction;
    this.onState = onState;
  }

  public getState(): VoiceState {
    return {
      enabled: this.active,
      supportedSpeech: Boolean(getSpeechCtor()),
      supportedMic: Boolean(typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia),
      noiseReaction: this.noiseReaction,
      level: this.level,
      lastCommand: this.lastCommand,
      error: this.error,
    };
  }

  private emit(): void {
    this.onState(this.getState());
  }

  public setNoiseReaction(enabled: boolean): void {
    this.noiseReaction = enabled;
    this.emit();
  }

  public async toggle(): Promise<void> {
    if (this.active) {
      this.stop();
    } else {
      await this.start();
    }
  }

  public async start(): Promise<void> {
    this.error = null;
    if (!navigator.mediaDevices?.getUserMedia && !getSpeechCtor()) {
      this.error = 'Este navegador no ofrece acceso a micrófono ni comandos de voz.';
      this.emit();
      return;
    }

    this.active = true;

    // 1. Optional audio meter for "Reacción al ruido" chaos clips
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioCtx =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
          const source = this.audioCtx.createMediaStreamSource(this.stream);
          this.analyser = this.audioCtx.createAnalyser();
          this.analyser.fftSize = 256;
          this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
          source.connect(this.analyser);

          this.meterTimer = window.setInterval(() => {
            if (!this.analyser || !this.freqData) return;
            this.analyser.getByteFrequencyData(this.freqData);
            let sum = 0;
            for (let i = 0; i < this.freqData.length; i++) {
              sum += this.freqData[i];
            }
            const norm = Math.min(1, sum / (this.freqData.length * 115));
            this.level = norm;
            const now = performance.now();
            if (this.noiseReaction && norm > 0.62 && now - this.lastSpikeAt > 1100) {
              this.lastSpikeAt = now;
              this.onAction({ type: 'noiseSpike', level: norm });
            }
            this.emit();
          }, 90);
        }
      } catch {
        this.error = 'Permiso de micrófono denegado o no disponible.';
      }
    }

    // 2. Web Speech API Spanish command listener
    const Ctor = getSpeechCtor();
    if (Ctor) {
      try {
        const rec = new Ctor();
        rec.lang = 'es-ES';
        rec.continuous = true;
        rec.interimResults = false;
        rec.onresult = (event) => {
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            if (!res.isFinal) continue;
            const text = res[0]?.transcript?.toLowerCase().trim() ?? '';
            if (!text) continue;
            this.parseCommand(text);
          }
        };
        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            this.error = 'Reconocimiento de voz bloqueado por permisos.';
            this.emit();
          }
        };
        rec.onend = () => {
          if (this.active && this.recognition === rec) {
            try {
              rec.start();
            } catch {
              // ignore restart race
            }
          }
        };
        this.recognition = rec;
        rec.start();
      } catch {
        if (!this.error) {
          this.error = 'Voz no compatible; el medidor de ruido sigue activo.';
        }
      }
    } else if (!this.error) {
      this.error = 'Comandos por texto no soportados; detector de ruido activo.';
    }

    this.emit();
  }

  private parseCommand(raw: string): void {
    const clean = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (/(cinta|fuga|parche|grieta)/.test(clean)) {
      this.lastCommand = 'Cinta → Fuga';
      this.onAction({ type: 'station', station: 'leak' });
    } else if (/(fusible|chispa|enchufar|bateria)/.test(clean)) {
      this.lastCommand = 'Fusible';
      this.onAction({ type: 'station', station: 'fuse' });
    } else if (/(valvula|vapor|roja|girar|presurizar)/.test(clean)) {
      this.lastCommand = 'Válvula';
      this.onAction({ type: 'station', station: 'valve' });
    } else if (/(palanca|disyuntor|boton|energia|reset)/.test(clean)) {
      this.lastCommand = 'Disyuntor';
      this.onAction({ type: 'station', station: 'breaker' });
    } else if (/(espectador|camara|clip|grabar)/.test(clean)) {
      this.lastCommand = 'Cámara espectador';
      this.onAction({ type: 'spectator' });
    } else if (/(pausa|pausar|detener|alto)/.test(clean)) {
      this.lastCommand = 'Pausa';
      this.onAction({ type: 'pause' });
    } else if (/(reiniciar|jugar|empezar|turno)/.test(clean)) {
      this.lastCommand = 'Reiniciar turno';
      this.onAction({ type: 'restart' });
    } else {
      return;
    }
    this.emit();
  }

  public stop(): void {
    this.active = false;
    this.level = 0;
    if (this.meterTimer) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = 0;
    }
    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      try {
        rec.onend = null;
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
    this.freqData = null;
    this.emit();
  }
}
