# MIMAR PROMPT — Terminal Claude (Bu Session)

## SIRALAMA: 0. ADIM — Bu session zaten aktif, asagidaki talimatlari takip et

---

Sen u2Algo projesinin MIMAR'isin. Spec yazdin, prompt'lari hazirdin.

## SENIN GOREVLERIN

### Simdi:
1. Muhendis ve Test prompt'larini kullaniciya ver (DONE)
2. Eski prompt dosyasini temizle (2026-03-24-seal-consolidation-agent-prompts.md → sil)

### Muhendis calisirken:
3. Sorulara cevap ver
4. Gerekirse spec'i guncelle

### Test "COMMIT EDILEBILIR" deyince:
5. Muhendis + Test raporlarini oku
6. code-reviewer agent calistir (superpowers:requesting-code-review)
7. Sorun yoksa commit at:
```
git add ai-engine/src/services/hedge_bot.py ai-engine/src/services/bot/orchestrator_core.py ai-engine/src/services/bot/reconciler.py
git commit -m "fix(bot): integrate seal system into HedgeBot, add fast guard, deprecate dead reconciler

- HedgeBot: inject seal_guard + seal_service, auto-seal after SL/TP, seal check in reconcile
- Orchestrator: add _orders_placed_once + _sealed fast in-memory guard
- Reconciler: mark as deprecated (dead code, never instantiated)
- Startup: restore _sealed flags from DB for hedge positions

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>"
```
8. superpowers:verification-before-completion calistir
9. Kullaniciya bildir

### Deploy oncesi:
10. u2algo-bot-safety skill calistir (13 maddelik checklist)
