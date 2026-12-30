import type { ClipRecorderState } from './types';

const MAX_CLIP_SECONDS = 60;

function pickSupportedMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return null;
  }
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export class ClipRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private combinedStream: MediaStream | null = null;
  private canvasStream: MediaStream | null = null;
  private startedAt = 0;
  private timerId: number | null = null;
  private readonly onChange: (state: ClipRecorderState) => void;

  private state: ClipRecorderState = {
    supported:
      typeof window !== 'undefined' &&
      typeof MediaRecorder !== 'undefined' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function',
    recording: false,
    elapsedSec: 0,
    lastClipName: null,
    error: null,
  };

  constructor(onChange: (state: ClipRecorderState) => void) {
    this.onChange = onChange;
    this.emit();
  }

  public getState(): ClipRecorderState {
    return { ...this.state };
  }

  public start(canvas: HTMLCanvasElement, audioStream: MediaStream | null): void {
    if (this.state.recording) return;
    if (!this.state.supported) {
      this.state = {
        ...this.state,
        error: 'Este navegador no soporta grabación directa de clips WebM.',
      };
      this.emit();
      return;
    }

    try {
      const videoStream = canvas.captureStream(30);
      this.canvasStream = videoStream;
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
      this.combinedStream = new MediaStream(tracks);

      const mimeType = pickSupportedMimeType();
      const options: MediaRecorderOptions =
        mimeType && mimeType.length > 0
          ? { mimeType, videoBitsPerSecond: 3_200_000 }
          : { videoBitsPerSecond: 3_200_000 };

      this.chunks = [];
      const rec = new MediaRecorder(this.combinedStream, options);
      this.recorder = rec;

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      rec.onerror = () => {
        this.cleanupStreams();
        this.state = {
          ...this.state,
          recording: false,
          elapsedSec: 0,
          error: 'No se pudo completar la grabación del clip.',
        };
        this.emit();
      };

      rec.onstop = () => {
        const finalType = rec.mimeType || 'video/webm';
        const blob = new Blob(this.chunks, { type: finalType });
        this.chunks = [];
        this.cleanupStreams();

        let fileName: string | null = null;
        if (blob.size > 0) {
          const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
          fileName = `cabina-critica-clip-${stamp}.webm`;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        }

        this.state = {
          ...this.state,
          recording: false,
          elapsedSec: 0,
          lastClipName: fileName ?? this.state.lastClipName,
          error: null,
        };
        this.emit();
      };

      this.startedAt = performance.now();
      rec.start(250);

      this.state = {
        ...this.state,
        recording: true,
        elapsedSec: 0,
        error: null,
      };
      this.emit();

      this.timerId = window.setInterval(() => {
        const sec = Math.floor((performance.now() - this.startedAt) / 1000);
        if (sec >= MAX_CLIP_SECONDS) {
          this.stop();
          return;
        }
        if (sec !== this.state.elapsedSec) {
          this.state = { ...this.state, elapsedSec: sec };
          this.emit();
        }
      }, 250);
    } catch {
      this.cleanupStreams();
      this.state = {
        ...this.state,
        recording: false,
        elapsedSec: 0,
        error: 'El navegador bloqueó la captura del lienzo 3D.',
      };
      this.emit();
    }
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        this.cleanupStreams();
      }
    } else {
      this.cleanupStreams();
    }
  }

  public dispose(): void {
    this.stop();
    this.recorder = null;
  }

  private cleanupStreams(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.canvasStream) {
      this.canvasStream.getVideoTracks().forEach((t) => t.stop());
      this.canvasStream = null;
    }
    this.combinedStream = null;
  }

  private emit(): void {
    this.onChange({ ...this.state });
  }
}
