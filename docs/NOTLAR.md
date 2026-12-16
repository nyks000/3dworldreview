# 3dworldreview (Ehliyet Rota 3D) — Notlar (Source of Truth)
Son güncelleme: 16.12.2026

> Proje anayasası ve çalışma kuralları için kök dizindeki [GEMINI.md](../GEMINI.md) dosyasına bak.

---

## Faz Durumu

| Faz | Ne | Durum |
|---|---|---|
| **Faz 1** | Konya ehliyet sınavı KML (`12_Ara_2026_16_15_20.kml` — `724` nokta, `10,55 km`, `2` duraklama) verisinin `route-data.js` içine aktarılması ve ilk 3D harita/rota oynatıcı prototipi | ✅ Tamamlandı |
| **Faz 2** | **Sıfır-AI-Slop Mobil-Öncelikli Yeniden Tasarım & `/admin` Ayrımı:** Quiz, otomatik dönüş uyarısı, gereksiz telemetry ve emojilerin kaldırılması; özel mat SVG ikon + istasyon sticker'ları; `Harita (OSM)` ve `FPV` açısının kaldırılıp yalnızca **Uydu + `DRN` / `2D`** modlarının bırakılması; `/` açılışında otomatik takip; `360×740` & `390×844` mobil uyumluluk doğrulaması | ✅ Tamamlandı |
| **Faz 3** | **Firebase Altyapısı (`ehliyet-3dworldreview`):** Firebase Hosting + Cloud Firestore Standard (`europe-west3`) + tek şifreli `/admin` Auth kapısı + `firestore-rules-author` ile sıkı şema doğrulamalı `firestore.rules` + **`Çıkmaz Sokak` (`deadend`)** istasyon tipi + önbellek (`no-cache` + `?v=`) düzeltmesi | ✅ Tamamlandı |
| **Faz 4** | **Mobil 60 FPS Performans Paketi:** Mobilde tek uydu katmanı, varsayılan kapalı 3D arazi, `pixelRatio <= 1.5`, `antialias: false`, blur/drop-shadow kaldırma, GPU `line-gradient` rota boyama ve boşta sıfır redraw | ✅ Tamamlandı |
| **Faz 5** | **Overture Maps 3D Mahalle Binaları + Three.js 3D Animasyonlu Araba:** `2026-11-18.0/buildings.pmtiles` tüm mahalle binaları + güneş yönlü aydınlatma + zoom-adaptive ölçekli, tekerlek/direksiyon animasyonlu, konum halkalı ve mavi yön oklu Three.js 3D araba (`car3d.js`) | ✅ Tamamlandı |
| **Faz 6** | **Kavşak Çıkış Testi (`322213233`) + Çift Rota (`1. Rota` / `2. Rota`) + GTA/RDR2 Tarzı Harita Notları:** Üst çubuktan tek tıkla rota geçişi (`route1` 10,55 km / `route2` 10,78 km, her rotaya özel 9 kavşak dizisi: `3-2-2-2-1-3-2-3-3` ve `2-1-2-2-1-3-2-3-3`), ortak/rotaya özel Firestore pin kapsamı (`routeId`, `showOnMap`) ve harita üzerinde sürekli görünen açılır/kapanır etiketler | ✅ Tamamlandı |

---

## Canlı Sistem & Altyapı Özeti
- **Canlı Öğrenci Ekranı:** https://ehliyet-3dworldreview.web.app
- **Canlı Hoca Paneli:** https://ehliyet-3dworldreview.web.app/admin
- **Firebase Console:**
  - Genel Bakış: https://console.firebase.google.com/project/ehliyet-3dworldreview/overview
  - Firestore Veritabanı (`europe-west3`): https://console.firebase.google.com/project/ehliyet-3dworldreview/firestore/databases/-default-/data
  - Authentication (Admin hesabı: `hoca@3dworldreview.app`, `UID: dld6pFtATJd0XL3SSz7d70hvUG82`): https://console.firebase.google.com/project/ehliyet-3dworldreview/authentication/users
  - Hosting: https://console.firebase.google.com/project/ehliyet-3dworldreview/hosting/sites
