// 모바일/터치 기기용 최신 투명 플로팅 가상 조이스틱 & 글래스 원형 게임패드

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
  private joystickEl: HTMLDivElement;
  private knobEl: HTMLDivElement;
  private dirHints: Record<'up' | 'down' | 'left' | 'right', HTMLElement>;
  private resBtn: HTMLButtonElement;
  private resSub: HTMLElement;
  private interactBtn: HTMLButtonElement;
  private lightBtn: HTMLButtonElement;
  private fsBtn: HTMLButtonElement;

  private joyPointerId: number | null = null;
  private gameplayVisible = false;
  private setting: 'auto' | 'on' | 'off';
  private active = false;

  private onAction: (action: MobilePadAction) => void;
  private onLayoutChange?: () => void;
  private resizeHandler: () => void;
  private blurHandler: () => void;
  private fsHandler: () => void;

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

    // 슬림 반투명 필(Pill) 유틸리티 바
    const utilBar = document.createElement('div');
    utilBar.className = 'mp-util-bar';

    const makeUtil = (label: string, title: string, onPress: () => void) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mp-util-btn';
      btn.textContent = label;
      btn.setAttribute('aria-label', title);
      btn.title = title;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('active');
        onPress();
      });
      const rel = () => btn.classList.remove('active');
      btn.addEventListener('pointerup', rel);
      btn.addEventListener('pointercancel', rel);
      btn.addEventListener('pointerleave', rel);
      utilBar.appendChild(btn);
      return btn;
    };

    makeUtil('◀', '이전 슬롯', () => this.onAction('slotPrev'));
    makeUtil('▶', '다음 슬롯', () => this.onAction('slotNext'));
    makeUtil('🎒', '인벤토리', () => this.onAction('inv'));
    this.lightBtn = makeUtil('💡', '조명 ON/OFF', () => this.onAction('f'));
    makeUtil('⏸', '일시정지', () => this.onAction('esc'));
    this.fsBtn = makeUtil('⛶', '전체화면 전환', () => this.toggleFullscreen());

    // 좌측 플로팅 반투명 가상 아날로그 조이스틱
    const joystick = document.createElement('div');
    joystick.className = 'mp-joystick';
    joystick.innerHTML = `
      <span class="mp-joy-arrow up">▲</span>
      <span class="mp-joy-arrow down">▼</span>
      <span class="mp-joy-arrow left">◀</span>
      <span class="mp-joy-arrow right">▶</span>
      <div class="mp-knob"></div>
    `;
    this.joystickEl = joystick;
    this.knobEl = joystick.querySelector('.mp-knob')!;
    this.dirHints = {
      up: joystick.querySelector('.mp-joy-arrow.up')!,
      down: joystick.querySelector('.mp-joy-arrow.down')!,
      left: joystick.querySelector('.mp-joy-arrow.left')!,
      right: joystick.querySelector('.mp-joy-arrow.right')!,
    };

    const updateJoystick = (clientX: number, clientY: number) => {
      const rect = joystick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);
      const maxR = Math.min(rect.width, rect.height) * 0.3;
      const dead = 12;

      const clampedDist = Math.min(dist, maxR);
      const angle = Math.atan2(rawDy, rawDx);
      const kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
      const ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;
      this.knobEl.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

      this.state.left = rawDx < -dead;
      this.state.right = rawDx > dead;
      this.state.up = rawDy < -dead;
      this.state.down = rawDy > dead;
      joystick.classList.add('dragging');
      this.syncJoystickVisuals();
    };

    joystick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.joyPointerId = e.pointerId;
      joystick.setPointerCapture?.(e.pointerId);
      updateJoystick(e.clientX, e.clientY);
    });
    joystick.addEventListener('pointermove', (e) => {
      if (this.joyPointerId !== e.pointerId) return;
      e.preventDefault();
      updateJoystick(e.clientX, e.clientY);
    });
    const clearJoystick = (e: PointerEvent) => {
      if (this.joyPointerId !== e.pointerId) return;
      this.joyPointerId = null;
      this.resetJoystick();
    };
    joystick.addEventListener('pointerup', clearJoystick);
    joystick.addEventListener('pointercancel', clearJoystick);

    // 우측 글래스 원형 액션 버튼 아크
    const arc = document.createElement('div');
    arc.className = 'mp-arc';

    const makeCircleBtn = (
      cls: string,
      icon: string,
      sub: string,
      handlers: { onDown: () => void; onUp?: () => void }
    ) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mp-btn ${cls}`;
      const mainEl = document.createElement('span');
      mainEl.className = 'mp-btn-icon';
      mainEl.textContent = icon;
      const subEl = document.createElement('small');
      subEl.className = 'mp-btn-sub';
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
      arc.appendChild(btn);
      return { btn, subEl };
    };

    const interact = makeCircleBtn('interact', 'E', '상호', {
      onDown: () => this.onAction('e'),
    });
    this.interactBtn = interact.btn;

    makeCircleBtn('use', '⚡', '사용', {
      onDown: () => this.onAction('useItem'),
    });

    makeCircleBtn('jump', '▲', '점프', {
      onDown: () => {
        this.state.jumpHeld = true;
        this.onAction('jump');
      },
      onUp: () => {
        this.state.jumpHeld = false;
      },
    });

    const res = makeCircleBtn('res', 'Q', '공명', {
      onDown: () => this.onAction('q'),
    });
    this.resBtn = res.btn;
    this.resSub = res.subEl;

    makeCircleBtn('dig', '⛏', '채굴', {
      onDown: () => {
        this.state.dig = true;
      },
      onUp: () => {
        this.state.dig = false;
      },
    });

    root.append(utilBar, joystick, arc);
    document.body.appendChild(root);
    this.root = root;

    this.resizeHandler = () => {
      this.refreshVisibility();
      this.onLayoutChange?.();
    };
    this.blurHandler = () => this.resetAllInputs();
    this.fsHandler = () => {
      this.fsBtn.classList.toggle('on', !!document.fullscreenElement);
    };
    window.addEventListener('resize', this.resizeHandler);
    window.addEventListener('orientationchange', this.resizeHandler);
    window.addEventListener('blur', this.blurHandler);
    document.addEventListener('fullscreenchange', this.fsHandler);

    this.refreshVisibility();
  }

  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      } else {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } catch {
      // 일부 모바일 웹뷰/브라우저 미지원 무시
    }
  }

  private syncJoystickVisuals(): void {
    this.dirHints.left.classList.toggle('active', this.state.left);
    this.dirHints.right.classList.toggle('active', this.state.right);
    this.dirHints.up.classList.toggle('active', this.state.up);
    this.dirHints.down.classList.toggle('active', this.state.down);
  }

  private resetJoystick(): void {
    this.state.left = false;
    this.state.right = false;
    this.state.up = false;
    this.state.down = false;
    this.knobEl.style.transform = 'translate(0px, 0px)';
    this.joystickEl.classList.remove('dragging');
    this.syncJoystickVisuals();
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
    this.resSub.textContent = ready ? '공명' : `${Math.ceil(sync.resonanceCd)}s`;
    this.interactBtn.classList.toggle('ready', sync.canInteract);
    this.lightBtn.classList.toggle('on', sync.lightOn);
  }

  resetAllInputs(): void {
    this.joyPointerId = null;
    this.resetJoystick();
    this.state.jumpHeld = false;
    this.state.dig = false;
    this.root.querySelectorAll('.active').forEach((el) => el.classList.remove('active'));
  }

  destroy(): void {
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('orientationchange', this.resizeHandler);
    window.removeEventListener('blur', this.blurHandler);
    document.removeEventListener('fullscreenchange', this.fsHandler);
    document.body.classList.remove('mobile-pad-active');
    this.root.remove();
  }
}
