import { StorageAdapter } from './adapter';
import { DEFAULT_LEVELUP_STATE, LevelUpState } from '../types/levelup';
import { webStorageAdapter } from './webStorage';

const STATE_FILENAME = 'levelup-state.json';

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export const tauriStorageAdapter: StorageAdapter = {
  async load(): Promise<LevelUpState> {
    if (!isTauriRuntime()) {
      return webStorageAdapter.load();
    }

    try {
      const { exists, readTextFile, BaseDirectory } = await import('@tauri-apps/plugin-fs');
      const fileExists = await exists(STATE_FILENAME, { baseDir: BaseDirectory.AppLocalData });
      if (!fileExists) {
        await this.save(DEFAULT_LEVELUP_STATE);
        return DEFAULT_LEVELUP_STATE;
      }

      const raw = await readTextFile(STATE_FILENAME, { baseDir: BaseDirectory.AppLocalData });
      const parsed = JSON.parse(raw) as LevelUpState;
      return {
        ...DEFAULT_LEVELUP_STATE,
        ...parsed,
        profile: { ...DEFAULT_LEVELUP_STATE.profile, ...parsed.profile },
        rules: { ...DEFAULT_LEVELUP_STATE.rules, ...parsed.rules },
      };
    } catch {
      return webStorageAdapter.load();
    }
  },

  async save(state: LevelUpState): Promise<void> {
    if (!isTauriRuntime()) {
      return webStorageAdapter.save(state);
    }

    const { writeTextFile, mkdir, BaseDirectory } = await import('@tauri-apps/plugin-fs');
    await mkdir('', { baseDir: BaseDirectory.AppLocalData, recursive: true });
    await writeTextFile(STATE_FILENAME, JSON.stringify(state, null, 2), {
      baseDir: BaseDirectory.AppLocalData,
    });
  },

  exportJson(state: LevelUpState): void {
    webStorageAdapter.exportJson(state);
  },

  importJson(file: File): Promise<LevelUpState> {
    return webStorageAdapter.importJson(file);
  },
};