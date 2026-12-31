import { Award, Check, Flame, HelpCircle, Lock, Sticker, X } from 'lucide-react';
import { EMPLOYEE_TITLES, STICKER_CATALOG } from '../game/progression';
import type { Language, PlayerProfile } from '../game/types';

interface ProgressionModalProps {
  lang: Language;
  profile: PlayerProfile;
  onToggleSticker: (stickerId: string) => void;
  onSelectTitle: (titleId: string) => void;
  onReplayTutorial: () => void;
  onClose: () => void;
}

export function ProgressionModal({
  lang,
  profile,
  onToggleSticker,
  onSelectTitle,
  onReplayTutorial,
  onClose,
}: ProgressionModalProps) {
  const en = lang === 'en';
  const locale = en ? 'en-US' : 'es-ES';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-[#1F2A36] border border-white/15 p-5 sm:p-6 text-[#E7E5DF] shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <Sticker className="w-5 h-5 text-[#F26419]" />
            <h2 className="font-display text-xl font-bold">
              {en ? 'Workshop & Progression' : 'Taller y Progreso'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onReplayTutorial();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141C24] hover:bg-[#2D3A47] border border-white/10 text-xs font-medium text-[#C9CED3] hover:text-white cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{en ? 'Replay Guide' : 'Repetir guía'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[#C9CED3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={en ? 'Close workshop' : 'Cerrar taller'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Career Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
          <div className="rounded-lg bg-[#141C24] border border-white/10 p-3">
            <div className="text-[11px] text-[#9AA7B4] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#F26419]" />
              <span>{en ? 'Daily streak' : 'Racha diaria'}</span>
            </div>
            <div className="font-mono-num text-xl font-bold text-[#F4F2EC] mt-0.5">
              {profile.dailyStreak} d
            </div>
          </div>
          <div className="rounded-lg bg-[#141C24] border border-white/10 p-3">
            <div className="text-[11px] text-[#9AA7B4]">{en ? 'Shifts' : 'Turnos'}</div>
            <div className="font-mono-num text-xl font-bold text-[#F4F2EC] mt-0.5">
              {profile.totalRuns}
            </div>
          </div>
          <div className="rounded-lg bg-[#141C24] border border-white/10 p-3">
            <div className="text-[11px] text-[#9AA7B4]">{en ? 'Repairs' : 'Reparaciones'}</div>
            <div className="font-mono-num text-xl font-bold text-[#4ADE80] mt-0.5">
              {profile.totalRepairs}
            </div>
          </div>
          <div className="rounded-lg bg-[#141C24] border border-white/10 p-3">
            <div className="text-[11px] text-[#9AA7B4]">{en ? 'Best score' : 'Mejor puntaje'}</div>
            <div className="font-mono-num text-xl font-bold text-[#EAB308] mt-0.5">
              {profile.bestScore.toLocaleString(locale)}
            </div>
          </div>
        </div>

        {/* Nightmare Mode Unlock Status */}
        <div className="rounded-lg bg-[#141C24] border border-white/10 px-4 py-3 mb-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-display font-bold text-[#F4F2EC] flex items-center gap-2">
              {profile.nightmareUnlocked ? (
                <Check className="w-4 h-4 text-[#4ADE80]" />
              ) : (
                <Lock className="w-4 h-4 text-[#9AA7B4]" />
              )}
              <span>{en ? 'Nightmare Mode (×1.5 score)' : 'Modo Pesadilla (×1.5 puntos)'}</span>
            </div>
            <p className="text-xs text-[#9AA7B4] mt-0.5">
              {profile.nightmareUnlocked
                ? en
                  ? 'Unlocked. Select it from the start screen.'
                  : 'Desbloqueado. Selecciónalo desde la pantalla de inicio.'
                : en
                  ? 'Unlock: complete 2 shifts or score 1,500+ points in a shift.'
                  : 'Desbloqueo: completa 2 turnos o supera 1,500 puntos en un turno.'}
            </p>
          </div>
          <span
            className={`text-xs font-mono-num font-bold px-2.5 py-1 rounded ${
              profile.nightmareUnlocked
                ? 'bg-[#D63638]/20 text-[#fca5a5] border border-[#D63638]/40'
                : 'bg-white/5 text-[#9AA7B4]'
            }`}
          >
            {profile.nightmareUnlocked
              ? en
                ? 'READY'
                : 'ACTIVO'
              : `${Math.min(profile.totalRuns, 2)}/2`}
          </span>
        </div>

        {/* 3D Cockpit Stickers */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-sm font-bold text-[#F4F2EC]">
              {en ? '3D Cockpit Stickers' : 'Stickers 3D en la cabina'}
            </h3>
            <span className="text-xs font-mono-num text-[#9AA7B4]">
              {profile.equippedStickers.length}/4 {en ? 'equipped' : 'equipados'}
            </span>
          </div>
          <p className="text-xs text-[#9AA7B4] mb-3">
            {en
              ? 'Equipped decals stick directly onto your 3D cockpit viewport frame and console.'
              : 'Los stickers equipados se pegan directamente en el marco del ventanal y la consola 3D.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {STICKER_CATALOG.map((st) => {
              const unlocked = profile.unlockedStickers.includes(st.id);
              const equipped = profile.equippedStickers.includes(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onToggleSticker(st.id)}
                  className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                    !unlocked
                      ? 'bg-[#141C24]/60 border-white/5 opacity-60 cursor-not-allowed'
                      : equipped
                        ? 'bg-[#141C24] border-[#F26419] cursor-pointer'
                        : 'bg-[#141C24] border-white/10 hover:border-white/30 cursor-pointer'
                  }`}
                >
                  <div
                    className="w-20 h-11 rounded-md border-2 border-[#F4F2EC] flex items-center justify-center shrink-0 font-display text-[11px] font-bold tracking-tight"
                    style={{
                      backgroundColor: unlocked ? st.bgHex : '#25313E',
                      color: unlocked ? st.accentHex : '#7B8A98',
                    }}
                  >
                    {unlocked ? st.shortText : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4F2EC] truncate">
                        {en ? st.nameEn : st.name}
                      </span>
                      {equipped && (
                        <span className="text-[10px] font-mono-num font-bold text-[#F26419]">
                          {en ? 'EQUIPPED' : 'EN CABINA'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#9AA7B4] mt-0.5 leading-snug">
                      {en ? st.requirementTextEn : st.requirementText}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selectable Employee Titles */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Award className="w-4 h-4 text-[#EAB308]" />
            <h3 className="font-display text-sm font-bold text-[#F4F2EC]">
              {en ? 'Employee Report Card Title' : 'Cargo para tu Tarjeta de Empleado'}
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {EMPLOYEE_TITLES.map((t) => {
              const unlocked = t.isUnlocked(profile);
              const selected = profile.selectedTitleId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectTitle(t.id)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                    !unlocked
                      ? 'bg-[#141C24]/60 border-white/5 opacity-55 cursor-not-allowed'
                      : selected
                        ? 'bg-[#2B6CB0]/25 border-[#38BDF8] cursor-pointer'
                        : 'bg-[#141C24] border-white/10 hover:border-white/30 cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F4F2EC] truncate">
                      {en ? t.labelEn : t.label}
                    </div>
                    <div className="text-[11px] text-[#9AA7B4] truncate">
                      {en ? t.unlockHintEn : t.unlockHint}
                    </div>
                  </div>
                  {selected ? (
                    <Check className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  ) : !unlocked ? (
                    <Lock className="w-3.5 h-3.5 text-[#9AA7B4] shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
