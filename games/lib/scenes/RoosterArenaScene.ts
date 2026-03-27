/**
 * @file games/lib/scenes/RoosterArenaScene.ts
 * Phaser 3 scene for the Rooster Arena battle.
 */
import * as Phaser from "phaser";
import {
  Rooster,
  BattleState,
  MoveType,
  generateOpponent,
  executeTurn,
  MOVES,
  RoosterStyle,
  BattleEvent,
} from "@/lib/rooster";

const ARENA_WIDTH = 800;
const ARENA_HEIGHT = 480;

const COLORS = {
  bg: 0x0a0e17,
  bgGradientEnd: 0x1a1a2e,
  playerHP: 0x22c55e,
  opponentHP: 0xef4444,
  stamina: 0x3b82f6,
  barBg: 0x3f3f46,
  red: 0xef4444,
  yellow: 0xeab308,
  green: 0x22c55e,
  cooldownOverlay: 0x000000,
};

// --- Programmatic SFX via WebAudio ---
class SFX {
  private ctx: AudioContext | null = null;
  private getCtx(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }
  private play(type: OscillatorType, freq1: number, freq2: number, dur: number, vol: number) {
    const ctx = this.getCtx(); if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq1, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq2, ctx.currentTime + dur * 0.8);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + dur);
  }
  hit = () => this.play("triangle", 440, 220, 0.15, 0.1);
  miss = () => this.play("sine", 300, 150, 0.2, 0.08);
  critical = () => this.play("sawtooth", 600, 150, 0.25, 0.15);
  dodge = () => this.play("sine", 800, 1600, 0.1, 0.05);
  buttonClick = () => this.play("sine", 880, 880, 0.05, 0.08);
  victory = () => [523, 659, 784, 1047].forEach((f, i) => this.play("sine", f, f, 0.2, 0.12 - i * 0.02));
  defeat = () => [523, 392, 349, 261].forEach((f, i) => this.play("sawtooth", f, f, 0.25, 0.1 - i * 0.02));
}

export default class RoosterArenaScene extends Phaser.Scene {
  // --- Battle State ---
  private playerRooster!: Rooster;
  private opponentRooster!: Rooster;
  private battleState!: BattleState;

  // --- Scene Objects ---
  private playerContainer!: Phaser.GameObjects.Container;
  private opponentContainer!: Phaser.GameObjects.Container;
  private hpBars: { player: Phaser.GameObjects.Graphics; opponent: Phaser.GameObjects.Graphics } = {} as any;
  private staminaBars: { player: Phaser.GameObjects.Graphics; opponent: Phaser.GameObjects.Graphics } = {} as any;
  private moveButtons: Map<MoveType, { container: Phaser.GameObjects.Container; overlay: Phaser.GameObjects.Graphics; timerText: Phaser.GameObjects.Text }> = new Map();
  private eventLogText!: Phaser.GameObjects.Text;
  private sfx = new SFX();

  // --- Callbacks ---
  public onBattleUpdate?: (state: BattleState) => void;
  public onBattleEnd?: (won: boolean, xpEarned: number, coinsEarned: number) => void;
  public onReady?: () => void;

  constructor() {
    super({ key: "RoosterArenaScene" });
  }

  init(data: { playerRooster: Rooster, onBattleUpdate: any, onBattleEnd: any, onReady: any }) {
    this.playerRooster = data.playerRooster;
    this.onBattleUpdate = data.onBattleUpdate;
    this.onBattleEnd = data.onBattleEnd;
    this.onReady = data.onReady;
  }

