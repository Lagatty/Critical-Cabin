import { Mic, MicOff, Volume2, X } from 'lucide-react';
import type { Language, VoiceState } from '../game/types';

interface VoicePanelProps {
  lang: Language;
  state: VoiceState;
  onToggleMic: () => void;
  onToggleNoiseReaction: (enabled: boolean) => void;
  onClose: () => void;
}

export function VoicePanel({
  lang,
  state,
  onToggleMic,
  onToggleNoiseReaction,
  onClose,
}: VoicePanelProps) {
  const en = lang === 'en';

  return (
    <div className="w-full max-w-md rounded-xl bg-[#141C24]/95 border border-white/15 p-4 text-[#E7E5DF] shadow-2xl pointer-events-auto">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-[#F26419]" />
          <h3 className="font-display text-sm font-bold">
            {en ? 'Voice & Noise Detector' : 'Voz y detector de ruido'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-[#9AA7B4] hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label={en ? 'Close voice panel' : 'Cerrar panel de voz'}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-3 mb-3">
        <button
          type="button"
          onClick={onToggleMic}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            state.enabled
              ? 'bg-[#D63638] hover:bg-[#b91c1c] text-white'
              : 'bg-[#F26419] hover:bg-[#ea580c] text-white'
          }`}
        >
          {state.enabled ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          <span>
            {state.enabled ? (en ? 'Disable mic' : 'Desactivar mic') : en ? 'Enable mic' : 'Activar mic'}
          </span>
        </button>

        <div className="flex-1">
          <div className="flex items-center justify-between text-[11px] text-[#9AA7B4] mb-1">
            <span>{en ? 'Input level' : 'Nivel de entrada'}</span>
            <span className="font-mono-num">{Math.round(state.level * 100)}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#25313E] overflow-hidden">
            <div
              className="h-full transition-transform duration-75 origin-left"
              style={{
                transform: `scaleX(${Math.max(0.02, state.level)})`,
                backgroundColor: state.level > 0.62 ? '#D63638' : state.level > 0.35 ? '#EAB308' : '#16A34A',
              }}
            />
          </div>
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-[#1F2A36] text-xs cursor-pointer mb-2.5">
        <span className="inline-flex items-center gap-2 text-[#E7E5DF]">
          <Volume2 className="w-3.5 h-3.5 text-[#EAB308]" />
          <span>
            {en ? 'Noise chaos (shouting shakes loose props)' : 'Reacción al ruido (gritar agita objetos)'}
          </span>
        </span>
        <input
          type="checkbox"
          checked={state.noiseReaction}
          onChange={(e) => onToggleNoiseReaction(e.target.checked)}
          className="w-4 h-4 accent-[#F26419] cursor-pointer"
        />
      </label>

      {state.lastCommand && (
        <div className="text-xs text-[#4ade80] mb-2">
          {en ? 'Last command:' : 'Último comando:'}{' '}
          <span className="font-semibold text-white">{state.lastCommand}</span>
        </div>
      )}

      {state.error && (
        <div className="text-xs text-[#fca5a5] bg-[#D63638]/15 border border-[#D63638]/40 rounded-md px-2.5 py-1.5 mb-2">
          {state.error}
        </div>
      )}

      <div className="text-[11px] text-[#9AA7B4] leading-relaxed">
        {en ? (
          <>
            Voice keywords: <span className="text-[#E7E5DF]">“cinta”</span>,{' '}
            <span className="text-[#E7E5DF]">“fusible”</span>,{' '}
            <span className="text-[#E7E5DF]">“válvula”</span>,{' '}
            <span className="text-[#E7E5DF]">“palanca”</span>,{' '}
            <span className="text-[#E7E5DF]">“pausa”</span>,{' '}
            <span className="text-[#E7E5DF]">“reiniciar”</span>.
          </>
        ) : (
          <>
            Comandos en español: <span className="text-[#E7E5DF]">“cinta”</span>,{' '}
            <span className="text-[#E7E5DF]">“fusible”</span>,{' '}
            <span className="text-[#E7E5DF]">“válvula”</span>,{' '}
            <span className="text-[#E7E5DF]">“palanca”</span>,{' '}
            <span className="text-[#E7E5DF]">“espectador”</span>,{' '}
            <span className="text-[#E7E5DF]">“pausa”</span>,{' '}
            <span className="text-[#E7E5DF]">“reiniciar”</span>.
          </>
        )}
      </div>
    </div>
  );
}
