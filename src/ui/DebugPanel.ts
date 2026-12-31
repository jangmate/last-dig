import type { BossId, CutsceneMilestoneId, EndingId, ItemId, MonsterKind } from '../types';

// 개발 환경 전용(import.meta.env.DEV) F3 디버그 패널 — 6구간 이동 & 몬스터 스폰 지원

export interface DebugActions {
  getStats: () => {
    fps: number;
    tx: number;
    ty: number;
    depth: number;
    seed: number;
    activeChunks: number;
    vision: number;
    detect: number;
    remaining: number;
    godMode: boolean;
    fullbright: boolean;
  };
  addTime: (sec: number) => void;
  setTime: (sec: number) => void;
  teleportDepth: (depth: number) => void;
  spawnMonster: (kind: MonsterKind) => void;
  spawnBoss: (id: BossId) => void;
  triggerBranchModal: () => void;
  giveMythicGear: () => void;
  giveItem: (id: ItemId, count: number) => void;
  nextHelmet: () => void;
  nextPickaxe: () => void;
  toggleGodMode: () => void;
  toggleFullbright: () => void;
  triggerCutscene: (id: CutsceneMilestoneId) => void;
  triggerEnding: (id: EndingId) => void;
  regenMap: () => void;
  resetSave: () => void;
}

export class DebugPanel {
  private el: HTMLDivElement | null = null;
  private statsEl: HTMLDivElement | null = null;
  private actions: DebugActions;
  private open = false;
  private timer = 0;

  constructor(actions: DebugActions) {
    this.actions = actions;
    if (!import.meta.env.DEV) return;

    const el = document.createElement('div');
    el.className = 'debug-panel hidden';
    el.innerHTML = `<h3><span>DEV DEBUG [F3]</span><span>LAST DIG</span></h3>`;

    const statsEl = document.createElement('div');
    el.appendChild(statsEl);
    this.statsEl = statsEl;

    const makeSec = (title: string) => {
      const s = document.createElement('div');
      s.className = 'debug-section';
      const t = document.createElement('div');
      t.className = 'debug-title';
      t.textContent = title;
      const grid = document.createElement('div');
      grid.className = 'debug-grid';
      s.appendChild(t);
      s.appendChild(grid);
      el.appendChild(s);
      return grid;
    };

    const addBtn = (
      parent: HTMLElement,
      label: string,
      onClick: () => void,
      extraClass = ''
    ) => {
      const b = document.createElement('button');
      b.className = `debug-btn ${extraClass}`;
      b.textContent = label;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      parent.appendChild(b);
      return b;
    };

    const gZone = makeSec('구간 이동 / 시간');
    addBtn(gZone, '0m 지표', () => this.actions.teleportDepth(0));
    addBtn(gZone, '50m 완만', () => this.actions.teleportDepth(50));
    addBtn(gZone, '115m 두더지', () => this.actions.teleportDepth(115));
    addBtn(gZone, '280m 협곡', () => this.actions.teleportDepth(280));
    addBtn(gZone, '490m 암반대', () => this.actions.teleportDepth(490));
    addBtn(gZone, '720m 용암', () => this.actions.teleportDepth(720));
    addBtn(gZone, '890m 최심층', () => this.actions.teleportDepth(890));
    addBtn(gZone, '998m 엔딩직전', () => this.actions.teleportDepth(998));
    addBtn(gZone, '1000m 분기', () => this.actions.triggerBranchModal(), 'danger');
    addBtn(gZone, '1970m 지구핵', () => this.actions.teleportDepth(1970), 'danger');
    addBtn(gZone, '시간 +60초', () => this.actions.addTime(60));
    addBtn(gZone, '시간 00:05', () => this.actions.setTime(5), 'danger');

    const gItem = makeSec('장비 / 아이템 / 몬스터 / 보스');
    addBtn(gItem, '신화 랜덤템', () => this.actions.giveMythicGear());
    addBtn(gItem, '광부 모자↑', () => this.actions.nextHelmet());
    addBtn(gItem, '채굴 장비↑', () => this.actions.nextPickaxe());
    addBtn(gItem, '유틸 벨트', () => this.actions.giveItem('utility_belt', 1));
    addBtn(gItem, '완충 신발', () => this.actions.giveItem('padded_boots', 1));
    addBtn(gItem, '붕대+3', () => this.actions.giveItem('bandage', 3));
    addBtn(gItem, '두더지 스폰', () => this.actions.spawnMonster('mole'));
    addBtn(gItem, '박쥐 스폰', () => this.actions.spawnMonster('bat'));
    addBtn(gItem, '심층괴물 스폰', () => this.actions.spawnMonster('abyss_stalker'));
    addBtn(gItem, '왕두더지 보스', () => this.actions.spawnBoss('mole_king'), 'danger');
    addBtn(gItem, '방사능거수(0m)', () => this.actions.spawnBoss('fallout_behemoth'), 'danger');
    addBtn(gItem, '지구핵 보스', () => this.actions.spawnBoss('earth_core'), 'danger');

    const gMode = makeSec('토글 / 월드');
    addBtn(gMode, '무적 토글', () => this.actions.toggleGodMode());
    addBtn(gMode, '전체조명 토글', () => this.actions.toggleFullbright());
    addBtn(gMode, '맵 재생성', () => this.actions.regenMap());
    addBtn(gMode, '세이브 초기화', () => this.actions.resetSave(), 'danger');

    document.body.appendChild(el);
    this.el = el;
  }

  toggle(): void {
    if (!this.el) return;
    this.open = !this.open;
    this.el.classList.toggle('hidden', !this.open);
    if (this.open) this.refresh();
  }

  update(dt: number): void {
    if (!this.open) return;
    this.timer += dt;
    if (this.timer >= 0.2) {
      this.timer = 0;
      this.refresh();
    }
  }

  private refresh(): void {
    if (!this.statsEl) return;
    const s = this.actions.getStats();
    this.statsEl.innerHTML = `
      <div class="debug-row"><span>FPS</span><span>${Math.round(s.fps)}</span></div>
      <div class="debug-row"><span>좌표 / 깊이</span><span>(${s.tx}, ${s.ty}) · ${s.depth}m</span></div>
      <div class="debug-row"><span>시드 / 청크</span><span>${s.seed} · ${s.activeChunks}</span></div>
      <div class="debug-row"><span>시야 / 감지</span><span>${s.vision.toFixed(1)} / ${s.detect.toFixed(1)}</span></div>
      <div class="debug-row"><span>남은 시간</span><span>${s.remaining.toFixed(1)}s</span></div>
      <div class="debug-row"><span>무적 / 전체조명</span><span>${s.godMode ? 'ON' : 'OFF'} / ${s.fullbright ? 'ON' : 'OFF'}</span></div>
    `;
  }

  destroy(): void {
    this.el?.remove();
    this.el = null;
  }
}
