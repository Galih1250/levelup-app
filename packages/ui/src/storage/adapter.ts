import { LevelUpState } from '../types/levelup';

export interface StorageAdapter {
  load(): Promise<LevelUpState>;
  save(state: LevelUpState): Promise<void>;
  exportJson(state: LevelUpState): void;
  importJson(file: File): Promise<LevelUpState>;
}