- **Temizlik Notu:** Firebase Console'da ilk yarım kalan denemeden kalan içi boş **`rota-3dworldreview`** projesi duruyor; istenirse Console -> Project settings -> Delete project ile güvenle silinebilir (asıl çalışan proje **`ehliyet-3dworldreview`**).
- **Firestore Veri Modeli (`pins/{pinId}`):**
  - Zorunlu alanlar: `{ type, title, note, lat, lon, dist, updatedAt }`
  - İsteğe bağlı alanlar (eski belgelerle uyumlu): `routeId` (`'all' | 'route1' | 'route2'`, varsayılan `'all'`), `showOnMap` (`bool`, varsayılan `true`).
  - İzin verilen `type` değerleri (`8` adet): `parallel` (Paralel Park), `lpark` (L Park), `reverse` (25m Geri), `brake` (Ani Fren), `hill` (Yokuş Kalkış), `deadend` (Çıkmaz Sokak), `caution` (Dikkat), `note` (Not).
  - Kurallar: Herkes okuyabilir (`allow read: if true`), yazma/silme sadece `UID == dld6pFtATJd0XL3SSz7d70hvUG82` ile sınırlıdır.

---

## Dosya Haritası
| Dosya | Görev |
|---|---|
| [index.html](../index.html) & [app.js](../app.js) | Öğrenci 3D rota takip ekranı (`/`): otomatik oynatma, `DRN`/`2D` kamera, katman menüsü, Street View, Google Earth `.kml` indirme, canlı Firestore istasyon çekmecesi |
| [admin/index.html](../admin/index.html) & [admin/admin.js](../admin/admin.js) | Şifre korumalı Hoca Paneli (`/admin`): haritadan/konumdan canlı pin ekleme, düzenleme, silme, KML duraklamalarını pine çevirme, JSON yedek alma/yükleme |
| [shared.js](../shared.js) | Ortak MapLibre 3D harita fabrikası, Overture Maps `pmtiles` katmanları, GPU `line-gradient` rota ilerlemesi, jeodezik hesaplar, SVG ikon/sticker kütüphanesi, Google Earth `gx:Tour` KML üreticisi |
| [car3d.js](../car3d.js) | Three.js `CustomLayerInterface` 3D animasyonlu araba: zoom-adaptive ölçek, beyaz konum halkası, mavi yön oku, dönen ön tekerlekler, viraj yatması, fren lambaları |
| [firebase-client.js](../firebase-client.js) | Firebase Auth + Firestore `onSnapshot` canlı abonelik ve CRUD sarmalayıcısı (şifre içermez) |
| [route-data.js](../route-data.js) | Konya direksiyon 1. ve 2. rota verileri (`route1`: `724` nokta / `10552.54 m`, `route2`: `750` nokta / `10778.49 m`) |
| [style.css](../style.css) | Mobil-öncelikli (`360px+`), sıfır emoji/neon mat koyu arayüz stilleri |
| [firestore.rules](../firestore.rules) & [firestore.indexes.json](../firestore.indexes.json) | `firestore-rules-author` tarafından üretilen güvenlik kuralları ve indeksler |
| [firebase.json](../firebase.json) & [.firebaserc](../.firebaserc) | Firebase proje bağlaması, Hosting `trailingSlash: true`, `no-cache` başlıkları, Auth sağlayıcı ayarı |
| [pins.json](../pins.json) | Eski statik yedek / şablon (`[]`) |

---

