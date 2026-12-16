# 3dworldreview (Ehliyet Rota 3D) — Proje Anayasası (`GEMINI.md`)

## 1. Proje Kimliği
- **Vizyon:** Konya direksiyon sınavı parkurlarını (1. Rota: 10,55 km / 724 nokta ve 2. Rota: 10,78 km / 750 nokta) 3D drone bakışıyla araba takip ederek gösteren, hocanın `/admin` üzerinden canlı pinleyip not bırakabildiği ve harita üzerinde kalıcı not etiketleri sunan web uygulaması.
- **Canlı Adresler (Firebase Hosting):**
  - Öğrenci Görünümü: `https://ehliyet-3dworldreview.web.app`
  - Hoca Paneli (Şifreli): `https://ehliyet-3dworldreview.web.app/admin`
- **GitHub Reposu:** `https://github.com/nyks000/3dworldreview.git` (`main` dalı)
- **Firebase Proje ID:** `ehliyet-3dworldreview` (Cloud Firestore `europe-west3` + Firebase Auth + Firebase Hosting)
- **Canlı Hafıza (Source of Truth):** Güncel durum, kilitlenen kararlar ve sıradaki adımlar yalnızca [docs/NOTLAR.md](docs/NOTLAR.md) içinde tutulur.

---

## 2. Çalışma Şeklimiz ve Ortak Dil (Togan & Antigravity)
- **İletişim Tarzı:** Samimi, kısa, doğrudan ve sade Türkçe; gereksiz teknik jargondan veya süslü laflardan kaçınılır.
- **Soru vs Uygulama Sınırı:**
  - *"düşünelim"*, *"merak ettim"*, *"nasıl yaparız?"*, *"sence?"* → **Sadece fikir ve plan verilir; koda veya canlı ortama dokunulmaz.**
  - *"yapalım"*, *"ekle"*, *"kaldır"*, *"düzelt"*, *"push at"* → Doğrudan uygulanır, doğrulanır ve sonucu raporlanır.
- **Son Tuş Togan'da:** Açıkça istenmeden **asla `git commit` veya `git push` çalıştırılmaz.**
- **Sıfır "AI Slop" & Mobil Öncelikli Tasarım Kuralı:**
  - Arayüzde **emoji yasaktır**, neon parlayan rozet / yeşil canlı nokta / kalabalık dashboard kartı yasaktır.
  - Tüm ikonlar ve harita pinleri özel sade geometrik **SVG** olarak (`shared.js` içindeki `ICONS` ve `STATION_TYPES`) çizilir; mat koyu yüzeyler (`#111318`, `#15181f`) kullanılır.
  - Ekranın **%85+'ı saf harita** kalmalıdır; dar telefonlarda (`360×740` ve `390×844`) sıfır yatay taşma (`scrollWidth <= innerWidth`) korunur.

---

## 3. Mimari ve Teknik Kırmızı Çizgiler
1. **Build Aracı Yok — Saf Vanilla ES Modules:**
   - Derleyici/bundler (`vite`, `webpack`, `npm install`) kullanılmaz; dosyalar doğrudan ES modülleri ve CDN kütüphaneleriyle çalışır (`MapLibre GL JS 4.7.1`, `pmtiles 3.2.0`, `Three.js 0.170.0`, `Firebase Web SDK 11.6.1`).
2. **Harita, Kamera ve 3D Sahne Sözleşmesi (`shared.js` & `car3d.js`):**
   - **Yalnızca Uydu Görünümü:** Esri `World_Imagery` kullanılır (`clarity.maptiles.arcgis.com` wayback yönlendirmesinde hata verdiği için kullanılmaz). `Harita (OSM)` modu ve `FPV` kamera açısı kasıtlı olarak kaldırılmıştır.
   - **Kamera Modları:** Sadece **`DRN` (`Drone`, varsayılan: `pitch 62°`, `zoom 17.5`)** ve **`2D` (`pitch 0°`, `zoom 15.8`)** bulunur. Öğrenci ekranı (`/`) açılışta otomatik takiple (`setPlaying(true)`) başlar; `/admin` duraklatılmış başlar.
   - **3D Binalar:** Ücretsiz **Overture Maps** (`2026-11-18.0/buildings.pmtiles`) `pmtiles://` protokolü üzerinden `3d-buildings` + `3d-building-parts` olarak yüklenir.
   - **3D Araba (`car3d.js`):** MapLibre `CustomLayerInterface` (`renderingMode: '3d'`) içinde Three.js ile çizilir; `zoom`-a bağlı otomatik ölçekleme, beyaz/mavi konum halkası, dönen ön tekerlekler, viraj yatması ve fren ışıkları bulunur.
3. **Mobil 60 FPS Performans Kuralları:**
   - `IS_MOBILE` (`(max-width: 768px), (pointer: coarse)`) algılandığında `pixelRatio <= 1.5`, `antialias: false`, `fadeDuration: 0`, `esriLabels` kapalı ve **3D Arazi Eğimi (`terrainDem`) varsayılan kapalı** başlar.
   - Mobilde `.panel-surface` üzerinde `backdrop-filter: blur` ve marker `drop-shadow` kapatılır.
   - Tamamlanan yol çizgisi GeoJSON `setData()` ile değil GPU-native **`line-gradient` (`lineMetrics: true`)** ile boyanır.
   - Duraklatıldığında kamera hedefe oturduktan sonra (`isCameraSettled`) `tick()` hiçbir `jumpTo` / DOM güncellemesi / `triggerRepaint()` yapmaz.
4. **Firebase, Güvenlik ve Yetki Sınırları:**
   - **Hiçbir dosya veya dokümana yönetici şifresi yazılmaz.** `/admin` girişi Firebase Auth (`hoca@3dworldreview.app`, `UID: dld6pFtATJd0XL3SSz7d70hvUG82`) ile doğrulanır.
   - `firestore.rules` asla doğrudan elle düzenlenmez; değişiklik gerektiğinde mutlaka **`firestore-rules-author`** alt ajanına devredilir.
   - `shared.js` içindeki `STATION_TYPES` listesine yeni istasyon tipi eklendiğinde eşzamanlı olarak `firestore.rules` (`isValidPinType`) güncellenip `firestore:rules` ve `hosting` birlikte deploy edilir.
   - Firebase CLI komutlarında çıplak `firebase` yerine daima **`npx -y firebase-tools@latest ... --non-interactive`** kullanılır. PowerShell'de `npx` spinner stderr çıktısı hata fırlatmasın diye `$ErrorActionPreference = 'Continue'` tutulur.
5. **Hosting Yönlendirme & Önbellek Kuralı (`firebase.json`):**
   - `/admin` yönlendirmesi için manuel `redirects` kuralı **konmaz** (sonsuz `301` döngüsü oluşturur); bunun yerine `"trailingSlash": true` kullanılır.
   - `/`, `/admin/**` ve `**/*.@(html|js|css)` için `Cache-Control: no-cache` korunur; JS/CSS güncellemelerinde `index.html`, `admin/index.html`, `app.js` ve `admin/admin.js` içindeki `?v=N` sürüm parametresi artırılır.
