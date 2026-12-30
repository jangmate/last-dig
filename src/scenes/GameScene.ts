import {
  GAME_HEIGHT,
  GAME_WIDTH,
  RARITY_COLORS,
  RARITY_NAMES,
  TARGET_DEPTH,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  tileYToDepth,
} from '../config';
import { BALANCE } from '../data/balance';
import { BLOCK_DEFS } from '../data/blocks';
import { getLayerByDepth } from '../data/layers';
import { PERK_DEFS, PERK_MILESTONE_DEPTHS, rollPerkChoices } from '../data/perks';
import { CORE_RELIC_IDS, RELIC_DEFS } from '../data/relics';
import { HELMET_ORDER, PICKAXE_ORDER } from '../data/equipment';
import { ITEM_DEFS } from '../data/items';
import { DropItemManager } from '../entities/DropItem';
import { InteractableManager, type InteractableObject } from '../entities/Interactable';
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
  recalculatePlayerStats,
} from '../systems/EquipmentSystem';
import { ItemGlowSystem } from '../systems/ItemGlowSystem';
import { LightingSystem } from '../systems/LightingSystem';
import { MiningSystem, type MinedTileResult } from '../systems/MiningSystem';
import { PhysicsSystem } from '../systems/PhysicsSystem';
import { ResonanceSystem } from '../systems/ResonanceSystem';
import { RuinPuzzleSystem } from '../systems/RuinPuzzleSystem';
import { saveSystem } from '../systems/SaveSystem';
import { TimerSystem } from '../systems/TimerSystem';
import {
  BlockId,
  type EndingId,
  type GambleAltar,
  type ItemId,
  type PerkId,
  type PlayerState,
  type RelicId,
  type RunStats,
} from '../types';
import { PIXEL_FONT } from '../config';
import { DebugPanel } from '../ui/DebugPanel';
import type { GambleOptionId } from '../ui/GambleModal';
import { MobileGamepad } from '../ui/MobileGamepad';
import { eventBus } from '../utils/eventBus';
import { SeededRandom, createRandomSeed } from '../utils/prng';
import { ChunkManager } from '../world/ChunkManager';
import { rollLootItem } from '../world/OreGenerator';
import { TerrainManager } from '../world/TerrainManager';
import { generateWorld } from '../world/WorldGenerator';
import type { WorldState } from '../world/WorldState';
import type { CutsceneScene } from './CutsceneScene';
import type { UIScene } from './UIScene';

// 메인 게임플레이 씬 — 모든 시스템 통합, 60FPS 목표, 재시작 시 완벽 정리

