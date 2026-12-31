import { createEmptyUpgrades } from '../data/upgrades';
import type {
  BossId,
  CorpseRecord,
  EndingId,
  GameSettings,
  GearSlot,
  ItemId,
  RolledGearItem,
  RunStats,
  SaveData,
  UpgradeId,
} from '../types';

// LocalStorage 영구 저장 및 불러오기 시스템 (생존자 보관함·로드아웃·시체 회수 포함)

const STORAGE_KEY = 'last_dig_save_v1';
const MAX_STASH_SIZE = 36;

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
    stash: [],
    loadout: {},
    lastCorpse: null,
    bossesDefeated: [],
    campSurvivors: 0,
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
        stash: Array.isArray(parsed.stash) ? parsed.stash : [],
        loadout: parsed.loadout && typeof parsed.loadout === 'object' ? { ...parsed.loadout } : {},
        lastCorpse:
          parsed.lastCorpse && typeof parsed.lastCorpse === 'object' ? parsed.lastCorpse : null,
        bossesDefeated: Array.isArray(parsed.bossesDefeated)
          ? parsed.bossesDefeated.filter(
              (id): id is BossId => id === 'fallout_behemoth' || id === 'earth_core'
            )
          : [],
        campSurvivors: typeof parsed.campSurvivors === 'number' ? parsed.campSurvivors : 0,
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

  /** 보관함에 신규 RPG 장비 저장 (최대 36칸, 장착 중인 장비는 자동 정리 보호) */
  addToStash(items: RolledGearItem[]): RolledGearItem[] {
    const added: RolledGearItem[] = [];
    const existingUids = new Set(this.data.stash.map((it) => it.uid));
    for (const item of items) {
      if (existingUids.has(item.uid)) continue;
      const clean: RolledGearItem = { ...item, fromStash: true };
      this.data.stash.push(clean);
      existingUids.add(clean.uid);
      added.push(clean);
    }

    const equippedUids = new Set(Object.values(this.data.loadout).filter((v): v is string => !!v));
    while (this.data.stash.length > MAX_STASH_SIZE) {
      let lowestIdx = -1;
      let lowestScore = Infinity;
      for (let i = 0; i < this.data.stash.length; i++) {
        const it = this.data.stash[i];
        if (equippedUids.has(it.uid)) continue;
        if (it.powerScore < lowestScore) {
          lowestScore = it.powerScore;
          lowestIdx = i;
        }
      }
      if (lowestIdx < 0) break;
      this.data.stash.splice(lowestIdx, 1);
    }

    this.save();
    return added;
  }

  removeFromStash(uid: string): void {
    for (const slot of Object.keys(this.data.loadout) as GearSlot[]) {
      if (this.data.loadout[slot] === uid) {
        delete this.data.loadout[slot];
      }
    }
    this.data.stash = this.data.stash.filter((it) => it.uid !== uid);
    this.save();
  }

  setLoadoutSlot(slot: GearSlot, uid: string | null): void {
    if (!uid) {
      delete this.data.loadout[slot];
    } else {
      const found = this.data.stash.find((it) => it.uid === uid && it.slot === slot);
      if (found) {
        this.data.loadout[slot] = uid;
      }
    }
    this.save();
  }

  getEquippedLoadout(): Partial<Record<GearSlot, RolledGearItem>> {
    const out: Partial<Record<GearSlot, RolledGearItem>> = {};
    for (const slot of Object.keys(this.data.loadout) as GearSlot[]) {
      const uid = this.data.loadout[slot];
      if (!uid) continue;
      const found = this.data.stash.find((it) => it.uid === uid && it.slot === slot);
      if (found) {
        out[slot] = { ...found, fromStash: true };
      }
    }
    return out;
  }

  setLastCorpse(corpse: CorpseRecord | null): void {
    this.data.lastCorpse = corpse;
    this.save();
  }

  recordBossDefeat(id: BossId): void {
    if (!this.data.bossesDefeated.includes(id)) {
      this.data.bossesDefeated.push(id);
      this.save();
    }
  }

  incrementCampSurvivors(): void {
    this.data.campSurvivors += 1;
    this.save();
  }

  resetAll(): void {
    this.data = createDefaultSave();
    this.save();
  }
}

export const saveSystem = new SaveSystemImpl();
