# Katkıda Bulunma Kılavuzu

uAlgoTrade Bot'a katkıda bulunmak istediğiniz için teşekkürler!

---

## 🚀 Hızlı Başlangıç

1. Projeyi fork edin
2. Feature branch oluşturun: `git checkout -b feature/amazing-feature`
3. Değişikliklerinizi commit edin: `git commit -m 'Add amazing feature'`
4. Branch'e push edin: `git push origin feature/amazing-feature`
5. Pull Request açın

---

## 📋 Kodlama Standartları

### Python Style
- PEP 8 uyumlu kod yazın
- Type hints kullanın
- Docstrings ekleyin (Google style)

### Örnek:
```python
def calculate_score(value: float, weight: float = 1.0) -> float:
    """Calculate weighted score.
    
    Args:
        value: Input value (0-100)
        weight: Weight multiplier (default: 1.0)
        
    Returns:
        Weighted score
        
    Raises:
        ValueError: If value is out of range
    """
    if not 0 <= value <= 100:
        raise ValueError("Value must be between 0 and 100")
    return value * weight
```

---

## 🧪 Test Gereksinimleri

- Yeni özellikler için test yazın
- Mevcut testlerin geçtiğinden emin olun

```bash
# Testleri çalıştır
pytest tests/ -v

# Coverage ile
pytest tests/ -v --cov=.
```

---

## 📝 Commit Mesajları

### Format:
```
<type>(<scope>): <description>

[optional body]
```

### Tipler:
- `feat`: Yeni özellik
- `fix`: Bug fix
- `docs`: Dokümantasyon
- `refactor`: Refactoring
- `test`: Test ekleme
- `chore`: Bakım işleri

### Örnekler:
```
feat(smc): add liquidity sweep detection
fix(paper_trader): fix PnL calculation for short positions
docs(readme): update installation instructions
```

---

## 🐛 Bug Raporu

Bug raporlarken şunları ekleyin:

1. Python versiyonu
2. İşletim sistemi
3. Hata mesajı (tam)
4. Tekrarlama adımları
5. Beklenen davranış

---

## 💡 Özellik Önerisi

Yeni özellik önerirken:

1. Kullanım senaryosu açıklayın
2. Mevcut alternatifler
3. Potansiyel implementasyon

---

## 📁 Proje Yapısı

Katkı yaparken modül organizasyonuna uyun:

- `core/`: Temel sistem bileşenleri
- `analysis/`: Analiz motorları
- `trading/`: Trading işlemleri
- `utils/`: Yardımcı fonksiyonlar
- `tests/`: Test dosyaları
- `docs/`: Dokümantasyon

---

## ⚠️ Önemli Notlar

1. **Güvenlik**: API key veya hassas bilgi içeren kod commit etmeyin
2. **Test**: Live trading ile ilgili değişiklikleri extra dikkatli test edin
3. **Backward Compatibility**: Breaking change yapmaktan kaçının

---

Teşekkürler! 🎉
