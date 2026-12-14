const STORAGE_KEY = 'tts_qyubit_wordconnect_v1';

const DEFAULT_DATA = {
  gems: 500,
  totalBonusWords: 0,
  completed: {},
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DATA, completed: {} };
    const parsed = JSON.parse(raw);
    return {
      gems: typeof parsed.gems === 'number' ? parsed.gems : DEFAULT_DATA.gems,
      totalBonusWords:
        typeof parsed.totalBonusWords === 'number' ? parsed.totalBonusWords : 0,
      completed: parsed.completed || {},
    };
  } catch {
    return { ...DEFAULT_DATA, completed: {} };
  }
}

export function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function addGems(amount) {
  const data = loadProgress();
  data.gems = Math.max(0, data.gems + amount);
  saveProgress(data);
  return data.gems;
}

export function spendGems(cost) {
  const data = loadProgress();
  if (data.gems < cost) return { ok: false, gems: data.gems };
  data.gems -= cost;
  saveProgress(data);
  return { ok: true, gems: data.gems };
}

export function incrementBonusWords() {
  const data = loadProgress();
  data.totalBonusWords += 1;
  saveProgress(data);
  return data.totalBonusWords;
}

export function markLevelCompleted(levelId, bonusReward = 50) {
  const data = loadProgress();
  const isFirstClear = !data.completed[levelId];
  data.completed[levelId] = {
    completedAt: Date.now(),
    clears: (data.completed[levelId]?.clears || 0) + 1,
  };
  data.gems += isFirstClear ? bonusReward : 20;
  saveProgress(data);
  return { gems: data.gems, reward: isFirstClear ? bonusReward : 20 };
}