## Kilitlenen Kararlar (Neden'iyle)
- **Türkiye 3D Fotogrametri & Google Maps Durumu:** Google Earth / Photorealistic 3D Tiles şu an Türkiye şehirlerini (Konya dahil) 3D bina ağı olarak kapsamıyor; ancak Google Maps 2D Uydu API'sinde aylık `100.000` ücretsiz karo hakkı var (ayrıca Google AI Ultra hesabına dahil **Google Developer Program Premium** üyeliğinden aylık **\$100 Google Cloud kredisi** — Firebase ve Google Maps Platform'da geçerli — aktif edilebilir; Ultra'daki **30 hakkı** ise Firebase Studio workspace limitidir). Ücretsiz başlangıç için harita katmanında Esri `World_Imagery` + AWS Terrarium DEM + Overture Maps 3D binaları seçildi.
- **`Esri Clarity` Yerine Standart `World_Imagery`:** `clarity.maptiles.arcgis.com` yüksek zoom'da `wayback.maptiles.arcgis.com`'a yönlendirip karo düşürdüğü için kararlı çalışan `server.arcgisonline.com/.../World_Imagery` kullanıldı; `fog-ground-blend: 0.12` ile ufuk sisi azaltıldı.
- **OpenFreeMap Yerine Overture Maps (`2026-11-18.0/buildings.pmtiles`):** OpenFreeMap'te Konya'nın sınav bölgesindeki binaların çoğu eksikti; Overture Maps tüm mahalleyi 3D çıkarttığı için `pmtiles@3.2.0` ile doğrudan tarayıcıdan çekildi.
- **Statik `pins.json` Yerine Canlı Firestore + Tek Şifre Auth:** Hocanın telefonundan eklediği pinlerin anında tüm öğrencilerde görünmesi için ücretsiz Spark planda Firestore + `hoca@3dworldreview.app` Auth kuruldu.
- **2D / Drone Görünürlüğü için Zoom-Adaptive `car3d.js`:** Sabit gerçek metre ölçeğinde araba `2D` (`zoom 15.8`) modunda 3x7 px noktaya düşüp kayboluyordu; `render()` içinde `getZoom()`'a göre otomatik büyüyen ölçek, yerden `0.35 m` yükseltme ve altında beyaz halka + mavi yön oku eklendi.
- **Hosting Cache & `/admin` Yönlendirmesi:** Firebase'de manuel `redirects: /admin -> /admin/` sonsuz 301 döngüsü yaptığı için kaldırılıp `"trailingSlash": true` kullanıldı; varsayılan 1 saatlik önbelleğin güncellemeleri gizlememesi için `Cache-Control: no-cache` + `?v=N` eklendi.

---

## Sıradaki Adımlar & Ürün Yol Haritası (Konuşulanlar)
1. **Gerçek İstasyonların Pinlenmesi:** Togan/Hoca https://ehliyet-3dworldreview.web.app/admin üzerinden parkurun gerçek `Paralel Park`, `L Park`, `25m Geri`, `Ani Fren`, `Yokuş Kalkış` ve `Çıkmaz Sokak` noktalarını pinleyecek.
2. **İleri 3D Yükseltme Seçenekleri (İstendiğinde Seçilecek):**
   - *Seçenek A — Mapbox Standard 3D:* Gerçek güneş gölgeleri, 3D ağaçlar ve akşamüstü ışıklandırması (ayda `50.000` yükleme ücretsiz, ücretsiz Mapbox token gerekir).
   - *Seçenek B — Park Pinlerinde Adım Adım 3D Manevra Animasyonu:* Pinin üstüne basınca dubalar/kaldırım/dönen 3D direksiyon/ayna açısıyla Paralel Park, L Park, Çıkmaz Sokak öğretici sahne açılması.
   - *Seçenek C — GPS Senkronlu Gerçek Sürüş Videosu:* Parkurun telefon/360° kamera videosunun GPS zamanıyla senkronlanıp alt tarafta 3D harita ile birlikte akması (sıfır API maliyeti, sürücü kurslarına B2B satışta yüksek gerçekçilik).
3. **Sürücü Kurslarına Satış (B2B SaaS) Fikirleri:** Çoklu kurs/parkur seçimi, kuruma özel logo ve özel domain (Firebase Hosting'de ücretsiz + otomatik SSL), `/admin`'den yeni KML yükleme, istasyonlara hocanın kısa sesli not kaydı, öğrenci erişim kodu.

---

## Başka PC'de Devam Etme Rehberi
1. Repoyu çek / güncelle: `git pull origin main`
2. Firebase'e oturum aç (deploy gerektiğinde): `npx -y firebase-tools@latest login`
3. Hosting yayın komutu (`C:\...\3dworldreview` içinden):
   `npx -y firebase-tools@latest deploy --only hosting --project ehliyet-3dworldreview --non-interactive`
4. Firestore kural güncellemesi gerekirse önce `firestore-rules-author` ile `firestore.rules` güncellenir, sonra `--only firestore:rules,hosting` ile yayınlanır.
