import { Box, Circle, Clapperboard, EyeOff, Smartphone, Square, Video, X } from 'lucide-react';
import { UI_COPY } from '../game/i18n';
import type { CameraMode, ClipRecorderState, CustomGlbInfo, Language } from '../game/types';

interface CreatorMenuProps {
  lang: Language;
  cameraMode: CameraMode;
  aspect916: boolean;
  clipState: ClipRecorderState;
  glbInfo: CustomGlbInfo | null;
  onToggleRecord: () => void;
  onCycleCamera: () => void;
  onToggleAspect916: () => void;
  onHideHud: () => void;
  onOpenGlb: () => void;
  onClose: () => void;
}

function formatClipTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CreatorMenu({
  lang,
  cameraMode,
  aspect916,
  clipState,
  glbInfo,
  onToggleRecord,
  onCycleCamera,
  onToggleAspect916,
  onHideHud,
  onOpenGlb,
  onClose,
}: CreatorMenuProps) {
  const t = UI_COPY[lang];
  const camLabel =
    cameraMode === 'first-person'
      ? t.cam1p
      : cameraMode === 'spectator-cabin'
        ? t.camCabin
        : t.camOrbit;

  return (
    <div className="w-full max-w-sm rounded-xl bg-[#141C24]/96 border border-white/15 p-3.5 text-[#E7E5DF] shadow-2xl pointer-events-auto">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <Clapperboard className="w-4 h-4 text-[#EAB308]" />
          <h3 className="font-display text-xs font-bold tracking-wide text-[#F4F2EC]">
            {t.creatorTitle}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-[#9AA7B4] hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label={lang === 'en' ? 'Close creator menu' : 'Cerrar menú creador'}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onToggleRecord}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            clipState.recording
              ? 'bg-[#D63638] text-white'
              : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
          }`}
        >
          {clipState.recording ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="font-mono-num truncate">
                {t.stopClip} ({formatClipTime(clipState.elapsedSec)})
              </span>
            </>
          ) : (
            <>
              <Circle className="w-3.5 h-3.5 fill-[#D63638] text-[#D63638] shrink-0" />
              <span className="truncate">{t.recordClip}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onCycleCamera}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            cameraMode !== 'first-person'
              ? 'bg-[#2B6CB0] text-white'
              : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
          }`}
        >
          <Video className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {t.cameraMode}: {camLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleAspect916}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            aspect916
              ? 'bg-[#EAB308] text-[#102338] font-semibold'
              : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{t.frame916}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onHideHud();
            onClose();
          }}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF] transition-colors cursor-pointer"
        >
          <EyeOff className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{t.cleanHud}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenGlb();
            onClose();
          }}
          className={`col-span-2 flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            glbInfo
              ? 'bg-[#16A34A]/25 border border-[#4ADE80]/50 text-[#F4F2EC]'
              : 'bg-[#1F2A36] hover:bg-[#2D3A47] text-[#E7E5DF]'
          }`}
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Box className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <span className="truncate">{glbInfo ? glbInfo.fileName : t.customGlb}</span>
          </span>
          <span className="text-[10px] font-mono-num text-[#9AA7B4] shrink-0">
            {glbInfo ? 'OK' : 'GLB'}
          </span>
        </button>
      </div>
    </div>
  );
}
