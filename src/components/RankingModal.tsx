import { Trash2, Trophy, X } from 'lucide-react';
import { useState } from 'react';
import type { Language, RankingEntry, ShiftDuration } from '../game/types';

interface RankingModalProps {
  lang: Language;
  entries: RankingEntry[];
  highlightId?: string | null;
  onClose: () => void;
  onClear: () => void;
}

type FilterValue = 'all' | ShiftDuration;

export function RankingModal({ lang, entries, highlightId, onClose, onClear }: RankingModalProps) {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const en = lang === 'en';
  const locale = en ? 'en-US' : 'es-ES';

  const visible = (filter === 'all' ? entries : entries.filter((e) => e.durationSec === filter)).slice(0, 10);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-xl rounded-xl bg-[#1F2A36] border border-white/15 p-5 sm:p-6 text-[#E7E5DF] shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#EAB308]" />
            <h2 className="font-display text-xl font-bold">
              {en ? 'Local Leaderboard' : 'Ranking local'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#C9CED3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={en ? 'Close ranking' : 'Cerrar ranking'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="inline-flex items-center gap-1 p-1 bg-[#141C24] rounded-lg">
            {(['all', 60, 75, 90] as FilterValue[]).map((val) => {
              const active = filter === val;
              return (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => setFilter(val)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-[#F26419] text-white' : 'text-[#C9CED3] hover:text-white'
                  }`}
                >
                  {val === 'all' ? (en ? 'All' : 'Todos') : `${val} s`}
                </button>
              );
            })}
          </div>

          {entries.length > 0 &&
            (confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#EAB308]">
                  {en ? 'Clear history?' : '¿Borrar historial?'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold rounded-md bg-[#D63638] text-white hover:bg-[#b91c1c] cursor-pointer"
                >
                  {en ? 'Confirm' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 text-xs font-medium rounded-md bg-[#2D3A47] text-[#E7E5DF] cursor-pointer"
                >
                  {en ? 'Cancel' : 'Cancelar'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#C9CED3] hover:text-white rounded-md hover:bg-white/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{en ? 'Clear' : 'Limpiar'}</span>
              </button>
            ))}
        </div>

        {visible.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#9AA7B4] border border-white/10 rounded-lg bg-[#141C24]">
            {en
              ? `No shifts saved yet${filter !== 'all' ? ` for ${filter}s` : ''}. Complete a run to post your score.`
              : `Aún no hay turnos guardados${filter !== 'all' ? ` en ${filter} s` : ''}. Completa una partida para registrar tu marca.`}
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/10 rounded-lg bg-[#141C24]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#9AA7B4]">
                  <th className="py-2.5 px-3 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">{en ? 'Score' : 'Puntos'}</th>
                  <th className="py-2.5 px-3 font-medium">{en ? 'Shift' : 'Turno'}</th>
                  <th className="py-2.5 px-3 font-medium">{en ? 'Fixes' : 'Rep.'}</th>
                  <th className="py-2.5 px-3 font-medium">Combo</th>
                  <th className="py-2.5 px-3 font-medium">{en ? 'Mode' : 'Modo'}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item, idx) => {
                  const isCurrent = highlightId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={`border-b border-white/5 last:border-b-0 ${
                        isCurrent ? 'bg-[#F26419]/15 text-white' : 'text-[#E7E5DF]'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono-num text-[#9AA7B4]">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono-num font-bold text-[#F4F2EC]">
                        {item.score.toLocaleString(locale)}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[#C9CED3]">{item.durationSec} s</td>
                      <td className="py-2.5 px-3 font-mono-num text-[#C9CED3]">{item.repairs}</td>
                      <td className="py-2.5 px-3 font-mono-num text-[#EAB308]">x{item.maxCombo || 1}</td>
                      <td className="py-2.5 px-3 text-[#C9CED3]">
                        {item.mode === 'vr' ? 'VR' : en ? 'Desktop' : 'Escritorio'}
                        {item.gameMode === 'daily'
                          ? en
                            ? ' · Daily'
                            : ' · Diario'
                          : item.gameMode === 'nightmare'
                            ? en
                              ? ' · Nightmare'
                              : ' · Pesadilla'
                            : ''}
                        {' · '}
                        {item.outcome === 'victory' ? 'OK' : 'KO'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-3 text-xs text-[#9AA7B4]">
          {en
            ? 'Stored locally in this browser (top 10 scores per duration).'
            : 'Guardado localmente en este navegador (máximo 10 marcas por duración).'}
        </p>
      </div>
    </div>
  );
}
