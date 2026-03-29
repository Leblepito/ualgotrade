/**
 * @file games/lib/scenes/RoosterArenaScene.ts
 * Phaser 3 scene for the Rooster Arena battle.
 *
 * Phaser 3.90 rules enforced:
 *  - import * as Phaser from "phaser"
 *  - slow-motion via this.time.timeScale
 *  - particles via this.add.particles(x, y, key, config)
 *  - runtime texture via load.image + load.start() + filecomplete event
 *  - camera shake/flash via this.cameras.main.*
 */
import * as Phaser from "phaser";
import { isMobile } from "@/lib/touch";
import type {
  Rooster,
  BattleState,
  BattleResult,
  MoveType,
  DifficultyType,
} from "@/lib/rooster/types";
import { MOVES, canUseMove } from "@/lib/rooster/moves";
import {
  initBattleState,
  executeTurn,
  calculateBattleResult,
} from "@/lib/rooster/battle";
import { chooseAIMove } from "@/lib/rooster/ai";
import { getEvolutionStage } from "@/lib/rooster/stats";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const W = 800;
const H = 480;

const C = {
  bg:        0x070b12,
  bgGrad:    0x0f172a,
  grid:      0xffffff,
  barBg:     0x1e293b,
  hpHigh:    0x00ff88,
  hpMid:     0xffd700,
  hpLow:     0xff3366,
  stamina:   0x6366f1,
  dmgGhost:  0xff3366,
  playerSide:   0x00f0ff,
  opponentSide: 0xff3366,
};

// Button layout constants — evaluated at scene create time via getBtnLayout()
function getBtnLayout() {
  const mobile = typeof window !== "undefined" && isMobile();
  return {
    BTN_W: mobile ? 100 : 118,
    BTN_H: mobile ? 52 : 58,
    BTN_GAP: mobile ? 6 : 8,
    BTN_Y: H - (mobile ? 30 : 36),
  };
}
// Defaults for module-level references (overridden in create)
let BTN_W = 118;
let BTN_H = 58;
let BTN_GAP = 8;
let BTN_Y = H - 36;

// ---------------------------------------------------------------------------
// Programmatic SFX — WebAudio only, singleton, never destroyed with scene
// ---------------------------------------------------------------------------

class ArenaAudio {
  private ctx: AudioContext | null = null;

