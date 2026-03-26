// frontend/lib/rooster-world/multiplayer.ts

export interface MultiplayerConfig {
  serverUrl: string;
  zone: string;
  playerId: string;
  token: string;
}

export interface PlayerUpdate {
  id: string;
  name: string;
  breed: string;
  position: [number, number, number];
  rotation: number;
  animation: string;
  level: number;
  clanTag?: string;
  appearance: {
    bodyColor: string;
    combColor: string;
    tailColor: string;
  };
  equipment: {
    spur?: string;
    armor?: string;
    accessories?: string[];
  };
}

// Protocol messages
type ClientMsg =
  | { type: "move"; pos: [number, number, number]; rot: number; anim: string }
  | { type: "emote"; emoteId: string }
  | { type: "chat"; text: string }
  | { type: "whisper"; targetId: string; text: string }
  | { type: "zone-enter"; zoneId: string }
  | { type: "zone-leave"; zoneId: string }
  | { type: "challenge"; targetId: string }
  | { type: "trade-request"; targetId: string }
  | {
      type: "identify";
      name: string;
      breed: string;
      level: number;
      appearance: PlayerUpdate["appearance"];
      equipment: PlayerUpdate["equipment"];
      clanTag?: string;
    };

type ServerMsg =
  | { type: "world-state"; players: PlayerUpdate[]; tick: number }
  | { type: "player-join"; player: PlayerUpdate }
  | { type: "player-leave"; playerId: string }
  | { type: "player-move"; playerId: string; pos: [number, number, number]; rot: number; anim: string }
  | { type: "chat-msg"; senderId: string; name: string; text: string; channel: "zone" | "whisper" | "clan" | "system" }
  | { type: "challenge-received"; fromId: string; fromName: string }
  | { type: "system-msg"; text: string }
  | { type: "emote"; playerId: string; emoteId: string }
  | { type: "welcome"; clientId: string };

