import {
  PIXEL_FONT,
  RARITY_COLORS,
  RARITY_NAMES,
  TARGET_DEPTH,
  TILE_SIZE,
  WORLD_HEIGHT,
  tileYToDepth,
} from '../config';
import { BOSS_REWARD_POOL, getGearSlotForItem, hasAffix, rollRpgGear } from '../data/affixes';
import { BALANCE } from '../data/balance';
import { BLOCK_DEFS } from '../data/blocks';
import { HELMET_ORDER, PICKAXE_ORDER } from '../data/equipment';
import { ITEM_DEFS } from '../data/items';
import { getLayerByDepth } from '../data/layers';
import { BossManager } from '../entities/BossManager';
import { DropItemManager } from '../entities/DropItem';
import { MonsterManager } from '../entities/MonsterManager';
import { Player } from '../entities/Player';
import { BackgroundRenderer } from '../graphics/BackgroundRenderer';
import { LightRenderer } from '../graphics/LightRenderer';
import { ParticleEffects } from '../graphics/ParticleEffects';
import { AudioSystem } from '../systems/AudioSystem';
import { DamageSystem } from '../systems/DamageSystem';
import {
  addConsumableToSlots,
  consumeQuickSlot,
  createInitialPlayerState,
  equipRpgGear,
} from '../systems/EquipmentSystem';
import { ItemGlowSystem } from '../systems/ItemGlowSystem';
import { LightingSystem } from '../systems/LightingSystem';
import { MiningSystem, type MinedTileResult } from '../systems/MiningSystem';
import { PhysicsSystem } from '../systems/PhysicsSystem';
import { saveSystem } from '../systems/SaveSystem';
import { TimerSystem } from '../systems/TimerSystem';
import {
  BlockId,
  type BossId,
  type CharacterId,
  type CorpseRecord,
  type EndingId,
  type ItemId,
  type MonsterKind,
  type PlayerState,
  type RolledGearItem,
  type RunStats,
} from '../types';
import type { BranchChoice } from '../ui/BranchModal';
import { DebugPanel } from '../ui/DebugPanel';
import { MobileGamepad } from '../ui/MobileGamepad';
import { eventBus } from '../utils/eventBus';
import { SeededRandom, createRandomSeed } from '../utils/prng';
import { syncSceneViewport } from '../utils/viewport';
import { ChunkManager } from '../world/ChunkManager';
import { TerrainManager } from '../world/TerrainManager';
import { generateWorld } from '../world/WorldGenerator';
import { tileKey, type WorldState } from '../world/WorldState';
import type { CutsceneScene } from './CutsceneScene';
import type { UIScene } from './UIScene';

// 메인 게임플레이 씬 — 좌우 무제한 월드, 완전 암전, 줌아웃 로고 오프닝, 몬스터, 1,000m 핵폭발 독백

interface FallingRock {
  x: number;
  y: number;
  vy: number;
  warningTimer: number;
  active: boolean;
  damage: number;
  hitRadius: number;
  sprite: Phaser.GameObjects.Rectangle;
  warnLine: Phaser.GameObjects.Rectangle;
}

interface ArmedGasPocket {
  tx: number;
  ty: number;
  timer: number;
  tickTimer: number;
  gfx: Phaser.GameObjects.Graphics;
}

type LogoStage = 'waiting' | 'zoomed_out' | 'returning' | 'done';

export class GameScene extends Phaser.Scene {
  private world!: WorldState;
  private rng!: SeededRandom;
  private chunkManager!: ChunkManager;
  private terrain!: TerrainManager;
  private bg!: BackgroundRenderer;
  private particles!: ParticleEffects;
  private lighting!: LightingSystem;
  private lightRenderer!: LightRenderer;
  private itemGlow!: ItemGlowSystem;
  private monsters!: MonsterManager;
  private bosses!: BossManager;
  private player!: Player;
  private playerState!: PlayerState;
  private physicsSys!: PhysicsSystem;
  private miningSys!: MiningSystem;
  private drops!: DropItemManager;
  private damageSys!: DamageSystem;
  private timerSys!: TimerSystem;
  private audio!: AudioSystem;
  private debugPanel: DebugPanel | null = null;
  private mobileGamepad: MobileGamepad | null = null;

  private uiScene!: UIScene;
  private cutsceneScene!: CutsceneScene;

  private keys!: {
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
  };

  private paused = false;
  private inventoryOpen = false;
  private branchOpen = false;
  private shownFallTip = false;
  private logoStage: LogoStage = 'waiting';
  private armedGasPockets: ArmedGasPocket[] = [];
  private armedGasSet: Set<string> = new Set();
  private hitstopTimer = 0;
  private ended = false;
  private dying = false;
  private impacting = false;
  private inExplosion = false;
  private vampiricBossCooldown = 0;
  private frenzyTickAcc = 0;
  private spawnedBehemoth = false;
  private spawnedEarthCore = false;
  private act2HazardTimer = 3.5;
  private straightShaftCount = 0;
  private lastShaftTx = 0;
  private lastShaftTy = 0;
  private runBossesDefeated: BossId[] = [];
  private corpseVisual: {
    record: CorpseRecord;
    sprite: Phaser.GameObjects.Sprite;
    glow: Phaser.GameObjects.Arc;
    wx: number;
    wy: number;
  } | null = null;
  private pendingActions: Set<string> = new Set();
  private keydownCleanups: (() => void)[] = [];
  private currentLayerId = 'intro';
  private lightTimer = 0;
  private tremorTimer = 2.5;
  private rockSpawnTimer = 6.0;
  private crustHeartTimer = 0;
  private heartbeatTimer = 0;
  private lastWarnSecond = -1;
  private fallingRocks: FallingRock[] = [];
  private runStats = {
    blocksMined: 0,
    oresCollected: 0,
    itemsFound: 0,
    ruinsFound: 0,
  };
  private blurHandler: (() => void) | null = null;
  private visHandler: (() => void) | null = null;
  private resizeHandler: (() => void) | null = null;
  private contextMenuHandler: ((e: MouseEvent) => void) | null = null;

  constructor() {
    super('GameScene');
  }

