# u2Algo Virtual Office & Supervisor Agent

**Date:** 2026-03-19
**Status:** Approved

## Overview

Terminal'de projeyi actiginda otomatik baslayan supervisor agent + TUI dashboard + 3D local web office. Tamamen local gelistirme deneyimi — production web sitesiyle alakasi yok.

## Components

### 1. Supervisor Agent

Surekli calisan Node.js process. Claude Code `SessionStart` hook'u ile baslar.

**Izledigi seyler:**
- Git degisiklikleri (yeni commit, branch, conflict)
- CI/CD durumu (GitHub Actions API)
- Railway deploy durumu
- Dosya degisiklikleri (chokidar file watcher)
- Terminal konusma context'i

**Onay gerektirmeyen aksiyonlar:**
- Durumu TUI ve 3D'ye yansitma
- Loglama, metrik toplama
- Agent odalarini acma/kapama
- Kadrolu agent'lari uyandirma

**Onay gerektiren aksiyonlar:**
- Agent team kurma (yeni kontrat/gecici agent)
- Kod degistirme/commit
- Deploy tetikleme
- Buyuk refactoring baslatma

### 2. Agent Yasam Dongusu

**3 tip agent:**

| Tip | Aciklama | Silinir mi? |
|-----|----------|-------------|
| **Kadrolu (Permanent)** | Supervisor basladığında olusturulur, hic silinmez | Hayir |
| **Kontrat (On-Demand Persistent)** | Ilk ihtiyacta olusturulur, 3+ kez kullanilinca kadoluya terfi | Uyur ama silinmez |
| **Gecici (Temporary)** | Tek seferlik gorev icin olusturulur | Bittikten sonra silinir |

**Terfi mantigi:**
```
Agent istek geldi
  -> Bu domain icin kadrolu agent var mi? -> Evet -> Uyandir, gorevi ver
  -> Yok -> Bu domain son 7 gunde 3+ kez mi istendi?
    -> Evet -> Kadrolu olustur (persistent)
    -> Hayir -> Kontrat olustur (uyuyabilir ama silinmez)
      -> Kontrat agent 3. gorevinde -> Kadoluya terfi
```

**Baslangic kadrolu agent'lar (4 adet):**
1. `trading-core` — bot, signals, analysis, backtest, performance
2. `platform-infra` — auth, admin, settings, payments
3. `frontend-ui` — UI review, responsive check, component polish
4. `education-games` — education, school, kids, 7 oyun

**Baslangic kontrat agent'lar:**
5. `marketing-seo` — blog, SEO, social media, swarm

### 3. TUI Dashboard

Terminal icinde calisan `ink` (React for CLI) tabanli dashboard.

```
+-- u2Algo Office -----------------------------------------------+
| Supervisor: ACTIVE | Uptime: 2h 14m | Agents: 4/4 kadrolu      |
+----------------------------------------------------------------+
| [Trading Room]         | [Frontend Room]                       |
|  trading-core: idle    |  frontend-ui: working                  |
|  last: 5m ago          |  task: /signals redesign               |
|                        |  progress: 67%                         |
+------------------------+----------------------------------------+
| [Education Room]       | [+] New rooms appear dynamically       |
|  education-games: work |                                        |
|  task: games 3D        |  3D View: http://localhost:3333        |
+------------------------+----------------------------------------+
| Pending: "Deploy to Railway?" [Y/n]                             |
+----------------------------------------------------------------+
| > /status /rooms /assign /talk /approve /deploy /history        |
+----------------------------------------------------------------+
```

**TUI Komutlari:**
- `/status` — genel durum ozeti
- `/rooms` — tum odalari ve agent durumlarini listele
- `/create-room <name>` — yeni oda ac
- `/assign <agent> <room>` — agent'i odaya ata
- `/talk <room> <mesaj>` — odadaki agent'a mesaj gonder
- `/approve` — bekleyen aksiyonu onayla
- `/reject` — bekleyen aksiyonu reddet
- `/deploy` — deploy tetikle (onay ister)
- `/history` — son aksiyonlar ve agent logları
- `/promote <agent>` — kontrat agent'i kadoluya terfi ettir

### 4. 3D Office (localhost:3333)

React Three Fiber + Vite ile local web app. WebSocket ile supervisor'a bagli.

