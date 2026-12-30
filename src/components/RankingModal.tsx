import { Trash2, Trophy, X } from 'lucide-react';
import { useState } from 'react';
import type { RankingEntry, ShiftDuration } from '../game/types';

interface RankingModalProps {
  entries: RankingEntry[];
  highlightId?: string | null;
  onClose: () => void;
  onClear: () => void;
}

type FilterValue = 'all' | ShiftDuration;

export function RankingModal({ entries, highlightId, onClose, onClear }: RankingModalProps) {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const visible = (filter === 'all' ? entries : entries.filter((e) => e.durationSec === filter)).slice(0, 10);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-xl rounded-xl bg-[#1F2A36] border border-white/15 p-5 sm:p-6 text-[#E7E5DF] shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#EAB308]" />
            <h2 className="font-display text-xl font-bold">Ranking local</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#C9CED3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Cerrar ranking"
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
                  {val === 'all' ? 'Todos' : `${val} s`}
                </button>
              );
            })}
          </div>

          {entries.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#EAB308]">¿Borrar historial?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClear();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold rounded-md bg-[#D63638] text-white hover:bg-[#b91c1c] cursor-pointer"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 text-xs font-medium rounded-md bg-[#2D3A47] text-[#E7E5DF] cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#C9CED3] hover:text-white rounded-md hover:bg-white/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            )
          )}
        </div>

        {visible.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#9AA7B4] border border-white/10 rounded-lg bg-[#141C24]">
            Aún no hay turnos guardados{filter !== 'all' ? ` en ${filter} s` : ''}. Completa una partida para registrar tu marca.
          </div>
        ) : (
          <div className="overflow-x-auto border border-white/10 rounded-lg bg-[#141C24]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#9AA7B4]">
                  <th className="py-2.5 px-3 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">Puntos</th>
                  <th className="py-2.5 px-3 font-medium">Turno</th>
                  <th className="py-2.5 px-3 font-medium">Rep.</th>
                  <th className="py-2.5 px-3 font-medium">Combo</th>
                  <th className="py-2.5 px-3 font-medium">Modo</th>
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
                        {item.score.toLocaleString('es-ES')}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[#C9CED3]">{item.durationSec} s</td>
                      <td className="py-2.5 px-3 font-mono-num text-[#C9CED3]">{item.repairs}</td>
                      <td className="py-2.5 px-3 font-mono-num text-[#EAB308]">x{item.maxCombo || 1}</td>
                      <td className="py-2.5 px-3 text-[#C9CED3]">
                        {item.mode === 'vr' ? 'VR' : 'Escritorio'}
                        {item.gameMode === 'daily'
                          ? ' · Diario'
                          : item.gameMode === 'nightmare'
                            ? ' · Pesadilla'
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
          Guardado localmente en este navegador (máximo 10 marcas por duración).
        </p>
      </div>
    </div>
  );
}
