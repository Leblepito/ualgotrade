# u2Algo v2 — Faz 3: AI Agent Swarm v2

**Tarih:** 2026-03-18
**Durum:** Onaylandı
**Yaklaşım:** Katmanlı İyileştirme — Öğrenme → Consensus Fix → Agent İşbirliği → Market-Adaptive → Risk v2

## Bağlam

u2Algo'nun AI Agent Swarm'ı 5 agent'tan oluşuyor (Technical Analyst, Alpha Scout, Risk Sentinel, PrimeOrchestrator, Quant Lab). Kapsamlı audit sonucu kritik teknik borçlar tespit edildi:
- Agent'lar analiz eder ama sonuçtan öğrenmez (feedback loop yok)
- Agent'lar izole — birbirinin analizinden habersiz
- Consensus voting hatalı — REJECT oyları ağırlığa katılmıyor
- Orchestrator Technical+Alpha'yı blend'leyip sinyal oluşturuyor → Technical'ın etkisi çift (sinyal + oy)
- 30+ hardcoded magic number — piyasa koşullarına adapte olamıyor
- Position sizing sabit %2 — kazanma/kaybetme serisine göre uyarlanmıyor

## Hedef

Statik sinyal aggregation framework'ünü → piyasadan öğrenen, agent'ları tartışan, parametreleri adapte eden bir learning swarm'a dönüştürmek.

## Mimari Kararlar

- **Pipeline:** Round-based Collaborative — R1 bağımsız analiz, R2 çapraz zenginleştirme, R3 final consensus
- **Öğrenme:** Signal → Trade outcome mapping ile gerçek feedback loop
- **Weight Update:** Nightly Quant Lab optimization, max ±10%/gün güvenlik sınırı
- **Consensus:** Net confidence (approve - reject), graduated risk veto (3 kademe)
- **Position Sizing:** Half-Kelly Criterion, slippage-aware
- **Config:** DB-backed hot-reload, restart gerektirmez

---

## Modül 1: Öğrenme Döngüsü (Learning Loop)

### 1.1 Signal → Outcome Mapping

**DB değişiklikleri:**
```sql
ALTER TABLE bot_trade ADD COLUMN IF NOT EXISTS signal_id BIGINT REFERENCES ualgo_signal(id);
ALTER TABLE ualgo_signal ADD COLUMN IF NOT EXISTS realized_pnl DECIMAL;
ALTER TABLE ualgo_signal ADD COLUMN IF NOT EXISTS outcome TEXT; -- 'won' | 'lost' | null
```

**Implementasyon:**
- `position_manager.py` trade close fonksiyonunda: signal_id'yi bot_trade'e yaz, ualgo_signal'da realized_pnl + outcome güncelle
- Trade "won" = realized_pnl > 0, "lost" = realized_pnl <= 0

### 1.2 Agent Feedback Pipeline

**Event-driven feedback akışı:**
1. Trade kapandığında `message_bus.publish(TOPIC_TRADE_CLOSED, {signal_id, pnl, outcome})` yayınlanır
2. Her agent `TOPIC_TRADE_CLOSED`'a subscribe olur (base_agent.py'de)
3. Agent kendi oyuyla trade sonucunu karşılaştırır
4. Doğruluk oranı agent memory'ye yazılır

**BaseAgent'a eklenen:**
```python
async def on_trade_closed(self, msg: AgentMessage):
    """Handler receives AgentMessage from message_bus, not raw params."""
    signal_id = msg.payload.get("signal_id")
    outcome = msg.payload.get("outcome")
    # Query own vote from ualgo_consensus_vote table
    vote_row = await db_pool.fetchrow(
        "SELECT vote, confidence FROM ualgo_consensus_vote WHERE signal_id = $1 AND agent_name = $2",
        signal_id, self.name
    )
    if not vote_row:
        return
    correct = (vote_row["vote"] == "approve" and outcome == "won") or \
              (vote_row["vote"] == "reject" and outcome == "lost")
    await self.memory.store("accuracy", {"signal_id": signal_id, "correct": correct, "outcome": outcome})
```

