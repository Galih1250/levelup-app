import React from 'react';
import { ShieldAlert, Lock, Unlock } from 'lucide-react';

interface HardStopOverlayProps {
  visible: boolean;
  reason: 'task-gate' | 'hard-stop' | null;
  targetGameName: string;
  pendingTasksCount: number;
  usedExtend: number;
  maxExtend: number;
  onCanExtend: boolean;
  onExtend: () => void;
  onDismissVisual: () => void;
}

export const HardStopOverlay: React.FC<HardStopOverlayProps> = ({
  visible,
  reason,
  targetGameName,
  pendingTasksCount,
  usedExtend,
  maxExtend,
  onCanExtend,
  onExtend,
  onDismissVisual,
}) => {
  if (!visible || !reason) return null;

  const isHardStop = reason === 'hard-stop';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center gap-3 text-rose-400">
          {isHardStop ? <ShieldAlert className="w-7 h-7 shrink-0" /> : <Lock className="w-7 h-7 shrink-0" />}
          <div>
            <p className="text-xs uppercase tracking-wider font-semibold text-rose-400/80">
              {isHardStop ? 'Hard-Stop Enforcement' : 'Task-Gate Lock'}
            </p>
            <h2 className="text-xl font-bold text-slate-100">
              {isHardStop
                ? 'Kuota Harian / Batas Extend Tercapai'
                : 'Selesaikan Tugas Sebelum Main Game'}
            </h2>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">
          Proses target <strong className="text-slate-100">{targetGameName}</strong> terdeteksi aktif.{' '}
          {isHardStop
            ? `Sesi dihentikan karena batas harian atau jatah extend (${usedExtend}/${maxExtend}) sudah habis.`
            : `Masih ada ${pendingTasksCount} tugas yang belum selesai. Bereskan dulu supaya sesi game bisa dibuka.`}
        </p>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {isHardStop && onCanExtend && (
            <button
              onClick={onExtend}
              className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium"
            >
              Pakai Extend (+15m)
            </button>
          )}

          <button
            onClick={onDismissVisual}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium flex items-center gap-1.5"
          >
            <Unlock className="w-4 h-4" />
            Kembali ke Dashboard
          </button>
        </div>
      </div>
    </div>
  );
};