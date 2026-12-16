export interface DetectedProcessInfo {
  isGameRunning: boolean;
  processName?: string;
  source: 'web-sim' | 'tauri-desktop' | 'capacitor-android';
}

export interface OsBridge {
  pollActiveGame(targetGameKeyword: string): Promise<DetectedProcessInfo>;
  triggerLockOverlay(
    reason: 'task-gate' | 'hard-stop' | 'session-end',
    message: string
  ): Promise<void>;
  dismissLockOverlay(): Promise<void>;
}

function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
  );
}

let simulatedGameActive = false;

export function setSimulatedGameActive(active: boolean) {
  simulatedGameActive = active;
}

export const webSimOsBridge: OsBridge = {
  async pollActiveGame(targetGameKeyword: string): Promise<DetectedProcessInfo> {
    return {
      isGameRunning: simulatedGameActive,
      processName: simulatedGameActive ? targetGameKeyword || 'game.exe' : undefined,
      source: 'web-sim',
    };
  },

  async triggerLockOverlay(reason, message) {
    console.warn(`[LevelUp OS Bridge - ${reason}]: ${message}`);
  },

  async dismissLockOverlay() {
    console.info('[LevelUp OS Bridge]: Lock overlay dismissed');
  },
};

export const tauriOsBridge: OsBridge = {
  async pollActiveGame(targetGameKeyword: string): Promise<DetectedProcessInfo> {
    if (!isTauriRuntime()) {
      return webSimOsBridge.pollActiveGame(targetGameKeyword);
    }

    const keywords = targetGameKeyword
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    const { invoke } = await import('@tauri-apps/api/core');
    const matchedProcesses: string[] = [];

    for (const kw of keywords) {
      const foundNames = await invoke<string[]>('check_process_running', { keyword: kw });
      for (const name of foundNames) {
        if (!matchedProcesses.includes(name)) {
          matchedProcesses.push(name);
        }
      }
    }

    if (matchedProcesses.length > 0) {
      return {
        isGameRunning: true,
        processName: matchedProcesses.slice(0, 3).join(', '),
        source: 'tauri-desktop',
      };
    }

    return {
      isGameRunning: false,
      processName: undefined,
      source: 'tauri-desktop',
    };
  },

  async triggerLockOverlay(reason, message) {
    if (!isTauriRuntime()) {
      return webSimOsBridge.triggerLockOverlay(reason, message);
    }

    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();

    try {
      await win.show();
      await win.unminimize();
      await win.setAlwaysOnTop(true);
      await win.setFocus();
    } catch (err) {
      console.warn('[LevelUp Window Focus Warning]:', err);
    }

    console.warn(`[LevelUp Desktop Lock - ${reason}]: ${message}`);
  },

  async dismissLockOverlay() {
    if (!isTauriRuntime()) {
      return webSimOsBridge.dismissLockOverlay();
    }

    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    await win.setAlwaysOnTop(false);
  },
};