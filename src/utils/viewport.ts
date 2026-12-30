import { GAME_HEIGHT, GAME_WIDTH } from '../config';

// 모바일 세로 전체화면(540×H) / 가로·데스크톱(960×540) 공용 뷰포트 계산 및 동기화 유틸

export interface ViewportSize {
  w: number;
  h: number;
  isPortrait: boolean;
}

export function getTargetViewportSize(): ViewportSize {
  if (typeof window !== 'undefined' && window.innerHeight > window.innerWidth && window.innerWidth <= 900) {
    const targetW = 540;
    const targetH = Math.max(
      720,
      Math.min(1180, Math.round(targetW * (window.innerHeight / Math.max(1, window.innerWidth))))
    );
    return { w: targetW, h: targetH, isPortrait: true };
  }
  return { w: GAME_WIDTH, h: GAME_HEIGHT, isPortrait: false };
}

export function syncSceneViewport(scene: Phaser.Scene): ViewportSize {
  const vp = getTargetViewportSize();
  if (scene.scale.width !== vp.w || scene.scale.height !== vp.h) {
    scene.scale.setGameSize(vp.w, vp.h);
  }
  scene.scale.getParentBounds();
  scene.scale.refresh();
  return vp;
}

export function bindViewportResize(
  scene: Phaser.Scene,
  onResize: (vp: ViewportSize) => void
): () => void {
  let rafId: number | null = null;
  const handler = () => {
    const vp = syncSceneViewport(scene);
    onResize(vp);
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = null;
      if (!scene.sys.isActive()) return;
      const next = syncSceneViewport(scene);
      onResize(next);
    });
  };
  window.addEventListener('resize', handler);
  window.addEventListener('orientationchange', handler);
  return () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    window.removeEventListener('resize', handler);
    window.removeEventListener('orientationchange', handler);
  };
}
