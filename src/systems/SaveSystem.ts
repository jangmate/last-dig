import { createEmptyUpgrades } from '../data/upgrades';
import type { EndingId, GameSettings, ItemId, RunStats, SaveData, UpgradeId } from '../types';

// LocalStorage 영구 저장 및 불러오기 시스템

const STORAGE_KEY = 'last_dig_save_v1';

const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.7,
  sfxVolume: 0.8,
  muted: false,
  reduceFlash: false,
  reduceShake: false,
  touchControls: 'auto',
};

function createDefaultSave(): SaveData {
  return {
    version: 1,
    bestDepth: 0,
    fastestClearTime: null,
    playCount: 0,
    gold: 0,
    upgrades: createEmptyUpgrades(),
    discoveredItems: [],
    discoveredRuins: [],
    unlockedEndings: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

class SaveSystemImpl {
  private data: SaveData;

  constructor() {
    this.data = this.load();
  }

  private load(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        version: 1,
        bestDepth: typeof parsed.bestDepth === 'number' ? parsed.bestDepth : 0,
        fastestClearTime:
          typeof parsed.fastestClearTime === 'number' ? parsed.fastestClearTime : null,
        playCount: typeof parsed.playCount === 'number' ? parsed.playCount : 0,
        gold: typeof parsed.gold === 'number' ? parsed.gold : 0,
        upgrades: { ...createEmptyUpgrades(), ...(parsed.upgrades ?? {}) },
        discoveredItems: Array.isArray(parsed.discoveredItems) ? parsed.discoveredItems : [],
        discoveredRuins: Array.isArray(parsed.discoveredRuins) ? parsed.discoveredRuins : [],
        unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      };
    } catch {
      return createDefaultSave();
    }
  }

  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // 시크릿 모드/저장소 제한 무시
    }
  }

  getData(): SaveData {
    return this.data;
  }

  getSettings(): GameSettings {
    return this.data.settings;
  }

  updateSettings(partial: Partial<GameSettings>): void {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
  }

  addGold(amount: number): void {
    this.data.gold = Math.max(0, this.data.gold + Math.round(amount));
    this.save();
  }

  spendGold(amount: number): boolean {
    if (this.data.gold < amount) return false;
    this.data.gold -= amount;
    this.save();
    return true;
  }

  getUpgradeLevel(id: UpgradeId): number {
    return this.data.upgrades[id] ?? 0;
  }

  setUpgradeLevel(id: UpgradeId, level: number): void {
    this.data.upgrades[id] = level;
    this.save();
  }

  discoverItem(itemId: ItemId): boolean {
    if (this.data.discoveredItems.includes(itemId)) return false;
    this.data.discoveredItems.push(itemId);
    this.save();
    return true;
  }

  discoverRuin(ruinId: string): boolean {
    if (this.data.discoveredRuins.includes(ruinId)) return false;
    this.data.discoveredRuins.push(ruinId);
    this.save();
    return true;
  }

  unlockEnding(endingId: EndingId): void {
    if (!this.data.unlockedEndings.includes(endingId)) {
      this.data.unlockedEndings.push(endingId);
      this.save();
    }
  }

  recordRunEnd(stats: RunStats): { isNewBestDepth: boolean; isNewBestTime: boolean } {
    this.data.playCount += 1;
    this.data.gold += Math.round(stats.goldEarned);

    let isNewBestDepth = false;
    if (stats.maxDepth > this.data.bestDepth) {
      this.data.bestDepth = stats.maxDepth;
      isNewBestDepth = true;
    }

    let isNewBestTime = false;
    const isClear =
      stats.endingId === 'survivor' ||
      stats.endingId === 'new_civilization' ||
      stats.endingId === 'earth_escape';
    if (isClear && (this.data.fastestClearTime === null || stats.playTime < this.data.fastestClearTime)) {
      this.data.fastestClearTime = stats.playTime;
      isNewBestTime = true;
    }

    this.unlockEnding(stats.endingId);
    this.save();
    return { isNewBestDepth, isNewBestTime };
  }

  resetAll(): void {
    this.data = createDefaultSave();
    this.save();
  }
}

export const saveSystem = new SaveSystemImpl();
