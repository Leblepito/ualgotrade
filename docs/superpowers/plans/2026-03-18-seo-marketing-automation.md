# SEO and Marketing Automation Implementation Plan

## Overview
Bu plan, u2Algo platformu için SEO ve pazarlama otomasyonu sağlayacak "Marketing Swarm" yapısının ve gerekli frontend altyapısının kurulmasını detaylandırır. Subagent-driven development yaklaşımı ile her bir görev ayrı bir ajan tarafından yürütülecektir.

## Task 1: Frontend Blog/Article Infrastructure
**Goal:** SEO uyumlu içeriklerin yayınlanabileceği dinamik bir blog altyapısı kurmak.
**Context:** Mevcut Next.js 15+ frontend yapısına entegre edilecek. İçerikler MDX formatında veya basit bir JSON yapısında tutulabilir.
**Steps:**
1. `frontend/app/blog` dizinini oluştur.
2. `[slug]/page.tsx` yapısı ile dinamik routing kur.
3. MDX desteği ekle (veya mevcut markdown bileşenlerini kullan).
4. `app/sitemap.ts` dosyasını blog yazılarını da kapsayacak şekilde dinamik hale getir.
5. Her blog yazısı için dinamik meta etiketler (title, description, og:image) oluştur.

## Task 2: SEO Strategist Agent Definition
**Goal:** Anahtar kelime ve içerik fikirleri üreten ilk ajanı tanımlamak.
**Context:** `ai-engine` dizini altında `agents/marketing` klasörü oluşturulacak.
**Steps:**
1. `ai-engine/src/agents/marketing/seo_strategist.py` dosyasını oluştur.
2. Ajanın sistem prompt'unu tanımla (Kripto, algoritmik trading odaklı).
3. Haftalık içerik planı üretecek bir metod (`generate_weekly_plan`) yaz.

## Task 3: Content Creator Agent Definition
**Goal:** SEO Strategist'ten gelen brief'leri alıp tam teşekküllü makaleler yazan ajanı oluşturmak.
**Context:** Teknik detaylara (SMC, Elliott Wave) hakim olmalı.
**Steps:**
1. `ai-engine/src/agents/marketing/content_creator.py` dosyasını oluştur.
2. Ajanın sistem prompt'unu u2Algo özelliklerini vurgulayacak şekilde ayarla.
3. MDX formatında çıktı verecek `write_article(brief)` metodunu yaz.

## Task 4: Localization Agent Integration
**Goal:** Üretilen içerikleri platformun desteklediği diğer 5 dile çevirmek.
**Context:** Mevcut i18n yapısına uygun çeviri yapmalı.
**Steps:**
1. `ai-engine/src/agents/marketing/localization_agent.py` dosyasını oluştur.
2. İngilizce metni alıp TR, TH, AR, RU, ZH dillerine çevirecek yapıyı kur.

## Task 5: Orchestration Workflow
**Goal:** Tüm bu ajanların belirli aralıklarla (örn: haftada bir) otomatik çalışmasını sağlamak.
**Context:** Basit bir Python script'i veya FastAPI endpoint'i üzerinden tetiklenebilir.
**Steps:**
1. `ai-engine/src/workflows/marketing_workflow.py` oluştur.
2. SEO Strategist -> Content Creator -> Localization zincirini kur.
3. Üretilen içerikleri `frontend/content/blog` dizinine kaydedecek mekanizmayı yaz.