  create(): void {
    this.createArena();

    this.opponentRooster = generateOpponent(this.playerRooster.level, "normal");

    this.battleState = {
      player: JSON.parse(JSON.stringify(this.playerRooster)), // Deep clone
      opponent: this.opponentRooster,
      turn: 0,
      events: [],
      status: "fighting",
      playerCooldowns: {},
      opponentCooldowns: {},
      playerModifiers: { isDodging: false, isTaunted: false },
      opponentModifiers: { isDodging: false, isTaunted: false },
    };

    this.playerContainer = this.createRoosterSprite(this.battleState.player, ARENA_WIDTH * 0.25, ARENA_HEIGHT * 0.55);
    this.opponentContainer = this.createRoosterSprite(this.battleState.opponent, ARENA_WIDTH * 0.75, ARENA_HEIGHT * 0.55);
    this.opponentContainer.setScale(-1, 1); // Mirror opponent

    this.createUI();
    this.updateUI();

    this.onReady?.();
    this.time.addEvent({ delay: 500, callback: () => this.playIdleAnimation(this.playerContainer) });
    this.time.addEvent({ delay: 700, callback: () => this.playIdleAnimation(this.opponentContainer) });
  }

  private createArena(): void {
    const bg = this.add.graphics();
    bg.fillStyle(COLORS.bg, 1);
    bg.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    this.add.graphics({ fillStyle: { color: 0xffffff, alpha: 0.05 } }).fillCircle(ARENA_WIDTH / 2, ARENA_HEIGHT, ARENA_HEIGHT * 1.2);
  }

  private createRoosterSprite(rooster: Rooster, x: number, y: number): Phaser.GameObjects.Container {
    if (rooster.thumbnailUrl) {
      // Loader is not used here as it's a dynamic URL. This might need preloading in a previous scene.
      // For now, we fall back to graphics.
    }

    // Programmatic rooster
    const body = this.add.graphics().fillStyle(parseInt(rooster.style.bodyColor.slice(1), 16)).fillEllipse(0, 0, 40, 50);
    const comb = this.add.graphics().fillStyle(parseInt(rooster.style.combColor.slice(1), 16)).fillEllipse(0, -50, 15, 10);
    const tail = this.add.graphics().fillStyle(parseInt(rooster.style.tailColor.slice(1), 16)).fillPoints([
        new Phaser.Geom.Point(-35, 10), new Phaser.Geom.Point(-60, -20), new Phaser.Geom.Point(-55, 25)
    ]);
    const eye = this.add.graphics().fillStyle(parseInt(rooster.style.eyeColor.slice(1), 16)).fillCircle(18, -30, 3);
    const leg1 = this.add.graphics().lineStyle(4, 0xfb923c).beginPath().moveTo(0, 25).lineTo(0, 50).lineTo(10, 60).strokePath();
    const leg2 = this.add.graphics().lineStyle(4, 0xfb923c).beginPath().moveTo(-10, 25).lineTo(-10, 50).lineTo(-20, 60).strokePath();

    const container = this.add.container(x, y, [body, comb, tail, eye, leg1, leg2]);
    container.setSize(80, 100);
    return container;
  }

