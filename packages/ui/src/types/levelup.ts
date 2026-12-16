export interface TaskItem {
  id: string;
  title: string;
  xpReward: number;
  done: boolean;
  createdAt: string;
}

export interface GameRules {
  targetGameName: string;
  taskGateEnabled: boolean;       // True = game terkunci jika masih ada task !done
  sessionDurationMinutes: number; // Default: 45 menit
  dailyHardStopMinutes: number;   // Default: 180 menit (3 jam)
  usedTodayMinutes: number;
  lastResetDate: string;          // Format YYYY-MM-DD (tanggal lokal) untuk reset kuota harian otomatis
  maxExtend: number;              // Default: 2 kali
  usedExtend: number;
  alarmEnabled: boolean;
  darkMode: boolean;
}

export interface UserProfile {
  name: string;
  xp: number;
  level: number;
  streakDays: number;
}

export interface LevelUpState {
  version: number;
  profile: UserProfile;
  tasks: TaskItem[];
  rules: GameRules;
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_LEVELUP_STATE: LevelUpState = {
  version: 1,
  profile: {
    name: 'Bagja',
    xp: 1240,
    level: 8,
    streakDays: 7,
  },
  tasks: [
    {
      id: 'task-1',
      title: 'Kerjain PR Matematika',
      xpReward: 25,
      done: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-2',
      title: 'Bab 2 Makalah Kewirausahaan',
      xpReward: 50,
      done: false,
      createdAt: new Date().toISOString(),
    },
  ],
  rules: {
    targetGameName: 'Mobile Legends / Valheim',
    taskGateEnabled: true,
    sessionDurationMinutes: 45,
    dailyHardStopMinutes: 180,
    usedTodayMinutes: 102,
    lastResetDate: getLocalDateKey(),
    maxExtend: 2,
    usedExtend: 0,
    alarmEnabled: true,
    darkMode: true,
  },
};