# Gece Paneli – Home Assistant için kumanda ekranı

Home Assistant'ın içinde çalışan, koyu renkli tam ekran bir panel. Bilgisayarda, duvar tabletinde ve telefonda (Home Assistant uygulaması dahil) çalışır.

![11 inç tablet, yatay](onizleme/tablet-11inc-yatay-4-oda.png)

<details><summary>Diğer ekranlar: genel sayfa, gündüz teması, kapı zili, acil durum, renk seçici, ayarlar, ekran koruyucu</summary>

![Genel sayfa](onizleme/tablet-genel.png)
![Gündüz teması](onizleme/tablet-gunduz.png)
![Kapı zili](onizleme/tablet-kapi-zili.png)
![Acil durum](onizleme/tablet-acil-durum.png)
![Renk seçici](onizleme/tablet-renk-secici.png)
![Ayarlar](onizleme/tablet-ayarlar.png)
![Ekran koruyucu](onizleme/tablet-ekran-koruyucu.png)

</details>

**Cihazlarınızı kendisi bulur.** Varlık adı yazmanız gerekmez. Home Assistant'a yeni bir cihaz eklediğinizde panelde kendiliğinden görünür.

| Dosya / klasör | Ne işe yarar |
|---|---|
| `dist/gece-paneli.js` | Panelin kendisi; Home Assistant'a yüklenecek tek dosya |
| `demo/index.html` | Home Assistant olmadan, sahte verilerle deneme sayfası |
| `hacs.json` | HACS ile kurulum için tanım dosyası |
| `themes/`, `dashboard*.yaml` | Önceki, daha sade YAML panel sürümü (isterseniz kullanılabilir) |

## Neyi nereden buluyor?