  private createUI(): void {
    // HP and Stamina Bars
    this.hpBars.player = this.add.graphics();
    this.staminaBars.player = this.add.graphics();
    this.hpBars.opponent = this.add.graphics();
    this.staminaBars.opponent = this.add.graphics();

    // Event Log
    this.eventLogText = this.add.text(ARENA_WIDTH / 2, 80, "", {
      font: "14px monospace", color: "#94a3b8", align: "center",
      wordWrap: { width: ARENA_WIDTH * 0.6 },
    }).setOrigin(0.5);

    // Move Buttons
    const buttonWidth = 110, buttonHeight = 55, gap = 15;
    const totalWidth = 6 * buttonWidth + 5 * gap;
    const startX = (ARENA_WIDTH - totalWidth) / 2 + buttonWidth / 2;

    (Object.keys(MOVES) as MoveType[]).forEach((moveType, i) => {
      const move = MOVES[moveType];
      const x = startX + i * (buttonWidth + gap);
      const y = ARENA_HEIGHT - 45;
      const btnContainer = this.add.container(x, y);

      const bg = this.add.graphics().fillStyle(0x1e293b).fillRoundedRect(-buttonWidth / 2, -buttonHeight / 2, buttonWidth, buttonHeight, 8)
        .lineStyle(1, 0x475569).strokeRoundedRect(-buttonWidth / 2, -buttonHeight / 2, buttonWidth, buttonHeight, 8);

      const icon = this.add.text(0, -8, move.icon, { font: "20px sans-serif" }).setOrigin(0.5);
      const label = this.add.text(0, 12, move.label, { font: "11px sans-serif", color: "#e2e8f0" }).setOrigin(0.5);
      
      const overlay = this.add.graphics().fillStyle(COLORS.cooldownOverlay, 0.7)
        .fillRect(-buttonWidth/2, -buttonHeight/2, buttonWidth, buttonHeight).setVisible(false);
      const timerText = this.add.text(0, 0, "", { font: "20px monospace", color: "#ffffff" }).setOrigin(0.5).setVisible(false);

      btnContainer.add([bg, icon, label, overlay, timerText]);
      btnContainer.setSize(buttonWidth, buttonHeight).setInteractive({ useHandCursor: true });
      btnContainer.on("pointerdown", () => this.handlePlayerMove(moveType));
      this.moveButtons.set(moveType, { container: btnContainer, overlay, timerText });
    });
  }

  private handlePlayerMove(moveType: MoveType): void {
    if (this.battleState.status !== "fighting") return;
    this.sfx.buttonClick();

    const oldState = this.battleState;
    const newState = executeTurn(this.battleState, moveType);
    this.battleState = newState;

    const playerEvent = newState.events.find(e => e.timestamp > (oldState.events[oldState.events.length-1]?.timestamp || 0) && e.attacker === 'player');
    if (playerEvent) {
        this.playMoveAnimations(playerEvent);
    }
    this.updateUI();
    this.onBattleUpdate?.(this.battleState);
    if (this.battleState.status !== "fighting") {
      this.endBattle();
    }
  }
  
  private playMoveAnimations(event: BattleEvent): void {
    const attackerCont = event.attacker === 'player' ? this.playerContainer : this.opponentContainer;
    const defenderCont = event.attacker === 'player' ? this.opponentContainer : this.playerContainer;

    const tweens: Phaser.Types.Tweens.TweenBuilderConfig[] = [
      {
        targets: attackerCont,
        x: attackerCont.x + (event.attacker === 'player' ? 50 : -50),
        duration: 150,
        ease: 'Power1',
        yoyo: true,
      },
    ];

    if (event.type === 'attack' || event.type === 'critical') {
      tweens.push({
        targets: defenderCont,
        x: defenderCont.x + (event.attacker === 'player' ? 10 : -10),
        duration: 80,
        ease: 'Linear',
        yoyo: true,
        onStart: () => {
          defenderCont.list.forEach(c => { const go = c as unknown as { setTint?: (v: number) => void }; go.setTint?.(0xff0000); });
          this.showDamageNumber(defenderCont.x, defenderCont.y, event.damage || 0, event.type === 'critical');
        },
        onComplete: () => {
          defenderCont.list.forEach(c => { const go = c as unknown as { clearTint?: () => void }; go.clearTint?.(); });
        }
      });
    } else if (event.type === 'miss') {
      this.showDamageNumber(defenderCont.x, defenderCont.y, 0, false, "Miss");
    }

    this.tweens.chain({ tweens });
  }

