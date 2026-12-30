// 모바일/터치 기기용 멀티터치 픽셀아트 가상 게임패드

export type MobilePadAction =
  | 'jump'
  | 'q'
  | 'e'
  | 'f'
  | 'inv'
  | 'esc'
  | 'useItem'
  | 'slotPrev'
  | 'slotNext';

export interface MobilePadState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  dig: boolean;
}

export interface MobileHudSync {
  resonanceCd: number;
  canInteract: boolean;
  lightOn: boolean;
}

export function shouldShowMobilePad(setting: 'auto' | 'on' | 'off'): boolean {
  if (setting === 'on') return true;
  if (setting === 'off') return false;
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return coarse || hasTouch || window.innerWidth <= 900;
}

export class MobileGamepad {
  readonly state: MobilePadState = {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpHeld: false,
    dig: false,
  };

  private root: HTMLDivElement;
  private keyEls: Record<'up' | 'down' | 'left' | 'right', HTMLDivElement>;
  private resBtn: HTMLButtonElement;
  private resSub: HTMLElement;
  private interactBtn: HTMLButtonElement;
  private lightBtn: HTMLButtonElement;

  private dpadPointerId: number | null = null;
  private gameplayVisible = false;
  private setting: 'auto' | 'on' | 'off';
  private active = false;

  private onAction: (action: MobilePadAction) => void;
  private onLayoutChange?: () => void;
  private resizeHandler: () => void;
  private blurHandler: () => void;