| Paneldeki bölüm | Home Assistant'ta nereden geliyor |
|---|---|
| **Oda menüsü** (üst bar) | **Alanlar**. Her oda ikonuyla üst barda durur; dokununca o odanın termostatı, ışıkları, perdeleri, cihazları, kamerası ve hoparlörü açılır. Alttaki **Genel, Işıklar, İklim, Güvenlik, Enerji, Medya, Sistem** sekmeleri seçili odaya göre çalışır: Mutfak seçiliyken Işıklar'a basınca mutfağın ışıkları gelir. Başka bir odaya geçince o oda Genel sekmesiyle açılır. Alarm, güncellemeler ve internet ev genelindedir. Panel açılınca en son seçilen oda (ilk seferde Salon) gelir. Sıra: Salon, Mutfak, Banyo, Yatak odası, sonra diğerleri. |
| **Oda sahneleri** | Alanı o oda olan ya da adında oda adı geçen `scene.` varlıkları (ör. "Salon Film"). Oda başlığında düğme olarak çıkar; en son çalıştırılan yanar. |
| **Senaryolar** | Evden çıkıyorum, Eve geldim, İyi geceler, Film modu. Adı buna benzeyen bir `script.` ya da `scene.` varsa onu çalıştırır (ör. "İyi geceler" betiği). Yoksa hazır davranışı uygular: ışıkları kapatır, müziği durdurur, alarmı kurar, kapıları kilitler. Alarm kuran hazır senaryolar önce onay ister. |
| **24 saatlik sıcaklık grafiği** | Odanın sıcaklık sensörünün (yoksa termostatın) son 24 saati; Home Assistant'ın kayıt geçmişinden |
| **Ev aletleri** | Cihaz adında bulaşık, çamaşır, kurutma veya fırın geçen cihazlar. Durum, kalan süre ve ilerleme sensörleri (Home Connect, SmartThings, LG ThinQ, Miele vb.) okunur. Akıllı prize takılı makinelerde güç sensörüne bakılır. |
| **Robot süpürge** | `vacuum.` varlıkları: başlat/durdur, istasyona gönder, bul, emiş gücü. Adında "süpür" ve oda adı geçen betikler oda düğmesi olarak çıkar. |
| **Saatlik hava + yağmur uyarısı** | Hava durumu servisinin saatlik tahmini. 12 saat içinde yağmur/kar varsa "Saat 16:00 civarı yağmur bekleniyor" uyarısı |
| **Takvim + çöp günü** | `calendar.` varlıkları, önümüzdeki 7 gün. Adında çöp, geri dönüşüm, atık, kağıt, plastik geçen etkinlik 2 gün içindeyse üstte yeşil uyarı çıkar. |
| **Alışveriş listesi** | Adında alışveriş/shopping geçen `todo.` listesi (Home Assistant'ın hazır alışveriş listesi). Ekleme, işaretleme, alınanları temizleme. |
| **Haftalık enerji** | Enerji panosunun günlük toplamları; son 7 gün çubuk grafik, geçen haftayla karşılaştırma |
| **İnternet hızı** | Speedtest.net entegrasyonu; üst barda 24 saatlik mini grafik, Sistem sayfasında indirme/yükleme/ping |
| **Kapı zili penceresi** | `event.` (zil türü) ya da adında zil/doorbell geçen sensör. Çalınca kapı kamerası tam ekran açılır: kapıyı aç, büyüt, 30 dk sessize al. 60 saniye sonra kendi kapanır. |
| **Acil durum ekranı** | Su kaçağı, duman, gaz, karbonmonoksit sensörleri ya da çalan alarm. Kırmızı tam ekran uyarı ve ne yapılacağı. **Tablet siren sesi çalar ve Türkçe sesli uyarı verir** (ör. "Dikkat! Su kaçağı. Banyo"), her 10 saniyede bir tekrarlar; evdeki `siren.*` cihazları da otomatik çalar. "Sesi sustur", (su vanası varsa) "Vanayı kapat" ve "Gördüm" düğmeleri. |
| **Oda kutuları** | **Alanlar** (Ayarlar > Alanlar ve bölgeler). Her alanın sıcaklık sensörü, nemi ve ışıkları otomatik eşleşir. Kutuya dokunmak o odanın ışıklarını açar/kapatır. |
| **Saat ve hava durumu** | İlk `weather.` varlığı; 5 günlük tahmin |
| **Güneş yayı** | `sun.sun` (Home Assistant'ta hazır gelir) |
| **Ev halkı** | `person.` varlıkları; profil fotoğrafı varsa onu gösterir |
| **Termostat** | `climate.` varlıkları (genel sayfada ilki, İklim sayfasında hepsi) |
| **Kamera** | `camera.` varlıkları; ilki canlı, diğerleri küçük resim (dokununca büyür) |
| **Güvenlik** | Alarm paneli, kilitler, kapı/pencere/garaj, duman/gaz, su kaçağı sensörleri. Sorunlu olanlar üstte. |
| **Aydınlatma** | `scene.` varlıkları ve açık ışıklar (kaydırarak parlaklık ayarı) |
| **Perdeler** | `cover.` varlıkları |
| **Medya** | O an çalan `media_player`, kapak görseliyle |
| **Enerji** | Enerji panosu ayarlarından bugünkü üretim/tüketim/maliyet; güç sensörlerinden anlık tüketim |
| **Sistem** | Bağlantısız cihazlar, bekleyen güncellemeler, pil seviyeleri |

> **Not (2.1.0):** Panel artık her zaman seçili odayı gösterir. Ev geneli kartlar (saatlik hava, takvim, alışveriş listesi, haftalık enerji, saat) yalnızca Home Assistant'ta hiç alan tanımlı değilse Genel sayfada görünür. Saatlik yağmur uyarısı ve sıradaki takvim etkinliği ekran koruyucuda gösterilir.

Gizlediğiniz varlıklar ve tanılama varlıkları ana ekranlarda gösterilmez. Odalar boş görünüyorsa cihazlarınızı alanlara atamanız yeterli: **Ayarlar > Cihazlar ve hizmetler > cihaz > Alan**.

## Kurulum (5 dakika)

> **Home Assistant başka bir bilgisayarda (ör. MacBook) mı çalışıyor, ya da hiç kurulum yapmadınız mı?** Ekran ekran anlatım için [KURULUM.md](KURULUM.md) dosyasına bakın.

### Yol 1: HACS ile (önerilen, güncellemeler tek tıkla)

1. [HACS](https://hacs.xyz) kurulu olmalı.
2. HACS'ı açın, sağ üstteki **⋮ > Özel depolar** menüsüne girin.
   - Depo: `https://github.com/srht290/gece-paneli`
   - Tür: **Dashboard**
3. Listede **Gece Paneli**'ni bulun ve **İndir**'e basın.
4. `configuration.yaml` dosyasına aşağıdaki bloğu ekleyin. Bu yolda `module_url` şöyle olmalı:
   ```yaml
   module_url: /hacsfiles/gece-paneli/gece-paneli.js?v=2.3.0
   ```
5. Home Assistant'ı yeniden başlatın.

Yeni sürüm çıkınca HACS'ta güncelleme görünür. Güncelledikten sonra `?v=` numarasını yeni sürümle değiştirip yeniden başlatın.

### Yol 2: Elle kopyalama

#### 1. Dosyayı kopyalayın

`dist/gece-paneli.js` dosyasını Home Assistant'ta şu yere kopyalayın:

```
/config/www/gece-paneli/gece-paneli.js
```

**File editor** veya **Studio Code Server** eklentisiyle yapabilirsiniz. Samba eklentisi kuruluysa Windows'ta `\\homeassistant\config\www\` klasörüne sürükleyip bırakmak da olur. `www` klasörü yoksa oluşturun.

#### 2. `configuration.yaml` dosyasına ekleyin

```yaml
panel_custom:
  - name: gece-paneli
    url_path: gece-paneli
    sidebar_title: Gece Paneli
    sidebar_icon: mdi:view-dashboard-variant
    module_url: /local/gece-paneli/gece-paneli.js?v=2.3.0
    config:
      price: 2.6          # isteğe bağlı: kWh fiyatı (₺), maliyet hesabı için
```

#### 3. Home Assistant'ı yeniden başlatın

**Ayarlar > Sistem > sağ üst güç simgesi > Home Assistant'ı yeniden başlat**.

Açılınca sol menüde **Gece Paneli** belirir.

> `www` klasörünü ilk kez oluşturduysanız yeniden başlatma şarttır. Yoksa dosya bulunamaz.

## İsteğe bağlı ayarlar

Hepsi `config:` altına yazılır. Hiçbirini yazmasanız da panel çalışır.

| Ayar | Örnek | Ne yapar |
|---|---|---|
| `title` | `Evim` | Sol üstteki başlık |
| `price` | `2.6` | kWh fiyatı; enerji panosunda maliyet tanımlı değilse maliyeti hesaplar |
| `currency` | `₺` | Para birimi |
| `power` | `sensor.ev_toplam_guc` | Evin anlık toplam gücü (W). Yazılmazsa adında "toplam / total / şebeke" geçen güç sensörü, o da yoksa en yüksek değerli güç sensörü kullanılır. |
| `solar_power` | `sensor.gunes_guc` | Güneş paneli anlık gücü; yazılırsa **enerji akışı** diyagramı açılır |
| `grid_power` | `sensor.sebeke_guc` | Şebeke gücü (+ alınan, − verilen) |
| `battery_power` | `sensor.batarya_guc` | Batarya gücü (+ boşalan, − şarj olan) |
| `battery_soc` | `sensor.batarya_seviye` | Batarya doluluk yüzdesi |
| `invert_grid`, `invert_battery` | `true` | Sensörünüz işaretleri tersten veriyorsa |
| `max_power` | `5000` | Güç göstergesinin üst sınırı (W) |
| `rooms` | `[Salon, Mutfak, Banyo, Yatak odası]` | Oda menüsünde sadece bu alanları ve bu sırayla göster (alan adı veya kimliği) |
| `climate`, `cameras`, `covers`, `scenes`, `lights`, `media`, `people` | liste | Otomatik bulma yerine sadece bunları göster |
| `camera` | `camera.giris` | Büyük gösterilecek kamera |
| `camera_stream` | `false` | Canlı akış yerine 10 saniyede bir güncellenen resim (zayıf tabletler için) |
| `weather`, `alarm`, `internet` | varlık | Birden fazla varsa hangisi kullanılsın |
| `exclude` | liste | Hiç gösterilmeyecek varlıklar |
| `theme` | `gece` / `gunduz` / `oto` | Başlangıç teması (ayarlar ekranından değiştirilebilir) |
| `accent` | `"#2EE59D"` | Başlangıç vurgu rengi |
| `screensaver` | `5` | Ekran koruyucu süresi (dakika, 0 = kapalı) |
| `night_dim`, `swipe`, `doorbell_popup`, `emergency_screen` | `false` | Gece karartma, kaydırma, zil penceresi, acil durum ekranı (varsayılan açık) |
| `emergency_sound`, `emergency_siren` | `false` | Acil durumda tabletin sesli alarmı ve evdeki sirenlerin çalması (varsayılan açık) |
| `doorbell` | `event.kapi_zili` | Kapı zili otomatik bulunmazsa |
| `doorbell_camera`, `door_lock` | varlık | Zil penceresindeki kamera ve "Kapıyı aç" kilidi |
| `routines` | `{cikis: script.evden_cikis, gece: script.iyi_geceler}` | Senaryoların çalıştıracağı betik/sahne (anahtarlar: `cikis`, `gelis`, `gece`, `film`). `false` yazılırsa senaryolar gizlenir. |
| `shopping_list` | `todo.alisveris` | Hangi yapılacaklar listesi gösterilsin (`false`: gizle) |
| `calendars` | liste | Gösterilecek takvimler |
| `trash` | `sensor.cop_gunu` | Çöp günü sensörü (ör. Waste Collection Schedule), takvim yerine |
| `vacuum` | varlık | Robot süpürge |
| `vacuum_rooms` | `{Salon: script.supur_salon}` | Süpürgenin oda düğmeleri |
| `internet_upload`, `internet_ping` | varlık | İnternet kartındaki yükleme ve ping sensörleri |

Güneş paneli ve batarya ayarları yoksa enerji akışının yerinde **en çok tüketen cihazlar** listesi görünür.

## Duvar tableti özellikleri

Sağ üstteki **⚙ (Ayarlar)** düğmesinden YAML yazmadan değiştirilir. Ayarlar **o cihazda** saklanır: tablet ve telefonunuzun ayarları ayrı olabilir.

| Ayar | Ne yapar |
|---|---|
| **Tema** | Gece (koyu), Gündüz (açık) ya da Otomatik (gün batımında koyuya geçer) |
| **Vurgu rengi** | Seçili oda, düğmeler ve logodaki renk. "Her oda kendi renginde" varsayılandır. |
| **Ekran koruyucu** | Belirtilen süre dokunulmazsa büyük saat ve altında üç kart: **hava durumu** (8 saatlik sıcaklık eğrisi, yağmur olasılığı, yağmur uyarısı), **içerisi** (ortalama sıcaklık/nem, odalara göre renkli sıcaklık çubukları), **hatırlatmalar** (bugün ve yarının etkinlikleri, çöp günü). Ekranda iz kalmasın diye yazılar her dakika hafifçe kayar. |
| **Gece karartma** | Gün batımından sonra ekran koruyucu siyah zeminde ve kısık açılır |
| **Kaydırarak oda değiştir** | Oda ekranında sağa/sola kaydırınca sıradaki odaya geçer |
| **Menüde görünen odalar** | İstemediğiniz odaları üst menüden gizler |
| **Kapı zili / acil durum** | Pencereleri açar veya kapatır; "Kapı zilini dene" ile görünüşü denenebilir |

**Işık rengi:** renkli bir ışığın yanındaki renk noktasına dokunun ya da ışığa basılı tutun. Renk çemberi, hazır renkler, parlaklık ve beyaz tonu (sıcak/soğuk) açılır.

## Ekran boyutuna uyum

Panel kendi genişliğini ölçer ve düzenini ona göre kurar:

| Ekran | Düzen |
|---|---|
| Telefon (700 px altı) | Tek sütun. Önce saat, termostat, odalar, güvenlik, kamera; sayfa butonları yatay kayar |
| Dikey tablet (700–1000 px) | 2 sütun |
| Yatay tablet, dizüstü (1000–1360 px) | 3 sütun |
| Masaüstü (1360–2100 px) | 4 sütun; tasarlanmış düzen ve altta medya/ışık/perde şeridi |
| TV, çok geniş ekran (2100 px üstü) | 5 sütun, yazılar biraz büyür |

- Kartlar her zaman en kısa sütuna yerleşir; sütunlar arasında boşluk kalmaz.
- Tablet döndürülünce ya da Home Assistant'ın kenar menüsü açılıp kapanınca düzen anında değişir.
- Dokunmatik ekranlarda butonlar ve kaydırıcılar parmakla rahat basılacak kadar büyür.
- Telefonun çentiği ve ekranın yuvarlak kenarları hesaba katılır.

## Kullanım ipuçları

- **Duvar tableti:** tarayıcıda (ör. Fully Kiosk Browser) `http://HOME_ASSISTANT_ADRESI:8123/gece-paneli` adresini açın. Sol menüyü gizlemek için profilinizde **"Kenar çubuğunu her zaman gizle"** seçeneğini açabilirsiniz.
- **Telefon:** Home Assistant uygulamasında sol menüden açılır; sol üstteki ☰ butonu menüyü açar.
- **Ayrıntı penceresi:** bir sensöre, kameraya veya başlığa dokunmak Home Assistant'ın kendi ayrıntı penceresini açar (geçmiş, ayarlar).
- **Alarm ve kilit:** alarm veya kilit şifre istiyorsa panel tuş takımı açar. Kilidi açmadan önce "açılsın mı?" diye sorar; kilitlemek tek dokunuştur.
- **Yazı tipi:** panel Barlow yazı tipini Google Fonts'tan yükler. İnternet yoksa sistem yazı tipi kullanılır.

## Güncelleme

Yeni bir `gece-paneli.js` kopyaladığınızda `module_url` sonundaki `?v=2.3.0` sayısını değiştirin (ör. `?v=2.2.1`) ve yeniden başlatın. Yoksa tarayıcı eski sürümü önbellekten açabilir.

## Home Assistant olmadan denemek

`demo/index.html` dosyasını Chrome veya Edge ile açın. Panel 6 oda, 9 ışık, klima, 4 kamera, alarm, güneş paneli, bulaşık makinesi, robot süpürge, takvim ve alışveriş listesi içeren sahte bir evle çalışır; butonların hepsi denenebilir. Sol alttaki **Deneme** çubuğuyla kapı zilini çaldırabilir, su kaçağı uyarısını ve ekran koruyucuyu görebilirsiniz. Alarm şifresi olarak herhangi bir sayı girebilirsiniz.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Sol menüde panel yok | `configuration.yaml` girintisini kontrol edin, yeniden başlatın |
| Panel boş / "Custom element not found" | Dosya yolu `/config/www/gece-paneli/gece-paneli.js` mi? Tarayıcıda `http://ADRES:8123/local/gece-paneli/gece-paneli.js` açılıyor mu? |
| Oda kutuları görünmüyor | Cihazları alanlara atayın |
| Enerji kartında bugünkü değerler yok | Ayarlar > Paneller > Enerji'yi yapılandırın |
| Grafikler boş | Sensörün geçmişi kaydediliyor olmalı (recorder). Yeni eklenen sensörlerde grafik birkaç saat sonra dolar. |
| Kapı zili penceresi açılmıyor | Ayarlar > Uyarılar'da zil bulunmuş mu bakın; bulunmadıysa `doorbell: event.xxx` yazın |
| Acil durumda tabletten ses gelmiyor | Tarayıcılar sesi ancak sayfaya bir kez dokunulduktan sonra açar: panel açıldıktan sonra ekrana bir kez dokunun. Fully Kiosk kullanıyorsanız "Autoplay Audio" ayarını açın. Tabletin sesi açık olmalı; Ayarlar > Uyarılar > "Alarm sesini dene" ile kontrol edin. Sesli uyarı için tablette Türkçe metin okuma (TTS) sesi yüklü olmalı. |
| Ekran koruyucu açılmıyor | Ayarlar > Ekran'dan süre seçin (varsayılan kapalı). Ayarlar her cihazda ayrıdır. |
| Kamera siyah | Kamerayı Home Assistant'ın kendi kartında deneyin. Akış ağır geliyorsa `camera_stream: false` |