// Callback types
type WorldStateCallback = (players: PlayerUpdate[]) => void;
type PlayerJoinCallback = (player: PlayerUpdate) => void;
type PlayerLeaveCallback = (playerId: string) => void;
type PlayerMoveCallback = (playerId: string, pos: [number, number, number], rot: number, anim: string) => void;
type ChatCallback = (msg: { senderId: string; name: string; text: string; channel: string }) => void;
type EmoteCallback = (playerId: string, emoteId: string) => void;

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private config: MultiplayerConfig | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private maxReconnect = 5;
  private reconnectDelay = 3000;
  private connected = false;
  private lastMoveTime = 0;
  private MOVE_INTERVAL = 100; // 10Hz

  // Callbacks
  private onWorldStateCb: WorldStateCallback | null = null;
  private onPlayerJoinCb: PlayerJoinCallback | null = null;
  private onPlayerLeaveCb: PlayerLeaveCallback | null = null;
  private onPlayerMoveCb: PlayerMoveCallback | null = null;
  private onChatCb: ChatCallback | null = null;
  private onEmoteCb: EmoteCallback | null = null;

  // Mock mode
  private mockMode = false;
  private mockInterval: ReturnType<typeof setInterval> | null = null;
  private mockChatInterval: ReturnType<typeof setInterval> | null = null;
  private mockPlayers: Map<string, PlayerUpdate> = new Map();

  connect(config: MultiplayerConfig): void {
    this.config = config;
    this.reconnectAttempts = 0;

    try {
      this.ws = new WebSocket(config.serverUrl);
      this.setupListeners();
    } catch {
      // WebSocket failed — enter mock mode
      this.startMockMode(config);
    }
  }

  private setupListeners(): void {
    if (!this.ws || !this.config) return;

    this.ws.onopen = () => {
      this.connected = true;
      this.reconnectAttempts = 0;
      // Identify self
      this.send({
        type: "identify",
        name: "Player",
        breed: "betong",
        level: 1,
        appearance: { bodyColor: "#d4a574", combColor: "#ff3333", tailColor: "#2a1a0a" },
        equipment: {},
      });
      this.send({ type: "zone-enter", zoneId: this.config!.zone });
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as ServerMsg;
        this.handleMessage(msg);
      } catch { /* ignore malformed messages */ }
    };

    this.ws.onclose = () => {
      this.connected = false;
      if (this.reconnectAttempts < this.maxReconnect) {
        this.reconnectAttempts++;
        this.reconnectTimer = setTimeout(() => {
          if (this.config) this.connect(this.config);
        }, this.reconnectDelay);
      } else {
        // Max retries reached — enter mock mode
        if (this.config) this.startMockMode(this.config);
      }
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  private handleMessage(msg: ServerMsg): void {
    switch (msg.type) {
      case "world-state":
        this.onWorldStateCb?.(msg.players);
        break;
      case "player-join":
        this.onPlayerJoinCb?.(msg.player);
        break;
      case "player-leave":
        this.onPlayerLeaveCb?.(msg.playerId);
        break;
      case "player-move":
        this.onPlayerMoveCb?.(msg.playerId, msg.pos, msg.rot, msg.anim);
        break;
      case "chat-msg":
        this.onChatCb?.(msg);
        break;
      case "emote":
        this.onEmoteCb?.(msg.playerId, msg.emoteId);
        break;
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.mockInterval) clearInterval(this.mockInterval);
    if (this.mockChatInterval) clearInterval(this.mockChatInterval);
    this.mockMode = false;
    this.ws?.close();
    this.ws = null;
    this.connected = false;
  }

  private send(msg: ClientMsg): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  sendPosition(pos: [number, number, number], rot: number, anim: string): void {
    const now = Date.now();
    if (now - this.lastMoveTime < this.MOVE_INTERVAL) return;
    this.lastMoveTime = now;

    if (this.mockMode) return; // Don't send in mock mode
    this.send({ type: "move", pos, rot, anim });
  }

  sendChat(text: string): void {
    if (this.mockMode) {
      this.onChatCb?.({ senderId: "self", name: "You", text, channel: "zone" });
      return;
    }
    this.send({ type: "chat", text });
  }

  sendWhisper(targetId: string, text: string): void {
    if (this.mockMode) {
      this.onChatCb?.({ senderId: "self", name: "You", text: `[whisper] ${text}`, channel: "whisper" });
      return;
    }
    this.send({ type: "whisper", targetId, text });
  }

  sendEmote(emoteId: string): void {
    if (this.mockMode) {
      this.onEmoteCb?.("self", emoteId);
      return;
    }
    this.send({ type: "emote", emoteId });
  }

  changeZone(oldZone: string, newZone: string): void {
    this.send({ type: "zone-leave", zoneId: oldZone });
    this.send({ type: "zone-enter", zoneId: newZone });
  }

  // Callback setters
  onWorldState(cb: WorldStateCallback): void { this.onWorldStateCb = cb; }
  onPlayerJoin(cb: PlayerJoinCallback): void { this.onPlayerJoinCb = cb; }
  onPlayerLeave(cb: PlayerLeaveCallback): void { this.onPlayerLeaveCb = cb; }
  onPlayerMove(cb: PlayerMoveCallback): void { this.onPlayerMoveCb = cb; }
  onChatMessage(cb: ChatCallback): void { this.onChatCb = cb; }
  onEmote(cb: EmoteCallback): void { this.onEmoteCb = cb; }

  isConnected(): boolean { return this.connected || this.mockMode; }
  isMock(): boolean { return this.mockMode; }

  // ============================================================
  // MOCK MODE — 5 fake players with random movement
  // ============================================================
  private startMockMode(config: MultiplayerConfig): void {
    this.mockMode = true;
    this.connected = false;

    const MOCK_NAMES = ["KaraShamo", "SilkieMaster", "PhoenixTail", "ShadowOgye", "GoldenBetong"];
    const MOCK_BREEDS = ["shamo", "silkie", "onagadori", "ogye", "betong"];
    const MOCK_COLORS: [string, string, string][] = [
      ["#8B4513", "#DC143C", "#1a0a00"],
      ["#FFFAF0", "#4A0080", "#F5F5DC"],
      ["#C0392B", "#E74C3C", "#2C3E50"],
      ["#1a1a2e", "#2d1b4e", "#0d0d1a"],
      ["#d4a574", "#ff3333", "#2a1a0a"],
    ];
    const MOCK_CLANS: (string | undefined)[] = [undefined, "[SILK]", undefined, "[SHAD]", "[GOLD]"];

    // Create initial 5 fake players
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const radius = 8 + Math.random() * 6;
      const player: PlayerUpdate = {
        id: `mock-${i}`,
        name: MOCK_NAMES[i],
        breed: MOCK_BREEDS[i],
        position: [Math.cos(angle) * radius, 0, Math.sin(angle) * radius],
        rotation: Math.random() * Math.PI * 2,
        animation: "idle",
        level: 5 + Math.floor(Math.random() * 40),
        clanTag: MOCK_CLANS[i],
        appearance: {
          bodyColor: MOCK_COLORS[i][0],
          combColor: MOCK_COLORS[i][1],
          tailColor: MOCK_COLORS[i][2],
        },
        equipment: {},
      };
      this.mockPlayers.set(player.id, player);
    }

    // Fire initial world state after short delay
    setTimeout(() => {
      this.onWorldStateCb?.(Array.from(this.mockPlayers.values()));
    }, 500);

    // Animate mock players: random walk every ~2 seconds
    this.mockInterval = setInterval(() => {
      for (const [id, player] of this.mockPlayers) {
        const shouldMove = Math.random() > 0.3;
        if (shouldMove) {
          const dx = (Math.random() - 0.5) * 4;
          const dz = (Math.random() - 0.5) * 4;
          const newPos: [number, number, number] = [
            Math.max(-30, Math.min(30, player.position[0] + dx)),
            0,
            Math.max(-30, Math.min(30, player.position[2] + dz)),
          ];
          const newRot = Math.atan2(dx, dz);
          const newAnim = Math.random() > 0.7 ? "walk" : Math.random() > 0.5 ? "peck" : "idle";
          player.position = newPos;
          player.rotation = newRot;
          player.animation = newAnim;
          this.onPlayerMoveCb?.(id, newPos, newRot, newAnim);
        }
      }
    }, 2000);

    // Mock chat messages every 8-15 seconds
    const chatPhrases = [
      "Anyone want to battle?",
      "This zone is beautiful!",
      "Looking for breeding partner",
      "My rooster just leveled up!",
      "GG last match",
      "Trading rare items",
      "Let's form a clan!",
      "Watch out for the Dragon Peak zone",
    ];
    this.mockChatInterval = setInterval(() => {
      const players = Array.from(this.mockPlayers.values());
      const speaker = players[Math.floor(Math.random() * players.length)];
      const phrase = chatPhrases[Math.floor(Math.random() * chatPhrases.length)];
      this.onChatCb?.({ senderId: speaker.id, name: speaker.name, text: phrase, channel: "zone" });
    }, 8000 + Math.random() * 7000);

    void config; // suppress unused warning
  }
}

// Singleton for easy access
let _instance: MultiplayerClient | null = null;
export function getMultiplayerClient(): MultiplayerClient {
  if (!_instance) _instance = new MultiplayerClient();
  return _instance;
}
