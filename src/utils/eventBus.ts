import type {
  BossHudState,
  CutsceneMilestoneId,
  EndingId,
  ItemId,
  RelicId,
  RunStats,
  ToastMessage,
} from '../types';

// 씬 간 통신을 위한 타입 안전 이벤트 버스

export interface GameEventMap {
  'toast:show': Omit<ToastMessage, 'id'>;
  'ui:sync': void;
  'cutscene:trigger': { id: CutsceneMilestoneId; force?: boolean };
  'cutscene:skip': void;
  'ending:trigger': { id: EndingId; stats?: RunStats };
  'relic:collected': { id: RelicId; name: string; memoryTitle: string; memoryLines: string[] };
  'ruin:discovered': { name: string; subtitle: string };
  'layer:changed': { name: string; subtitle: string; depth: number };
  'item:acquired': { itemId: ItemId; count: number; isNew: boolean };
  'introLogo:show': void;
  'introLogo:hide': void;
  'boss:hud': BossHudState | null;
  'branch:open': { lootCount: number };
  'pause:toggle': boolean;
  'inventory:toggle': boolean;
  'settings:changed': void;
  'audio:mute': boolean;
}

type Listener<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

class TypedEventBus {
  private listeners: Map<string, Set<Listener<keyof GameEventMap>>> = new Map();

  on<K extends keyof GameEventMap>(event: K, fn: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<keyof GameEventMap>);
    return () => {
      this.off(event, fn);
    };
  }

  off<K extends keyof GameEventMap>(event: K, fn: Listener<K>): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(fn as Listener<keyof GameEventMap>);
    }
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      fn(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const eventBus = new TypedEventBus();
