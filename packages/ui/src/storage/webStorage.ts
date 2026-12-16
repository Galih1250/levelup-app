import { StorageAdapter } from './adapter';
import { DEFAULT_LEVELUP_STATE, LevelUpState } from '../types/levelup';

const STORAGE_KEY = 'levelup_local_state_v1';

function normalizeDailyQuota(state: LevelUpState): LevelUpState {
  const today = new Date().toISOString().slice(0, 10);
  if (state.rules.lastResetDate !== today) {
    return {
      ...state,
      rules: {
        ...state.rules,
        usedTodayMinutes: 0,
        usedExtend: 0,
        lastResetDate: today,
      },
    };
  }
  return state;
}

export const webStorageAdapter: StorageAdapter = {
  async load(): Promise<LevelUpState> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return normalizeDailyQuota(DEFAULT_LEVELUP_STATE);
      const parsed = JSON.parse(raw) as LevelUpState;
      return normalizeDailyQuota({
        ...DEFAULT_LEVELUP_STATE,
        ...parsed,
        profile: { ...DEFAULT_LEVELUP_STATE.profile, ...parsed.profile },
        rules: { ...DEFAULT_LEVELUP_STATE.rules, ...parsed.rules },
      });
    } catch {
      return normalizeDailyQuota(DEFAULT_LEVELUP_STATE);
    }
  },

  async save(state: LevelUpState): Promise<void> {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state, null, 2));
  },

  exportJson(state: LevelUpState): void {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `levelup-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async importJson(file: File): Promise<LevelUpState> {
    const text = await file.text();
    const parsed = JSON.parse(text) as LevelUpState;
    if (!parsed.profile || !Array.isArray(parsed.tasks) || !parsed.rules) {
      throw new Error('Format file JSON LevelUp tidak valid.');
    }
    const normalized = normalizeDailyQuota(parsed);
    await this.save(normalized);
    return normalized;
  },
};