  create(data?: { seed?: number; characterId?: CharacterId }): void {
    syncSceneViewport(this);

    const seed = data?.seed ?? createRandomSeed();
    const characterId: CharacterId = data?.characterId ?? 'young_man';
    this.rng = new SeededRandom(seed);
    this.paused = false;
    this.inventoryOpen = false;
    this.branchOpen = false;
    this.shownFallTip = false;
    this.logoStage = 'waiting';
    this.armedGasPockets = [];
    this.armedGasSet.clear();
    this.hitstopTimer = 0;
    this.ended = false;
    this.dying = false;
    this.impacting = false;
    this.inExplosion = false;
    this.vampiricBossCooldown = 0;
    this.frenzyTickAcc = 0;
    this.spawnedBehemoth = false;
    this.spawnedEarthCore = false;
    this.act2HazardTimer = 3.5;
    this.straightShaftCount = 0;
    this.lastShaftTx = 0;
    this.lastShaftTy = 0;
    this.runBossesDefeated = [];
    this.corpseVisual = null;
    this.pendingActions.clear();
    this.keydownCleanups = [];
    this.currentLayerId = 'intro';
    this.lightTimer = 0;
    this.tremorTimer = 2.5;
    this.rockSpawnTimer = BALANCE.fallingRock.baseInterval;
    this.lastWarnSecond = -1;
    this.fallingRocks = [];
    this.runStats = { blocksMined: 0, oresCollected: 0, itemsFound: 0, ruinsFound: 0 };

    // 병렬 오버레이 씬 실행
    this.scene.launch('UIScene');
    this.scene.launch('CutsceneScene');
    this.uiScene = this.scene.get('UIScene') as UIScene;
    this.cutsceneScene = this.scene.get('CutsceneScene') as CutsceneScene;
    this.uiScene.setCallbacks({
      onSelectSlot: (idx) => {
        if (idx < this.playerState.maxQuickSlots) {
          this.playerState.selectedSlot = idx;
        }
      },
      onResume: () => this.togglePause(false),
      onRestart: () => this.restartGame(),
      onTitle: () => this.goTitle(),
      onSettingsChanged: () => {
        const s = saveSystem.getSettings();
        this.audio.updateSettings(s);
        this.mobileGamepad?.setSetting(s.touchControls);
        eventBus.emit('settings:changed', undefined);
      },
      onCloseInventory: () => this.toggleInventory(false),
      onBranchSelect: (choice) => this.handleBranchChoice(choice),
    });

    // 시스템 초기화
    this.audio = new AudioSystem(saveSystem.getSettings());
    this.audio.unlock();
    this.timerSys = new TimerSystem();
    this.damageSys = new DamageSystem();
    this.world = generateWorld(seed);
    this.chunkManager = new ChunkManager();
    this.bg = new BackgroundRenderer(this);
    this.terrain = new TerrainManager(this, this.world);
    this.particles = new ParticleEffects(this, 180);
    this.lighting = new LightingSystem(this.world);
    this.lightRenderer = new LightRenderer(this);
    this.itemGlow = new ItemGlowSystem(this, this.world);
    this.monsters = new MonsterManager(this, this.world);
    this.bosses = new BossManager(this, this.world);
    this.drops = new DropItemManager(this, this.world);
    this.physicsSys = new PhysicsSystem(this.world);
    this.miningSys = new MiningSystem(this, this.world, this.terrain, this.audio, this.particles);

    // 플레이어 스폰 (x=0, 지표면 직상)
    this.playerState = createInitialPlayerState(characterId);
    const sp = this.world.getSpawnTile();
    this.player = new Player(
      this,
      sp.tx * TILE_SIZE + TILE_SIZE / 2,
      sp.ty * TILE_SIZE + TILE_SIZE / 2,
      this.playerState.pickaxeId,
      this.playerState.helmetId,
      characterId
    );

    // 좌우 무제한 카메라 설정
    this.cameras.main.setBounds(-1_000_000, 0, 2_000_000, WORLD_HEIGHT * TILE_SIZE);
    this.cameras.main.setZoom(1);
    this.cameras.main.startFollow(this.player.container, true, 0.14, 0.14);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.centerOn(this.player.x, this.player.y + 40);

    // 전 판 시체 회수 오브젝트 스폰 (깜빡이는 헤드램프 + 죽은 생존자)
    const savedCorpse = saveSystem.getData().lastCorpse;
    if (savedCorpse) {
      const cwx = savedCorpse.tx * TILE_SIZE + 16;
      const cwy = (12 + savedCorpse.depth) * TILE_SIZE + 16;
      const tex = `player_${savedCorpse.characterId}`;
      const cs = this.add.sprite(cwx, cwy, tex, 15).setDepth(27).setTint(0x94a3b8);
      const cg = this.add
        .circle(cwx, cwy - 4, 18, 0xffd66b, 0.45)
        .setDepth(28)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.corpseVisual = { record: savedCorpse, sprite: cs, glow: cg, wx: cwx, wy: cwy };
    }

    // 초기 가시 청크 즉시 마운트
    const wv = this.cameras.main.worldView;
    this.terrain.updateVisibleChunks(wv.x, wv.y, wv.width, wv.height);

    this.setupInput();

    this.blurHandler = () => {
      this.input.keyboard?.resetKeys();
      if (!this.ended && !this.paused) this.togglePause(true);
    };
    this.visHandler = () => {
      if (document.hidden && !this.ended && !this.paused) {
        this.input.keyboard?.resetKeys();
        this.togglePause(true);
      }
    };
    this.contextMenuHandler = (e: MouseEvent) => e.preventDefault();
    this.resizeHandler = () => {
      if (!this.ended) syncSceneViewport(this);
    };
    window.addEventListener('blur', this.blurHandler);
    window.addEventListener('resize', this.resizeHandler);
    window.addEventListener('orientationchange', this.resizeHandler);
    document.addEventListener('visibilitychange', this.visHandler);
    this.game.canvas.addEventListener('contextmenu', this.contextMenuHandler);

    this.setupDebugPanel();

    this.mobileGamepad = new MobileGamepad(
      saveSystem.getSettings().touchControls,
      (action) => {
        this.audio.unlock();
        const maxS = this.playerState.maxQuickSlots;
        if (action === 'slotPrev') {
          this.playerState.selectedSlot = (this.playerState.selectedSlot + maxS - 1) % maxS;
          this.audio.playUiClick();
          return;
        }
        if (action === 'slotNext') {
          this.playerState.selectedSlot = (this.playerState.selectedSlot + 1) % maxS;
          this.audio.playUiClick();
          return;
        }
        this.pendingActions.add(action);
      },
      () => {
        requestAnimationFrame(() => {
          if (!this.ended) syncSceneViewport(this);
          this.uiScene?.refreshLayout?.();
        });
      }
    );
    this.mobileGamepad.setGameplayVisible(true);

    this.time.delayedCall(250, () => {
      eventBus.emit('toast:show', {
        text: '6분 안에 지하 1,000m로 내려가라!',
        subText: this.mobileGamepad?.isActive()
          ? '아래로 굴을 파 내려가세요!'
          : '마우스 좌클릭(방향 보정): 채굴/공격 · Space: 점프',
        color: '#ffd66b',
        duration: 3.6,
      });
    });

    this.events.once('shutdown', () => this.cleanup());
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    this.keys = {
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
    };

    kb.addCapture(Phaser.Input.Keyboard.KeyCodes.TAB);
    kb.addCapture(Phaser.Input.Keyboard.KeyCodes.SPACE);
    kb.addCapture(Phaser.Input.Keyboard.KeyCodes.F3);

    const bindAction = (eventName: string, action: string) => {
      const handler = () => {
        this.pendingActions.add(action);
      };
      kb.on(eventName, handler);
      this.keydownCleanups.push(() => kb.off(eventName, handler));
    };
    bindAction('keydown-F3', 'f3');
    bindAction('keydown-M', 'm');
    bindAction('keydown-ENTER', 'enter');
    bindAction('keydown-ESC', 'esc');
    bindAction('keydown-I', 'inv');
    bindAction('keydown-TAB', 'inv');
    bindAction('keydown-F', 'f');
    bindAction('keydown-SPACE', 'jump');
    bindAction('keydown-ONE', 'slot0');
    bindAction('keydown-TWO', 'slot1');
    bindAction('keydown-THREE', 'slot2');
    bindAction('keydown-FOUR', 'slot3');
    bindAction('keydown-FIVE', 'slot4');

    this.input.on('wheel', (_p: unknown, _objs: unknown, _dx: number, dy: number) => {
      if (this.paused || this.inventoryOpen || this.ended) return;
      const dir = dy > 0 ? 1 : -1;
      const maxS = this.playerState.maxQuickSlots;
      this.playerState.selectedSlot = (this.playerState.selectedSlot + dir + maxS) % maxS;
    });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.audio.unlock();
      if (this.paused || this.inventoryOpen || this.ended) return;
      if (pointer.rightButtonDown()) {
        this.useSelectedItem(pointer);
      }
    });
  }

  private setupDebugPanel(): void {
    if (!import.meta.env.DEV) return;
    this.debugPanel = new DebugPanel({
      getStats: () => ({
        fps: this.game.loop.actualFps,
        tx: Math.floor(this.player.x / TILE_SIZE),
        ty: Math.floor(this.player.y / TILE_SIZE),
        depth: this.playerState.depth,
        seed: this.world.seed,
        activeChunks: this.chunkManager.getActiveCount(),
        vision: this.playerState.visionRadius,
        detect: this.playerState.itemDetectRadius,
        remaining: this.timerSys.remaining,
        godMode: this.playerState.godMode,
        fullbright: this.lighting.fullbright,
      }),
      addTime: (sec) => {
        this.timerSys.addTime(sec);
        eventBus.emit('toast:show', { text: `[DEV] 시간 +${sec}초`, color: '#38bdf8', duration: 1.5 });
      },
      setTime: (sec) => this.timerSys.setRemaining(sec),
      teleportDepth: (d) => this.teleportToDepth(d),
      spawnMonster: (kind) => {
        this.monsters.debugSpawnNear(kind, this.player.x, this.player.y);
      },
      spawnBoss: (id) => {
        if (id === 'fallout_behemoth') {
          this.playerState.actMode = 'ascent';
          this.spawnedBehemoth = true;
          this.teleportToDepth(0);
          this.bosses.spawnBoss('fallout_behemoth', this.player.x + 150, this.player.y - 16);
        } else {
          this.playerState.actMode = 'core_rush';
          this.spawnedEarthCore = true;
          this.teleportToDepth(1996);
          this.bosses.spawnBoss('earth_core', this.player.x + 120, (12 + 1994) * TILE_SIZE);
        }
        eventBus.emit('toast:show', { text: `[DEV] 보스 스폰: ${id}`, color: '#ff456a', duration: 2.0 });
      },
      triggerBranchModal: () => {
        this.teleportToDepth(998);
        this.openBranchModal();
      },
      giveMythicGear: () => {
        const base = BOSS_REWARD_POOL[this.rng.int(0, BOSS_REWARD_POOL.length - 1)];
        const rolled = rollRpgGear(this.rng, base, Math.max(1000, this.playerState.depth), 'mythic');
        if (rolled) this.grantItem(rolled.baseItemId, 1, rolled);
      },
      giveItem: (id, count) => this.grantItem(id, count),
      nextHelmet: () => {
        const idx = HELMET_ORDER.indexOf(this.playerState.helmetId);
        const next = HELMET_ORDER[Math.min(HELMET_ORDER.length - 1, idx + 1)];
        this.grantItem(next, 1);
      },
      nextPickaxe: () => {
        const idx = PICKAXE_ORDER.indexOf(this.playerState.pickaxeId);
        const next = PICKAXE_ORDER[Math.min(PICKAXE_ORDER.length - 1, idx + 1)];
        this.grantItem(next, 1);
      },
      toggleGodMode: () => {
        this.playerState.godMode = !this.playerState.godMode;
      },
      toggleFullbright: () => {
        this.lighting.fullbright = !this.lighting.fullbright;
      },
      triggerCutscene: (id) => {
        eventBus.emit('cutscene:trigger', { id, force: true });
      },
      triggerEnding: (id) => this.finishRun(id),
      regenMap: () => this.restartGame(),
      resetSave: () => {
        saveSystem.resetAll();
        eventBus.emit('toast:show', { text: '세이브 초기화 완료', color: '#ff456a', duration: 1.5 });
      },
    });
  }

  private teleportToDepth(depth: number): void {
    const tx = Math.floor(this.player.x / TILE_SIZE);
    const ty = 12 + depth;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.terrain.setTile(tx + dx, ty + dy, BlockId.AIR);
      }
    }
    this.player.x = tx * TILE_SIZE + 16;
    this.player.y = ty * TILE_SIZE + 12;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.fallStartY = this.player.y;
    const wv = this.cameras.main.worldView;
    this.terrain.updateVisibleChunks(wv.x, wv.y, wv.width, wv.height);
  }

  private togglePause(force?: boolean): void {
    if (this.ended || this.dying || this.impacting) return;
    this.paused = force !== undefined ? force : !this.paused;
    this.uiScene.setPauseOpen(this.paused);
    if (this.paused) {
      this.audio.stopAmbience();
      this.input.keyboard?.resetKeys();
    }
  }

  private toggleInventory(force?: boolean): void {
    if (this.ended || this.impacting || this.paused) return;
    this.inventoryOpen = force !== undefined ? force : !this.inventoryOpen;
    this.uiScene.setInventoryOpen(this.inventoryOpen, this.playerState);
    if (this.inventoryOpen) this.input.keyboard?.resetKeys();
  }

  private restartGame(): void {
    const cid = this.playerState.characterId;
    this.cleanup();
    this.scene.stop('UIScene');
    this.scene.stop('CutsceneScene');
    this.scene.restart({ seed: createRandomSeed(), characterId: cid });
  }

  private goTitle(): void {
    this.cleanup();
    this.scene.stop('UIScene');
    this.scene.stop('CutsceneScene');
    this.scene.start('TitleScene');
  }

  private cleanup(): void {
    this.audio?.stopAmbience();
    this.keydownCleanups.forEach((fn) => fn());
    this.keydownCleanups = [];
    this.pendingActions.clear();
    if (this.blurHandler) window.removeEventListener('blur', this.blurHandler);
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      window.removeEventListener('orientationchange', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.visHandler) document.removeEventListener('visibilitychange', this.visHandler);
    if (this.contextMenuHandler) {
      this.game.canvas.removeEventListener('contextmenu', this.contextMenuHandler);
    }
    eventBus.emit('introLogo:hide', undefined);
    this.debugPanel?.destroy();
    this.debugPanel = null;
    this.mobileGamepad?.destroy();
    this.mobileGamepad = null;
    this.bg?.destroy();
    this.terrain?.destroy();
    this.particles?.destroy();
    this.lightRenderer?.destroy();
    this.itemGlow?.destroy();
    this.monsters?.destroy();
    this.bosses?.destroy();
    if (this.corpseVisual) {
      this.corpseVisual.sprite.destroy();
      this.corpseVisual.glow.destroy();
      this.corpseVisual = null;
    }
    this.drops?.destroy();
    for (const gp of this.armedGasPockets) gp.gfx.destroy();
    this.armedGasPockets = [];
    this.armedGasSet.clear();
    this.miningSys?.destroy();
    this.player?.destroy();
    for (const r of this.fallingRocks) {
      r.sprite.destroy();
      r.warnLine.destroy();
    }
    this.fallingRocks = [];
  }

  /** 블록 파괴 콜백 */
  private onBlockBroken(res: MinedTileResult): void {
    const def = BLOCK_DEFS[res.blockId];
    this.runStats.blocksMined += 1;
    this.playerState.gold += def.goldValue;
    this.playerState.frenzyIdleTimer = 0;

    // 1칸 수직 직진 굴착 페널티 (초반 인트로 수직굴 0~28m는 보호!)
    const brokenDepth = tileYToDepth(res.ty);
    if (!this.inExplosion && brokenDepth >= 28) {
      if (Math.abs(res.tx - this.lastShaftTx) <= 1 && res.ty > this.lastShaftTy) {
        this.straightShaftCount += 1;
      } else if (Math.abs(res.tx - this.lastShaftTx) >= 2) {
        this.straightShaftCount = 0;
      }
      this.lastShaftTx = res.tx;
      this.lastShaftTy = res.ty;

      if (this.straightShaftCount === 10) {
        this.audio.playTremor();
        if (!saveSystem.getSettings().reduceShake) this.cameras.main.shake(180, 0.005);
        this.particles.emitCeilingDust(this.player.x, this.player.y - 96, 0x9ca3af);
        eventBus.emit('toast:show', {
          text: '⚠ 수직 갱도가 불안정하다!',
          subText: '계속 직진하면 천장이 무너진다! 옆으로 꺾어 파라!',
          color: '#ff8c32',
          duration: 2.6,
        });
      } else if (this.straightShaftCount >= 14) {
        this.straightShaftCount = 0;
        this.spawnShaftCollapseRock(res.tx);
      }
    }

    // RPG 접두사 [폭렬의]: 10블록 파괴마다 무료 3×3 자동 폭파 (폭발 재귀 방지!)
    if (!this.inExplosion && hasAffix(this.playerState, 'explosive')) {
      this.playerState.blocksSinceBlast += 1;
      if (this.playerState.blocksSinceBlast >= 10) {
        this.playerState.blocksSinceBlast = 0;
        this.time.delayedCall(0, () => {
          if (!this.ended && !this.dying) {
            this.explodeAt(res.tx, res.ty, 1, false, true);
          }
        });
      }
    }

    if (this.playerState.equippedGear.includes('overheat_core')) {
      this.playerState.comboCount += 1;
      this.playerState.comboTimer = 2.2;
      if (!this.playerState.feverActive && this.playerState.comboCount >= 10) {
        this.playerState.feverActive = true;
        this.audio.playPerkSelect();
        eventBus.emit('toast:show', {
          text: '★ DIG FEVER 발동! ★',
          subText: '채굴 속도 대폭 상승!',
          color: '#ffd66b',
          duration: 2.2,
        });
      }
    }

    if (def.durability >= 5) {
      this.hitstopTimer = 0.025;
    }

    if (res.blockId === BlockId.GAS_POCKET) {
      this.armGasPocket(res.tx, res.ty, 0.85);
    }

    const wx = res.tx * TILE_SIZE + TILE_SIZE / 2;
    const wy = res.ty * TILE_SIZE + TILE_SIZE / 2;

    // 1) 보장된 광부 모자 안전장치 (22m 이상에서 아직 기본 비상등이면 무조건 드롭!)
    if (
      tileYToDepth(res.ty) >= 22 &&
      this.playerState.helmetId === 'basic_light'
    ) {
      this.drops.spawn(wx, wy, 'old_miner_hat', 1);
      eventBus.emit('toast:show', {
        text: '어둠 속에서 낡은 광부 모자를 발견했다!',
        color: '#ffd66b',
        duration: 2.8,
      });
      return;
    }

    // 2) 매장 아이템 확인
    const key = tileKey(res.tx, res.ty);
    const hidden = this.world.hiddenItems.get(key);
    if (hidden) {
      this.world.hiddenItems.delete(key);
      this.drops.spawn(wx, wy, hidden.itemId, hidden.amount);
      return;
    }

    // 3) 일반 드롭
    for (const d of def.dropTable) {
      if (this.rng.chance(d.chance)) {
        const qty = this.rng.int(d.min, d.max);
        this.drops.spawn(wx, wy, d.itemId, qty);
      }
    }
  }

  private onMonsterKilled(x: number, y: number, kind: MonsterKind): void {
    this.particles.emitBlockChips(x, y, kind === 'mole' ? 0x9c735b : kind === 'bat' ? 0x7c3aed : 0xff1f44, 10);
    // [흡혈의] 접두사: 처치 시 체력 +12, 시간 +4초
    if (hasAffix(this.playerState, 'vampiric')) {
      this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + 12);
      if (this.playerState.actMode === 'descent') this.timerSys.addTime(4);
      this.particles.emitSparkles(this.player.x, this.player.y, 0xff456a, 8);
    }
    if (kind === 'mole') {
      this.drops.spawn(x, y, 'mole_meat', 1);
      eventBus.emit('toast:show', {
        text: '두더지를 처치했다!',
        subText: '두더지 고기 획득 (체력 +25)',
        color: '#4ade80',
        duration: 2.2,
      });
    } else if (kind === 'bat') {
      if (this.rng.chance(0.45)) this.drops.spawn(x, y, 'bandage', 1);
    } else {
      this.drops.spawn(x, y, 'medkit', 1);
    }
  }

  private onBossDefeated(bossId: BossId, kx: number, ky: number): void {
    this.audio.playExplosion(true);
    this.particles.emitExplosion(kx, ky, 2);
    saveSystem.recordBossDefeat(bossId);
    if (!this.runBossesDefeated.includes(bossId)) this.runBossesDefeated.push(bossId);
    if (!saveSystem.getSettings().reduceShake) {
      this.cameras.main.shake(420, 0.015);
    }

    if (bossId === 'fallout_behemoth') {
      eventBus.emit('toast:show', {
        text: '★ 방사능 거수 격파! ★',
        subText: '잿빛 하늘을 되찾았다! 전리품 전량 저장!',
        color: '#4ade80',
        duration: 3.5,
      });
      this.impacting = true;
      this.time.delayedCall(1200, () => this.finishRun('new_civilization'));
    } else if (bossId === 'earth_core') {
      eventBus.emit('toast:show', {
        text: '★ 지구의 핵 분쇄 완료! ★',
        subText: '핵미사일보다 내가 먼저 지구를 끝냈다!',
        color: '#ffd66b',
        duration: 3.5,
      });
      this.impacting = true;
      this.cameras.main.flash(900, 255, 240, 190);
      this.time.delayedCall(1300, () => this.finishRun('earth_escape'));
    }
  }

  private grantItem(itemId: ItemId, count = 1, preRolled?: RolledGearItem): void {
    const def = ITEM_DEFS[itemId];
    if (!def) return;
    const isNewDiscovery = saveSystem.discoverItem(itemId);
    const isRare = def.rarity !== 'common' && def.rarity !== 'uncommon';

    if (def.category === 'ore') {
      this.playerState.inventory[itemId] = (this.playerState.inventory[itemId] ?? 0) + count;
      this.runStats.oresCollected += count;
      this.audio.playPickup(isRare);
      return;
    }

    this.runStats.itemsFound += 1;

    if (def.category === 'consumable') {
      addConsumableToSlots(this.playerState, itemId, count);
      this.audio.playPickup(isRare);
      eventBus.emit('toast:show', {
        text: `${def.name} x${count} 획득`,
        subText: def.consumableEffect,
        color: RARITY_COLORS[def.rarity],
        duration: 2.2,
      });
      return;
    }

    // RPG 6슬롯 + 랜덤 접두사 장비 처리
    const slot = getGearSlotForItem(itemId);
    if (slot) {
      const rolled = preRolled ?? rollRpgGear(this.rng, itemId, this.playerState.depth);
      if (rolled) {
        const oldVis = Math.round(this.playerState.targetVisionRadius);
        const res = equipRpgGear(this.playerState, rolled);
        this.player.setPickaxe(this.playerState.pickaxeId);
        this.player.setHelmet(this.playerState.helmetId);
        const diff = Math.round(this.playerState.targetVisionRadius - oldVis);
        this.audio.playEquip();
        if (slot === 'helmet' && res.equipped) this.player.triggerCelebrate();
        this.particles.emitSparkles(
          this.player.x,
          this.player.y,
          Phaser.Display.Color.HexStringToColor(RARITY_COLORS[rolled.rarity]).color,
          res.equipped ? 16 : 8
        );
        eventBus.emit('toast:show', {
          text: `${rolled.displayName}${res.equipped ? ' 장착!' : ' (가방 보관)'}${isNewDiscovery ? ' [NEW]' : ''}`,
          subText: `${RARITY_NAMES[rolled.rarity]}${diff > 0 ? ` · 시야 +${diff}` : ''} · 전투력 ${rolled.powerScore}`,
          color: RARITY_COLORS[rolled.rarity],
          duration: 3.2,
        });
        this.uiScene.refreshLayout();
        return;
      }
    }

    this.audio.playPickup(false);
  }

  private useSelectedItem(target: { worldX: number; worldY: number }): void {
    const used = consumeQuickSlot(this.playerState, this.playerState.selectedSlot);
    if (!used) return;

    const ptx = Math.floor(target.worldX / TILE_SIZE);
    const pty = Math.floor(target.worldY / TILE_SIZE);

    switch (used) {
      case 'medkit':
        this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + 35);
        this.audio.playPickup(true);
        this.particles.emitSparkles(this.player.x, this.player.y, 0x4ade80, 12);
        eventBus.emit('toast:show', { text: '체력 +35 회복!', color: '#4ade80', duration: 1.8 });
        break;
      case 'bandage':
        this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + 20);
        this.audio.playPickup(true);
        this.particles.emitSparkles(this.player.x, this.player.y, 0x4ade80, 8);
        eventBus.emit('toast:show', { text: '응급 처치! 체력 +20', color: '#4ade80', duration: 1.6 });
        break;
      case 'mole_meat':
        this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + 25);
        this.audio.playPickup(true);
        this.particles.emitSparkles(this.player.x, this.player.y, 0xff8da3, 10);
        eventBus.emit('toast:show', { text: '두더지 고기 섭취! 체력 +25', color: '#ff8da3', duration: 1.8 });
        break;
      case 'energy_drink':
        this.addBuff('energy_drink', '에너지 드링크', 20, '#4ade80');
        this.audio.playEquip();
        eventBus.emit('toast:show', { text: '20초간 채굴 속도 ↑', color: '#4ade80', duration: 2.0 });
        break;
      case 'golden_mole':
        this.addBuff('golden_mole', '황금 두더지', 10, '#ffd66b');
        this.audio.playPickup(true);
        eventBus.emit('toast:show', { text: '10초간 초고속 채굴!', color: '#ffd66b', duration: 2.2 });
        break;
      case 'crust_heart':
        this.addBuff('crust_heart', '지각의 심장', 12, '#ff456a');
        this.audio.playTremor();
        eventBus.emit('toast:show', { text: '주변 암석이 자동 붕괴합니다!', color: '#ff456a', duration: 2.2 });
        break;
      case 'dynamite':
        this.explodeAt(ptx, pty, 1);
        break;
      case 'large_dynamite':
        this.explodeAt(ptx, pty, 2);
        break;
      case 'flare': {
        const angle = this.miningSys.aimAngle;
        this.world.activeFlares.push({
          x: this.player.x,
          y: this.player.y - 6,
          vx: Math.cos(angle) * 240,
          vy: Math.sin(angle) * 240 - 80,
          remaining: 25,
          duration: 25,
        });
        this.audio.playJump();
        break;
      }
      case 'ancient_clock':
        this.timerSys.addTime(30);
        this.audio.playPickup(true);
        this.particles.emitSparkles(this.player.x, this.player.y, 0xffd66b, 18);
        eventBus.emit('toast:show', { text: '제한 시간 +30초!', color: '#ffd66b', duration: 2.4 });
        break;
      case 'time_freeze':
        this.timerSys.freeze(15);
        this.addBuff('time_freeze', '시간 정지', 15, '#38bdf8');
        this.audio.playRuinFound();
        eventBus.emit('toast:show', { text: '15초간 미사일과 시간이 정지합니다!', color: '#38bdf8', duration: 2.6 });
        break;
    }
  }

  private addBuff(
    id: 'energy_drink' | 'time_freeze' | 'golden_mole' | 'crust_heart',
    label: string,
    duration: number,
    color: string
  ): void {
    const existing = this.playerState.buffs.find((b) => b.id === id);
    if (existing) {
      existing.remaining = Math.max(existing.remaining, duration);
      existing.duration = duration;
    } else {
      this.playerState.buffs.push({ id, label, remaining: duration, duration, color });
    }
  }

  private armGasPocket(tx: number, ty: number, delay: number): void {
    const key = tileKey(tx, ty);
    if (this.armedGasSet.has(key)) return;
    this.armedGasSet.add(key);
    const gfx = this.add.graphics().setDepth(57).setBlendMode(Phaser.BlendModes.ADD);
    this.audio.playFuseTick();
    this.armedGasPockets.push({ tx, ty, timer: delay, tickTimer: 0.16, gfx });
  }

  private explodeAt(cx: number, cy: number, radius: number, fromGas = false, fromAutoBlast = false): void {
    const safeY = Math.max(1, Math.min(WORLD_HEIGHT - 2, cy));
    this.audio.playExplosion(radius >= 2);
    this.particles.emitExplosion(cx * TILE_SIZE + 16, safeY * TILE_SIZE + 16, radius);
    if (!saveSystem.getSettings().reduceShake) {
      this.cameras.main.shake(radius >= 2 ? 280 : 150, radius >= 2 ? 0.011 : 0.006);
    }

    const prevExpl = this.inExplosion;
    this.inExplosion = true;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const tx = cx + dx;
        const ty = safeY + dy;
        if (!this.world.inBounds(tx, ty)) continue;
        if (this.world.getTile(tx, ty) === BlockId.GAS_POCKET) {
          this.terrain.setTile(tx, ty, BlockId.AIR);
          this.armGasPocket(tx, ty, 0.22);
          continue;
        }
        this.miningSys.breakTile(tx, ty, (r) => this.onBlockBroken(r), this.playerState.comboCount);
      }
    }
    this.inExplosion = prevExpl;

    // 보스 폭파 피해 (다이너마이트/운석 강타/폭렬 접두사!)
    if (!fromAutoBlast || radius >= 1) {
      const bRes = this.bosses.damageBoss(
        radius >= 2 ? 68 : 34,
        cx * TILE_SIZE + 16,
        safeY * TILE_SIZE + 16,
        (radius + 1.2) * TILE_SIZE
      );
      if (bRes.hit && bRes.killed && bRes.bossId) {
        this.onBossDefeated(bRes.bossId, bRes.x ?? this.player.x, bRes.y ?? this.player.y);
      }
    }

    if (fromGas) {
      const distTiles = Math.hypot(this.player.x / TILE_SIZE - (cx + 0.5), this.player.y / TILE_SIZE - (safeY + 0.5));
      if (distTiles <= radius + 0.8) {
        const dmg = this.damageSys.applyDamage(this.playerState, 24, 'trap');
        if (dmg.applied > 0) {
          this.audio.playHurt();
          this.player.hurtTimer = 0.28;
          if (dmg.died) this.triggerDeath();
        }
      }
    }
  }

  private triggerDeath(): void {
    if (this.dying || this.ended) return;
    this.dying = true;
    this.audio.stopAmbience();
    this.audio.playHurt();
    this.player.setDead();
    this.triggerDeathXRayReveal();
    if (!saveSystem.getSettings().reduceShake) {
      this.cameras.main.shake(220, 0.008);
    }
    this.time.delayedCall(1100, () => {
      this.finishRun('tombstone');
    });
  }

  /** 사망 직전 1초간 전체 조명 X-Ray로 근처 놓친 아이템 & 남은 거리 공개 */
  private triggerDeathXRayReveal(): void {
    this.lighting.fullbright = true;
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    let nearest: { dist: number; itemId: ItemId } | null = null;
    for (const spot of this.world.hiddenItems.values()) {
      const d = Math.hypot(spot.tx - ptx, spot.ty - pty);
      if (d < 18 && (!nearest || d < nearest.dist)) {
        nearest = { dist: Math.round(d), itemId: spot.itemId };
      }
    }
    const remM = Math.max(0, TARGET_DEPTH - this.playerState.depth);
    eventBus.emit('toast:show', {
      text: nearest
        ? `X-RAY: ${nearest.dist}블록 옆에 【${ITEM_DEFS[nearest.itemId].name}】이(가) 있었다!`
        : `1,000m까지 단 ${remM}m 남았었다...`,
      subText: this.playerState.runLootBag.length > 0 ? '최고 장비 1개가 다음 판 시체에 남습니다!' : undefined,
      color: '#ff456a',
      duration: 2.8,
    });
  }

  private openBranchModal(): void {
    if (this.branchOpen || this.ended) return;
    this.branchOpen = true;
    this.impacting = false;
    this.input.keyboard?.resetKeys();
    this.mobileGamepad?.setGameplayVisible(false);
    this.uiScene.openBranchModal(this.playerState.runLootBag.length);
  }

  private handleBranchChoice(choice: BranchChoice): void {
    this.branchOpen = false;
    if (choice === 'stay') {
      this.finishRun('survivor');
      return;
    }

    if (choice === 'ascent') {
      this.playerState.actMode = 'ascent';
      this.timerSys.freeze(9999);
      this.act2HazardTimer = 3.0;
      eventBus.emit('toast:show', {
        text: '▲ 지상으로 역주행 시작!',
        subText: '0m에 도달해 『방사능 거수』를 격파하라!',
        color: '#4ade80',
        duration: 4.0,
      });
      this.uiScene.refreshLayout();
      return;
    }

    // core_rush (1,000m → 2,000m)
    this.playerState.actMode = 'core_rush';
    this.timerSys.freeze(9999);
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    for (let dy = 0; dy <= 4; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.terrain.setTile(ptx + dx, pty + dy, BlockId.AIR);
      }
    }
    eventBus.emit('toast:show', {
      text: '▼ 지구 맨틀 돌파 개시!',
      subText: '2,000m 『지구의 핵』을 직접 부숴라!',
      color: '#ff456a',
      duration: 4.2,
    });
    this.uiScene.refreshLayout();
  }

  private triggerVictoryMonologue(): void {
    if (this.impacting || this.ended || this.branchOpen) return;
    this.impacting = true;
    this.audio.stopAmbience();
    this.cutsceneScene.playImpact(
      () => this.openBranchModal(),
      true,
      this.playerState.characterId
    );
  }

  private finishRun(endingId: EndingId): void {
    if (this.ended) return;
    this.ended = true;

    let extractedItems: RolledGearItem[] = [];
    let corpseLostItem: RolledGearItem | null = null;
    const bagSorted = [...this.playerState.runLootBag].sort((a, b) => b.powerScore - a.powerScore);

    if (endingId === 'survivor') {
      // 분기①: 최대 2개 보관 + 정착민 카운트 +1
      extractedItems = saveSystem.addToStash(bagSorted.slice(0, 2));
      saveSystem.incrementCampSurvivors();
    } else if (endingId === 'new_civilization' || endingId === 'earth_escape') {
      // 분기②·③: 전리품 전량 영구 보관!
      extractedItems = saveSystem.addToStash(bagSorted);
    } else if (bagSorted.length > 0) {
      // 중도 사망/타임오버: 최고 장비 1개를 다음 판 시체에 남김
      corpseLostItem = bagSorted[0];
      saveSystem.setLastCorpse({
        tx: Math.floor(this.player.x / TILE_SIZE),
        depth: Math.max(8, Math.min(TARGET_DEPTH - 5, this.playerState.depth)),
        characterId: this.playerState.characterId,
        item: corpseLostItem,
      });
    }

    const stats: RunStats = {
      endingId,
      maxDepth: this.playerState.maxDepth,
      playTime: this.timerSys.elapsed,
      remainingTime: this.timerSys.remaining,
      blocksMined: this.runStats.blocksMined,
      oresCollected: this.runStats.oresCollected,
      itemsFound: this.runStats.itemsFound,
      ruinsFound: this.runStats.ruinsFound,
      relicsCollected: [],
      goldEarned: this.playerState.gold,
      isNewBestDepth: false,
      isNewBestTime: false,
      seed: this.world.seed,
      extractedItems,
      bossesDefeated: [...this.runBossesDefeated],
      corpseLostItem,
    };

    const records = saveSystem.recordRunEnd(stats);
    stats.isNewBestDepth = records.isNewBestDepth;
    stats.isNewBestTime = records.isNewBestTime;

    const characterId = this.playerState.characterId;
    this.cleanup();
    this.scene.stop('UIScene');
    this.scene.stop('CutsceneScene');
    this.scene.start('EndingScene', { stats, characterId });
  }

  private spawnFallingRock(): void {
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    const tx = ptx + this.rng.int(-4, 4);
    let ceilY = pty - 2;
    for (let i = 0; i < 6; i++) {
      if (this.world.isSolid(tx, ceilY)) break;
      ceilY--;
    }
    const rx = tx * TILE_SIZE + TILE_SIZE / 2;
    const ry = (ceilY + 1) * TILE_SIZE + 8;
    const warnLine = this.add.rectangle(rx, ry + 70, 20, 140, 0xff456a, 0.16).setDepth(22);
    const sprite = this.add.rectangle(rx, ry, 18, 16, 0x6b7280).setStrokeStyle(2, 0x1f2937).setDepth(28);
    this.particles.emitCeilingDust(rx, ry, 0x9ca3af);
    this.fallingRocks.push({
      x: rx,
      y: ry,
      vy: 0,
      warningTimer: BALANCE.fallingRock.warningTime,
      active: true,
      damage: BALANCE.player.fallingRockDamage,
      hitRadius: 20,
      sprite,
      warnLine,
    });
  }

  /** 수직 직진 굴착 붕괴: 거대 암석 낙하 (지그재그 유도!) */
  private spawnShaftCollapseRock(tx: number): void {
    const rx = tx * TILE_SIZE + TILE_SIZE / 2;
    const ry = this.player.y - 6.5 * TILE_SIZE;
    const warnLine = this.add.rectangle(rx, ry + 115, 30, 230, 0xff2e4c, 0.28).setDepth(22);
    const sprite = this.add
      .rectangle(rx, ry, 30, 26, 0x3b2c32)
      .setStrokeStyle(3, 0xff456a)
      .setDepth(28);
    this.particles.emitCeilingDust(rx, ry, 0xd6d3d1);
    this.audio.playTremor();
    eventBus.emit('toast:show', {
      text: '💥 수직 갱도 붕괴! 거대 낙석!',
      subText: '옆으로 피해라!',
      color: '#ff456a',
      duration: 2.2,
    });
    this.fallingRocks.push({
      x: rx,
      y: ry,
      vy: 60,
      warningTimer: 0.65,
      active: true,
      damage: 28,
      hitRadius: 28,
      sprite,
      warnLine,
    });
  }

  private getSmartPadAimTarget(): { worldX: number; worldY: number } {
    const pad = this.mobileGamepad?.state;
    const px = this.player.x;
    const py = this.player.y;

    // 아날로그 조이스틱 벡터 우선 반영 (부드러운 대각선/정확한 방향)
    if (pad && Math.hypot(pad.joyX, pad.joyY) > 0.25) {
      return { worldX: px + pad.joyX * 48, worldY: py + pad.joyY * 48 };
    }

    const dx =
      ((pad?.right || this.keys.d.isDown || this.keys.right.isDown) ? 1 : 0) -
      ((pad?.left || this.keys.a.isDown || this.keys.left.isDown) ? 1 : 0);
    const dy =
      ((pad?.down || this.keys.s.isDown || this.keys.down.isDown) ? 1 : 0) -
      ((pad?.up || this.keys.w.isDown || this.keys.up.isDown) ? 1 : 0);

    if (dy > 0) return { worldX: px + dx * 28, worldY: py + 34 };
    if (dy < 0) return { worldX: px + dx * 28, worldY: py - 34 };
    if (dx !== 0) return { worldX: px + dx * 34, worldY: py + 2 };
    if (this.world.isSolid(Math.floor(px / TILE_SIZE), Math.floor((py + 32) / TILE_SIZE))) {
      return { worldX: px, worldY: py + 32 };
    }
    return { worldX: px + this.player.facing * 34, worldY: py + 2 };
  }

  update(_t: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    const consume = (act: string) => {
      if (this.pendingActions.has(act)) {
        this.pendingActions.delete(act);
        return true;
      }
      return false;
    };

    if (consume('f3')) this.debugPanel?.toggle();
    if (consume('m')) {
      const nextMuted = !saveSystem.getSettings().muted;
      saveSystem.updateSettings({ muted: nextMuted });
      this.audio.updateSettings(saveSystem.getSettings());
      if (nextMuted) this.audio.stopAmbience();
      eventBus.emit('settings:changed', undefined);
      eventBus.emit('toast:show', { text: `사운드 ${nextMuted ? 'OFF' : 'ON'}`, color: '#cbd5e1', duration: 1.2 });
    }
    if (consume('enter')) eventBus.emit('cutscene:skip', undefined);
    if (consume('esc')) {
      if (this.inventoryOpen) this.toggleInventory(false);
      else this.togglePause();
    }
    if (consume('inv')) this.toggleInventory();

    this.debugPanel?.update(dt);

    const uiBlocking =
      this.paused || this.inventoryOpen || this.branchOpen || this.ended || this.dying || this.impacting;
    this.mobileGamepad?.setGameplayVisible(!uiBlocking);

    if (this.paused || this.inventoryOpen || this.branchOpen || this.ended) return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.dying || this.impacting) {
      this.particles.update(dt);
      return;
    }

    // 퀵슬롯 선택 (maxQuickSlots 이내)
    for (let i = 0; i < 5; i++) {
      if (consume(`slot${i}`) && i < this.playerState.maxQuickSlots) {
        this.playerState.selectedSlot = i;
      }
    }

    if (consume('f')) {
      this.playerState.lightEnabled = !this.playerState.lightEnabled;
      this.audio.playUiClick();
    }
    if (consume('useItem')) {
      this.useSelectedItem(this.getSmartPadAimTarget());
    }

    // 콤보 감쇠
    if (this.playerState.comboTimer > 0) {
      this.playerState.comboTimer -= dt;
      if (this.playerState.comboTimer <= 0) {
        this.playerState.comboTimer = 0;
        this.playerState.comboCount = 0;
        this.playerState.feverActive = false;
      }
    }

    // 불안정 가스 주머니 업데이트
    for (let i = this.armedGasPockets.length - 1; i >= 0; i--) {
      const gp = this.armedGasPockets[i];
      gp.timer -= dt;
      gp.tickTimer -= dt;
      if (gp.tickTimer <= 0 && gp.timer > 0) {
        gp.tickTimer = 0.16;
        this.audio.playFuseTick();
      }
      const wx = gp.tx * TILE_SIZE + TILE_SIZE / 2;
      const wy = gp.ty * TILE_SIZE + TILE_SIZE / 2;
      gp.gfx.clear();
      const flash = Math.floor(this.timerSys.elapsed * 22) % 2 === 0;
      gp.gfx.fillStyle(flash ? 0xff4526 : 0xfff8c4, 0.5);
      gp.gfx.fillCircle(wx, wy, 22);
      gp.gfx.lineStyle(2, 0xffd66b, 0.8);
      gp.gfx.strokeCircle(wx, wy, 2.5 * TILE_SIZE);
      if (gp.timer <= 0) {
        gp.gfx.destroy();
        this.armedGasPockets.splice(i, 1);
        this.explodeAt(gp.tx, gp.ty, 2, true);
        if (this.ended || this.dying) return;
      }
    }

    // 타이머 & 컷신 (Act 1 descent 상태에서만 핵 타이머 진행!)
    if (this.playerState.actMode === 'descent') {
      const tRes = this.timerSys.update(dt);
      if (tRes.milestoneTriggered) {
        eventBus.emit('cutscene:trigger', { id: tRes.milestoneTriggered });
      }
      if (tRes.expired) {
        this.impacting = true;
        const reached = this.playerState.depth >= TARGET_DEPTH - 10;
        if (!reached) this.triggerDeathXRayReveal();
        this.cutsceneScene.playImpact(
          () => (reached ? this.openBranchModal() : this.finishRun('too_late')),
          reached,
          this.playerState.characterId
        );
        return;
      }
    }

    // [광기의] 접두사: 2.8초간 미채굴 시 초당 HP -2
    if (hasAffix(this.playerState, 'frenzy') && this.playerState.depth >= 5) {
      this.playerState.frenzyIdleTimer += dt;
      if (this.playerState.frenzyIdleTimer > 2.8) {
        this.frenzyTickAcc += dt;
        if (this.frenzyTickAcc >= 1.0) {
          this.frenzyTickAcc = 0;
          if (this.playerState.hp > 1) {
            this.playerState.hp = Math.max(1, this.playerState.hp - 2);
          }
        }
      }
    }

    if (this.vampiricBossCooldown > 0) this.vampiricBossCooldown -= dt;

    // 전 판 시체 회수 감지
    if (this.corpseVisual) {
      this.corpseVisual.glow.setAlpha(0.28 + Math.sin(this.timerSys.elapsed * 8) * 0.22);
      if (Math.hypot(this.player.x - this.corpseVisual.wx, this.player.y - this.corpseVisual.wy) < 68) {
        const rec = this.corpseVisual.record;
        this.corpseVisual.sprite.destroy();
        this.corpseVisual.glow.destroy();
        this.corpseVisual = null;
        saveSystem.setLastCorpse(null);
        this.grantItem(rec.item.baseItemId, 1, rec.item);
        eventBus.emit('toast:show', {
          text: '★ 전 판의 시체에서 유품 회수! ★',
          subText: rec.item.displayName,
          color: '#ffd66b',
          duration: 3.5,
        });
      }
    }

    // 시야 트윈 & 버프
    this.playerState.visionRadius +=
      (this.playerState.targetVisionRadius - this.playerState.visionRadius) * Math.min(1, dt * 6);
    for (let i = this.playerState.buffs.length - 1; i >= 0; i--) {
      this.playerState.buffs[i].remaining -= dt;
      if (this.playerState.buffs[i].remaining <= 0) {
        this.playerState.buffs.splice(i, 1);
      }
    }

    if (this.playerState.buffs.some((b) => b.id === 'crust_heart')) {
      this.crustHeartTimer -= dt;
      if (this.crustHeartTimer <= 0) {
        this.crustHeartTimer = 0.25;
        const ptx = Math.floor(this.player.x / TILE_SIZE);
        const pty = Math.floor(this.player.y / TILE_SIZE);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const b = this.world.getTile(ptx + dx, pty + dy);
            if (b !== BlockId.AIR && BLOCK_DEFS[b].durability <= 3) {
              this.miningSys.breakTile(ptx + dx, pty + dy, (r) => this.onBlockBroken(r));
            }
          }
        }
      }
    }

    // 플레이어 물리 & 이동
    const pad = this.mobileGamepad?.state;
    const moveRes = this.physicsSys.update(dt, this.player, this.playerState, {
      left: this.keys.a.isDown || this.keys.left.isDown || !!pad?.left,
      right: this.keys.d.isDown || this.keys.right.isDown || !!pad?.right,
      up: this.keys.w.isDown || this.keys.up.isDown || !!pad?.up,
      down: this.keys.s.isDown || this.keys.down.isDown || !!pad?.down,
      jumpPressed: consume('jump'),
      jumpHeld: this.keys.space.isDown || !!pad?.jumpHeld,
    });
    if (moveRes.didJump) this.audio.playJump();
    if (moveRes.didLand) {
      this.audio.playLand();
      this.player.triggerLand();
      this.particles.emitDust(this.player.x, this.player.y + 13, 0xb8a898, 4);
      // [운석의] 접두사: 5블록 이상 낙하 착지 시 3×3 지면 분쇄!
      if (moveRes.fallBlocks >= 5 && hasAffix(this.playerState, 'meteor')) {
        const mtx = Math.floor(this.player.x / TILE_SIZE);
        const mty = Math.floor((this.player.y + 20) / TILE_SIZE);
        this.explodeAt(mtx, mty, 1, false, true);
        eventBus.emit('toast:show', { text: '★ 운석 강타! ★', color: '#ffd66b', duration: 1.4 });
      }
    }

    this.damageSys.update(dt, this.playerState);
    if (moveRes.landedHard > 0) {
      const dmg = this.damageSys.applyDamage(this.playerState, moveRes.landedHard, 'fall');
      if (dmg.applied > 0) {
        this.audio.playHurt();
        this.player.hurtTimer = 0.28;
        this.particles.emitDust(this.player.x, this.player.y + 13, 0xd6d3d1, 12);
        if (!saveSystem.getSettings().reduceShake) this.cameras.main.shake(180, 0.01);

        const pop = this.add
          .text(this.player.x, this.player.y - 24, `-${dmg.applied} 낙하 충격!`, {
            fontFamily: PIXEL_FONT,
            fontSize: '12px',
            color: '#ff456a',
            stroke: '#140508',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(68);
        this.tweens.add({
          targets: pop,
          y: pop.y - 34,
          alpha: 0,
          duration: 1100,
          onComplete: () => pop.destroy(),
        });

        if (!this.shownFallTip) {
          this.shownFallTip = true;
          eventBus.emit('toast:show', {
            text: `낙하 피해! (-${dmg.applied} HP)`,
            subText: '완충 신발 · 벽 슬라이드 · 낙하산으로 낙하를 줄이세요!',
            color: '#ff456a',
            duration: 3.6,
          });
        }
        if (dmg.died) {
          this.triggerDeath();
          return;
        }
      }
    }
    if (moveRes.inLava) {
      const dmg = this.damageSys.applyDamage(this.playerState, BALANCE.player.lavaDamage, 'lava');
      if (dmg.applied > 0) {
        this.audio.playHurt();
        this.player.hurtTimer = 0.22;
        if (dmg.died) {
          this.triggerDeath();
          return;
        }
      }
    }

    // 깊이 & 오프닝 줌아웃 LAST DIG 로고 연출
    const depth = tileYToDepth(Math.floor(this.player.y / TILE_SIZE));
    this.playerState.depth = depth;
    if (depth > this.playerState.maxDepth) this.playerState.maxDepth = depth;

    if (depth >= 5 && this.logoStage === 'waiting') {
      this.logoStage = 'zoomed_out';
      this.cameras.main.zoomTo(0.58, 1900, 'Sine.easeInOut');
      eventBus.emit('introLogo:show', undefined);
    } else if (depth >= 14 && this.logoStage === 'zoomed_out') {
      this.logoStage = 'returning';
      this.cameras.main.zoomTo(1.0, 2100, 'Sine.easeInOut');
      eventBus.emit('introLogo:hide', undefined);
      this.time.delayedCall(2150, () => {
        this.logoStage = 'done';
      });
    }

    // 1,000m 도달 시 핵 폭발 + 주인공 독백 → 3갈래 분기 모달!
    if (depth >= TARGET_DEPTH && this.playerState.actMode === 'descent') {
      this.triggerVictoryMonologue();
      return;
    }

    // Act 2 보스 자동 출현 트리거 (왕두더지 보스 삭제됨)
    if (
      this.playerState.actMode === 'ascent' &&
      !this.spawnedBehemoth &&
      depth <= 12
    ) {
      this.spawnedBehemoth = true;
      this.bosses.spawnBoss('fallout_behemoth', this.player.x + 160, 12 * TILE_SIZE - 26);
      eventBus.emit('toast:show', {
        text: '⚠ 보스 출현: 방사능 거수!',
        subText: '점프로 충격파를 피하며 격파하라!',
        color: '#4ade80',
        duration: 3.8,
      });
    } else if (
      this.playerState.actMode === 'core_rush' &&
      !this.spawnedEarthCore &&
      depth >= 1965
    ) {
      this.spawnedEarthCore = true;
      const arenaCenterTx = Math.floor(this.player.x / TILE_SIZE);
      this.bosses.spawnBoss('earth_core', arenaCenterTx * TILE_SIZE + 120, (12 + 1994) * TILE_SIZE);
      eventBus.emit('toast:show', {
        text: '⚠ 최종 보스: 지구의 핵!',
        subText: '곡괭이와 다이너마이트로 행성의 심장을 부숴라!',
        color: '#ff456a',
        duration: 4.0,
      });
    }

    // Act 2 역주행(ascent) 방사능 환경 압박
    if (this.playerState.actMode === 'ascent' && depth > 12) {
      this.act2HazardTimer -= dt;
      if (this.act2HazardTimer <= 0) {
        this.act2HazardTimer = 6.5;
        this.spawnFallingRock();
      }
    }

    const layer = getLayerByDepth(depth);
    if (layer.id !== this.currentLayerId) {
      this.currentLayerId = layer.id;
      eventBus.emit('layer:changed', { name: layer.name, subtitle: layer.subtitle, depth });
    }

    // 채굴 및 근접 몬스터 공격 (방향 보정 스마트 타겟)
    const viewW = this.scale.width;
    const viewH = this.scale.height;
    const isPortraitView = viewW < 720;
    const pointer = this.input.activePointer;
    const padDigging = !!this.mobileGamepad?.state.dig;
    const pointerOnQuickSlot = isPortraitView
      ? pointer.y > viewH - 360 && pointer.y < viewH - 290
      : pointer.y > viewH - 68;
    let aimX = 0;
    let aimY = 0;
    let miningHeld = false;

    // 모바일 패드 활성 시에는 오직 채굴 버튼(⛏)을 눌렀을 때만 채굴/공격!
    if (this.mobileGamepad?.isActive()) {
      const smart = this.getSmartPadAimTarget();
      aimX = smart.worldX;
      aimY = smart.worldY;
      miningHeld = padDigging;
    } else {
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      aimX = worldPoint.x;
      aimY = worldPoint.y;
      miningHeld = pointer.leftButtonDown() && !pointerOnQuickSlot;
    }

    const mineRes = this.miningSys.update(
      dt,
      this.player.x,
      this.player.y,
      aimX,
      aimY,
      miningHeld,
      this.playerState,
      (res) => this.onBlockBroken(res)
    );
    if (mineRes.hitShake > 0 && !saveSystem.getSettings().reduceShake) {
      this.cameras.main.shake(50, mineRes.hitShake);
    }
    if (mineRes.justSwung) {
      const dmgVal = Math.max(1, Math.ceil(this.playerState.miningPower / 2));
      this.monsters.handlePlayerSwing(
        this.player.x,
        this.player.y,
        this.miningSys.aimAngle,
        dmgVal,
        (kx, ky, kind) => this.onMonsterKilled(kx, ky, kind)
      );
      const bossHitX = this.player.x + Math.cos(this.miningSys.aimAngle) * 32;
      const bossHitY = this.player.y + Math.sin(this.miningSys.aimAngle) * 32;
      const bRes = this.bosses.damageBoss(6 + this.playerState.miningPower * 3, bossHitX, bossHitY, 52);
      if (bRes.hit) {
        this.audio.playHit('metal');
        this.particles.emitBlockChips(bRes.x ?? bossHitX, bRes.y ?? bossHitY, 0xffd66b, 6);
        this.hitstopTimer = 0.022;
        if (hasAffix(this.playerState, 'vampiric') && this.vampiricBossCooldown <= 0) {
          this.vampiricBossCooldown = 1.5;
          this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + 12);
          if (this.playerState.actMode === 'descent') this.timerSys.addTime(4);
        }
        if (bRes.killed && bRes.bossId) {
          this.onBossDefeated(bRes.bossId, bRes.x ?? this.player.x, bRes.y ?? this.player.y);
        }
      }
    }

    // 몬스터 업데이트 (두더지 / 박쥐 / 최심층 괴물)
    this.monsters.update(dt, this.player.x, this.player.y, (rawDmg, knockX) => {
      const dmg = this.damageSys.applyDamage(this.playerState, rawDmg, 'trap');
      if (dmg.applied > 0) {
        this.audio.playHurt();
        this.player.hurtTimer = 0.28;
        this.player.vx = knockX;
        this.player.vy = -150;
        if (!saveSystem.getSettings().reduceShake) this.cameras.main.shake(120, 0.007);
        if (dmg.died) this.triggerDeath();
      }
    });

    // 보스 AI 업데이트
    this.bosses.update(
      dt,
      this.player.x,
      this.player.y,
      (rawDmg, knockX) => {
        const dmg = this.damageSys.applyDamage(this.playerState, rawDmg, 'trap');
        if (dmg.applied > 0) {
          this.audio.playHurt();
          this.player.hurtTimer = 0.28;
          this.player.vx = knockX;
          this.player.vy = -165;
          if (!saveSystem.getSettings().reduceShake) this.cameras.main.shake(160, 0.009);
          if (dmg.died) this.triggerDeath();
        }
      },
      (kind, wx, wy) => {
        this.monsters.debugSpawnNear(kind, wx - 96, wy);
      }
    );

    this.player.updateVisual(dt, this.miningSys.aimAngle, mineRes.isMining);
    this.player.setInvulnFlash(this.playerState.invulnTimer > 0);
    this.drops.update(dt, this.player.x, this.player.y, (id, cnt, rg) => this.grantItem(id, cnt, rg));
    this.mobileGamepad?.updateHudState({
      lightOn: this.playerState.lightEnabled,
    });

    // 조명탄
    for (let i = this.world.activeFlares.length - 1; i >= 0; i--) {
      const f = this.world.activeFlares[i];
      f.remaining -= dt;
      if (f.remaining <= 0) {
        this.world.activeFlares.splice(i, 1);
        continue;
      }
      f.vy = Math.min(280, f.vy + 460 * dt);
      const nx = f.x + f.vx * dt;
      const ny = f.y + f.vy * dt;
      if (!this.world.isSolid(Math.floor(nx / TILE_SIZE), Math.floor(f.y / TILE_SIZE))) {
        f.x = nx;
      } else f.vx *= -0.4;
      if (!this.world.isSolid(Math.floor(f.x / TILE_SIZE), Math.floor((ny + 4) / TILE_SIZE))) {
        f.y = ny;
      } else {
        f.vy *= -0.2;
        f.vx *= 0.7;
      }
    }

    const dangerRatio =
      this.playerState.actMode !== 'descent'
        ? 1.0
        : Math.max(0, Math.min(1, 1 - this.timerSys.remaining / 270));
    this.audio.updateAmbience(dt, layer.id, dangerRatio);
    this.updateEscalation(dt, dangerRatio);

    // 실제 줌이 반영된 worldView로 청크/타일/배경/조명 동기화 (줌아웃 시 빈 가장자리 없음!)
    const wv = this.cameras.main.worldView;
    this.chunkManager.update(wv.x, wv.y, wv.width, wv.height);
    this.terrain.updateVisibleChunks(wv.x, wv.y, wv.width, wv.height);
    this.bg.update(dt, wv.y, wv.x, depth, dangerRatio, viewW, viewH);
    this.particles.update(dt);
    this.itemGlow.update(dt, this.player.x, this.player.y, this.playerState.itemDetectRadius);

    this.lightTimer += dt * 1000;
    if (this.lightTimer >= BALANCE.lighting.updateIntervalMs) {
      this.lightTimer = 0;
      const grid = this.lighting.compute(
        dt,
        wv.x,
        wv.y,
        wv.width,
        wv.height,
        this.player.x,
        this.player.y,
        this.miningSys.aimAngle,
        this.playerState,
        dangerRatio
      );
      this.lightRenderer.render(grid);
    }

    this.uiScene.sync(dt, {
      player: this.playerState,
      remaining: this.timerSys.remaining,
      progress: this.timerSys.getProgress(),
      frozen: this.timerSys.freezeTimer > 0,
      layerName: layer.name,
      nowSec: this.timerSys.elapsed,
      dangerRatio,
      boss: this.bosses.getActiveBoss(),
    });
  }

  private updateEscalation(dt: number, dangerRatio: number): void {
    const rem = this.timerSys.remaining;

    if (rem <= BALANCE.escalation.tremorLight) {
      this.tremorTimer -= dt;
      if (this.tremorTimer <= 0) {
        this.tremorTimer = rem <= BALANCE.escalation.critical ? 2.2 : rem <= BALANCE.escalation.tremorMedium ? 4.8 : 8.0;
        if (!saveSystem.getSettings().reduceShake) {
          this.cameras.main.shake(220, 0.002 + dangerRatio * 0.0035);
        }
        this.audio.playTremor();
        this.particles.emitCeilingDust(this.player.x + (Math.random() - 0.5) * 140, this.player.y - 120);
      }
    }

    if (this.playerState.depth >= BALANCE.fallingRock.minDepth || rem <= BALANCE.escalation.redSky) {
      this.rockSpawnTimer -= dt;
      if (this.rockSpawnTimer <= 0) {
        this.rockSpawnTimer =
          rem <= BALANCE.escalation.critical
            ? BALANCE.fallingRock.criticalInterval
            : BALANCE.fallingRock.baseInterval * (1 - dangerRatio * 0.45);
        this.spawnFallingRock();
      }
    }

    for (let i = this.fallingRocks.length - 1; i >= 0; i--) {
      const r = this.fallingRocks[i];
      if (r.warningTimer > 0) {
        r.warningTimer -= dt;
        r.warnLine.setAlpha(0.15 + Math.sin(this.timerSys.elapsed * 24) * 0.12);
        continue;
      }
      r.warnLine.setVisible(false);
      r.vy = Math.min(480, r.vy + 760 * dt);
      r.y += r.vy * dt;
      r.sprite.setPosition(r.x, r.y);

      const d = Math.hypot(r.x - this.player.x, r.y - this.player.y);
      if (d < r.hitRadius) {
        const dmg = this.damageSys.applyDamage(this.playerState, r.damage, 'rock');
        if (dmg.applied > 0) {
          this.audio.playHurt();
          this.player.hurtTimer = 0.25;
          if (dmg.died) {
            this.triggerDeath();
            return;
          }
        }
        r.active = false;
      } else if (this.world.isSolid(Math.floor(r.x / TILE_SIZE), Math.floor((r.y + 8) / TILE_SIZE))) {
        this.audio.playRockFall();
        this.particles.emitBlockChips(r.x, r.y, 0x6b7280, 6);
        r.active = false;
      }

      if (!r.active) {
        r.sprite.destroy();
        r.warnLine.destroy();
        this.fallingRocks.splice(i, 1);
      }
    }

    if (rem <= BALANCE.escalation.heartbeat && rem > 0) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = rem <= 10 ? 0.65 : 1.05;
        this.audio.playHeartbeat();
      }
    }
    if (rem <= 10 && rem > 0) {
      const sec = Math.ceil(rem);
      if (sec !== this.lastWarnSecond) {
        this.lastWarnSecond = sec;
        this.audio.playCountdownBeep(true);
      }
    }
  }
}
