import { BALANCE } from '../data/balance';
import { HELMET_DEFS } from '../data/equipment';
import type { PlayerState } from '../types';

// 피해 계산 및 무적 프레임 관리 시스템

export class DamageSystem {
  private lavaTick = 0;

  update(dt: number, state: PlayerState): void {
    if (state.invulnTimer > 0) {
      state.invulnTimer = Math.max(0, state.invulnTimer - dt);
    }
    if (this.lavaTick > 0) {
      this.lavaTick = Math.max(0, this.lavaTick - dt);
    }
  }

  /** 일반 피해 적용 (무적/방어 적용) */
  applyDamage(
    state: PlayerState,
    rawDamage: number,
    source: 'fall' | 'rock' | 'lava' | 'trap'
  ): { applied: number; died: boolean } {
    if (rawDamage <= 0 || state.godMode) return { applied: 0, died: false };

    if (source === 'lava') {
      if (this.lavaTick > 0) return { applied: 0, died: false };
      this.lavaTick = BALANCE.player.lavaTickInterval;
    } else if (state.invulnTimer > 0) {
      return { applied: 0, died: false };
    }

    let dmg = rawDamage;
    if (source === 'rock') {
      const helmet = HELMET_DEFS[state.helmetId];
      if (helmet) dmg = Math.round(dmg * (1 - helmet.rockDamageReduction));
    } else if (source === 'lava') {
      if (state.equippedGear.includes('thermal_suit')) {
        dmg = Math.round(dmg * 0.35);
      }
    }

    // 단열 장갑 특전: 낙하/용암/함정 피해 40% 감소
    if (
      state.perks.includes('thermal_core') &&
      (source === 'fall' || source === 'lava' || source === 'trap')
    ) {
      dmg = Math.round(dmg * 0.6);
    }

    dmg = Math.max(1, dmg);
    state.hp = Math.max(0, state.hp - dmg);
    state.comboCount = 0;
    state.comboTimer = 0;
    state.feverActive = false;
    if (source !== 'lava') {
      state.invulnTimer = BALANCE.player.invulnDuration;
    }
    return { applied: dmg, died: state.hp <= 0 };
  }
}