**Not:** `position_manager.py` zaten `TOPIC_TRADE_CLOSED` yayınlıyor (line 200, signal_id payload'da mevcut). Yeni çalışma: sadece `ualgo_signal` tablosunda outcome yazımı.

### 1.3 Dynamic Weight Update

- Quant Lab her gece son 30 günlük agent accuracy hesaplar (artık gerçek outcome verisi mevcut)
- Yeni weight = mevcut_weight × (1 + (accuracy - 0.5) × 0.2) — accuracy %50'nin üstündeyse artır, altındaysa düşür
- Güvenlik: weight değişimi max ±10%/gün
- `ualgo_swarm_config` tablosuna yazılır
- DecisionEngine bir sonraki cycle'da otomatik yükler

### 1.4 Indicator-Level Accuracy Tracking

**Yeni tablo:**
```sql
CREATE TABLE ualgo_indicator_accuracy (
    id SERIAL PRIMARY KEY,
    indicator_name TEXT NOT NULL,
    symbol TEXT,
    timeframe TEXT,
    accuracy DECIMAL NOT NULL,
    sample_size INT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE UNIQUE INDEX idx_indicator_acc ON ualgo_indicator_accuracy(indicator_name, symbol, timeframe);
```

- Technical Analyst her trade kapanışında: hangi indikatörler doğru tahmin etti?
- Quant Lab indicator weight'lerini accuracy'ye göre günceller
- Minimum 20 sample gerekli (yetersiz veriye güvenme)

---

## Modül 2: Consensus Mekanizması Düzeltmeleri

### 2.1 Net Confidence Voting

**Mevcut (hatalı):** Sadece APPROVE oyları weighted_confidence'a katılıyor.

**Düzeltme:**
```python
approve_sum = sum(vote.confidence * weight for vote in approves)
reject_sum = sum(vote.confidence * weight for vote in rejects)
net_confidence = (approve_sum - reject_sum) / total_weight
approved = net_confidence >= min_confidence and not hard_veto
```

REJECT oyları artık confidence'ı düşürür — yüksek güvenle REJECT eden agent, signal'ı bloke edebilir.

**`total_weight` tanımı:** Tüm oy veren agent'ların weight toplamı (hem APPROVE hem REJECT dahil). Oy vermeyen agent'lar (timeout, hata) total_weight'e dahil edilmez.

### 2.2 Orchestrator Rol Değişikliği

**Mevcut sorun:** Orchestrator Technical+Alpha confidence'ı blend'leyip sinyal oluşturuyor, sonra Technical ayrıca oy veriyor → Technical'ın etkisi çift. DecisionEngine'de orchestrator weight'i (%15) tanımlı ama orchestrator hiç oy vermiyor (dead weight).

**Düzeltme:** Orchestrator artık sinyal blend'i YAPMAZ, sadece pipeline coordinator. Sinyal yönü ve confidence Round 3'te DecisionEngine tarafından net_confidence ile belirlenir. Orchestrator sadece:
- Round pipeline'ı koordine eder
- R1 → R2 → R3 geçişlerini yönetir
- Final consensus'u DecisionEngine'e gönderir
- Audit trail yazar

### 2.3 Graduated Risk Veto (3 Kademe)

| Kademe | Risk Score | Aksiyon |
|--------|-----------|---------|
| **Yeşil** | < 0.4 | Normal trade, tam pozisyon |
| **Sarı** | 0.4 - 0.7 | Trade izinli, pozisyon %50 küçültülür, SL sıkılaştırılır |
| **Kırmızı** | > 0.7 | Hard veto, trade reddedilir |

**Kill switch kademeleri:**
- Günlük kayıp %3 → sarı kademe (pozisyon küçült)
- Günlük kayıp %5 VEYA drawdown %10 → kırmızı kademe (tam durdur)
- Otomatik recovery: Drawdown %50 geri toparlandığında → sarı kademeye düş
- Recovery check: Risk Sentinel'in 5s döngüsünde kontrol edilir
- `ualgo_kill_switch_state` tablosu güncellenir: `active BOOLEAN` → `level TEXT ('green','yellow','red')` migration gerekli

**DB Migration (036_kill_switch_graduated.sql):**
```sql
ALTER TABLE ualgo_kill_switch_state ADD COLUMN IF NOT EXISTS level TEXT DEFAULT 'green';
-- Mevcut active=true → level='red', active=false → level='green' migrasyonu
UPDATE ualgo_kill_switch_state SET level = CASE WHEN active THEN 'red' ELSE 'green' END;
```

### 2.4 TP/SL Ortak Hesaplama

**Mevcut:** Sadece Technical Analyst hesaplıyor.

**Yeni — Round 2'de ortak hesaplama:**
- Technical: ATR bazlı TP1 (1.5x), TP2 (3x), SL (1x) önerir
- Risk Sentinel: Portfolio risk'e göre düzeltir — drawdown yüksekse SL'i sıkıştır
- Alpha Scout: Sentiment güçlüyse TP2'yi uzat
- Final: Orchestrator en konsensüs değerleri seçer

---

## Modül 3: Round-Based Collaborative Pipeline

### 3.1 Pipeline Engine

**Yeni dosya:** `ai-engine/src/core/pipeline.py`

```python
class RoundPipeline:
    async def execute(self, symbol, timeframe) -> PipelineResult:
        # Round 1: Bağımsız analiz (paralel)
        r1 = await self.round_1(symbol, timeframe)  # timeout: 10s

        # Round 2: Çapraz zenginleştirme (paralel, her agent diğerlerinin R1'ini görür)
        r2 = await self.round_2(r1)  # timeout: 5s

        # Round 3: Final consensus + TP/SL
        r3 = await self.round_3(r2)  # timeout: 3s

        return r3
```

### 3.2 RoundContext (Agent'lar arası paylaşım)

```python
@dataclass
class AgentAnalysis:
    agent_name: str
    direction: str  # "LONG" | "SHORT" | "NEUTRAL"
    confidence: float
    key_levels: dict  # support, resistance, tp1, tp2, sl
    reasoning: dict   # structured: {indicators: {...}, sentiment: {...}}

@dataclass
class RoundContext:
    symbol: str
    timeframe: str
    analyses: dict[str, AgentAnalysis]  # agent_name → analysis
```

### 3.3 Agent R2 Revizyon Mantığı

Her agent `revise(own_r1: AgentAnalysis, context: RoundContext) → AgentAnalysis` metodu ekler:

**Technical Analyst R2:**
- Alpha'nın sentiment'ini kontrol eder
- Sentiment bearish + teknik bullish → güveni düşür (%15-25)
- Sentiment bullish + teknik bullish → güveni artır (%10)

**Alpha Scout R2:**
- Technical'ın yönünü kontrol eder
- Teknik LONG + sentiment nötr → güveni hafif artır
- Teknik SHORT + sentiment bullish → uyarı flag'i

**Risk Sentinel R2:**
- Her iki analizi görür → pozisyon boyutu ve SL/TP önerir
- Volatilite yüksekse → SL sıkılaştır, pozisyon küçült
- Consensus zayıfsa (agent'lar uyuşmuyor) → güveni düşür

### 3.4 Timeout & Fallback

- Agent R2'de timeout'a düşerse → R1 çıktısı olduğu gibi kullanılır
- Tüm R2 timeout → pipeline R1 sonuçlarıyla devam eder (graceful degradation)
- Her round sonucu `ualgo_round_audit` tablosuna yazılır

### 3.5 Round Audit Trail

```sql
CREATE TABLE ualgo_round_audit (
    id BIGSERIAL PRIMARY KEY,
    signal_id BIGINT,
    round_number INT NOT NULL,
    agent_name TEXT NOT NULL,
    input_context JSONB,
    output_result JSONB,
    duration_ms INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_round_audit_signal ON ualgo_round_audit(signal_id, round_number);
```

---

## Modül 4: Market-Adaptive Parameters

### 4.1 SwarmConfig (Hot-Reload)

**Yeni dosya:** `ai-engine/src/core/swarm_config.py`

```python
@dataclass
class SwarmConfig:
    min_consensus_confidence: float = 0.45
    indicator_weights: dict = field(default_factory=lambda: DEFAULT_INDICATOR_WEIGHTS)
    regime_modifiers: dict = field(default_factory=lambda: DEFAULT_REGIME_MODIFIERS)
    risk_thresholds: dict = field(default_factory=lambda: DEFAULT_RISK_THRESHOLDS)
    atr_multipliers: dict = field(default_factory=lambda: DEFAULT_ATR_MULTIPLIERS)
    agent_weights: dict = field(default_factory=lambda: DEFAULT_AGENT_WEIGHTS)

    @classmethod
    async def load_from_db(cls) -> "SwarmConfig":
        # Load from ualgo_swarm_config table, merge with defaults
        ...
```

- Tüm magic number'lar bu config'e taşınır
- DB'den yüklenir (hot-reload, restart gerektirmez)
- Quant Lab tarafından güncellenebilir
- Değişiklik audit log'a yazılır
- Config load atomic: pipeline başında snapshot alınır, çalışma sırasında değişmez
- Feature flag: `pipeline_mode: "round" | "legacy"` — rollout sırasında eski sisteme fallback

**`ualgo_swarm_config` tablo şeması:**
```sql
CREATE TABLE ualgo_swarm_config (
    key TEXT PRIMARY KEY,           -- 'min_consensus_confidence', 'indicator_weights', etc.
    value JSONB NOT NULL,           -- config değeri (scalar veya object)
    updated_by TEXT DEFAULT 'system', -- 'quant_lab' | 'admin' | 'system'
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 4.2 Regime Detection

**3 piyasa rejimi:**

| Regime | Tespit Kriterleri | Parameter Etkisi |
|--------|------------------|------------------|
| **TRENDING** | BB Bandwidth > 0.04, ADX > 25, ATR percentile > 70 | TP uzat (3-5x ATR), SL gevşet |
| **RANGING** | BB Bandwidth < 0.02, ADX < 20, RSI 40-60 | TP kısalt (1-2x ATR), SL sıkılaştır |
| **VOLATILE** | ATR percentile > 90, BB Bandwidth > 0.06 | Pozisyon küçült (%50), SL genişlet |

- Her 5 dakikada hesaplanır (Technical Analyst cycle'ında)
- Regime değişimi audit log'a yazılır
- SwarmConfig regime'e göre farklı parameter seti yükler
- Mevcut `quant_lab._classify_regime()` (performance-based: TRENDING_FAVORABLE, STABLE, vb.) kaldırılır ve bu yeni market-based regime detection ile değiştirilir
- Voting roster (R2 sonrası): Technical Analyst, Alpha Scout, Risk Sentinel (3 agent oy verir; Orchestrator ve Quant Lab oy vermez)

### 4.3 Quant Lab v2 (Nightly Optimization)

Her gece çalışır:
1. **Agent accuracy:** Son 30 günlük trade outcome'ları ile hesapla → weight güncelle. Mevcut Quant Lab `_analyze_agent_accuracy` sorgusu `s.status IN ('won','lost')` kullanıyor ama SignalStatus enum'da won/lost yok. Bu sorgu `s.outcome IN ('won','lost')` olarak güncellenir (yeni outcome kolonu kullanılır)
2. **Indicator accuracy:** Per-indicator win rate → indicator weight güncelle
3. **Regime performance:** Hangi regime'de hangi parametreler iyi çalıştı → regime parameter güncelle
4. **Confidence calibration:** Agent X %80 confidence'ta %55 doğru → overconfident flag
5. **Sonuçları `ualgo_swarm_config`'e yaz** → ertesi gün otomatik yüklenir

---

## Modül 5: Risk Management v2

### 5.1 Half-Kelly Position Sizing

**Mevcut:** Sabit %2 risk per trade.

**Yeni:**
```python
def kelly_position_size(win_rate, avg_win, avg_loss, balance):
    kelly = win_rate - ((1 - win_rate) / (avg_win / avg_loss))
    half_kelly = kelly / 2  # Daha konservatif
    risk_pct = max(0.005, min(0.03, half_kelly))  # Min %0.5, Max %3
    return balance * risk_pct
```

- Son 50 trade'den hesaplanır
- Kayıp serisi (3+ ardışık): Kelly'yi %50 düşür
- Kazanç serisi (5+ ardışık): Kelly'yi %25 artır (max'ı geçemez)
- Yetersiz veri (< 20 trade): default %1.5 kullanılır

### 5.2 Slippage-Aware Risk

- Her trade'e %0.3 slippage buffer eklenir
- Gerçek slippage kaydedilir: `abs(fill_price - target_price) / target_price`
- Ortalama slippage hesaplanır → risk hesabında kullanılır
- `bot_trade` tablosuna `slippage_pct DECIMAL` kolonu eklenir

### 5.3 Concentration Check Fix

**Mevcut sorun:** Position COUNT'a bakıyor, notional VALUE'ya değil.

**Düzeltme:**
```python
def check_concentration(symbol, proposed_notional, total_portfolio_value):
    symbol_notional = get_symbol_total_notional(symbol) + proposed_notional
    ratio = symbol_notional / total_portfolio_value
    return ratio <= 0.25  # Max %25 per symbol
```

---

## DB Migration'lar Özet

| Migration | İçerik |
|-----------|--------|
| `032_signal_outcome_mapping.sql` | bot_trade.signal_id FK + ualgo_signal outcome fields |
| `033_indicator_accuracy.sql` | ualgo_indicator_accuracy tablosu |
| `034_swarm_config.sql` | ualgo_swarm_config (hot-reload config) |
| `035_round_audit.sql` | ualgo_round_audit (pipeline audit trail) |
| `036_kill_switch_graduated.sql` | ualgo_kill_switch_state.level kolonu (green/yellow/red) |
| `037_slippage_tracking.sql` | bot_trade.slippage_pct kolonu |

## Yeni & Güncellenen Dosyalar

```
ai-engine/src/
├── core/
│   ├── pipeline.py          ← YENİ: Round-based pipeline engine
│   ├── swarm_config.py      ← YENİ: SwarmConfig hot-reload
│   ├── decision_engine.py   ← GÜNCELLEME: net_confidence, graduated veto
│   ├── memory.py            ← GÜNCELLEME: accuracy tracking, pattern detection
│   └── message_bus.py       ← GÜNCELLEME: priority, timeout
├── agents/
│   ├── orchestrator.py      ← GÜNCELLEME: pipeline coordinator, kendi oyu yok
│   ├── technical_analyst.py ← GÜNCELLEME: R2 revizyon, indicator accuracy
│   ├── alpha_scout.py       ← GÜNCELLEME: R2 revizyon, feedback integration
│   ├── risk_sentinel.py     ← GÜNCELLEME: graduated veto, Kelly sizing, TP/SL ortaklık
│   ├── quant_lab.py         ← GÜNCELLEME: outcome mapping, weight update, regime detection
│   └── base_agent.py        ← GÜNCELLEME: trade outcome subscription, accuracy tracking
├── models/
│   └── signal.py            ← GÜNCELLEME: outcome fields, structured reasoning
├── services/
│   └── bot/
│       └── position_manager.py ← GÜNCELLEME: trade close'da signal outcome yazma
```

## Modül Bağımlılık Grafiği

```
Modül 1 (Learning Loop) ──┐
                          ├──→ Modül 3 (Pipeline) ──→ Modül 4 (Market-Adaptive)
Modül 2 (Consensus Fix) ──┘                                    │
                                                                ↓
                                                    Modül 5 (Risk v2)
```

- Modül 1 ve 2 paralel yapılabilir (bağımsız)
- Modül 3, hem 1 hem 2'ye bağımlı (feedback + fixed consensus gerekli)
- Modül 4, Modül 3'e bağımlı (pipeline regime-aware config yüklemeli)
- Modül 5, Modül 4'e bağımlı (Kelly sizing, config-driven thresholds)

## Kapsam Dışı

- Agent'lara ML/deep learning modeli eğitme (supervised model training pipeline)
- Claude/Gemini API ile agent reasoning (LLM-powered analysis)
- Yeni agent türleri ekleme (Macro Analyst, Correlation Tracker — ilerideki fazda)
- Frontend agent dashboard (Faz 3B olarak ayrı spec)
- Real-time agent tartışma UI (web UI'da war room — ilerideki faz)
