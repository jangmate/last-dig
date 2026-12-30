import type { CutsceneMilestoneId, EndingId, ItemId } from '../types';

// 개발 환경 전용(import.meta.env.DEV) F3 디버그 패널
// 배포 빌드에서는 생성되지 않음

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
  teleportRuin: () => void;
  teleportAltar: () => void;
  teleportChasm: () => void;
  giveItem: (id: ItemId, count: number) => void;
  nextHelmet: () => void;
  nextPickaxe: () => void;
  toggleGodMode: () => void;
  toggleFullbright: () => void;
  giveAllRelics: () => void;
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

    const gTime = makeSec('시간 / 깊이 이동');
    addBtn(gTime, '시간 +60초', () => this.actions.addTime(60));
    addBtn(gTime, '시간 01:05', () => this.actions.setTime(65));
    addBtn(gTime, '깊이 0m', () => this.actions.teleportDepth(0));
    addBtn(gTime, '깊이 300m', () => this.actions.teleportDepth(300));
    addBtn(gTime, '깊이 600m', () => this.actions.teleportDepth(600));
    addBtn(gTime, '1000m 시설', () => this.actions.teleportDepth(1000));
    addBtn(gTime, '유적 이동', () => this.actions.teleportRuin());
    addBtn(gTime, '도박 제단 이동', () => this.actions.teleportAltar());
    addBtn(gTime, '단층(60m) 이동', () => this.actions.teleportChasm());

    const gItem = makeSec('장비 / 아이템 / 유물');
    addBtn(gItem, '광부 모자↑', () => this.actions.nextHelmet());
    addBtn(gItem, '곡괭이↑', () => this.actions.nextPickaxe());
    addBtn(gItem, '다이너마이트+5', () => this.actions.giveItem('dynamite', 5));
    addBtn(gItem, '고대의 시계+1', () => this.actions.giveItem('ancient_clock', 1));
    addBtn(gItem, '시간정지+1', () => this.actions.giveItem('time_freeze', 1));
    addBtn(gItem, '과열 코어+1', () => this.actions.giveItem('overheat_core', 1));
    addBtn(gItem, '유물+코어 올클', () => this.actions.giveAllRelics());

    const gMode = makeSec('토글 / 월드');
    addBtn(gMode, '무적 토글', () => this.actions.toggleGodMode());
    addBtn(gMode, '전체조명 토글', () => this.actions.toggleFullbright());
    addBtn(gMode, '맵 재생성', () => this.actions.regenMap());
    addBtn(gMode, '세이브 초기화', () => this.actions.resetSave(), 'danger');

    const gCut = makeSec('컷신 / 엔딩 테스트');
    addBtn(gCut, '08:00 상승', () => this.actions.triggerCutscene('ascent'));
    addBtn(gCut, '06:00 비행', () => this.actions.triggerCutscene('flight'));
    addBtn(gCut, '02:00 하강', () => this.actions.triggerCutscene('descent'));
    addBtn(gCut, '00:30 두절', () => this.actions.triggerCutscene('signal_lost'));
    addBtn(gCut, '00:00 폭발', () => this.actions.setTime(0.5), 'danger');
    addBtn(gCut, '엔딩04 테스트', () => this.actions.triggerEnding('new_civilization'));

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