**Sahne ozellikleri:**
- Izometrik ofis gorunumu, karanlik tema (u2Algo brand renkleri: cyan-indigo-violet)
- Dinamik odalar: her oda cam kutu, icinde masalar, ekranlar, mini dashboard
- Agent avatarlari: stilize robot karakterler
  - Yesil glow = calisiyor
  - Mavi = idle/hazir
  - Sari = uyuyor (kontrat)
  - Kirmizi = hata
- Odalar arasi koridorlar, veri akisini gosteren parlayan cizgiler (data flow)
- Supervisor odasi merkeze, diger odalar etrafinda

**Interaktif ozellikler:**
- Odaya tikla → zoom + detay paneli (agent log akisi, mevcut gorev, ilerleme)
- Agent'a tikla → mesaj gonderme input'u
- Sag panel: chat/command interface (TUI ile ayni komutlar)
- Gercek zamanli: agent calisirken klavye animasyonu, bitince idle pozisyonu
- Yeni oda olusturulunca animasyonlu insaat efekti
- Agent terfi edince kutlama partikul efekti

### 5. Communication Protocol

Supervisor ↔ TUI/3D arasinda WebSocket (port 3334).

**Mesaj tipleri:**

```typescript
// Supervisor -> Client
type ServerMessage =
  | { type: "state"; rooms: Room[]; agents: Agent[]; pending: PendingAction[] }
  | { type: "agent-update"; agentId: string; status: AgentStatus; task?: string; progress?: number }
  | { type: "room-created"; room: Room }
  | { type: "room-closed"; roomId: string }
  | { type: "log"; agentId: string; message: string; level: "info" | "warn" | "error" }
  | { type: "approval-request"; id: string; action: string; description: string }
  | { type: "agent-promoted"; agentId: string; from: "temporary" | "contract"; to: "contract" | "permanent" }

// Client -> Supervisor
type ClientMessage =
  | { type: "command"; command: string; args: string[] }
  | { type: "talk"; roomId: string; message: string }
  | { type: "approve"; requestId: string }
  | { type: "reject"; requestId: string }
```

**State modeli:**

```typescript
interface Room {
  id: string;
  name: string;
  domain: string[];
  agents: string[];
  status: "active" | "idle" | "closed";
  createdAt: number;
}

interface Agent {
  id: string;
  name: string;
  type: "permanent" | "contract" | "temporary";
  status: "working" | "idle" | "sleeping" | "error";
  currentTask?: string;
  progress?: number;
  roomId?: string;
  taskCount: number;
  createdAt: number;
  lastActiveAt: number;
}

interface PendingAction {
  id: string;
  action: string;
  description: string;
  requestedBy: string;
  requestedAt: number;
}
```

## Technical Architecture

```
Claude Code Terminal
    |
    +-- SessionStart Hook -> office/supervisor/index.ts baslat
    |
    +-- supervisor process (Node.js)
    |     +-- watcher.ts        (chokidar + git poll + CI check)
    |     +-- orchestrator.ts   (agent lifecycle: create/wake/sleep/promote)
    |     +-- state.ts          (Room/Agent/PendingAction state store)
    |     +-- ws-server.ts      (WebSocket server :3334)
    |     +-- hooks.ts          (Claude Code hook integration)
    |     +-- config.ts         (permanent agents, thresholds, ports)
    |     +-- types.ts          (shared types)
    |
    +-- TUI Dashboard (ink - React for CLI)
    |     +-- index.tsx         (ana app, WS client)
    |     +-- RoomPanel.tsx     (oda kutusu)
    |     +-- AgentBadge.tsx    (agent durum badge)
    |     +-- CommandBar.tsx    (komut girisi)
    |     +-- StatusBar.tsx     (ust durum cubugu)
    |     +-- ApprovalBanner.tsx (onay bekleyen aksiyon)
    |     +-- LogStream.tsx     (son log mesajlari)
    |
    +-- 3D Office (Vite + React Three Fiber)
          +-- vite.config.ts    (dev server :3333)
          +-- src/App.tsx       (ana sahne + WS client)
          +-- src/scene/
          |     +-- Office.tsx      (zemin, duvarlar, isik, ortam)
          |     +-- Room.tsx        (dinamik cam kutu oda)
          |     +-- Agent.tsx       (3D robot avatar)
          |     +-- Corridor.tsx    (odalar arasi baglanti)
          |     +-- DataFlow.tsx    (veri akis animasyonu)
          |     +-- Particles.tsx   (terfi/olay partikulleri)
          +-- src/ui/
          |     +-- SidePanel.tsx   (sag panel: chat, log, komutlar)
          |     +-- RoomDetail.tsx  (oda detay overlay)
          |     +-- AgentCard.tsx   (agent bilgi karti)
          |     +-- ApprovalDialog.tsx (onay dialog)
          +-- src/hooks/
          |     +-- useOffice.ts    (WebSocket state hook)
          |     +-- useCamera.ts    (kamera yonetimi)
          +-- src/assets/
                +-- models/         (agent 3D modelleri - basit geometriler)
```