interface FallingRock {
  x: number;
  y: number;
  vy: number;
  warningTimer: number;
  active: boolean;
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

interface AltarVisual {
  altar: GambleAltar;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  prompt: Phaser.GameObjects.Text;
}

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
  private resonance!: ResonanceSystem;
  private ruinPuzzle!: RuinPuzzleSystem;
  private player!: Player;
  private playerState!: PlayerState;
  private physicsSys!: PhysicsSystem;
  private miningSys!: MiningSystem;
  private drops!: DropItemManager;
  private interactables!: InteractableManager;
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
    q: Phaser.Input.Keyboard.Key;
    f: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
    i: Phaser.Input.Keyboard.Key;
    tab: Phaser.Input.Keyboard.Key;
    esc: Phaser.Input.Keyboard.Key;
    m: Phaser.Input.Keyboard.Key;
    enter: Phaser.Input.Keyboard.Key;
    f3: Phaser.Input.Keyboard.Key;
    num1: Phaser.Input.Keyboard.Key;
    num2: Phaser.Input.Keyboard.Key;
    num3: Phaser.Input.Keyboard.Key;
    num4: Phaser.Input.Keyboard.Key;
    num5: Phaser.Input.Keyboard.Key;
  };

  private paused = false;
  private inventoryOpen = false;
  private perkModalOpen = false;
  private gambleModalOpen = false;
  private activeAltar: GambleAltar | null = null;
  private nearestAltar: GambleAltar | null = null;
  private triggeredPerkDepths: Set<number> = new Set();
  private armedGasPockets: ArmedGasPocket[] = [];
  private armedGasSet: Set<number> = new Set();
  private altarVisuals: AltarVisual[] = [];
  private hitstopTimer = 0;
  private inChainMine = false;
  private ended = false;
  private dying = false;
  private impacting = false;
  private pendingActions: Set<string> = new Set();
  private keydownCleanups: (() => void)[] = [];
  private currentLayerId = 'living';
  private lightTimer = 0;
  private tremorTimer = 2.0;
  private rockSpawnTimer = 6.0;
  private crustHeartTimer = 0;
  private heartbeatTimer = 0;
  private lastWarnSecond = -1;
  private fallingRocks: FallingRock[] = [];
  private nearestInteractable: InteractableObject | null = null;
  private runStats = {
    blocksMined: 0,
    oresCollected: 0,
    itemsFound: 0,
    ruinsFound: 0,
  };
  private blurHandler: (() => void) | null = null;
  private visHandler: (() => void) | null = null;
  private contextMenuHandler: ((e: MouseEvent) => void) | null = null;

  constructor() {
    super('GameScene');
  }

  create(data?: { seed?: number }): void {
    const seed = data?.seed ?? createRandomSeed();
    this.rng = new SeededRandom(seed);
    this.paused = false;
    this.inventoryOpen = false;
    this.perkModalOpen = false;
    this.gambleModalOpen = false;
    this.activeAltar = null;
    this.nearestAltar = null;
    this.triggeredPerkDepths.clear();
    this.armedGasPockets = [];
    this.armedGasSet.clear();
    this.altarVisuals = [];
    this.hitstopTimer = 0;
    this.inChainMine = false;
    this.ended = false;
    this.dying = false;
    this.impacting = false;
    this.pendingActions.clear();
    this.keydownCleanups = [];
    this.currentLayerId = 'living';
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
        this.playerState.selectedSlot = idx;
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
      onPickPerk: (id) => this.applyPerkSelection(id),
      onGambleBet: (opt) => this.resolveGambleBet(opt),
      onGambleClose: () => {
        this.gambleModalOpen = false;
        this.activeAltar = null;
      },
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
    this.resonance = new ResonanceSystem(this, this.world, this.audio);
    this.ruinPuzzle = new RuinPuzzleSystem(this, this.world.ruins, this.audio, this.particles);
    this.drops = new DropItemManager(this, this.world);
    this.interactables = new InteractableManager(this, this.world.ruins);
    this.altarVisuals = this.world.gambleAltars.map((altar) => {
      const x = altar.tx * TILE_SIZE + TILE_SIZE / 2;
      const y = altar.ty * TILE_SIZE + TILE_SIZE / 2;
      const sprite = this.add
        .image(x, y, altar.used ? 'altar_gamble_used' : 'altar_gamble')
        .setDepth(12);
      const glow = this.add
        .image(x, y - 6, 'glow_soft')
        .setTint(0xc084fc)
        .setScale(1.3)
        .setAlpha(altar.used ? 0 : 0.52)
        .setDepth(11)
        .setBlendMode(Phaser.BlendModes.ADD);
      const prompt = this.add
        .text(x, y - 34, '[E] 금지된 거래 제단', {
          fontFamily: PIXEL_FONT,
          fontSize: '10px',
          color: '#e879f9',
          backgroundColor: 'rgba(19,11,28,0.9)',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(62)
        .setVisible(false);
      return { altar, sprite, glow, prompt };
    });
    this.physicsSys = new PhysicsSystem(this.world);
    this.miningSys = new MiningSystem(this, this.world, this.terrain, this.audio, this.particles);

    // 플레이어 스폰
    this.playerState = createInitialPlayerState();
    const sp = this.world.getSpawnTile();
    this.player = new Player(
      this,
      sp.tx * TILE_SIZE + TILE_SIZE / 2,
      sp.ty * TILE_SIZE + TILE_SIZE / 2,
      this.playerState.pickaxeId,
      this.playerState.helmetId
    );

    // 카메라 설정 (1:1 정수 줌으로 타일 이음매 제거)
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH * TILE_SIZE, WORLD_HEIGHT * TILE_SIZE);
    this.cameras.main.startFollow(this.player.container, true, 0.14, 0.14);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.centerOn(this.player.x, this.player.y + 40);

    // 입력 등록
    this.setupInput();

    // 포커스 이탈/탭 비활성화 자동 일시정지 & 키 초기화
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
    window.addEventListener('blur', this.blurHandler);
    document.addEventListener('visibilitychange', this.visHandler);
    this.game.canvas.addEventListener('contextmenu', this.contextMenuHandler);

    // 개발자 디버그 패널 (DEV 전용)
    this.setupDebugPanel();

    // 모바일/터치 가상 게임패드
    this.mobileGamepad = new MobileGamepad(
      saveSystem.getSettings().touchControls,
      (action) => {
        this.audio.unlock();
        if (action === 'slotPrev') {
          this.playerState.selectedSlot = (this.playerState.selectedSlot + 4) % 5;
          this.audio.playUiClick();
          return;
        }
        if (action === 'slotNext') {
          this.playerState.selectedSlot = (this.playerState.selectedSlot + 1) % 5;
          this.audio.playUiClick();
          return;
        }
        this.pendingActions.add(action);
      },
      () => {
        // 모바일 패드 활성/비활성 전환 시 Phaser 캔버스 비율 즉시 재계산
        requestAnimationFrame(() => {
          this.scale.refresh();
        });
      }
    );
    this.mobileGamepad.setGameplayVisible(true);

    // 시작 안내 알림
    this.time.delayedCall(250, () => {
      const touchHint = this.mobileGamepad?.isActive()
        ? '패드 이동 · ⛏ 채굴 꾹 누르기 · ▲ 점프'
        : '마우스 좌클릭: 채굴 · Q: 공명 탐지 · Space: 점프';
      eventBus.emit('toast:show', {
        text: '지하 1,000m까지 굴착하라!',
        subText: touchHint,
        color: '#ffd66b',
        duration: 4.0,
      });
    });

    // 종료 시 완벽한 메모리/리스너 정리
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
      q: kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
      f: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F),
      e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      i: kb.addKey(Phaser.Input.Keyboard.KeyCodes.I),
      tab: kb.addKey(Phaser.Input.Keyboard.KeyCodes.TAB),
      esc: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
      m: kb.addKey(Phaser.Input.Keyboard.KeyCodes.M),
      enter: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
      f3: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F3),
      num1: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
      num2: kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
      num3: kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
      num4: kb.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
      num5: kb.addKey(Phaser.Input.Keyboard.KeyCodes.FIVE),
    };

    kb.addCapture(Phaser.Input.Keyboard.KeyCodes.TAB);
    kb.addCapture(Phaser.Input.Keyboard.KeyCodes.SPACE);
    kb.addCapture(Phaser.Input.Keyboard.KeyCodes.F3);

    // 단발 키 입력을 이벤트 큐로 수집해 1프레임 짧은 입력도 100% 누락 방지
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
    bindAction('keydown-E', 'e');
    bindAction('keydown-Q', 'q');
    bindAction('keydown-SPACE', 'jump');
    bindAction('keydown-ONE', 'slot0');
    bindAction('keydown-TWO', 'slot1');
    bindAction('keydown-THREE', 'slot2');
    bindAction('keydown-FOUR', 'slot3');
    bindAction('keydown-FIVE', 'slot4');

    // 마우스 휠 퀵슬롯 변경
    this.input.on('wheel', (_p: unknown, _objs: unknown, _dx: number, dy: number) => {
      if (this.paused || this.inventoryOpen || this.ended) return;
      const dir = dy > 0 ? 1 : -1;
      this.playerState.selectedSlot = (this.playerState.selectedSlot + dir + 5) % 5;
    });

    // 우클릭 아이템 사용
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
      teleportRuin: () => this.teleportToRuin(),
      teleportAltar: () => this.teleportToAltar(),
      openPerkModal: () => this.openPerkSelection(Math.max(100, this.playerState.depth)),
      giveItem: (id, count) => {
        this.grantItem(id, count);
      },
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
      giveAllRelics: () => {
        (['sun_shard', 'moon_shard', 'star_shard', 'ancient_core'] as RelicId[]).forEach((r) =>
          this.collectRelic(r)
        );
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
    if (depth >= TARGET_DEPTH && this.world.facilityRuin) {
      const f = this.world.facilityRuin;
      this.player.x = (f.pedestalTx - 2) * TILE_SIZE + 16;
      this.player.y = f.pedestalTy * TILE_SIZE;
    } else if (depth === 0) {
      const sp = this.world.getSpawnTile();
      this.player.x = sp.tx * TILE_SIZE + 16;
      this.player.y = sp.ty * TILE_SIZE + 12;
    } else {
      const tx = Math.floor(WORLD_WIDTH / 2);
      const ty = 12 + depth;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          this.terrain.setTile(tx + dx, ty + dy, BlockId.AIR);
        }
      }
      this.player.x = tx * TILE_SIZE + 16;
      this.player.y = ty * TILE_SIZE + 16;
    }
    this.player.vx = 0;
    this.player.vy = 0;
  }

  private teleportToRuin(): void {
    const ruin = this.world.ruins.find(
      (r) => !r.isFacility && !r.isCoreVault && !r.pedestalCollected
    ) ?? this.world.ruins.find((r) => !r.isFacility);
    if (!ruin) return;
    this.player.x = (ruin.x + 1) * TILE_SIZE + 16;
    this.player.y = ruin.pedestalTy * TILE_SIZE;
    this.player.vx = 0;
    this.player.vy = 0;
    eventBus.emit('toast:show', {
      text: `[DEV] ${ruin.name} 이동`,
      subText: '바닥 문양 발판을 밟아 봉인을 해제하세요.',
      color: '#38bdf8',
      duration: 2.2,
    });
  }

  private teleportToAltar(): void {
    const altar =
      this.world.gambleAltars.find((a) => !a.used) ?? this.world.gambleAltars[0];
    if (!altar) return;
    this.player.x = (altar.tx - 1) * TILE_SIZE + 16;
    this.player.y = altar.ty * TILE_SIZE + 8;
    this.player.vx = 0;
    this.player.vy = 0;
    eventBus.emit('toast:show', {
      text: '[DEV] 금지된 거래 제단 이동',
      subText: '[E]를 눌러 도박을 시작하세요.',
      color: '#e879f9',
      duration: 2.2,
    });
  }

  private openPerkSelection(depth: number): void {
    if (this.perkModalOpen || this.gambleModalOpen || this.ended) return;
    const hasOverheatCore = this.playerState.equippedGear.includes('overheat_core');
    const choices = rollPerkChoices(this.rng, this.playerState.perks, 3, hasOverheatCore);
    if (choices.length === 0) return;
    this.perkModalOpen = true;
    this.audio.stopAmbience();
    this.input.keyboard?.resetKeys();
    this.uiScene.openPerkModal(depth, choices);
  }

  private applyPerkSelection(id: PerkId): void {
    this.perkModalOpen = false;
    if (!this.playerState.perks.includes(id)) {
      this.playerState.perks.push(id);
      if (id === 'blood_pact') {
        this.playerState.maxHp = Math.max(30, this.playerState.maxHp - 25);
        this.playerState.hp = Math.min(this.playerState.hp, Math.max(15, this.playerState.maxHp));
      }
      recalculatePlayerStats(this.playerState);
      const def = PERK_DEFS[id];
      this.audio.playPerkSelect();
      this.player.triggerCelebrate();
      this.particles.emitSparkles(
        this.player.x,
        this.player.y - 6,
        Phaser.Display.Color.HexStringToColor(def.color).color,
        22
      );
      eventBus.emit('toast:show', {
        text: `특전 획득 · ${def.name}`,
        subText: def.description,
        color: def.color,
        duration: 3.4,
      });
    }
  }

  private openGambleModal(altar: GambleAltar): void {
    if (altar.used || this.gambleModalOpen || this.perkModalOpen || this.ended) return;
    this.activeAltar = altar;
    this.gambleModalOpen = true;
    this.audio.stopAmbience();
    this.input.keyboard?.resetKeys();
    this.uiScene.openGambleModal(this.playerState, this.timerSys.remaining);
  }

  private markAltarUsed(altar: GambleAltar): void {
    altar.used = true;
    this.world.hiddenItems.delete(this.world.toIndex(altar.tx, altar.ty));
    const vis = this.altarVisuals.find((v) => v.altar.id === altar.id);
    if (vis) {
      vis.sprite.setTexture('altar_gamble_used');
      vis.glow.setAlpha(0);
      vis.prompt.setVisible(false);
    }
  }

  private resolveGambleBet(option: GambleOptionId): void {
    this.gambleModalOpen = false;
    const altar = this.activeAltar;
    this.activeAltar = null;
    if (!altar || altar.used) return;

    const lucky = this.playerState.perks.includes('lucky_gambler');
    if (option === 'blood') {
      if (this.playerState.hp <= 30) return;
      this.playerState.hp = Math.max(1, this.playerState.hp - 30);
      const win = this.rng.chance(lucky ? 0.9 : 0.7);
      this.markAltarUsed(altar);
      if (win) {
        this.audio.playGambleWin();
        this.player.triggerCelebrate();
        const pickIdx = PICKAXE_ORDER.indexOf(this.playerState.pickaxeId);
        const hatIdx = HELMET_ORDER.indexOf(this.playerState.helmetId);
        if (pickIdx <= hatIdx && pickIdx < PICKAXE_ORDER.length - 1) {
          this.grantItem(PICKAXE_ORDER[pickIdx + 1], 1);
        } else if (hatIdx < HELMET_ORDER.length - 1) {
          this.grantItem(HELMET_ORDER[hatIdx + 1], 1);
        } else {
          this.grantItem('ancient_clock', 1);
        }
        eventBus.emit('toast:show', {
          text: '혈액 제물 대성공!',
          subText: '상위 장비가 제단에서 솟아올랐습니다.',
          color: '#ffd66b',
          duration: 3.0,
        });
      } else {
        this.audio.playGambleFail();
        this.grantItem('medkit', 1);
        this.playerState.gold += 30;
        eventBus.emit('toast:show', {
          text: '거래 실패... 위로금 획득',
          subText: '구급상자 +1 · 30G 반환',
          color: '#ff8da3',
          duration: 2.8,
        });
      }
      return;
    }

    if (option === 'time') {
      if (this.timerSys.remaining <= 30) return;
      this.timerSys.setRemaining(this.timerSys.remaining - 25);
      const win = this.rng.chance(lucky ? 0.85 : 0.65);
      this.markAltarUsed(altar);
      if (win) {
        this.audio.playGambleWin();
        this.player.triggerCelebrate();
        this.grantItem('large_dynamite', 3);
        this.grantItem(this.rng.chance(0.5) ? 'golden_mole' : 'time_freeze', 1);
        this.playerState.gold += 150;
        eventBus.emit('toast:show', {
          text: '시간 베팅 잭팟!!',
          subText: '대형 다이너마이트 x3 · 전설/신화 아이템 · +150G',
          color: '#38bdf8',
          duration: 3.2,
        });
      } else {
        this.audio.playGambleFail();
        this.timerSys.addTime(10);
        eventBus.emit('toast:show', {
          text: '시간이 모래처럼 흘렀다...',
          subText: '순손실 -15초',
          color: '#ff8da3',
          duration: 2.8,
        });
      }
      return;
    }

    // 운명의 룰렛 (-50G)
    if (this.playerState.gold < 50) return;
    this.playerState.gold -= 50;
    this.markAltarUsed(altar);
    const roll = this.rng.next();
    if (roll < 0.25) {
      this.audio.playGambleWin();
      this.player.triggerCelebrate();
      this.grantItem('ancient_clock', 1);
      this.grantItem('large_dynamite', 2);
      eventBus.emit('toast:show', {
        text: '룰렛 잭팟! 시간의 축복!',
        subText: '고대의 시계 +1 · 대형 다이너마이트 +2',
        color: '#ffd66b',
        duration: 3.0,
      });
    } else if (roll < 0.5) {
      this.audio.playGambleWin();
      this.player.triggerCelebrate();
      const hatIdx = HELMET_ORDER.indexOf(this.playerState.helmetId);
      if (hatIdx < HELMET_ORDER.length - 1) {
        this.grantItem(HELMET_ORDER[hatIdx + 1], 1);
      } else {
        this.grantItem('diamond_gem', 3);
      }
    } else if (roll < 0.75) {
      this.audio.playPickup(true);
      this.grantItem('energy_drink', 2);
      this.playerState.gold += 35;
      eventBus.emit('toast:show', {
        text: '룰렛 당첨: 각성 세트!',
        subText: '에너지 드링크 x2 · +35G',
        color: '#4ade80',
        duration: 2.6,
      });
    } else {
      this.audio.playGambleFail();
      this.playerState.hp = Math.max(1, this.playerState.hp - 10);
      this.player.hurtTimer = 0.25;
      eventBus.emit('toast:show', {
        text: '룰렛 꽝! 제단의 저주!',
        subText: '체력 -10 피해',
        color: '#ff456a',
        duration: 2.6,
      });
    }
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
    this.cleanup();
    this.scene.stop('UIScene');
    this.scene.stop('CutsceneScene');
    this.scene.restart({ seed: createRandomSeed() });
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
    if (this.visHandler) document.removeEventListener('visibilitychange', this.visHandler);
    if (this.contextMenuHandler) {
      this.game.canvas.removeEventListener('contextmenu', this.contextMenuHandler);
    }
    this.debugPanel?.destroy();
    this.debugPanel = null;
    this.mobileGamepad?.destroy();
    this.mobileGamepad = null;
    this.bg?.destroy();
    this.terrain?.destroy();
    this.particles?.destroy();
    this.lightRenderer?.destroy();
    this.itemGlow?.destroy();
    this.resonance?.destroy();
    this.ruinPuzzle?.destroy();
    this.drops?.destroy();
    this.interactables?.destroy();
    for (const v of this.altarVisuals) {
      v.sprite.destroy();
      v.glow.destroy();
      v.prompt.destroy();
    }
    this.altarVisuals = [];
    for (const gp of this.armedGasPockets) {
      gp.gfx.destroy();
    }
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

  /** 블록 파괴 콜백: 드롭, 매장 아이템, 보물상자, 콤보/피버, 특전, 가스 주머니 연쇄 처리 */
  private onBlockBroken(res: MinedTileResult): void {
    const def = BLOCK_DEFS[res.blockId];
    this.runStats.blocksMined += 1;
    const midas = this.playerState.perks.includes('midas_touch');
    const goldGain = Math.round(def.goldValue * (midas ? 1.8 : 1.0));
    this.playerState.gold += goldGain;

    // 연속 굴착 콤보 & 피버 갱신 (과열 코어 획득 후에만 해금 — 초반 암울한 분위기 유지)
    if (this.playerState.equippedGear.includes('overheat_core')) {
      this.playerState.comboCount += 1;
      this.playerState.comboTimer = 2.2;
      const feverThreshold = this.playerState.perks.includes('combo_frenzy') ? 7 : 10;
      if (!this.playerState.feverActive && this.playerState.comboCount >= feverThreshold) {
        this.playerState.feverActive = true;
        this.audio.playPerkSelect();
        eventBus.emit('toast:show', {
          text: '★ DIG FEVER 발동! ★',
          subText: '채굴 속도 대폭 상승! 멈추지 말고 파 내려가라!',
          color: '#ffd66b',
          duration: 2.2,
        });
      }
    } else {
      this.playerState.comboCount = 0;
      this.playerState.comboTimer = 0;
      this.playerState.feverActive = false;
    }

    // 폭약 수확자 특전: 18개마다 다이너마이트 +1
    if (
      this.playerState.perks.includes('blast_harvester') &&
      this.runStats.blocksMined % 18 === 0
    ) {
      addConsumableToSlots(this.playerState, 'dynamite', 1);
      eventBus.emit('toast:show', {
        text: '폭약 수확: 다이너마이트 +1',
        color: '#f97316',
        duration: 1.6,
      });
    }

    // 미다스의 손 보너스 골드 팝
    if (midas && this.rng.chance(0.08)) {
      this.playerState.gold += 15;
      this.particles.emitSparkles(
        res.tx * TILE_SIZE + 16,
        res.ty * TILE_SIZE + 16,
        0xfacc15,
        6
      );
    }

    // 시간 약탈자 특전
    if (this.playerState.perks.includes('chrono_siphon')) {
      if (res.blockId === BlockId.CHEST) {
        this.timerSys.addTime(5);
        eventBus.emit('toast:show', { text: '시간 약탈 +5초!', color: '#60a5fa', duration: 1.5 });
      } else if (res.blockId === BlockId.DIAMOND) {
        this.timerSys.addTime(2);
      }
    }

    // 단단한 광석 파괴 시 미세 히트스탑으로 손맛 강화
    if (def.durability >= 4 && !this.inChainMine) {
      this.hitstopTimer = 0.028;
    }

    // 불안정 가스 암석 파괴 시 지연 연쇄 폭발 점화!
    if (res.blockId === BlockId.GAS_POCKET) {
      this.armGasPocket(res.tx, res.ty, 0.85);
    }

    // 연쇄 균열 특전 (22% 확률로 인접 블록 1개 추가 분쇄)
    if (!this.inChainMine && this.playerState.perks.includes('chain_miner') && this.rng.chance(0.22)) {
      this.inChainMine = true;
      const dirs = [
        [0, 1],
        [1, 0],
        [-1, 0],
      ];
      for (const [dx, dy] of dirs) {
        if (this.miningSys.breakTile(res.tx + dx, res.ty + dy, (r) => this.onBlockBroken(r), this.playerState.comboCount)) {
          break;
        }
      }
      this.inChainMine = false;
    }

    const wx = res.tx * TILE_SIZE + TILE_SIZE / 2;
    const wy = res.ty * TILE_SIZE + TILE_SIZE / 2;

    // 숨겨진 매장 아이템 또는 상자 확인
    const idx = this.world.toIndex(res.tx, res.ty);
    const hidden = this.world.hiddenItems.get(idx);
    if (hidden) {
      this.world.hiddenItems.delete(idx);
      this.drops.spawn(wx, wy, hidden.itemId, hidden.amount);
      if (hidden.sourceBlock === 'chest') {
        const luck = this.playerState.equippedGear.includes('lucky_coin') ? 0.35 : 0;
        const extra = rollLootItem(this.rng, tileYToDepth(res.ty), luck);
        this.drops.spawn(wx + 8, wy - 4, extra, 1);
        this.particles.emitSparkles(wx, wy, 0xffd66b, 16);
      }
      return;
    }

    // 일반 드롭 테이블
    for (const d of def.dropTable) {
      if (this.rng.chance(d.chance)) {
        const qty = this.rng.int(d.min, d.max);
        this.drops.spawn(wx, wy, d.itemId, qty);
      }
    }
  }

  /** 아이템 획득/장착/중복 골드 전환 */
  private grantItem(itemId: ItemId, count = 1): void {
    const def = ITEM_DEFS[itemId];
    if (!def) return;
    const isNewDiscovery = saveSystem.discoverItem(itemId);
    const isRare = def.rarity !== 'common' && def.rarity !== 'uncommon';

    if (def.category === 'ore') {
      this.playerState.inventory[itemId] = (this.playerState.inventory[itemId] ?? 0) + count;
      this.playerState.gold += def.goldValue * count;
      this.runStats.oresCollected += count;
      this.audio.playPickup(isRare);
      if (isRare || count >= 1) {
        eventBus.emit('toast:show', {
          text: `+ ${def.name} ${count}`,
          color: RARITY_COLORS[def.rarity],
          duration: 1.8,
        });
      }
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
        duration: 2.4,
      });
      return;
    }

    if (def.category === 'relic') {
      this.collectRelic(itemId as RelicId);
      return;
    }

    // 채굴 장비 업그레이드 비교
    if (def.category === 'pickaxe') {
      const curIdx = PICKAXE_ORDER.indexOf(this.playerState.pickaxeId);
      const newIdx = PICKAXE_ORDER.indexOf(itemId);
      if (newIdx > curIdx) {
        this.playerState.pickaxeId = itemId;
        this.player.setPickaxe(itemId);
        recalculatePlayerStats(this.playerState);
        this.audio.playEquip();
        this.particles.emitSparkles(this.player.x, this.player.y, 0xffd66b, 14);
        eventBus.emit('toast:show', {
          text: `${def.name} 장착!`,
          subText: `${RARITY_NAMES[def.rarity]} · ${def.description}`,
          color: RARITY_COLORS[def.rarity],
          duration: 3.4,
        });
      } else {
        this.playerState.gold += def.goldValue;
        this.audio.playPickup(false);
        eventBus.emit('toast:show', {
          text: `${def.name} → ${def.goldValue}G 환전`,
          color: '#cbd5e1',
          duration: 2.2,
        });
      }
      return;
    }

    // 광부 모자 업그레이드 비교 (외형 + 시야 트윈 즉시 확장!)
    if (def.category === 'helmet') {
      const curIdx = HELMET_ORDER.indexOf(this.playerState.helmetId);
      const newIdx = HELMET_ORDER.indexOf(itemId);
      if (newIdx > curIdx) {
        const oldVis = Math.round(this.playerState.targetVisionRadius);
        this.playerState.helmetId = itemId;
        this.player.setHelmet(itemId);
        recalculatePlayerStats(this.playerState);
        const diff = Math.round(this.playerState.targetVisionRadius - oldVis);
        this.audio.playEquip();
        this.player.triggerCelebrate();
        this.particles.emitSparkles(this.player.x, this.player.y - 8, 0x38bdf8, 18);
        eventBus.emit('toast:show', {
          text: `${def.name} 획득!`,
          subText: `시야 범위 +${diff} · ${def.description}`,
          color: RARITY_COLORS[def.rarity],
          duration: 3.8,
        });
      } else {
        this.playerState.gold += def.goldValue;
        this.audio.playPickup(false);
        eventBus.emit('toast:show', {
          text: `${def.name} → ${def.goldValue}G 환전`,
          color: '#cbd5e1',
          duration: 2.2,
        });
      }
      return;
    }

    // 이동/탐험/특수 패시브 장비
    if (!this.playerState.equippedGear.includes(itemId)) {
      this.playerState.equippedGear.push(itemId);
      recalculatePlayerStats(this.playerState);
      this.audio.playEquip();
      this.particles.emitSparkles(this.player.x, this.player.y, 0x4ade80, 14);
      eventBus.emit('toast:show', {
        text: `${def.name} 획득!${isNewDiscovery ? ' [NEW]' : ''}`,
        subText: def.description,
        color: RARITY_COLORS[def.rarity],
        duration: 3.2,
      });
    } else {
      this.playerState.gold += def.goldValue;
      this.audio.playPickup(false);
      eventBus.emit('toast:show', {
        text: `중복 ${def.name} → ${def.goldValue}G 환전`,
        color: '#cbd5e1',
        duration: 2.0,
      });
    }
  }

  private collectRelic(relicId: RelicId): void {
    if (this.playerState.relics.includes(relicId)) return;
    this.playerState.relics.push(relicId);
    saveSystem.discoverItem(relicId);
    recalculatePlayerStats(this.playerState);

    const def = RELIC_DEFS[relicId];
    this.audio.playRuinFound();
    this.player.triggerCelebrate();
    this.particles.emitSparkles(this.player.x, this.player.y, def.color, 26);
    eventBus.emit('relic:collected', {
      id: relicId,
      name: def.name,
      memoryTitle: def.memoryTitle,
      memoryLines: def.memoryLines,
    });
  }

  /** 퀵슬롯 아이템 사용 (PC 우클릭 / 모바일 사용 버튼 공용) */
  private useSelectedItem(target: { worldX: number; worldY: number }): void {
    const used = consumeQuickSlot(this.playerState, this.playerState.selectedSlot);
    if (!used) return;

    const ptx = Math.floor(target.worldX / TILE_SIZE);
    const pty = Math.floor(target.worldY / TILE_SIZE);

    switch (used) {
      case 'medkit':
        this.playerState.hp = Math.min(this.playerState.maxHp, this.playerState.hp + 30);
        this.audio.playPickup(true);
        this.particles.emitSparkles(this.player.x, this.player.y, 0x4ade80, 12);
        eventBus.emit('toast:show', { text: '체력 +30 회복!', color: '#4ade80', duration: 1.8 });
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
        this.audio.playResonance();
        eventBus.emit('toast:show', { text: '주변 암석이 자동 붕괴합니다!', color: '#ff456a', duration: 2.2 });
        break;

      case 'dynamite':
        this.explodeAt(ptx, pty, 1);
        break;

      case 'large_dynamite':
        this.explodeAt(ptx, pty, 2);
        break;

      case 'torch': {
        const tx = Math.floor(this.player.x / TILE_SIZE);
        const ty = Math.floor(this.player.y / TILE_SIZE);
        if (!this.world.isSolid(tx, ty)) {
          this.world.placedTorches.add(this.world.toIndex(tx, ty));
          this.terrain.addTorchSprite(tx, ty);
          this.audio.playUiClick();
        } else {
          addConsumableToSlots(this.playerState, 'torch', 1);
        }
        break;
      }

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
        eventBus.emit('toast:show', {
          text: '제한 시간 +30초!',
          subText: '이미 재생된 컷신은 반복되지 않습니다.',
          color: '#ffd66b',
          duration: 2.6,
        });
        break;

      case 'time_freeze':
        this.timerSys.freeze(15);
        this.addBuff('time_freeze', '시간 정지', 15, '#38bdf8');
        this.audio.playRuinFound();
        eventBus.emit('toast:show', {
          text: '15초간 미사일과 시간이 정지합니다!',
          color: '#38bdf8',
          duration: 2.8,
        });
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
    const idx = this.world.toIndex(tx, ty);
    if (this.armedGasSet.has(idx)) return;
    this.armedGasSet.add(idx);
    const gfx = this.add.graphics().setDepth(57).setBlendMode(Phaser.BlendModes.ADD);
    this.audio.playFuseTick();
    this.armedGasPockets.push({ tx, ty, timer: delay, tickTimer: 0.16, gfx });
  }

  private explodeAt(cx: number, cy: number, radius: number, fromGas = false): void {
    const demo = this.playerState.perks.includes('demolition_expert');
    const effRadius = !fromGas && demo ? radius + 1 : radius;
    const safeX = Math.max(1, Math.min(WORLD_WIDTH - 2, cx));
    const safeY = Math.max(1, Math.min(WORLD_HEIGHT - 2, cy));
    this.audio.playExplosion(effRadius >= 2);
    this.particles.emitExplosion(safeX * TILE_SIZE + 16, safeY * TILE_SIZE + 16, effRadius);
    if (!saveSystem.getSettings().reduceShake) {
      this.cameras.main.shake(effRadius >= 2 ? 280 : 150, effRadius >= 2 ? 0.011 : 0.006);
    }

    for (let dy = -effRadius; dy <= effRadius; dy++) {
      for (let dx = -effRadius; dx <= effRadius; dx++) {
        const tx = safeX + dx;
        const ty = safeY + dy;
        if (!this.world.inBounds(tx, ty)) continue;
        if (this.world.getTile(tx, ty) === BlockId.GAS_POCKET) {
          // 연쇄 폭발 점화!
          this.terrain.setTile(tx, ty, BlockId.AIR);
          this.armGasPocket(tx, ty, 0.22);
          continue;
        }
        this.miningSys.breakTile(tx, ty, (r) => this.onBlockBroken(r), this.playerState.comboCount);
      }
    }

    // 가스 폭발 시 플레이어 근접 피해 (폭파 전문가로 60% 경감)
    if (fromGas) {
      const distTiles = Math.hypot(
        this.player.x / TILE_SIZE - (safeX + 0.5),
        this.player.y / TILE_SIZE - (safeY + 0.5)
      );
      if (distTiles <= effRadius + 0.8) {
        const raw = demo ? 10 : 24;
        const dmg = this.damageSys.applyDamage(this.playerState, raw, 'trap');
        if (dmg.applied > 0) {
          this.playerState.comboCount = 0;
          this.playerState.feverActive = false;
          this.audio.playHurt();
          this.player.hurtTimer = 0.28;
          if (dmg.died) this.triggerDeath();
        }
      }
    }
  }

  private handleInteract(): void {
    // 금지된 거래 제단 우선 체크
    if (this.nearestAltar && !this.nearestAltar.used) {
      this.openGambleModal(this.nearestAltar);
      return;
    }

    // 근처 미활성 유적 스위치 체크
    if (this.ruinPuzzle.tryActivateNearbySwitch(this.player.x, this.player.y)) {
      return;
    }

    const obj = this.nearestInteractable;
    if (!obj) return;
    const ruin = obj.ruin;
    if (ruin.isFacility) {
      const hasAllCore = CORE_RELIC_IDS.every((id) => this.playerState.relics.includes(id));
      const hasCore = this.playerState.relics.includes('ancient_core');
      if (hasAllCore && hasCore) {
        this.finishRun('earth_escape');
      } else if (hasAllCore) {
        this.finishRun('new_civilization');
      } else {
        this.finishRun('survivor');
      }
      return;
    }

    if (!ruin.pedestalCollected && ruin.relicId) {
      if (ruin.unlocked === false) {
        this.audio.playTrapSnap();
        eventBus.emit('toast:show', {
          text: '봉인된 유물입니다!',
          subText: '먼저 유적 내부의 바닥 문양 발판을 모두 밟으세요.',
          color: '#ff8c32',
          duration: 2.6,
        });
        return;
      }
      ruin.pedestalCollected = true;
      this.world.hiddenItems.delete(this.world.toIndex(ruin.pedestalTx, ruin.pedestalTy));
      this.collectRelic(ruin.relicId);
    }
  }

  private triggerDeath(): void {
    if (this.dying || this.ended) return;
    this.dying = true;
    this.audio.stopAmbience();
    this.audio.playHurt();
    this.player.setDead();
    if (!saveSystem.getSettings().reduceShake) {
      this.cameras.main.shake(220, 0.008);
    }
    this.time.delayedCall(480, () => {
      this.finishRun('tombstone');
    });
  }

  private finishRun(endingId: EndingId): void {
    if (this.ended) return;
    this.ended = true;

    const stats: RunStats = {
      endingId,
      maxDepth: this.playerState.maxDepth,
      playTime: this.timerSys.elapsed,
      remainingTime: this.timerSys.remaining,
      blocksMined: this.runStats.blocksMined,
      oresCollected: this.runStats.oresCollected,
      itemsFound: this.runStats.itemsFound,
      ruinsFound: this.runStats.ruinsFound,
      relicsCollected: [...this.playerState.relics],
      goldEarned: this.playerState.gold,
      isNewBestDepth: false,
      isNewBestTime: false,
      seed: this.world.seed,
    };

    const records = saveSystem.recordRunEnd(stats);
    stats.isNewBestDepth = records.isNewBestDepth;
    stats.isNewBestTime = records.isNewBestTime;

    this.cleanup();
    this.scene.stop('UIScene');
    this.scene.stop('CutsceneScene');
    this.scene.start('EndingScene', { stats });
  }

  private resolveTimeExpiredEnding(): EndingId {
    const reached = this.playerState.depth >= TARGET_DEPTH - 10;
    if (!reached) return 'too_late';
    const hasAllCore = CORE_RELIC_IDS.every((id) => this.playerState.relics.includes(id));
    if (hasAllCore && this.playerState.relics.includes('ancient_core')) return 'earth_escape';
    if (hasAllCore) return 'new_civilization';
    return 'survivor';
  }

  private spawnFallingRock(): void {
    const ptx = Math.floor(this.player.x / TILE_SIZE);
    const pty = Math.floor(this.player.y / TILE_SIZE);
    const tx = Math.max(2, Math.min(WORLD_WIDTH - 3, ptx + this.rng.int(-4, 4)));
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
      sprite,
      warnLine,
    });
  }

  /** 모바일 패드 방향 기반 스마트 채굴/사용 타겟 좌표 계산 */
  private getSmartPadAimTarget(): { worldX: number; worldY: number } {
    const pad = this.mobileGamepad?.state;
    const dx = ((pad?.right || this.keys.d.isDown || this.keys.right.isDown) ? 1 : 0) -
      ((pad?.left || this.keys.a.isDown || this.keys.left.isDown) ? 1 : 0);
    const dy = ((pad?.down || this.keys.s.isDown || this.keys.down.isDown) ? 1 : 0) -
      ((pad?.up || this.keys.w.isDown || this.keys.up.isDown) ? 1 : 0);

    const px = this.player.x;
    const py = this.player.y;

    if (dy > 0) {
      return { worldX: px + dx * 28, worldY: py + 32 };
    }
    if (dy < 0) {
      return { worldX: px + dx * 28, worldY: py - 34 };
    }
    if (dx !== 0) {
      const sideX = px + dx * 30;
      if (this.world.isSolid(Math.floor(sideX / TILE_SIZE), Math.floor((py + 2) / TILE_SIZE))) {
        return { worldX: sideX, worldY: py + 2 };
      }
      if (this.world.isSolid(Math.floor(sideX / TILE_SIZE), Math.floor((py + 32) / TILE_SIZE))) {
        return { worldX: sideX, worldY: py + 32 };
      }
      return { worldX: px, worldY: py + 32 };
    }
    // 방향키 중립: 발밑에 블록이 있으면 발밑, 아니면 바라보는 방향 앞
    if (this.world.isSolid(Math.floor(px / TILE_SIZE), Math.floor((py + 32) / TILE_SIZE))) {
      return { worldX: px, worldY: py + 32 };
    }
    return { worldX: px + this.player.facing * 30, worldY: py + 2 };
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

    // 글로벌 단축키 (이벤트 큐 기반 — 짧은 1프레임 입력 누락 방지)
    if (consume('f3')) {
      this.debugPanel?.toggle();
    }
    if (consume('m')) {
      const nextMuted = !saveSystem.getSettings().muted;
      saveSystem.updateSettings({ muted: nextMuted });
      this.audio.updateSettings(saveSystem.getSettings());
      if (nextMuted) this.audio.stopAmbience();
      eventBus.emit('settings:changed', undefined);
      eventBus.emit('toast:show', {
        text: `사운드 ${nextMuted ? 'OFF' : 'ON'}`,
        color: '#cbd5e1',
        duration: 1.2,
      });
    }
    if (consume('enter')) {
      eventBus.emit('cutscene:skip', undefined);
    }
    if (consume('esc')) {
      if (this.gambleModalOpen) {
        this.uiScene.closeGambleModal();
        this.gambleModalOpen = false;
        this.activeAltar = null;
      } else if (this.inventoryOpen) this.toggleInventory(false);
      else if (!this.perkModalOpen) this.togglePause();
    }
    if (consume('inv')) {
      if (!this.perkModalOpen && !this.gambleModalOpen) this.toggleInventory();
    }

    this.debugPanel?.update(dt);

    // 모달/일시정지/종료 상태에서는 모바일 패드를 숨겨 UI 가림 방지
    const uiBlocking =
      this.paused ||
      this.inventoryOpen ||
      this.perkModalOpen ||
      this.gambleModalOpen ||
      this.ended ||
      this.dying ||
      this.impacting;
    this.mobileGamepad?.setGameplayVisible(!uiBlocking);

    // 특전/도박 모달 열림 시 1/2/3 단축키를 모달에 우선 전달
    if (this.perkModalOpen) {
      if (consume('slot0')) this.uiScene.selectPerkIndex(0);
      if (consume('slot1')) this.uiScene.selectPerkIndex(1);
      if (consume('slot2')) this.uiScene.selectPerkIndex(2);
      return;
    }
    if (this.gambleModalOpen) {
      if (consume('slot0')) this.uiScene.selectGambleIndex(0);
      if (consume('slot1')) this.uiScene.selectGambleIndex(1);
      if (consume('slot2')) this.uiScene.selectGambleIndex(2);
      return;
    }

    if (this.paused || this.inventoryOpen || this.ended) return;

    // 짧은 히트스탑(묵직한 타격감)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // 사망 연출 / 00:00 충돌 컷신 진행 중에는 대기
    if (this.dying || this.impacting) {
      this.particles.update(dt);
      return;
    }

    // 1. 퀵슬롯 단축키 (1~5)
    if (consume('slot0')) this.playerState.selectedSlot = 0;
    if (consume('slot1')) this.playerState.selectedSlot = 1;
    if (consume('slot2')) this.playerState.selectedSlot = 2;
    if (consume('slot3')) this.playerState.selectedSlot = 3;
    if (consume('slot4')) this.playerState.selectedSlot = 4;

    // 2. 조명 ON/OFF (F), 상호작용 (E), 공명 (Q)
    if (consume('f')) {
      this.playerState.lightEnabled = !this.playerState.lightEnabled;
      this.audio.playUiClick();
    }
    if (consume('e')) {
      this.handleInteract();
    }
    if (consume('useItem')) {
      this.useSelectedItem(this.getSmartPadAimTarget());
    }
    if (consume('q')) {
      if (this.playerState.resonanceCooldown <= 0) {
        this.playerState.resonanceCooldown = this.playerState.resonanceCooldownMax;
        this.resonance.trigger(this.player.x, this.player.y, this.playerState.resonanceRadius);
        this.player.triggerResonancePose();
        // 파괴의 공명 특전: 반경 4블록 약한 암석 자동 분쇄
        if (this.playerState.perks.includes('sonic_shatter')) {
          const ptx = Math.floor(this.player.x / TILE_SIZE);
          const pty = Math.floor(this.player.y / TILE_SIZE);
          for (let dy = -4; dy <= 4; dy++) {
            for (let dx = -4; dx <= 4; dx++) {
              if (Math.hypot(dx, dy) > 4) continue;
              const b = this.world.getTile(ptx + dx, pty + dy);
              if (b !== BlockId.AIR && BLOCK_DEFS[b].durability <= 3) {
                this.miningSys.breakTile(ptx + dx, pty + dy, (r) => this.onBlockBroken(r), this.playerState.comboCount);
              }
            }
          }
        }
        if (!saveSystem.getSettings().reduceShake) {
          this.cameras.main.shake(120, 0.004);
        }
      }
    }

    // 콤보 타이머 감쇠
    if (this.playerState.comboTimer > 0) {
      this.playerState.comboTimer -= dt;
      if (this.playerState.comboTimer <= 0) {
        this.playerState.comboTimer = 0;
        this.playerState.comboCount = 0;
        this.playerState.feverActive = false;
      }
    }

    // 점화된 불안정 가스 주머니 업데이트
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

    // 3. 타이머 & 컷신 마일스톤 동기화
    const tRes = this.timerSys.update(dt);
    if (tRes.milestoneTriggered) {
      eventBus.emit('cutscene:trigger', { id: tRes.milestoneTriggered });
    }
    if (tRes.expired) {
      this.impacting = true;
      const endingId = this.resolveTimeExpiredEnding();
      this.cutsceneScene.playImpact(() => this.finishRun(endingId));
      return;
    }

    // 버프 & 쿨다운 & 시야 반경 부드러운 트윈
    this.playerState.resonanceCooldown = Math.max(0, this.playerState.resonanceCooldown - dt);
    this.playerState.visionRadius +=
      (this.playerState.targetVisionRadius - this.playerState.visionRadius) * Math.min(1, dt * 6);
    for (let i = this.playerState.buffs.length - 1; i >= 0; i--) {
      this.playerState.buffs[i].remaining -= dt;
      if (this.playerState.buffs[i].remaining <= 0) {
        this.playerState.buffs.splice(i, 1);
      }
    }

    // 지각의 심장 버프: 주변 약한 블록 자동 파괴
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

    // 4. 플레이어 물리 & 이동 (키보드 + 모바일 패드 병합)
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
    }

    this.damageSys.update(dt, this.playerState);
    if (moveRes.landedHard > 0) {
      const dmg = this.damageSys.applyDamage(this.playerState, moveRes.landedHard, 'fall');
      if (dmg.applied > 0) {
        this.audio.playHurt();
        this.player.hurtTimer = 0.22;
        if (!saveSystem.getSettings().reduceShake) this.cameras.main.shake(120, 0.006);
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

    // 유적 퍼즐(스위치/봉인) & 가시 함정 업데이트
    const puzzleRes = this.ruinPuzzle.update(dt, this.player.x, this.player.y, this.playerState);
    if (puzzleRes.trapDamage > 0) {
      const dmg = this.damageSys.applyDamage(this.playerState, puzzleRes.trapDamage, 'trap');
      if (dmg.applied > 0) {
        this.audio.playTrapSnap();
        this.player.hurtTimer = 0.24;
        if (!saveSystem.getSettings().reduceShake) this.cameras.main.shake(100, 0.005);
        if (dmg.died) {
          this.triggerDeath();
          return;
        }
      }
    }

    // 깊이 & 지층 변경 체크
    const depth = tileYToDepth(Math.floor(this.player.y / TILE_SIZE));
    this.playerState.depth = depth;
    if (depth > this.playerState.maxDepth) this.playerState.maxDepth = depth;
    // 지층 돌파 전략 특전 3지선다 (100/300/500/700m)
    for (const ms of PERK_MILESTONE_DEPTHS) {
      if (depth >= ms && !this.triggeredPerkDepths.has(ms)) {
        this.triggeredPerkDepths.add(ms);
        this.openPerkSelection(ms);
        break;
      }
    }
    const layer = getLayerByDepth(depth);
    if (layer.id !== this.currentLayerId) {
      this.currentLayerId = layer.id;
      eventBus.emit('layer:changed', { name: layer.name, subtitle: layer.subtitle, depth });
    }

    // 유적 발견 체크
    for (const r of this.world.ruins) {
      if (r.discovered) continue;
      const ptx = Math.floor(this.player.x / TILE_SIZE);
      const pty = Math.floor(this.player.y / TILE_SIZE);
      if (ptx >= r.x && ptx < r.x + r.width && pty >= r.y && pty < r.y + r.height) {
        r.discovered = true;
        this.runStats.ruinsFound += 1;
        saveSystem.discoverRuin(r.id);
        this.audio.playRuinFound();
        eventBus.emit('ruin:discovered', { name: r.name, subtitle: r.subtitle });
      }
    }

    // 5. 채굴 시스템 업데이트 (모바일 패드 채굴 버튼 우선 + 캔버스 직접 터치/클릭 지원)
    const pointer = this.input.activePointer;
    const padDigging = !!this.mobileGamepad?.state.dig;
    const pointerOnQuickSlot = pointer.y > GAME_HEIGHT - 68;
    let aimX = 0;
    let aimY = 0;
    let miningHeld = false;

    if (padDigging) {
      const smart = this.getSmartPadAimTarget();
      aimX = smart.worldX;
      aimY = smart.worldY;
      miningHeld = true;
    } else if (this.mobileGamepad?.isActive() && !pointer.isDown) {
      const smart = this.getSmartPadAimTarget();
      aimX = smart.worldX;
      aimY = smart.worldY;
      miningHeld = false;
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

    // 6. 플레이어 비주얼 & 드롭 아이템 & 상호작용
    this.player.updateVisual(dt, this.miningSys.aimAngle, mineRes.isMining);
    this.player.setInvulnFlash(this.playerState.invulnTimer > 0);
    this.drops.update(dt, this.player.x, this.player.y, (id, cnt) => this.grantItem(id, cnt));
    this.nearestInteractable = this.interactables.update(dt, this.player.x, this.player.y);

    // 금지된 거래 제단 비주얼 및 근접 감지
    this.nearestAltar = null;
    let bestAltarDist = 66;
    for (const v of this.altarVisuals) {
      if (v.altar.used) {
        v.prompt.setVisible(false);
        continue;
      }
      const ax = v.altar.tx * TILE_SIZE + TILE_SIZE / 2;
      const ay = v.altar.ty * TILE_SIZE + TILE_SIZE / 2;
      const d = Math.hypot(this.player.x - ax, this.player.y - ay);
      if (d < 420) {
        v.glow.setAlpha(0.45 + 0.25 * Math.sin(this.timerSys.elapsed * 4 + v.altar.tx));
      }
      const isNear = d < 66;
      v.prompt.setVisible(isNear);
      if (isNear && d < bestAltarDist) {
        bestAltarDist = d;
        this.nearestAltar = v.altar;
      }
    }

    this.mobileGamepad?.updateHudState({
      resonanceCd: this.playerState.resonanceCooldown,
      canInteract: !!(
        (this.nearestAltar && !this.nearestAltar.used) ||
        (this.nearestInteractable &&
          (this.nearestInteractable.ruin.isFacility ||
            !this.nearestInteractable.ruin.pedestalCollected))
      ),
      lightOn: this.playerState.lightEnabled,
    });

    // 7. 던져진 조명탄 업데이트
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

    // 8. 시간 경과 환경 변화 & 지층별 환경음 (지진/낙석/심장박동/카운트다운)
    const dangerRatio = Math.max(0, Math.min(1, 1 - this.timerSys.remaining / 420));
    this.audio.updateAmbience(dt, layer.id, dangerRatio);
    this.updateEscalation(dt, dangerRatio);

    // 9. 청크 / 배경 / 파티클 / 공명 / 아이템 감지 / 조명 렌더링
    const cam = this.cameras.main;
    this.chunkManager.update(cam.scrollX, cam.scrollY, GAME_WIDTH, GAME_HEIGHT);
    this.bg.update(dt, cam.scrollY, cam.scrollX, depth, dangerRatio);
    this.particles.update(dt);
    this.resonance.update(dt);
    this.itemGlow.update(dt, this.player.x, this.player.y, this.playerState.itemDetectRadius);

    this.lightTimer += dt * 1000;
    if (this.lightTimer >= BALANCE.lighting.updateIntervalMs) {
      this.lightTimer = 0;
      const grid = this.lighting.compute(
        dt,
        cam.scrollX,
        cam.scrollY,
        GAME_WIDTH,
        GAME_HEIGHT,
        this.player.x,
        this.player.y,
        this.miningSys.aimAngle,
        this.playerState,
        dangerRatio
      );
      this.lightRenderer.render(grid);
    }

    // 10. 독립 UIScene 동기화
    this.uiScene.sync(dt, {
      player: this.playerState,
      remaining: this.timerSys.remaining,
      progress: this.timerSys.getProgress(),
      frozen: this.timerSys.freezeTimer > 0,
      layerName: layer.name,
      nowSec: this.timerSys.elapsed,
      dangerRatio,
    });
  }

  private updateEscalation(dt: number, dangerRatio: number): void {
    const rem = this.timerSys.remaining;

    // 7분 이하 미세 지진 + 천장 흙먼지
    if (rem <= BALANCE.escalation.tremorLight) {
      this.tremorTimer -= dt;
      if (this.tremorTimer <= 0) {
        this.tremorTimer = rem <= BALANCE.escalation.critical ? 2.2 : rem <= BALANCE.escalation.tremorMedium ? 5.0 : 8.5;
        if (!saveSystem.getSettings().reduceShake) {
          this.cameras.main.shake(220, 0.002 + dangerRatio * 0.0035);
        }
        this.audio.playTremor();
        this.particles.emitCeilingDust(this.player.x + (Math.random() - 0.5) * 140, this.player.y - 120);
      }
    }

    // 심층 또는 마지막 2분 낙석 위험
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

    // 낙석 업데이트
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
      if (d < 20) {
        const dmg = this.damageSys.applyDamage(this.playerState, BALANCE.player.fallingRockDamage, 'rock');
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

    // 마지막 30초 심장박동 & 마지막 10초 경고음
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
