# FileShare 📂

FileShare, kullanıcıların dosya yükleyip paylaşabileceği basit bir **Node.js + Express** tabanlı web uygulamasıdır.  
Görsel arayüz için **EJS** şablon motoru kullanılmaktadır.  

---

## 🚀 Özellikler
- Kullanıcı kayıt ve giriş sistemi
- Dosya yükleme ve indirme
- JSON dosyaları üzerinden basit veri kaydı (`users.json`, `files.json`)
- Statik dosya yönetimi (CSS, JS)
- Kullanıcıya özel upload klasörleri

---

## 📂 Proje Yapısı

data/ -> Kullanıcı ve dosya bilgileri (JSON)
node_modules/ -> Proje bağımlılıkları
public/ -> Statik dosyalar (css, js)
uploads/ -> Kullanıcıların yüklediği dosyalar
views/ -> EJS sayfaları (login, register, dashboard...)
server.js -> Uygulamanın giriş noktası





---

## 🔧 Kurulum
1. Repoyu klonla:
   ```bash
   git clone https://github.com/Ali-Rajeeb/FileShare.git
   cd FileShare


Bağımlılıkları yükle:
npm install

Sunucuyu çalıştır:
node server.js

veya:
npm start

Tarayıcıda aç:
http://localhost:3000


