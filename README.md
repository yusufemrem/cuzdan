# Personal Finance

Yalnızca telefonda, çevrimdışı ve sunucusuz çalışan kişisel bütçe uygulaması.
Vue 3 · TypeScript · Vite · Tailwind CSS 4 · Pinia · Dexie (IndexedDB).

## Çalıştırma

```bash
npm install
npm run dev        # http://localhost:5173 — aynı Wi-Fi'deki telefondan "Network" adresiyle açılır
npm test           # iş mantığı + veri katmanı testleri
npm run build      # tür denetimi + üretim paketi (dist/)
```

## iPhone'a kurulum (GitHub Pages ile)

1. GitHub'da yeni bir depo aç (ör. `cuzdan`) ve bu klasörü `main` dalına gönder.
2. Depoda **Settings → Pages → Source: GitHub Actions** seç.
3. `.github/workflows/deploy.yml` her gönderimde test eder, derler ve yayınlar. Adres: `https://<kullanıcı-adın>.github.io/cuzdan/`
4. iPhone'da bu adresi **Safari** ile aç → **Paylaş** → **Ana Ekrana Ekle** → **Ekle**.
5. Bundan sonra uygulamayı ana ekrandaki **Cüzdan** ikonundan aç. İnternet olmadan da çalışır.

Notlar:
- Yayınlanan yalnızca uygulama dosyalarıdır. Kayıtların telefondaki uygulamanın kendi depolamasında kalır, hiçbir yere gönderilmez.
- iPhone, ana ekran uygulamasının verilerini Safari'den ayrı tutar. Kayıtları uygulama ikonundan gir.
- Ana ekrandaki ikonu silmek verileri de siler. Silmeden önce **Ayarlar → Yedek al**.
- Yeni sürüm yayınlandığında uygulama arka planda güncellenir, sonraki açılışta devreye girer. Veriler etkilenmez.

## Yedekleme

- **Yedek al:** iPhone'da paylaş menüsü açılır → *Dosyalar'a Kaydet* (iCloud Drive önerilir). 10+ işlem varken 14 günde bir ana ekranda hatırlatılır.
- **Geri yükle:** dosya önce tamamen doğrulanır, özeti gösterilir, onaydan sonra tek veritabanı işleminde yüklenir. Bir hata olursa mevcut veriler değişmez. Yükledikten sonra 8 saniye "Geri al" vardır.
- **CSV:** `;` ayraçlı, virgüllü ondalık, Excel/Numbers Türkçe ayarlarıyla doğrudan açılır.

## Mimari

```
src/
  types.ts              Veri modelleri (tutarlar kuruş cinsinden tamsayı)
  db/
    index.ts            Dexie şeması (sürümlü), kalıcı depolama isteği
    seed.ts             Varsayılan gider/gelir kategorileri
    repo.ts             Tek veri erişim katmanı: doğrulama, ekle/düzenle/sil/geri al, kategoriler, ayarlar
  lib/                  UI'dan bağımsız saf iş mantığı (testli)
    money.ts            Tutar ayrıştırma (1.250,50 / 1250.5), biçimlendirme, tuş takımı durumu
    date.ts             Yerel tarih (YYYY-MM-DD), ay anahtarları, Türkçe etiketler
    stats.ts            Aylık özet, kategori payları, sıklık sıralaması, bütçe durumu
    tr.ts               Türkçe ekler (Market'e, Kahve'ye)
    backup.ts           JSON yedek biçimi (sürümlü) ve sıkı doğrulama
    csv.ts              CSV dışa aktarma
    share.ts            Paylaş menüsü (iPhone) / indirme
  stores/
    finance.ts          Canlı veri (liveQuery) + türetilmiş hesaplar, seçili ay
    ui.ts               Bildirim (Geri al), tema
  composables/          useLive (Dexie → reaktif), useSaveTransaction (kaydet + geri al)
  components/           QuickSpend, Keypad, BottomNav, TransactionRow, MonthSwitcher …
  views/                Ekranlar
tests/                  Vitest (fake-indexeddb ile veri katmanı dahil)
```

İlkeler:
- UI Dexie'ye doğrudan dokunmaz; yazma işlemleri `repo.ts`, hesaplar `lib/stats.ts` üzerinden.
- Tutarlar kuruş tamsayısı: kayan nokta yuvarlama hatası yok.
- Tarihler yerel `YYYY-MM-DD` metni: saat dilimi kayması yok.
- Silme geri alınabilir; işlemi olan kategori silinmez, arşivlenir (geçmiş bozulmaz).
- Hiçbir ağ isteği, hesap, analitik yok. Yazı tipi pakete gömülü.

## Ekran planı

| Ekran | Yol | İçerik |
|---|---|---|
| Ana Sayfa | `/` | Ay seçici · kalan bütçe + kullanım çubuğu · gelir/gider · **hızlı harcama kartı** · günlük ortalama · toplam birikim · en çok harcanan 4 kategori · son 5 işlem |
| Ekle / Düzenle | `/ekle`, `/islem/:id` | Gider/Gelir · büyük tutar · tarih/not/ödeme çipleri (isteğe bağlı) · sıklığa göre sıralı kategoriler · özel tuş takımı · Kaydet · (düzenlemede) iki dokunuşla sil |
| İşlemler | `/islemler` | Arama (tüm zamanlarda) · tür / kategori / tüm zamanlar filtreleri · gün gruplu liste ve gün toplamları |
| Analiz | `/analiz` | Gelir–gider · geçen aya göre değişim · birikim oranı · günlük ortalama · kategori dağılımı ve kategori bazlı değişim |
| Hedefler | `/hedefler`, `/hedefler/:id` | Hedef oluştur, para ekle/çek, ilerleme, tarihe göre aylık gereken tutar, geçmiş |
| Bütçe | `/ayarlar/butce` | Aylık bütçe, kategori limitleri, önerilen başlangıç planı |
| Ayarlar | `/ayarlar` | Tema · aylık bütçe · kategoriler · depolama durumu · tüm verileri sil (SİL yazarak) |
| Kategoriler | `/ayarlar/kategoriler` | Ekle, adlandır, ikon/renk, sırala, sil/arşivle, arşivden geri getir |

## Hızlı giriş

1. **Ana sayfadan:** tutarı yaz → kategoriye dokun → kaydedildi (2 dokunuş). Ya da tutarı yaz → "Market'e kaydet" (seçili/son kullanılan kategori).
2. **+ butonundan:** tuş takımı hazır, telefon klavyesi açılmaz → tutar → kategori (son kullanılan seçili gelir) → Kaydet.

Her kayıttan sonra 5 saniyelik "Geri al".

## Yol haritası

- **v0.3:** ✅ kategori limitleri + önerilen plan, birikim hedefleri (ekle/çek, ayda gereken tutar)
- **Sıradaki:** Chart.js grafikleri, sabit/tekrarlayan işlemler (`recurring` + `recurringId` ile mükerrer kayıt engeli), akıllı özetler
- **Aşama 4:** ✅ PWA, iPhone uyumu, JSON yedek/geri yükleme, CSV (öne alındı)

Şema yeni tablolar için `db.version(2)` ile genişletilir; mevcut veriler korunur.
