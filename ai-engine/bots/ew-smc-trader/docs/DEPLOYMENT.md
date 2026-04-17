# Deployment Kılavuzu

Bu kılavuz, uAlgoTrade Bot'u production ortamında çalıştırmak için gereken adımları açıklar.

---

## 📋 Gereksinimler

### Minimum Sistem
- **CPU**: 1 core
- **RAM**: 1 GB
- **Disk**: 5 GB
- **OS**: Ubuntu 20.04+ / Debian 11+
- **Python**: 3.9+

### Önerilen Sistem
- **CPU**: 2 core
- **RAM**: 2 GB
- **Disk**: 20 GB (log ve data için)
- **Network**: Stabil internet bağlantısı

---

## 🚀 Kurulum Adımları

### 1. Sunucu Hazırlığı

```bash
# Sistem güncelle
sudo apt update && sudo apt upgrade -y

# Python ve gerekli paketleri kur
sudo apt install python3 python3-pip python3-venv git -y
```

### 2. Projeyi Kopyala

```bash
# Proje dizini oluştur
mkdir -p /opt/trading
cd /opt/trading

# Projeyi kopyala (veya git clone)
cp -r /path/to/u2algo_bot .
cd u2algo_bot
```

### 3. Virtual Environment

```bash
# venv oluştur
python3 -m venv venv

# Aktive et
source venv/bin/activate

# Bağımlılıkları kur
pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Yapılandırma

```bash
# Environment dosyası
cp .env.example .env
nano .env

# Config dosyası (gerekirse)
nano config/config.yaml
```

### 5. Dizin İzinleri

```bash
# Log ve data dizinleri
mkdir -p logs data
chmod 755 logs data

# Güvenlik için
chmod 600 .env
```

---

## 🔧 Systemd Service (Önerilen)

Bot'u arka planda sürekli çalıştırmak için systemd service oluşturun.

### 1. Service Dosyası Oluştur

```bash
sudo nano /etc/systemd/system/u2algo.service
```

```ini
[Unit]
Description=uAlgoTrade Trading Bot
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/trading/u2algo_bot
ExecStart=/opt/trading/u2algo_bot/venv/bin/python main.py --mode paper
Restart=always
RestartSec=10
EnvironmentFile=/opt/trading/u2algo_bot/.env

# Logging
StandardOutput=append:/opt/trading/u2algo_bot/logs/service.log
StandardError=append:/opt/trading/u2algo_bot/logs/service_error.log

# Resource limits
MemoryMax=1G
CPUQuota=50%

[Install]
WantedBy=multi-user.target
```

### 2. Service'i Başlat

```bash
# Systemd reload
sudo systemctl daemon-reload

# Service'i başlat
sudo systemctl start u2algo

# Otomatik başlatma
sudo systemctl enable u2algo

# Durum kontrolü
sudo systemctl status u2algo
```

### 3. Service Yönetimi

```bash
# Durdur
sudo systemctl stop u2algo

# Yeniden başlat
sudo systemctl restart u2algo

# Logları izle
journalctl -u u2algo -f
```

---

## 📊 Monitoring

### Log İzleme

```bash
# Ana loglar
tail -f /opt/trading/u2algo_bot/logs/bot_*.log

# Error logları
tail -f /opt/trading/u2algo_bot/logs/errors_*.log

# Service logları
journalctl -u u2algo -f --no-pager
```

### Performance İzleme

```bash
# CPU/Memory kullanımı
htop -p $(pgrep -f "python main.py")

# Disk kullanımı
du -sh /opt/trading/u2algo_bot/data/
du -sh /opt/trading/u2algo_bot/logs/
```

### Cron ile Günlük Rapor

```bash
# Crontab düzenle
crontab -e

# Her gün 00:00'da rapor
0 0 * * * cat /opt/trading/u2algo_bot/data/performance_log.csv | tail -1 >> /var/log/trading_daily.log
```

---

## 🔒 Güvenlik

### Firewall

```bash
# UFW yapılandır (sadece SSH)
sudo ufw allow ssh
sudo ufw enable
```

### API Key Güvenliği

1. **Read-only keys kullan** - Trade yetkisi verme (paper mode için gerekli değil)
2. **IP whitelist** - Binance'de sunucu IP'sini whitelist'e ekle
3. **Environment variables** - Keyleri asla kod içine yazma

### Dosya Güvenliği

```bash
# Hassas dosyaların izinleri
chmod 600 .env
chmod 600 config/config.yaml

# .env dosyasını git'e ekleme
echo ".env" >> .gitignore
```

---

## 💾 Backup

### Manuel Backup

```bash
# Backup script
#!/bin/bash
DATE=$(date +%Y%m%d)
BACKUP_DIR=/backup/trading

mkdir -p $BACKUP_DIR
tar -czf $BACKUP_DIR/u2algo_$DATE.tar.gz \
    /opt/trading/u2algo_bot/data \
    /opt/trading/u2algo_bot/config \
    /opt/trading/u2algo_bot/.env
```

### Otomatik Backup (Cron)

```bash
# Her gün backup
0 2 * * * /opt/trading/backup.sh
```

---

## 🔄 Güncelleme

```bash
# Service durdur
sudo systemctl stop u2algo

# Backup al
tar -czf backup_$(date +%Y%m%d).tar.gz data config .env

# Güncelle (git ile)
git pull origin main

# Bağımlılıkları güncelle
source venv/bin/activate
pip install -r requirements.txt

# Service başlat
sudo systemctl start u2algo
```

---

## 🆘 Sorun Giderme

### Service Başlamıyor

```bash
# Hata loglarına bak
journalctl -u u2algo -n 50 --no-pager

# Manuel test
cd /opt/trading/u2algo_bot
source venv/bin/activate
python main.py --test
```

### Memory Leak

```bash
# Memory kullanımını izle
watch -n 5 'ps aux | grep python | grep main.py'

# Gerekirse restart
sudo systemctl restart u2algo
```

### Log Dosyaları Çok Büyük

Log rotation otomatik yapılıyor ama manuel temizlik için:

```bash
# 30 günden eski logları sil
find /opt/trading/u2algo_bot/logs -name "*.log" -mtime +30 -delete
```

---

## 📋 Checklist

- [ ] Sunucu hazır
- [ ] Python 3.9+ kurulu
- [ ] Proje kopyalandı
- [ ] venv oluşturuldu
- [ ] Bağımlılıklar kuruldu
- [ ] .env yapılandırıldı
- [ ] config.yaml kontrol edildi
- [ ] Test modu çalıştırıldı
- [ ] Systemd service oluşturuldu
- [ ] Service başlatıldı
- [ ] Backup ayarlandı
- [ ] Monitoring aktif