  constructor(
    setting: 'auto' | 'on' | 'off',
    onAction: (action: MobilePadAction) => void,
    onLayoutChange?: () => void
  ) {
    this.setting = setting;
    this.onAction = onAction;
    this.onLayoutChange = onLayoutChange;

    const root = document.createElement('div');
    root.id = 'mobile-gamepad';
    root.className = 'mobile-gamepad hidden';

    // 상단 유틸리티 바 (가방, 조명, 슬롯 이전/다음, 일시정지)
    const utilBar = document.createElement('div');
    utilBar.className = 'mp-util-bar';

    const makeUtil = (label: string, action: MobilePadAction) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mp-util-btn';
      btn.textContent = label;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('active');
        this.onAction(action);
      });
      const rel = () => btn.classList.remove('active');
      btn.addEventListener('pointerup', rel);
      btn.addEventListener('pointercancel', rel);
      btn.addEventListener('pointerleave', rel);
      utilBar.appendChild(btn);
      return btn;
    };

    makeUtil('◀ 슬롯', 'slotPrev');
    makeUtil('슬롯 ▶', 'slotNext');
    makeUtil('🎒 가방', 'inv');
    this.lightBtn = makeUtil('💡 조명', 'f');
    makeUtil('⏸', 'esc');

    // 메인 컨트롤 행 (좌 D-Pad, 우 액션 버튼)
    const row = document.createElement('div');
    row.className = 'mp-controls-row';

    // 좌측 D-Pad (슬라이드 조작 지원)
    const dpad = document.createElement('div');
    dpad.className = 'mp-dpad';
    dpad.innerHTML = `
      <div></div>
      <div class="mp-dpad-key" data-dir="up">▲</div>
      <div></div>
      <div class="mp-dpad-key" data-dir="left">◀</div>
      <div class="mp-dpad-center">이동</div>
      <div class="mp-dpad-key" data-dir="right">▶</div>
      <div></div>
      <div class="mp-dpad-key" data-dir="down">▼</div>
      <div></div>
    `;
    this.keyEls = {
      up: dpad.querySelector('[data-dir="up"]')!,
      down: dpad.querySelector('[data-dir="down"]')!,
      left: dpad.querySelector('[data-dir="left"]')!,
      right: dpad.querySelector('[data-dir="right"]')!,
    };

    const updateDpadFromPointer = (clientX: number, clientY: number) => {
      const rect = dpad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dead = Math.min(rect.width, rect.height) * 0.14;

      this.state.left = dx < -dead;
      this.state.right = dx > dead;
      this.state.up = dy < -dead;
      this.state.down = dy > dead;
      this.syncDpadClasses();
    };

    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.dpadPointerId = e.pointerId;
      dpad.setPointerCapture?.(e.pointerId);
      updateDpadFromPointer(e.clientX, e.clientY);
    });
    dpad.addEventListener('pointermove', (e) => {
      if (this.dpadPointerId !== e.pointerId) return;
      e.preventDefault();
      updateDpadFromPointer(e.clientX, e.clientY);
    });
    const clearDpad = (e: PointerEvent) => {
      if (this.dpadPointerId !== e.pointerId) return;
      this.dpadPointerId = null;
      this.state.left = false;
      this.state.right = false;
      this.state.up = false;
      this.state.down = false;
      this.syncDpadClasses();
    };
    dpad.addEventListener('pointerup', clearDpad);
    dpad.addEventListener('pointercancel', clearDpad);

    // 우측 액션 버튼 클러스터
    const actions = document.createElement('div');
    actions.className = 'mp-actions';

    const makeActionBtn = (
      cls: string,
      label: string,
      sub: string,
      handlers: { onDown: () => void; onUp?: () => void }
    ) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mp-btn ${cls}`;
      const mainEl = document.createElement('span');
      mainEl.textContent = label;
      const subEl = document.createElement('small');
      subEl.textContent = sub;
      btn.append(mainEl, subEl);

      let heldPointer: number | null = null;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        heldPointer = e.pointerId;
        btn.setPointerCapture?.(e.pointerId);
        btn.classList.add('active');
        handlers.onDown();
      });
      const release = (e: PointerEvent) => {
        if (heldPointer !== e.pointerId && heldPointer !== null) return;
        heldPointer = null;
        btn.classList.remove('active');
        handlers.onUp?.();
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      actions.appendChild(btn);
      return { btn, subEl };
    };

    const interact = makeActionBtn('interact', '상호', 'E', {
      onDown: () => this.onAction('e'),
    });
    this.interactBtn = interact.btn;

    makeActionBtn('use', '사용', '아이템', {
      onDown: () => this.onAction('useItem'),
    });

    makeActionBtn('jump', '점프', '▲', {
      onDown: () => {
        this.state.jumpHeld = true;
        this.onAction('jump');
      },
      onUp: () => {
        this.state.jumpHeld = false;
      },
    });

    const res = makeActionBtn('res', '공명', 'Q', {
      onDown: () => this.onAction('q'),
    });
    this.resBtn = res.btn;
    this.resSub = res.subEl;

    makeActionBtn('dig', '⛏ 채굴', '꾹 누르기', {
      onDown: () => {
        this.state.dig = true;
      },
      onUp: () => {
        this.state.dig = false;
      },
    });

    row.append(dpad, actions);
    root.append(utilBar, row);
    document.body.appendChild(root);
    this.root = root;

    this.resizeHandler = () => {
      this.refreshVisibility();
      this.onLayoutChange?.();
    };
    this.blurHandler = () => this.resetAllInputs();
    window.addEventListener('resize', this.resizeHandler);
    window.addEventListener('orientationchange', this.resizeHandler);
    window.addEventListener('blur', this.blurHandler);

    this.refreshVisibility();
  }

  private syncDpadClasses(): void {
    this.keyEls.left.classList.toggle('active', this.state.left);
    this.keyEls.right.classList.toggle('active', this.state.right);
    this.keyEls.up.classList.toggle('active', this.state.up);
    this.keyEls.down.classList.toggle('active', this.state.down);
  }

  isActive(): boolean {
    return this.active;
  }

  setSetting(setting: 'auto' | 'on' | 'off'): void {
    this.setting = setting;
    this.refreshVisibility();
  }

  setGameplayVisible(visible: boolean): void {
    this.gameplayVisible = visible;
    if (!visible) this.resetAllInputs();
    this.refreshVisibility();
  }

  private refreshVisibility(): void {
    const show = this.gameplayVisible && shouldShowMobilePad(this.setting);
    const changed = show !== this.active;
    this.active = show;
    this.root.classList.toggle('hidden', !show);
    document.body.classList.toggle('mobile-pad-active', show);
    if (changed) {
      this.onLayoutChange?.();
    }
  }

  updateHudState(sync: MobileHudSync): void {
    if (!this.active) return;
    const ready = sync.resonanceCd <= 0;
    this.resBtn.classList.toggle('cooldown', !ready);
    this.resSub.textContent = ready ? '준비' : `${Math.ceil(sync.resonanceCd)}s`;
    this.interactBtn.classList.toggle('ready', sync.canInteract);
    this.lightBtn.classList.toggle('on', sync.lightOn);
  }

  resetAllInputs(): void {
    this.dpadPointerId = null;
    this.state.left = false;
    this.state.right = false;
    this.state.up = false;
    this.state.down = false;
    this.state.jumpHeld = false;
    this.state.dig = false;
    this.syncDpadClasses();
    this.root.querySelectorAll('.active').forEach((el) => el.classList.remove('active'));
  }

  destroy(): void {
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('orientationchange', this.resizeHandler);
    window.removeEventListener('blur', this.blurHandler);
    document.body.classList.remove('mobile-pad-active');
    this.root.remove();
  }
}
