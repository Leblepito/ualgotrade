# SEO and Marketing Automation Architecture Design

## 1. Overview
Bu doküman, u2Algo platformu için otonom SEO ve pazarlama (marketing) operasyonlarını yönetecek yapay zeka ajan sisteminin (agent teams) mimarisini tanımlar. Sistem, "Subagent-Driven Development" prensiplerine uygun olarak, belirli görevlere odaklanmış alt ajanlardan (subagents) oluşan bir "Marketing Swarm" yapısı kurmayı hedefler.

## 2. Goals & Objectives
*   **Otonom İçerik Üretimi:** Kripto para, algoritmik ticaret ve u2Algo'nun özellikleri hakkında SEO uyumlu blog yazıları, eğitim materyalleri ve sosyal medya gönderileri üretmek.
*   **SEO Optimizasyonu:** Web sitesinin organik arama görünürlüğünü artırmak için sürekli anahtar kelime analizi, rakip analizi ve on-page optimizasyon önerileri sunmak.
*   **Çok Dilli Destek:** Mevcut i18n yapısına (EN, TR, TH, AR, RU, ZH) entegre olarak içerikleri hedef dillere otomatik olarak yerelleştirmek.
*   **Pazarlama Otomasyonu:** Sosyal medya platformlarında (Twitter, Telegram) otomatik paylaşım yapmak ve e-posta bültenleri hazırlamak.

## 3. Architecture: The Marketing Swarm
Mevcut `ai-engine` yapısına (Alpha Scout, Technical Analyst, vb.) benzer şekilde, SEO ve pazarlama için yeni bir ajan takımı (agent team) oluşturulacaktır.

### 3.1. Agent Roles

1.  **SEO Strategist Agent (SEO Stratejisti):**
    *   **Görev:** Arama trendlerini analiz eder, anahtar kelime fırsatlarını belirler (örneğin: "kripto bot", "elliott wave otomatik", "smc indicator").
    *   **Çıktı:** İçerik brief'leri, on-page SEO iyileştirme önerileri (meta etiketler, başlık hiyerarşisi).
    *   **Araçlar:** Google Trends API, SimilarWeb verileri, Search Console API (entegre edilecek).

2.  **Content Creator Agent (İçerik Üreticisi):**
    *   **Görev:** SEO Strategist'ten gelen brief'ler doğrultusunda yüksek kaliteli, teknik açıdan doğru makaleler, blog yazıları ve eğitim içerikleri yazar.
    *   **Çıktı:** Markdown formatında blog yazıları, sosyal medya thread'leri.
    *   **Özellik:** Kripto terminolojisine hakim, u2Algo'nun özelliklerini (5 ajanlı swarm, SMC, Elliott Wave) doğal bir şekilde içeriğe yedirebilir.

3.  **Localization Agent (Yerelleştirme Uzmanı):**
    *   **Görev:** Üretilen içerikleri platformun desteklediği 6 dile (EN, TR, TH, AR, RU, ZH) kültürel nüansları koruyarak çevirir.
    *   **Çıktı:** Çevrilmiş içerik dosyaları (JSON/Markdown).

4.  **Distribution & Marketing Agent (Dağıtım ve Pazarlama):**
    *   **Görev:** Üretilen içerikleri uygun formatlara dönüştürerek (örneğin, uzun bir blog yazısını Twitter thread'ine çevirmek) sosyal medya API'leri üzerinden paylaşır.
    *   **Çıktı:** Zamanlanmış sosyal medya gönderileri, e-posta bülten taslakları.

5.  **Analytics & Review Agent (Analiz ve İnceleme):**
    *   **Görev:** Yayınlanan içeriklerin performansını izler, A/B test sonuçlarını değerlendirir ve stratejiyi optimize etmek için SEO Strategist'e geri bildirim sağlar.

### 3.2. Data Flow

```mermaid
graph TD
    A[SEO Strategist] -->|Content Briefs & Keywords| B(Content Creator)
    B -->|Draft Content| C{Review & Approval}
    C -->|Approved| D[Localization Agent]
    C -->|Needs Revision| B
    D -->|Translated Content| E[Frontend / Blog System]
    D -->|Social Media Copy| F[Distribution Agent]
    F -->|Posts| G((Social Platforms / Email))
    G -->|Performance Data| H[Analytics Agent]
    H -->|Insights| A
```

## 4. Implementation Plan (Subagent-Driven)

Projeyi `subagent-driven-development` becerisini kullanarak aşamalar halinde uygulayacağız:

*   **Phase 1: Foundation (Altyapı):** Frontend'de SEO uyumlu bir blog/makale altyapısı (MDX tabanlı) kurmak. Mevcut `app/sitemap.ts` ve `app/robots.ts` dosyalarını dinamik içerik destekleyecek şekilde güncellemek.
*   **Phase 2: Agent Definitions:** `ai-engine` içerisinde veya ayrı bir modül olarak Marketing Swarm ajanlarının (Python/LangChain veya TypeScript/Vercel AI SDK tabanlı) tanımlanması.
*   **Phase 3: Workflow Automation:** Ajanların birbiriyle iletişim kurmasını sağlayacak orkestrasyonun (örneğin GitHub Actions cron job'ları veya sürekli çalışan bir background service) kurulması.
*   **Phase 4: Integration:** Sosyal medya (Twitter API) ve e-posta (Resend API - mevcut altyapıda var) entegrasyonlarının tamamlanması.

## 5. Next Steps
1. Bu tasarım dokümanını onaylamak.
2. Frontend tarafında blog altyapısını oluşturmak için ilk subagent'ı görevlendirmek.
3. Marketing ajanlarının prompt'larını ve sistem mesajlarını tasarlamak.
