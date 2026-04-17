---
name: multi-provider-consult
description: Get second opinions from GPT, Gemini, DeepSeek, Groq, or Ollama on architecture decisions, code review, or debugging via SuperAgent MCP delegation
---

# Multi-Provider Consult

Farkli AI model'lerden ikinci gorus al. Mimari kararlar, kod review, debugging veya tasarim tartismalari icin.

## Komutlar

- `/consult gpt [soru/kod]` — OpenAI GPT'den gorus al
- `/consult gemini [soru/kod]` — Google Gemini'den gorus al
- `/consult deepseek [soru/kod]` — DeepSeek'ten gorus al
- `/consult groq [soru/kod]` — Groq'tan gorus al
- `/consult ollama [soru/kod]` — Yerel Ollama model'inden gorus al
- `/consult all [soru/kod]` — Tum mevcut provider'lardan paralel gorus al

## Calisma Mekanizmasi

### Tek Provider

1. Kullanicinin sorusunu/kodunu al
2. Bağlam ekle: mevcut dosya, proje bilgisi, hata mesaji (varsa)
3. SuperAgent MCP `delegate_to_ai` tool'unu cagir:

```
Tool: mcp__superagent__delegate_to_ai
Parameters:
  provider: "openai" | "gemini" | "deepseek" | "groq" | "ollama"
  task: "<kullanicinin sorusu + baglamm>"
  context: "<ilgili kod parcasi>"
```

4. Gelen cevabi formatlayip kullaniciya sun
5. Claude'un kendi gorusunu de ekle — karsilastirma yap

### Tum Provider'lar (all)

1. Mevcut provider'lari kontrol et (`mcp__superagent__provider_list`)
2. Her biri icin paralel `delegate_to_ai` cagrilari yap
3. Cevaplari yan yana tablo olarak sun:

```
=== MULTI-PROVIDER CONSULT ===
Soru: "Bu hedge stratejisinin risk/reward orani uygun mu?"

| Provider | Ozet | Puan |
|----------|------|------|
| Claude | Risk/reward 1:2.5, uygun ama drawdown yuksek | 7/10 |
| GPT | Sharpe ratio dusuk, ATR bazli SL onerir | 6/10 |
| Gemini | Korelasyon riski var, diversifikasyon onerir | 8/10 |
| DeepSeek | Backtesting sonuclari yetersiz, daha fazla veri lazim | 5/10 |

Konsensus: 3/4 model risk yonetimini yeterli buluyor, korelasyon analizi eklenmeli
```

## Kullanim Senaryolari

### Mimari Karar
```
/consult all "u2Algo'da WebSocket state yonetimi icin Redis pub/sub mu yoksa in-memory event bus mu kullanmaliyiz? 50K concurrent user hedefi."
```

### Kod Review
```
/consult gpt "<yapistirilan kod blogu> — Bu order execution pipeline'da race condition var mi?"
```

### Debug Yardimi
```
/consult deepseek "Binance WebSocket baglantisi 30dk sonra kopuyor, reconnect calisiyor ama state kaybi oluyor. Log: <log>"
```

### Strateji Degerlendirme
```
/consult all "RSI divergence + SMC order block confluence stratejisi. Win rate %62, max drawdown %8. Iyilestirme onerileri?"
```

## Provider Gereksinimleri

| Provider | Env Variable | Model |
|----------|-------------|-------|
| OpenAI | `OPENAI_API_KEY` | gpt-4o / gpt-4.1 |
| Gemini | `GEMINI_API_KEY` | gemini-2.5-pro |
| DeepSeek | `DEEPSEEK_API_KEY` | deepseek-chat |
| Groq | `GROQ_API_KEY` | llama-3.3-70b |
| Ollama | (yerel, key gerekmez) | qwen2.5-coder:32b |

Env variable eksikse o provider atlanir ve kullaniciya bilgi verilir.

## Proaktif Kullanim

- Buyuk mimari kararlarda otomatik `/consult all` oner
- Debugging 3+ denemede cozulemediyse `/consult deepseek` oner
- Guvenlik ile ilgili konularda mutlaka ikinci gorus al
- Trading stratejisi degisikliklerinde `/consult all` ile konsensus ara

## Cikti Formati

Her zaman:
1. Provider adini ve kullanilan modeli belirt
2. Cevabi ozetle (max 3 paragraf)
3. Claude'un kendi gorusunu en sonda ekle
4. Eger `all` ise konsensus tablosu olustur
5. Cakisan veya celisen gorusleri vurgula

## Kurallar

- Provider API key yoksa sessizce atla, hata verme
- Her provider'a max 30s timeout
- Kullanicinin kodunu/sirrini disariya gonderirken uyar (hassas veri kontrolu)
- Rate limit'e takilirsa baska provider'a yonlendir
- Ollama sadece yerel ag'da calisir — uzak sunucuda kullanilmaz
