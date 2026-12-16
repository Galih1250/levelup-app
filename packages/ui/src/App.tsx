import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Flame,
  Gamepad2,
  Lock,
  Play,
  Pause,
  Square,
  Plus,
  Download,
  Upload,
  Volume2,
  ShieldAlert,
  Trophy,
  Moon,
  Sun,
} from 'lucide-react';
import { useLevelUpStore } from './hooks/useLevelUpStore';
import { tauriStorageAdapter } from './storage/tauriStorage';
import { tauriOsBridge } from './bridge/osBridge';
import { HardStopOverlay } from './components/HardStopOverlay';

function playAlarmBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [0, 0.25, 0.5].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now + offset);
      gain.gain.setValueAtTime(0.15, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  } catch {
    // Fallback diam jika audio context diblokir browser
  }
}

export default function App() {
  const {
    state,
    setState,
    isLoaded,
    addTask,
    toggleTask,
    addXp,
    updateRules,
    consumeQuotaMinutes,
    useExtendQuota,
    pendingTasksCount,
    isTaskGateLocked,
    remainingDailyMinutes,
    isHardStopReached,
  } = useLevelUpStore();

  // Semua hook wajib di atas sebelum early return
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskXp, setNewTaskXp] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(state.rules.sessionDurationMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [detectedGame, setDetectedGame] = useState<string | null>(null);
  const [lockReason, setLockReason] = useState<'task-gate' | 'hard-stop' | null>(null);
  const [showOverlay, setShowOverlay] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const snoozeUntilRef = useRef<number>(0);
  const lastLockTriggerRef = useRef<number>(0);
  const autoTrackSecondsRef = useRef<number>(0);
  const lastPollTimeRef = useRef<number | null>(null);
  const prevSessionMinutesRef = useRef<number>(state.rules.sessionDurationMinutes);

  // Sinkronkan sisa waktu HANYA saat pengaturan durasi sesi benar-benar diubah
  useEffect(() => {
    if (prevSessionMinutesRef.current !== state.rules.sessionDurationMinutes) {
      prevSessionMinutesRef.current = state.rules.sessionDurationMinutes;
      setIsRunning(false);
      setElapsedSeconds(0);
      setSecondsLeft(state.rules.sessionDurationMinutes * 60);
    }
  }, [state.rules.sessionDurationMinutes]);

  // Loop countdown timer
  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setSecondsLeft((prevSec) => {
        if (prevSec <= 1) {
  setIsRunning(false);
  if (state.rules.alarmEnabled) playAlarmBeep();
  const minsUsed = Math.max(
    1,
    Math.round(elapsedSeconds / 60) || state.rules.sessionDurationMinutes
  );
  consumeQuotaMinutes(minsUsed);
  addXp(80);
  setElapsedSeconds(0);
  setStatusMessage('Sesi selesai! +80 XP ditambahkan dan kuota harian diperbarui.');

  if (detectedGame || isHardStopReached) {
    const reason: 'hard-stop' | 'task-gate' = isHardStopReached ? 'hard-stop' : 'task-gate';
    setLockReason(reason);
    setShowOverlay(true);
    void tauriOsBridge.triggerLockOverlay(
      reason,
      `Sesi game selesai saat ${detectedGame || state.rules.targetGameName} berjalan.`
    );
  }

  return state.rules.sessionDurationMinutes * 60;
}
        return prevSec - 1;
      });
      setElapsedSeconds((e) => e + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [
    isRunning,
    elapsedSeconds,
    state.rules.alarmEnabled,
    state.rules.sessionDurationMinutes,
    consumeQuotaMinutes,
    addXp,
  ]);

  // Polling proses game + auto-track menit terpakai tiap 4 detik
  useEffect(() => {
    const keyword = state.rules.targetGameName.trim();
    if (!keyword) {
      lastPollTimeRef.current = null;
      autoTrackSecondsRef.current = 0;
      return;
    }

    let active = true;
    const checkProc = async () => {
      try {
        const now = Date.now();
        const info = await tauriOsBridge.pollActiveGame(keyword);
        if (!active) return;

        setDetectedGame(info.isGameRunning ? info.processName || keyword : null);

        if (info.isGameRunning) {
          const deltaSec =
            lastPollTimeRef.current !== null
              ? Math.min(10, Math.max(0, (now - lastPollTimeRef.current) / 1000))
              : 4;
          lastPollTimeRef.current = now;

          if (!isRunning) {
            autoTrackSecondsRef.current += deltaSec;
            if (autoTrackSecondsRef.current >= 60) {
              const minutesToConsume = Math.floor(autoTrackSecondsRef.current / 60);
              autoTrackSecondsRef.current %= 60;
              consumeQuotaMinutes(minutesToConsume);
            }
          }
        } else {
          lastPollTimeRef.current = null;
          autoTrackSecondsRef.current = 0;
        }

        const shouldLock =
          info.isGameRunning && (isHardStopReached || isTaskGateLocked);

        if (!shouldLock) {
          return;
        }

        const reason: 'hard-stop' | 'task-gate' = isHardStopReached
          ? 'hard-stop'
          : 'task-gate';

        if (now < snoozeUntilRef.current) {
          return;
        }

        setLockReason(reason);
        setShowOverlay(true);

        if (now - lastLockTriggerRef.current > 8000) {
          lastLockTriggerRef.current = now;
          await tauriOsBridge.triggerLockOverlay(
            reason,
            reason === 'hard-stop'
              ? `Hard-Stop aktif saat ${keyword} berjalan.`
              : `Task-Gate aktif: ${pendingTasksCount} tugas tersisa.`
          );
        }
      } catch {
        // Abaikan jika polling gagal sesaat
      }
    };

    checkProc();
    const timer = setInterval(checkProc, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [
    state.rules.targetGameName,
    isRunning,
    isHardStopReached,
    isTaskGateLocked,
    pendingTasksCount,
    consumeQuotaMinutes,
  ]);

  const handleStartSession = () => {
    setStatusMessage(null);
    if (isHardStopReached) {
      setStatusMessage('Hard-Stop aktif! Kuota harian atau batas extend sudah habis.');
      return;
    }
    if (isTaskGateLocked) {
      setStatusMessage(
        `Task-Gate aktif: selesaikan ${pendingTasksCount} tugas dulu sebelum mulai sesi game.`
      );
      return;
    }
    setIsRunning(true);
  };

  const handleStopSession = () => {
    setIsRunning(false);
    const minsUsed = Math.max(1, Math.round(elapsedSeconds / 60));
    if (elapsedSeconds > 0) {
      consumeQuotaMinutes(minsUsed);
      addXp(40);
      setStatusMessage(`Sesi diakhiri (${minsUsed} menit tercatat). +40 XP didapat.`);
    }
    setElapsedSeconds(0);
    setSecondsLeft(state.rules.sessionDurationMinutes * 60);
  };

  const handleExtend = () => {
    if (state.rules.usedExtend >= state.rules.maxExtend) return;
    useExtendQuota();
    setSecondsLeft((prev) => prev + 15 * 60);
    setStatusMessage('Extend +15 menit digunakan.');
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addTask(newTaskTitle, newTaskXp);
    setNewTaskTitle('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const imported = await tauriStorageAdapter.importJson(file);
      setState(imported);
      setStatusMessage('Data JSON berhasil di-import.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal import JSON.');
    }
    e.target.value = '';
  };

  const formatClock = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
        Memuat state lokal LevelUp...
      </div>
    );
  }

  const isDark = state.rules.darkMode;

  return (
    <div className={isDark ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors p-4 md:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-violet-500/15 text-violet-500 dark:text-violet-300 border border-violet-500/30">
                  LOCAL-FIRST JSON
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Target: {state.rules.targetGameName}
                </span>
                {detectedGame && (
                  <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 border border-emerald-500/30">
                    Proses aktif: {detectedGame}
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold mt-1">
                LevelUp — Halo, {state.profile.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 rounded-xl text-sm">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="font-semibold">Lv.{state.profile.level}</span>
                <span className="text-slate-500 dark:text-slate-400">({state.profile.xp} XP)</span>
              </div>

              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 rounded-xl text-sm">
                <Flame className="w-4 h-4 text-orange-400" />
                <span>{state.profile.streakDays} hari streak</span>
              </div>

              <button
                onClick={() => updateRules({ darkMode: !isDark })}
                className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                title="Toggle Dark / Light Mode"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                onClick={() => tauriStorageAdapter.exportJson(state)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="w-3.5 h-3.5" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </header>

          {/* Banner Status */}
          {statusMessage && (
            <div className="bg-violet-500/10 border border-violet-500/30 text-violet-700 dark:text-violet-200 px-4 py-3 rounded-xl text-sm flex items-center justify-between">
              <span>{statusMessage}</span>
              <button onClick={() => setStatusMessage(null)} className="text-xs underline ml-4">
                Tutup
              </button>
            </div>
          )}

          {/* Grid Utama: Task-Gate (Kiri) & Timer + Rules (Kanan) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Task-Gate Panel */}
            <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-lg flex items-center gap-2">
                  <Lock className="w-4 h-4 text-violet-400" />
                  Task-Gate ({pendingTasksCount} tersisa)
                </h2>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.rules.taskGateEnabled}
                    onChange={(e) => updateRules({ taskGateEnabled: e.target.checked })}
                    className="rounded"
                  />
                  Aktifkan Gate
                </label>
              </div>

              <div
                className={`p-3 rounded-xl text-xs border ${
                  isTaskGateLocked
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {isTaskGateLocked
                  ? 'Terkunci: Selesaikan semua tugas di bawah agar akses sesi game terbuka.'
                  : 'Terbuka: Semua tugas selesai atau Task-Gate nonaktif.'}
              </div>

              <form onSubmit={handleAddTaskSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Tambah tugas kuliah..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none"
                />
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={newTaskXp}
                  onChange={(e) => setNewTaskXp(Number(e.target.value) || 25)}
                  className="w-20 px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm outline-none"
                  title="XP Reward"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </form>

              <ul className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {state.tasks.map((task) => (
                  <li
                    key={task.id}
                    onClick={() => toggleTask(task.id)}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer border border-slate-200/60 dark:border-slate-700/60"
                  >
                    <div className="flex items-center gap-3">
                      {task.done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-400 shrink-0" />
                      )}
                      <span
                        className={
                          task.done ? 'line-through text-slate-400 text-sm' : 'text-sm'
                        }
                      >
                        {task.title}
                      </span>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-500 dark:text-violet-300">
                      +{task.xpReward} XP
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Timer & Hard-Stop Panel */}
            <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-lg flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-violet-400" />
                  Game Session Timer
                </h2>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Kuota hari ini: <strong>{state.rules.usedTodayMinutes}</strong> /{' '}
                  {state.rules.dailyHardStopMinutes} mnt (Sisa{' '}
                  <strong>{remainingDailyMinutes}</strong> mnt)
                </div>
              </div>

              {isHardStopReached && (
                <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-200 text-sm flex items-center gap-2.5">
                  <ShieldAlert className="w-5 h-5 shrink-0 text-rose-400" />
                  <span>
                    <strong>Hard-Stop Aktif:</strong> Batas waktu harian atau kuota extend (
                    {state.rules.usedExtend}/{state.rules.maxExtend}) sudah tercapai.
                  </span>
                </div>
              )}

              <div className="flex flex-col items-center justify-center py-6 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                <div className="text-5xl font-mono font-bold tracking-wider text-violet-500 dark:text-violet-300">
                  {formatClock(secondsLeft)}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  Extend terpakai: {state.rules.usedExtend} / {state.rules.maxExtend}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                  {!isRunning ? (
                    <button
                      onClick={handleStartSession}
                      className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-medium text-sm flex items-center gap-2"
                    >
                      <Play className="w-4 h-4" />
                      Mulai Sesi
                    </button>
                  ) : (
                    <button
                    onClick={() => setIsRunning(false)}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2"
                    >
                   <Pause className="w-4 h-4" />
                    Jeda
                     </button>
                  )}

                  <button
                    onClick={handleStopSession}
                    className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-sm font-medium flex items-center gap-2"
                  >
                    <Square className="w-4 h-4" />
                    Akhiri Sesi
                  </button>

                  <button
                    onClick={handleExtend}
                    disabled={state.rules.usedExtend >= state.rules.maxExtend}
                    className="px-4 py-2.5 rounded-xl border border-violet-500/40 text-violet-600 dark:text-violet-300 disabled:opacity-40 text-sm font-medium"
                  >
                    +15m Extend
                  </button>

                  <button
                    onClick={() => {
                      playAlarmBeep();
                      setStatusMessage('Tes alarm suara diputar.');
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm flex items-center gap-1.5"
                    title="Tes Alarm"
                  >
                    <Volume2 className="w-4 h-4" />
                    Tes Alarm
                  </button>
                </div>
              </div>

              {/* Pengaturan Aturan Main */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Durasi Sesi (menit)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={state.rules.sessionDurationMinutes}
                    onChange={(e) =>
                      updateRules({
                        sessionDurationMinutes: Math.max(5, Number(e.target.value) || 45),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Hard-Stop Harian (menit)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={720}
                    value={state.rules.dailyHardStopMinutes}
                    onChange={(e) =>
                      updateRules({
                        dailyHardStopMinutes: Math.max(30, Number(e.target.value) || 180),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Target Proses (.exe)
                  </label>
                  <input
                    type="text"
                    value={state.rules.targetGameName}
                    onChange={(e) => updateRules({ targetGameName: e.target.value })}
                    placeholder="contoh: notepad"
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Maksimal Extend
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={state.rules.maxExtend}
                    onChange={(e) =>
                      updateRules({ maxExtend: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                  />
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      <HardStopOverlay
        visible={showOverlay}
        reason={lockReason}
        targetGameName={state.rules.targetGameName}
        pendingTasksCount={pendingTasksCount}
        usedExtend={state.rules.usedExtend}
        maxExtend={state.rules.maxExtend}
        onCanExtend={state.rules.usedExtend < state.rules.maxExtend}
        onExtend={() => {
          handleExtend();
          setShowOverlay(false);
          tauriOsBridge.dismissLockOverlay();
        }}
        onDismissVisual={() => {
          snoozeUntilRef.current = Date.now() + 10_000;
          setShowOverlay(false);
          tauriOsBridge.dismissLockOverlay();
        }}
      />
    </div>
  );
}