import { Box, RotateCcw, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { CustomGlbInfo, Language } from '../game/types';

interface GlbLoaderModalProps {
  lang: Language;
  info: CustomGlbInfo | null;
  error: string | null;
  onSelectFile: (file: File) => void;
  onClear: () => void;
  onClose: () => void;
}

export function GlbLoaderModal({
  lang,
  info,
  error,
  onSelectFile,
  onClear,
  onClose,
}: GlbLoaderModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const en = lang === 'en';
  const locale = en ? 'en-US' : 'es-ES';

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    onSelectFile(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-xl bg-[#1F2A36] border border-white/15 p-5 sm:p-6 text-[#E7E5DF] shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <Box className="w-5 h-5 text-[#2B6CB0]" />
            <h2 className="font-display text-xl font-bold">
              {en ? 'Test Custom 3D Model (.glb)' : 'Probar modelo 3D (.glb)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#C9CED3] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={en ? 'Close model loader' : 'Cerrar cargador'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#C9CED3] mb-4 leading-relaxed">
          {en ? (
            <>
              Load a local <strong className="text-white">.glb</strong> or{' '}
              <strong className="text-white">.gltf</strong> file to mount on the central cockpit buoy
              (rigged animations supported). Everything runs locally in your browser.
            </>
          ) : (
            <>
              Carga un archivo <strong className="text-white">.glb</strong> o{' '}
              <strong className="text-white">.gltf</strong> desde tu equipo para montarlo en la boya central de
              la cabina (incluye soporte para animaciones riggeadas). Todo se procesa localmente sin subir archivos.
            </>
          )}
        </p>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
            dragging ? 'border-[#F26419] bg-[#F26419]/10' : 'border-white/20 bg-[#141C24]'
          }`}
        >
          <Upload className="w-7 h-7 text-[#EAB308]" />
          <div className="text-sm text-[#E7E5DF]">
            {en ? 'Drop your 3D model here or browse' : 'Arrastra tu modelo aquí o selecciónalo'}
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-4 py-2 rounded-lg bg-[#F26419] hover:bg-[#ea580c] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {en ? 'Choose GLB / GLTF File' : 'Elegir archivo GLB / GLTF'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>

        {error && (
          <div className="mt-4 rounded-lg bg-[#D63638]/20 border border-[#D63638]/50 px-3 py-2 text-xs text-[#fecaca]">
            {error}
          </div>
        )}

        {info && (
          <div className="mt-4 rounded-lg bg-[#141C24] border border-white/10 p-3.5 text-xs space-y-1.5">
            <div className="font-semibold text-[#F4F2EC] truncate">{info.fileName}</div>
            <div className="text-[#9AA7B4] font-mono-num">
              {info.meshCount} {en ? 'meshes' : 'mallas'} · {info.vertexCountApprox.toLocaleString(locale)}{' '}
              {en ? 'verts' : 'vértices'} ·{' '}
              {info.hasAnimations
                ? `${info.animationCount} ${en ? 'animation(s)' : 'animación(es)'}`
                : en
                  ? 'Static'
                  : 'Estático'}
            </div>
            <button
              type="button"
              onClick={onClear}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2D3A47] hover:bg-[#3A4A5A] text-[#E7E5DF] font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{en ? 'Restore default buoy' : 'Restablecer boya original'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
