import { useEffect, useState, useCallback } from 'react';
import { DEFAULT_LEVELUP_STATE, LevelUpState, GameRules } from '../types/levelup';
import { tauriStorageAdapter } from '../storage/tauriStorage';

const XP_PER_LEVEL = 200;

export function useLevelUpStore() {
  const [state, setState] = useState<LevelUpState>(DEFAULT_LEVELUP_STATE);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    tauriStorageAdapter.load().then((loaded) => {
      setState(loaded);
      setIsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const timer = setTimeout(() => {
      tauriStorageAdapter.save(state);
    }, 300);
    return () => clearTimeout(timer);
  }, [state, isLoaded]);

  const addXp = useCallback((amount: number) => {
    setState((prev) => {
      const nextXp = Math.max(0, prev.profile.xp + amount);
      const nextLevel = Math.floor(nextXp / XP_PER_LEVEL) + 1;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          xp: nextXp,
          level: nextLevel,
        },
      };
    });
  }, []);

  const addTask = useCallback((title: string, xpReward = 25) => {
    if (!title.trim()) return;
    setState((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        {
          id: `task-${Date.now()}`,
          title: title.trim(),
          xpReward,
          done: false,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  }, []);

  const toggleTask = useCallback((taskId: string) => {
    setState((prev) => {
      let xpDelta = 0;
      const updatedTasks = prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextDone = !t.done;
        xpDelta = nextDone ? t.xpReward : -t.xpReward;
        return { ...t, done: nextDone };
      });
      const nextXp = Math.max(0, prev.profile.xp + xpDelta);
      return {
        ...prev,
        tasks: updatedTasks,
        profile: {
          ...prev.profile,
          xp: nextXp,
          level: Math.floor(nextXp / XP_PER_LEVEL) + 1,
        },
      };
    });
  }, []);

  const updateRules = useCallback((partial: Partial<GameRules>) => {
    setState((prev) => ({
      ...prev,
      rules: { ...prev.rules, ...partial },
    }));
  }, []);

  const consumeQuotaMinutes = useCallback((minutes: number) => {
    setState((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        usedTodayMinutes: prev.rules.usedTodayMinutes + minutes,
      },
    }));
  }, []);

  const useExtendQuota = useCallback(() => {
    setState((prev) => {
      if (prev.rules.usedExtend >= prev.rules.maxExtend) return prev;
      return {
        ...prev,
        rules: {
          ...prev.rules,
          usedExtend: prev.rules.usedExtend + 1,
        },
      };
    });
  }, []);

  // Status Task-Gate & Hard-Stop
  const pendingTasksCount = state.tasks.filter((t) => !t.done).length;
  const isTaskGateLocked = state.rules.taskGateEnabled && pendingTasksCount > 0;
  const remainingDailyMinutes = Math.max(
    0,
    state.rules.dailyHardStopMinutes - state.rules.usedTodayMinutes
  );
  const isHardStopReached =
    remainingDailyMinutes <= 0 || state.rules.usedExtend >= state.rules.maxExtend;

  return {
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
  };
}