## File Location

```
office/
  +-- package.json          (workspace: supervisor + tui + 3d)
  +-- supervisor/
  +-- tui/
  +-- 3d/
```

Proje kokunde `office/` dizini. Frontend'ten bagimsiz, kendi package.json'u var.

## Hook Integration

`.claude/settings.json` icinde SessionStart hook:

```json
{
  "hooks": {
    "SessionStart": [{
      "command": "node office/supervisor/index.js --daemon",
      "timeout": 5000
    }]
  }
}
```

## Multi-Level Agent Hierarchy

```
Supervisor (Level 0)
  |
  +-- trading-core (Team Agent, Level 1) --- paralel calisir
  |     +-- bot-debugger (Sub-agent, Level 2)
  |     +-- signal-analyzer (Sub-agent, Level 2)
  |     +-- backtest-runner (Sub-agent, Level 2)
  |
  +-- platform-infra (Team Agent, Level 1) --- paralel calisir
  |     +-- auth-auditor (Sub-agent, Level 2)
  |     +-- payment-validator (Sub-agent, Level 2)
  |
  +-- frontend-ui (Team Agent, Level 1) --- paralel calisir
  +-- education-games (Team Agent, Level 1) --- paralel calisir
  +-- marketing-seo (Team Agent, Level 1) --- paralel calisir
```

### Team Agent Sub-agent Yaratma Kurallari
- Team agent kendi domain'i icinde sub-agent yaratabilir (onay gerekmez)
- Sub-agent baska domain'e dokunacaksa supervisor onay ister
- Sub-agent'lar gecici (temporary) — gorev bitince silinir
- Team agent max 3 sub-agent paralel calistirir (kaynak limiti)
- Sub-agent'lar da blueprint kurallarina uyar (parent'in blueprint'i miras alinir)

### Paralel Calisma Modeli
- Tum team agent'lar birbirinden bagimsiz paralel calisir
- Ayni dosyaya 2 agent ayni anda dokunamaz (file lock mekanizmasi)
- Conflict durumunda supervisor hakem olur
- Her agent'in ciktisi (changed files) kuyruga alinir, supervisor sirasyla commit eder

## AI Engine Paralel Agent Sistemi

Web sitesinde calisan Python AI agent'lari (ai-engine/src/agents/) birbirleriyle paralel calisir:

```
Orchestrator (Python)
  |
  +-- AlphaScout ----+
  +-- TechnicalAnalyst +---> paralel analiz ---> sinyal sentezi
  +-- RiskSentinel ---+
  +-- MarketingAgent (bagimsiz)
```

### Paralel Sinyal Uretimi
- AlphaScout, TechnicalAnalyst, RiskSentinel ayni anda farkli acidan analiz yapar
- Her agent kendi sinyalini uretir
- Orchestrator sinyalleri sentezler (consensus): 2/3 ayni yonde ise sinyal guclenir
- Sonuc: tek bir unified sinyal (direction + confidence + entry/target/stop)

### AI Agent Iletisim Protokolu
- Agent'lar message bus uzerinden haberlesir (mevcut MessageBus sinifi)
- Her agent async calisir (asyncio.gather ile paralel)
- Timeout: agent 30s icinde cevap vermezse skip edilir
- Sinyal kalitesi: her agent kendi confidence'ini belirtir, orchestrator agirlikli ortalama alir

## Baslangic Davranisi

1. `claude` komutu ile proje acilir
2. SessionStart hook supervisor'u baslatir (background daemon)
3. Supervisor 4 kadrolu agent'i olusturur (trading-core, platform-infra, frontend-ui, education-games)
4. TUI dashboard terminalde goruntulenir
5. 3D office `localhost:3333`'te hazir
6. Supervisor dosya/git/CI izlemeye baslar
7. Kullanici terminalde calisirken, supervisor arka planda izler
8. Buyuk aksiyon gerektiginde TUI'da onay ister
