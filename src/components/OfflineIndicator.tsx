import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-lg bg-[#1F2A36] border border-[#EAB308]/60 px-3 py-1.5 text-xs font-medium text-[#EAB308] shadow-lg pointer-events-none">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Modo sin conexión · Ejecutando versión en caché</span>
    </div>
  );
}