  private showDamageNumber(x: number, y: number, damage: number, isCritical: boolean, text?: string) {
    const message = text ?? damage.toString();
    const color = isCritical ? '#fef08a' : '#ffffff';
    const damageText = this.add.text(x, y - 50, message, {
      font: `bold ${isCritical ? '28px' : '22px'} sans-serif`,
      color,
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5);

    this.tweens.add({
      targets: damageText,
      y: damageText.y - 50,
      alpha: 0,
      duration: 1500,
      ease: 'Power1.easeOut',
      onComplete: () => damageText.destroy()
    });
  }

  private updateUI(): void {
    const { player, opponent, playerCooldowns } = this.battleState;
    // HP Bars
    this.updateBar(this.hpBars.player, 20, 20, 250, 20, player.stats.hp, player.stats.maxHp, COLORS.playerHP);
    this.updateBar(this.hpBars.opponent, ARENA_WIDTH - 270, 20, 250, 20, opponent.stats.hp, opponent.stats.maxHp, COLORS.opponentHP);
    // Stamina Bars
    this.updateBar(this.staminaBars.player, 20, 45, 200, 10, player.stats.stamina, player.stats.maxStamina, COLORS.stamina);
    this.updateBar(this.staminaBars.opponent, ARENA_WIDTH - 220, 45, 200, 10, opponent.stats.stamina, opponent.stats.maxStamina, COLORS.stamina);

    // Event Log
    const lastEvent = this.battleState.events[this.battleState.events.length - 1];
    if(lastEvent) this.eventLogText.setText(lastEvent.message);

    // Buttons
    const now = Date.now();
    this.moveButtons.forEach(({ container, overlay, timerText }, moveType) => {
      const move = MOVES[moveType];
      const cdEndTime = playerCooldowns[moveType];
      const onCooldown = !!(cdEndTime && now < cdEndTime);
      const remainingCd = onCooldown ? Math.ceil((cdEndTime - now) / 1000) : 0;
      const noStamina = player.stats.stamina < move.staminaCost;

      overlay.setVisible(onCooldown || noStamina);
      timerText.setVisible(onCooldown);
      if(onCooldown) timerText.setText(remainingCd.toString());
      container.setAlpha((onCooldown || noStamina) ? 0.5 : 1);
    });
  }

  private updateBar(gfx: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, val: number, max: number, color: number) {
    gfx.clear();
    gfx.fillStyle(COLORS.barBg).fillRect(x, y, w, h);
    const p = val / max;
    let barColor = color;
    if (color === COLORS.playerHP || color === COLORS.opponentHP) {
        barColor = p > 0.5 ? COLORS.green : p > 0.2 ? COLORS.yellow : COLORS.red;
    }
    gfx.fillStyle(barColor).fillRect(x, y, w * p, h);
  }
  
  private endBattle(): void {
    const won = this.battleState.status === "player_won";
    const endText = this.add.text(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, won ? "VICTORY" : "DEFEATED", {
      font: "48px sans-serif", color: won ? "#fcd34d" : "#ef4444",
      stroke: "#000000", strokeThickness: 4
    }).setOrigin(0.5).setDepth(100);

    if (won) {
      this.sfx.victory();
      this.playVictoryAnimation(this.playerContainer);
      this.playKOAnimation(this.opponentContainer);
      this.onBattleEnd?.(true, 100, 50); // Dummy XP/coins
    } else {
      this.sfx.defeat();
      this.playKOAnimation(this.playerContainer);
      this.onBattleEnd?.(false, 25, 0);
    }
  }

  private playIdleAnimation(container: Phaser.GameObjects.Container) {
    this.tweens.add({
      targets: container,
      y: container.y + 5,
      duration: 1000 + Math.random() * 500,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1
    });
  }

  private playVictoryAnimation(container: Phaser.GameObjects.Container) {
    this.tweens.add({
      targets: container,
      y: container.y - 10,
      duration: 300,
      ease: 'Power1.easeOut',
      yoyo: true,
      repeat: 5
    });
  }

  private playKOAnimation(container: Phaser.GameObjects.Container) {
    this.tweens.add({
      targets: container,
      angle: container.scaleX > 0 ? 90 : -90,
      y: container.y + 50,
      alpha: 0,
      duration: 800,
      ease: 'Power1.easeIn'
    });
  }
}