  private getCtx(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") {
      this.ctx = new AudioContext();
    }
    if (this.ctx?.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private play(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    dur: number,
    vol = 0.1
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(0.001, freqEnd),
      ctx.currentTime + dur * 0.85
    );
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + dur);
  }

  hit(): void        { this.play("sine", 300, 600, 0.08, 0.08); }
  miss(): void       { this.play("triangle", 400, 200, 0.1, 0.06); }
  critical(): void   { this.play("square", 200, 800, 0.15, 0.1); }
  dodge(): void      { this.play("sine", 600, 900, 0.06, 0.07); }
  buttonClick(): void { this.play("sine", 1000, 1000, 0.03, 0.06); }

  combo(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    [440, 550, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      const t = ctx.currentTime + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  victory(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      const t = ctx.currentTime + i * 0.12;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.frequency.value = freq;
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  defeat(): void     { this.play("sawtooth", 400, 80, 0.5, 0.12); }
}

// Singleton — survives scene restarts
const sfx = new ArenaAudio();

// ---------------------------------------------------------------------------
// Helper types
// ---------------------------------------------------------------------------

interface BarObjects {
  bg: Phaser.GameObjects.Rectangle;
  fill: Phaser.GameObjects.Rectangle;
  ghost: Phaser.GameObjects.Rectangle;
}

interface ButtonState {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  cooldownText: Phaser.GameObjects.Text;
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

export default class RoosterArenaScene extends Phaser.Scene {
  constructor() {
    super({ key: "RoosterArenaScene" });
  }

  // --- set by configFactory BEFORE scene starts ---
  public playerRooster!: Rooster;
  public opponentRooster!: Rooster;
  public difficulty!: DifficultyType;
  public betAmount!: number;

  // --- callbacks ---
  public onBattleUpdate?: (state: BattleState) => void;
  public onBattleEnd?: (result: BattleResult) => void;

  // --- internal state ---
  private battleState!: BattleState;
  private animating = false;
  private turnNumber = 0;

  // --- visual objects ---
  private playerContainer!: Phaser.GameObjects.Container;
  private opponentContainer!: Phaser.GameObjects.Container;
  private playerBaseY = 0;
  private opponentBaseY = 0;

  private playerHpBar!: BarObjects;
  private opponentHpBar!: BarObjects;
  private playerStaminaBar!: BarObjects;
  private opponentStaminaBar!: BarObjects;

  private playerHpText!: Phaser.GameObjects.Text;
  private opponentHpText!: Phaser.GameObjects.Text;
  private playerNameText!: Phaser.GameObjects.Text;
  private opponentNameText!: Phaser.GameObjects.Text;

  private buttons: Map<MoveType, ButtonState> = new Map();
  private logLines: Phaser.GameObjects.Text[] = [];
  private logContainer!: Phaser.GameObjects.Container;

  // ---------------------------------------------------------------------------
  // create
  // ---------------------------------------------------------------------------

  create(): void {
    // Refresh mobile-aware button layout at scene start
    const layout = getBtnLayout();
    BTN_W = layout.BTN_W; BTN_H = layout.BTN_H;
    BTN_GAP = layout.BTN_GAP; BTN_Y = layout.BTN_Y;

    this.animating = false;
    this.buttons.clear();

    // 1. Generate particle white-square texture
    const ptxGfx = this.make.graphics({ x: 0, y: 0 });
    ptxGfx.fillStyle(0xffffff, 1);
    ptxGfx.fillRect(0, 0, 4, 4);
    ptxGfx.generateTexture("ptx_white", 4, 4);
    ptxGfx.destroy();

    // 2. Init battle state
    this.battleState = initBattleState(
      this.playerRooster,
      this.opponentRooster,
      this.difficulty,
      this.betAmount
    );

    // 3. Arena background
    this.buildBackground();

    // 4. Render roosters
    this.playerBaseY = H * 0.52;
    this.opponentBaseY = H * 0.52;

    const playerEvo = getEvolutionStage(this.playerRooster.level);
    const opponentEvo = getEvolutionStage(this.opponentRooster.level);

    this.playerContainer = this.renderRooster(
      W * 0.225, this.playerBaseY, this.playerRooster.style, false, playerEvo
    );
    this.opponentContainer = this.renderRooster(
      W * 0.775, this.opponentBaseY, this.opponentRooster.style, true, opponentEvo
    );

    // 5. HP / Stamina bars
    this.playerHpBar = this.buildBar(20, 22, 200, 14);
    this.playerStaminaBar = this.buildBar(20, 40, 200, 8);
    this.opponentHpBar = this.buildBar(W - 220, 22, 200, 14);
    this.opponentStaminaBar = this.buildBar(W - 220, 40, 200, 8);

    this.playerNameText = this.add.text(20, 6, this.playerRooster.name, {
      fontFamily: "monospace", fontSize: "11px", color: "#94a3b8",
    });
    this.opponentNameText = this.add.text(W - 20, 6, this.opponentRooster.name, {
      fontFamily: "monospace", fontSize: "11px", color: "#94a3b8",
    }).setOrigin(1, 0);

    this.playerHpText = this.add.text(225, 22, "", {
      fontFamily: "monospace", fontSize: "10px", color: "#e2e8f0",
    }).setOrigin(0, 0);
    this.opponentHpText = this.add.text(W - 225, 22, "", {
      fontFamily: "monospace", fontSize: "10px", color: "#e2e8f0",
    }).setOrigin(1, 0);

    // 6. Move buttons
    this.buildMoveButtons();

    // 7. Event log
    this.buildEventLog();

    // 8. Load thumbnail if available (player)
    this.tryLoadThumbnail(
      this.playerRooster.thumbnailUrl,
      "player_tex",
      this.playerContainer
    );
    this.tryLoadThumbnail(
      this.opponentRooster.thumbnailUrl,
      "opponent_tex",
      this.opponentContainer
    );

    // 9. "FIGHT!" intro overlay
    const fightText = this.add
      .text(W / 2, H / 2 - 20, "FIGHT!", {
        fontFamily: "sans-serif",
        fontSize: "64px",
        fontStyle: "bold",
        color: "#ff3366",
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setAlpha(1);

    this.tweens.add({
      targets: fightText,
      alpha: 0,
      scaleX: 1.6,
      scaleY: 1.6,
      duration: 900,
      ease: "Power2.easeIn",
      onComplete: () => fightText.destroy(),
    });

    // 10. Start idle animations after intro
    this.time.delayedCall(400, () => {
      this.startIdleAnim(this.playerContainer, this.playerBaseY);
      this.startIdleAnim(this.opponentContainer, this.opponentBaseY);
      this.refreshBars();
      this.refreshButtons();
    });

    // 11. Touch feedback: scale down on pointerdown, restore on pointerup
    // (Already handled per-button in buildMoveButtons)

    // 12. Resize — Phaser Scale manager fires "resize" event
    this.scale.on("resize", () => {
      this.refreshButtons();
    });
  }

  // ---------------------------------------------------------------------------
  // Background
  // ---------------------------------------------------------------------------

  private buildBackground(): void {
    // Dark gradient rectangles
    const grad = this.add.graphics();
    grad.fillGradientStyle(C.bg, C.bg, C.bgGrad, C.bgGrad, 1);
    grad.fillRect(0, 0, W, H);

    // Subtle arena floor glow
    const floor = this.add.graphics();
    floor.fillStyle(0xffffff, 0.015);
    floor.fillEllipse(W / 2, H * 0.72, W * 0.8, 60);

    // Horizontal chart-feel grid lines
    const grid = this.add.graphics();
    grid.lineStyle(1, C.grid, 0.03);
    for (let y = 80; y < H - 80; y += 40) {
      grid.beginPath();
      grid.moveTo(0, y);
      grid.lineTo(W, y);
      grid.strokePath();
    }

    // Centre divider line
    const divider = this.add.graphics();
    divider.lineStyle(1, 0xffffff, 0.06);
    divider.beginPath();
    divider.moveTo(W / 2, 60);
    divider.lineTo(W / 2, H - 80);
    divider.strokePath();

    // Arena shadow on floor
    const shadow = this.add.graphics();
    shadow.fillStyle(0x000000, 0.25);
    shadow.fillEllipse(W * 0.225, H * 0.65, 120, 18);
    shadow.fillEllipse(W * 0.775, H * 0.65, 120, 18);
  }

  // ---------------------------------------------------------------------------
  // Rooster rendering
  // ---------------------------------------------------------------------------

  private renderRooster(
    x: number,
    y: number,
    style: Rooster["style"],
    mirrored: boolean,
    evolutionStage: ReturnType<typeof getEvolutionStage>
  ): Phaser.GameObjects.Container {
    const body = parseInt(style.bodyColor.slice(1), 16);
    const comb = parseInt(style.combColor.slice(1), 16);
    const tail = parseInt(style.tailColor.slice(1), 16);
    const eye  = parseInt(style.eyeColor.slice(1), 16);

    const g = this.add.graphics();

    // Shadow
    g.fillStyle(0x000000, 0.2);
    g.fillEllipse(0, 38, 60, 14);

    // Body
    g.fillStyle(body, 1);
    g.fillEllipse(0, 0, 52, 42);

    // Tail feathers (3 lines)
    g.lineStyle(3, tail, 1);
    g.beginPath(); g.moveTo(-22, -8); g.lineTo(-44, -28); g.strokePath();
    g.beginPath(); g.moveTo(-22, 0);  g.lineTo(-48, -10); g.strokePath();
    g.beginPath(); g.moveTo(-22, 10); g.lineTo(-44, 24);  g.strokePath();

    // Comb
    g.fillStyle(comb, 1);
    g.fillTriangle(-4, -26, 4, -26, 0, -36);
    g.fillTriangle(4, -24, 10, -24, 7, -32);

    // Wattle
    g.fillStyle(0xcc2200, 1);
    g.fillEllipse(20, 6, 8, 12);

    // Beak
    g.fillStyle(0xffaa00, 1);
    g.fillTriangle(20, -8, 30, -4, 20, 0);

    // Eye
    g.fillStyle(eye, 1);
    g.fillCircle(16, -10, 5);
    g.fillStyle(0x000000, 1);
    g.fillCircle(17, -10, 2);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(18, -11, 1);

    // Legs
    g.lineStyle(3, 0xcc8800, 1);
    g.beginPath(); g.moveTo(-8, 22); g.lineTo(-8, 40); g.strokePath();
    g.beginPath(); g.moveTo(8, 22);  g.lineTo(8, 40);  g.strokePath();
    // Claws
    g.lineStyle(2, 0xcc8800, 1);
    [-8, 8].forEach((lx) => {
      g.beginPath(); g.moveTo(lx, 40); g.lineTo(lx - 6, 46); g.strokePath();
      g.beginPath(); g.moveTo(lx, 40); g.lineTo(lx,     47); g.strokePath();
      g.beginPath(); g.moveTo(lx, 40); g.lineTo(lx + 6, 46); g.strokePath();
    });

    const container = this.add.container(x, y, [g]);
    container.setSize(80, 90);

    if (mirrored) container.setScale(-1, 1);

    // Evolution overlay
    if (evolutionStage === "evolved") {
      const aura = this.add.graphics();
      aura.lineStyle(3, body, 0.35);
      aura.strokeCircle(0, 0, 40);
      container.add(aura);

      this.tweens.add({
        targets: aura,
        alpha: 0.08,
        duration: 1200,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
      });
    } else if (evolutionStage === "legendary") {
      const patternColor =
        style.pattern === "flame"  ? 0xff6600 :
        style.pattern === "ice"    ? 0x44aaff :
        style.pattern === "shadow" ? 0x8b5cf6 :
                                     0xffd700;
      // Particle emitter — Phaser 3.60+ API
      this.add.particles(x, y, "ptx_white", {
        speed: { min: 8, max: 18 },
        scale: { start: 0.6, end: 0 },
        alpha: { start: 0.7, end: 0 },
        lifespan: 900,
        frequency: 80,
        maxParticles: 15,
        tint: patternColor,
        emitZone: {
          type: "random",
          source: new Phaser.Geom.Circle(0, 0, 35),
        } as Phaser.Types.GameObjects.Particles.ParticleEmitterRandomZoneConfig,
      });
    }

    return container;
  }

  // ---------------------------------------------------------------------------
  // HP / Stamina bars
  // ---------------------------------------------------------------------------

  private buildBar(x: number, y: number, w: number, h: number): BarObjects {
    const bg = this.add.rectangle(x + w / 2, y + h / 2, w, h, C.barBg).setOrigin(0.5);
    const fill = this.add.rectangle(x, y, w, h, C.hpHigh).setOrigin(0, 0);
    const ghost = this.add.rectangle(x, y, 0, h, C.dmgGhost).setOrigin(0, 0).setAlpha(0.3);
    return { bg, fill, ghost };
  }

  private updateBar(
    bar: BarObjects,
    val: number,
    max: number,
    isHp: boolean
  ): void {
    const ratio = Math.max(0, val / max);
    const x = bar.bg.x - bar.bg.width / 2;
    const w = bar.bg.width;

    // Tween fill width
    this.tweens.add({
      targets: bar.fill,
      displayWidth: w * ratio,
      duration: 400,
      ease: "Cubic.easeOut",
    });

    // Color
    if (isHp) {
      const color =
        ratio > 0.6 ? C.hpHigh :
        ratio > 0.3 ? C.hpMid  :
                      C.hpLow;
      bar.fill.setFillStyle(color);
    }

    bar.ghost.setPosition(x + w * ratio, bar.fill.y);
  }

  private refreshBars(): void {
    const { player, opponent } = this.battleState;
    const pr = this.playerRooster.stats;
    const or = this.opponentRooster.stats;

    this.updateBar(this.playerHpBar, player.currentHp, pr.maxHp, true);
    this.updateBar(this.playerStaminaBar, player.currentStamina, pr.maxStamina, false);
    this.playerStaminaBar.fill.setFillStyle(C.stamina);

    this.updateBar(this.opponentHpBar, opponent.currentHp, or.maxHp, true);
    this.updateBar(this.opponentStaminaBar, opponent.currentStamina, or.maxStamina, false);
    this.opponentStaminaBar.fill.setFillStyle(C.stamina);

    this.playerHpText.setText(`${player.currentHp}/${pr.maxHp}`);
    this.opponentHpText.setText(`${opponent.currentHp}/${or.maxHp}`);
  }

  // ---------------------------------------------------------------------------
  // Move buttons
  // ---------------------------------------------------------------------------

  private buildMoveButtons(): void {
    const moveTypes = Object.keys(MOVES) as MoveType[];
    const totalW = moveTypes.length * BTN_W + (moveTypes.length - 1) * BTN_GAP;
    const startX = (W - totalW) / 2;

    moveTypes.forEach((moveType, i) => {
      const move = MOVES[moveType];
      const cx = startX + i * (BTN_W + BTN_GAP) + BTN_W / 2;
      const cy = BTN_Y;

      const bg = this.add.graphics();
      this.drawButtonBg(bg, 0x1e293b, 0x334155, false);

      const iconText = this.add.text(0, -14, move.icon, {
        fontFamily: "sans-serif", fontSize: "18px",
      }).setOrigin(0.5);

      const labelText = this.add.text(0, 4, move.label, {
        fontFamily: "monospace", fontSize: "9px", color: "#e2e8f0",
      }).setOrigin(0.5);

      const tradingText = this.add.text(0, 16, move.tradingTerm, {
        fontFamily: "monospace", fontSize: "8px", color: "#64748b",
      }).setOrigin(0.5);

      const staminaText = this.add.text(BTN_W / 2 - 4, -BTN_H / 2 + 4, `${move.staminaCost}⚡`, {
        fontFamily: "monospace", fontSize: "8px", color: "#6366f1",
      }).setOrigin(1, 0);

      const cooldownText = this.add.text(0, 0, "", {
        fontFamily: "monospace", fontSize: "16px", fontStyle: "bold", color: "#ffffff",
        stroke: "#000000", strokeThickness: 3,
      }).setOrigin(0.5).setVisible(false);

      const btn = this.add.container(cx, cy, [bg, iconText, labelText, tradingText, staminaText, cooldownText]);
      btn.setSize(BTN_W, BTN_H);
      btn.setInteractive({ useHandCursor: true });

      btn.on("pointerover", () => {
        if (this.animating) return;
        sfx.buttonClick();
        this.tweens.add({ targets: btn, scaleX: 1.05, scaleY: 1.05, duration: 80, ease: "Power1" });
        // Ghost preview — show potential damage on HP bar
        this.showDamageGhost(moveType);
      });

      btn.on("pointerout", () => {
        this.tweens.add({ targets: btn, scaleX: 1, scaleY: 1, duration: 80, ease: "Power1" });
        this.clearDamageGhost();
      });

      btn.on("pointerdown", () => {
        this.tweens.add({ targets: btn, scaleX: 0.92, scaleY: 0.92, duration: 60, ease: "Power1", yoyo: true });
        this.handlePlayerMove(moveType);
      });

      this.buttons.set(moveType, { container: btn, bg, cooldownText });
    });
  }

  private drawButtonBg(
    g: Phaser.GameObjects.Graphics,
    fill: number,
    stroke: number,
    disabled: boolean
  ): void {
    g.clear();
    g.fillStyle(fill, disabled ? 0.4 : 0.9);
    g.fillRoundedRect(-BTN_W / 2, -BTN_H / 2, BTN_W, BTN_H, 8);
    g.lineStyle(1, stroke, disabled ? 0.2 : 0.6);
    g.strokeRoundedRect(-BTN_W / 2, -BTN_H / 2, BTN_W, BTN_H, 8);
  }

  private refreshButtons(): void {
    const { player } = this.battleState;

    this.buttons.forEach(({ container, bg, cooldownText }, moveType) => {
      const move = MOVES[moveType];
      const check = canUseMove(player, moveType);
      const cd = player.cooldowns[moveType] ?? 0;
      const noStamina = player.currentStamina < move.staminaCost;
      const disabled = this.animating || this.battleState.status !== "fighting";

      const isBlocked = cd > 0 || noStamina || disabled;

      container.setAlpha(isBlocked ? 0.45 : 1);

      if (cd > 0) {
        this.drawButtonBg(bg, 0x0f172a, 0x374151, true);
        cooldownText.setText(`${cd}t`).setVisible(true);
      } else if (noStamina) {
        this.drawButtonBg(bg, 0x1e0a0a, 0x991b1b, true);
        cooldownText.setVisible(false);
      } else {
        this.drawButtonBg(bg, 0x1e293b, 0x334155, false);
        cooldownText.setVisible(false);
      }

      // Shake button if selected but blocked
      void check; // used via the pointer handler
    });
  }

  private shakeButton(moveType: MoveType): void {
    const state = this.buttons.get(moveType);
    if (!state) return;
    const { container } = state;
    const origX = container.x;
    this.tweens.chain({
      tweens: [
        { targets: container, x: origX + 6, duration: 40, ease: "Linear" },
        { targets: container, x: origX - 6, duration: 40, ease: "Linear" },
        { targets: container, x: origX + 4, duration: 40, ease: "Linear" },
        { targets: container, x: origX - 4, duration: 40, ease: "Linear" },
        { targets: container, x: origX,     duration: 40, ease: "Linear" },
      ],
    });
  }

  private showDamageGhost(moveType: MoveType): void {
    const move = MOVES[moveType];
    if (move.damage === 0) return;
    const { player, opponent } = this.battleState;
    const atk = player.rooster.stats.attack;
    const def = opponent.rooster.stats.defense;
    const estimate = Math.max(1, Math.round(atk * move.damage - def * 0.3));
    const ratio = estimate / opponent.rooster.stats.maxHp;
    const currRatio = opponent.currentHp / opponent.rooster.stats.maxHp;
    const barX = this.opponentHpBar.bg.x - this.opponentHpBar.bg.width / 2;
    const barW = this.opponentHpBar.bg.width;
    const ghostW = Math.min(barW * ratio, barW * currRatio);
    this.opponentHpBar.ghost.setDisplaySize(ghostW, this.opponentHpBar.fill.height);
    this.opponentHpBar.ghost.setPosition(barX + barW * currRatio - ghostW, this.opponentHpBar.fill.y);
  }

  private clearDamageGhost(): void {
    this.opponentHpBar.ghost.setDisplaySize(0, this.opponentHpBar.fill.height);
  }

  // ---------------------------------------------------------------------------
  // Event log
  // ---------------------------------------------------------------------------

  private buildEventLog(): void {
    this.logContainer = this.add.container(W - 10, 56);
    this.logLines = [];
    for (let i = 0; i < 4; i++) {
      const t = this.add.text(0, i * 14, "", {
        fontFamily: "monospace", fontSize: "10px", color: "#94a3b8",
        align: "right",
      }).setOrigin(1, 0).setAlpha(0);
      this.logLines.push(t);
      this.logContainer.add(t);
    }
  }

  private pushLogEvent(message: string): void {
    // Shift old lines down (index 0 = most recent at top)
    for (let i = this.logLines.length - 1; i > 0; i--) {
      this.logLines[i].setText(this.logLines[i - 1].text);
      this.logLines[i].setAlpha(this.logLines[i - 1].alpha * 0.6);
    }
    const newest = this.logLines[0];
    newest.setText(message).setAlpha(0);
    this.tweens.add({
      targets: newest, alpha: 1, duration: 200, ease: "Power1",
    });
  }

  // ---------------------------------------------------------------------------
  // Floating text
  // ---------------------------------------------------------------------------

  private showFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize: number
  ): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: "sans-serif",
        fontSize: `${fontSize}px`,
        fontStyle: "bold",
        color,
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.tweens.add({
      targets: t,
      y: y - 50,
      alpha: 0,
      duration: 1000,
      ease: "Power1.easeOut",
      onComplete: () => t.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // Thumbnail loading
  // ---------------------------------------------------------------------------

  private tryLoadThumbnail(
    url: string | undefined,
    key: string,
    _container: Phaser.GameObjects.Container
  ): void {
    if (!url) return;
    if (this.textures.exists(key)) return;

    this.load.image(key, url);
    this.load.start();

    const timeoutTimer = this.time.delayedCall(5000, () => {
      // Timeout — silently ignore, programmatic rooster remains
    });

    this.load.on(`filecomplete-image-${key}`, () => {
      timeoutTimer.destroy();
      // Thumbnail loaded — could replace graphics if needed.
      // For now we keep the procedural art as it's always pixel-perfect.
    });
  }

  // ---------------------------------------------------------------------------
  // Idle animation
  // ---------------------------------------------------------------------------

  private startIdleAnim(
    container: Phaser.GameObjects.Container,
    baseY: number
  ): void {
    this.tweens.add({
      targets: container,
      y: baseY - 4,
      duration: 800,
      ease: "Sine.easeInOut",
      yoyo: true,
      repeat: -1,
    });
  }

  // ---------------------------------------------------------------------------
  // Battle flow
  // ---------------------------------------------------------------------------

  private checkStaminaDeadlock(): void {
    const { player } = this.battleState;
    if (player.currentStamina > 0) return;
    const anyUsable = (Object.keys(MOVES) as MoveType[]).some(
      (m) => MOVES[m].staminaCost === 0 || player.cooldowns[m] === 0
    );
    if (!anyUsable) {
      this.showFloatingText(
        this.playerContainer.x,
        this.playerContainer.y - 50,
        "Auto-resting...",
        "#818cf8",
        13
      );
    }
  }

  private handlePlayerMove(moveType: MoveType): void {
    if (this.battleState.status !== "fighting") return;
    if (this.animating) return;

    const check = canUseMove(this.battleState.player, moveType);
    if (!check.usable) {
      sfx.buttonClick();
      this.shakeButton(moveType);
      this.showFloatingText(
        this.playerContainer.x,
        this.playerContainer.y - 60,
        check.reason ?? "Can't use!",
        "#ff3366",
        13
      );
      return;
    }

    this.animating = true;
    this.turnNumber += 1;
    this.showTurnIndicator(this.turnNumber);
    this.refreshButtons();

    // Show stamina regen float for player
    if (this.battleState.player.currentStamina < this.battleState.player.rooster.stats.maxStamina) {
      this.showFloatingText(
        this.playerContainer.x,
        this.playerContainer.y - 20,
        "+3 ⚡",
        "#818cf8",
        12
      );
    }

    const aiMove = chooseAIMove(this.battleState, this.difficulty);
    const prevState = this.battleState;
    this.battleState = executeTurn(this.battleState, moveType, aiMove);

    const newEvents = this.battleState.events.slice(prevState.events.length);
    const playerEvent = newEvents.find(
      (e) => e.actor === "player" && (e.type === "attack" || e.type === "critical" || e.type === "miss" || e.type === "dodge_success" || e.type === "taunt_applied")
    );
    const opponentEvent = newEvents.find(
      (e) => e.actor === "opponent" && (e.type === "attack" || e.type === "critical" || e.type === "miss" || e.type === "dodge_success" || e.type === "taunt_applied")
    );

    this.onBattleUpdate?.(this.battleState);

    // Animation chain
    // Step A: player attacks
    this.animAttack(this.playerContainer, this.opponentContainer, "right", () => {

      // Step B: opponent reaction
      if (playerEvent) {
        this.animReaction(
          this.opponentContainer,
          playerEvent,
          this.battleState.opponent,
          this.opponentRooster.stats.maxHp
        );
      }

      // Step C: bars + log (300ms after attack)
      this.time.delayedCall(300, () => {
        this.refreshBars();
        newEvents.forEach((ev) => this.pushLogEvent(ev.message));

        // Step D: opponent attacks (500ms after step C)
        this.time.delayedCall(500, () => {

          this.animAttack(this.opponentContainer, this.playerContainer, "left", () => {

            // Step E: player reaction
            if (opponentEvent) {
              this.animReaction(
                this.playerContainer,
                opponentEvent,
                this.battleState.player,
                this.playerRooster.stats.maxHp
              );
            }

            // Step F: bars update (300ms after opponent attack)
            this.time.delayedCall(300, () => {
              this.refreshBars();
              this.clearDamageGhost();

              // Step G: check KO
              if (this.battleState.status !== "fighting") {
                this.time.delayedCall(400, () => this.resolveEndOfBattle());
              } else {
                this.animating = false;
                this.refreshButtons();
                this.checkStaminaDeadlock();
              }
            });
          });
        });
      });
    });
  }

  private animAttack(
    attacker: Phaser.GameObjects.Container,
    _defender: Phaser.GameObjects.Container,
    direction: "left" | "right",
    onDone: () => void
  ): void {
    const dx = direction === "right" ? 60 : -60;
    this.tweens.add({
      targets: attacker,
      x: attacker.x + dx,
      duration: 200,
      ease: "Back.easeIn",
      yoyo: true,
      onComplete: () => onDone(),
    });
  }

  private animReaction(
    target: Phaser.GameObjects.Container,
    event: (typeof this.battleState.events)[number],
    fighter: { currentHp: number },
    maxHp: number
  ): void {
    if (event.type === "miss") {
      sfx.miss();
      this.showFloatingText(target.x, target.y - 30, "MISS", "#64748b", 16);
      // Dodge sidestep
      this.tweens.add({
        targets: target,
        x: target.x + (target.scaleX > 0 ? 30 : -30),
        alpha: 0.5,
        duration: 160,
        ease: "Power1",
        yoyo: true,
      });
      return;
    }

    if (event.type === "dodge_success") {
      sfx.dodge();
      this.showFloatingText(target.x, target.y - 30, "DODGE", "#00f0ff", 16);
      return;
    }

    if (event.type === "taunt_applied") {
      this.showFloatingText(target.x, target.y - 30, "TAUNTED! 😤", "#fbbf24", 14);
      return;
    }

    if (event.type === "attack" || event.type === "critical" || event.type === "combo") {
      const damage = event.damage ?? 0;
      const isCrit = event.type === "critical";

      if (isCrit) {
        sfx.critical();
        this.cameras.main.shake(200, 0.015);
        this.cameras.main.flash(100, 255, 200, 0, true);
        this.showFloatingText(target.x, target.y - 40, `💥 -${damage}`, "#fef08a", 28);
      } else {
        sfx.hit();
        this.showFloatingText(target.x, target.y - 30, `-${damage}`, "#ffffff", 20);
      }

      if (event.comboCount && event.comboCount >= 2) {
        sfx.combo();
        this.showFloatingText(target.x, target.y - 60, `${event.comboCount}x COMBO!`, "#f97316", 22);
        if (event.comboCount >= 3) {
          this.cameras.main.zoomTo(1.02, 150, "Linear", false, (_cam, progress) => {
            if (progress === 1) {
              this.cameras.main.zoomTo(1.0, 150, "Linear");
            }
          });
        }
      }

      // Hit flash — overlay a red tint rectangle briefly
      const hitFlash = this.add.rectangle(target.x, target.y, 80, 90, 0xff4444, 0.45)
        .setDepth(20);
      // Shake target
      const ox = target.x;
      this.tweens.chain({
        tweens: [
          { targets: target, x: ox + 5, duration: 40 },
          { targets: target, x: ox - 5, duration: 40 },
          { targets: target, x: ox + 3, duration: 40 },
          { targets: target, x: ox, duration: 40, onComplete: () => {
            this.tweens.add({
              targets: hitFlash, alpha: 0, duration: 120,
              onComplete: () => hitFlash.destroy(),
            });
          }},
        ],
      });

      // If KO
      if (fighter.currentHp <= 0) {
        this.time.delayedCall(300, () => {
          this.tweens.add({
            targets: target,
            angle: target.scaleX > 0 ? 90 : -90,
            y: target.y + 55,
            alpha: 0,
            duration: 800,
            ease: "Bounce.easeOut",
          });
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // End of battle
  // ---------------------------------------------------------------------------

  private showTurnIndicator(turn: number): void {
    const t = this.add
      .text(W / 2, 60, `Turn ${turn}`, {
        fontFamily: "monospace",
        fontSize: "13px",
        color: "#94a3b8",
        stroke: "#000000",
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(25)
      .setAlpha(0);

    this.tweens.add({
      targets: t,
      alpha: 1,
      duration: 150,
      ease: "Power1",
      onComplete: () => {
        this.tweens.add({
          targets: t,
          alpha: 0,
          delay: 150,
          duration: 300,
          ease: "Power1",
          onComplete: () => t.destroy(),
        });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // End of battle
  // ---------------------------------------------------------------------------

  private resolveEndOfBattle(): void {
    const won = this.battleState.status === "player_won";

    // KO — heavy shake + red flash
    this.cameras.main.shake(400, 0.025);
    this.cameras.main.flash(400, 255, 50, 50, true);

    // Slow motion
    this.time.timeScale = 0.3;
    this.time.delayedCall(1500, () => { this.time.timeScale = 1.0; });

    if (won) {
      sfx.victory();
      this.animVictory(this.playerContainer, this.playerBaseY);
      this.animKO(this.opponentContainer);
    } else {
      sfx.defeat();
      this.animKO(this.playerContainer);
      this.animVictory(this.opponentContainer, this.opponentBaseY);
    }

    // Overlay text
    const overlayBg = this.add.rectangle(W / 2, H / 2, 340, 80, 0x000000, 0.75)
      .setDepth(48)
      .setAlpha(0);
    const resultText = this.add
      .text(W / 2, H / 2, won ? "VICTORY!" : "DEFEATED", {
        fontFamily: "sans-serif",
        fontSize: "56px",
        fontStyle: "bold",
        color: won ? "#00ff88" : "#ff3366",
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setAlpha(0);

    this.tweens.add({
      targets: [overlayBg, resultText],
      alpha: 1,
      duration: 400,
      delay: 200,
      ease: "Power2",
    });

    // Fire result callback after slow-motion resolves
    this.time.delayedCall(2100, () => {
      const result = calculateBattleResult(this.battleState);
      this.onBattleEnd?.(result);
    });
  }

  private animVictory(
    container: Phaser.GameObjects.Container,
    baseY: number
  ): void {
    this.tweens.killTweensOf(container);
    this.tweens.add({
      targets: container,
      y: baseY - 22,
      duration: 220,
      ease: "Back.easeOut",
      yoyo: true,
      repeat: 3,
    });
  }

  private animKO(container: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(container);
    this.tweens.add({
      targets: container,
      angle: container.scaleX > 0 ? 90 : -90,
      y: container.y + 55,
      alpha: 0,
      duration: 800,
      ease: "Bounce.easeOut",
    });
  }

  // ---------------------------------------------------------------------------
  // Cleanup — prevents memory leaks on scene stop / restart
  // ---------------------------------------------------------------------------

  shutdown(): void {
    this.tweens.killAll();
    this.time.removeAllEvents();

    if (this.textures.exists("ptx_white")) this.textures.remove("ptx_white");
    if (this.textures.exists("player_tex")) this.textures.remove("player_tex");
    if (this.textures.exists("opponent_tex")) this.textures.remove("opponent_tex");

    this.input.keyboard?.removeAllListeners();
    this.input.removeAllListeners();
    this.buttons.clear();
  }
}
