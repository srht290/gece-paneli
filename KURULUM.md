# Gece Paneli kurulumu: adım adım (hiç bilmeyenler için)

Home Assistant MacBook'ta çalışıyor. Endişelenmeyin: çoğu kurulumda Mac'e dokunmanız bile gerekmez, her şeyi başka bir bilgisayarın tarayıcısından yapabilirsiniz.

Toplam süre: 10–15 dakika.

---

## Adım 0: Ön izleme (isteğe bağlı, 1 dakika)

Kurmadan önce nasıl görüneceğini görmek isterseniz GitHub sayfasından **Code > Download ZIP** ile indirdiğiniz klasördeki `demo\index.html` dosyasına çift tıklayın. Chrome veya Edge'de sahte bir evle açılır, bütün butonlar çalışır.

---

## Adım 1: Home Assistant'ı Windows'tan açın

1. MacBook açık olsun ve Home Assistant çalışıyor olsun. Mac uykudayken Home Assistant da çalışmaz.
2. Bu Windows bilgisayarda Chrome veya Edge'i açın, adres çubuğuna şunu yazın:

   ```
   http://homeassistant.local:8123
   ```

3. Açılmazsa Mac'in IP adresini kullanın:
   - Mac'te Home Assistant'ı açın: **Ayarlar > Sistem > Ağ**. Orada `192.168.1.45` gibi bir adres yazar.
   - Windows'ta `http://192.168.1.45:8123` yazın (kendi adresinizle).
   - Not: Mac'te `localhost:8123` ile giriyorsanız o adres Windows'ta çalışmaz. IP adresini kullanın.
4. Home Assistant kullanıcı adınız ve şifrenizle giriş yapın.

> İki bilgisayar aynı Wi-Fi ağında olmalı.

---

## Adım 2: Kurulum türünüzü öğrenin

**Ayarlar > Hakkında** sayfasını açın. Sayfada **Kurulum türü** (Installation type) yazar:

| Ne yazıyor? | Ne demek? | Hangi yolu izleyeceksiniz? |
|---|---|---|
| **Home Assistant OS** | Mac'te sanal makinede (UTM, VirtualBox vb.) çalışıyor. En yaygını budur. | **Yol A** (her şey tarayıcıdan) veya **Yol C** (HACS, otomatik güncelleme) |
| **Home Assistant Container** | Mac'te Docker ile çalışıyor | **Yol B** (dosyayı Mac'e taşıyacaksınız) |
| **Home Assistant Core** | Mac'te Python ile çalışıyor | **Yol B** |

---

## Yol A: Home Assistant OS (tamamen tarayıcıdan)

### A1. File editor eklentisini kurun

1. **Ayarlar > Eklentiler** sayfasını açın. Yeni sürümlerde adı **Uygulamalar** olabilir.
2. Sağ alttaki **Eklenti Mağazası** butonuna basın.
3. Arama kutusuna `File editor` yazın ve çıkan eklentiye tıklayın.
4. **Yükle** butonuna basın. Bir iki dakika bekleyin.
5. Kurulum bitince açılan sayfada:
   - **Kenar çubuğunda göster** seçeneğini açın,
   - **Başlat** butonuna basın.
6. Sol menüde **File editor** belirir. Ona tıklayın.

### A2. Klasörü oluşturup dosyayı yükleyin

1. File editor'da sol üstteki **klasör simgesine** tıklayın. Dosya listesi açılır; `configuration.yaml` dosyasını orada görürsünüz.
2. Listede **`www`** adlı bir klasör var mı bakın.
   - **Yoksa:** listenin üstündeki **yeni klasör** simgesine tıklayın, adını `www` yazın.
   - **`www` klasörünü siz oluşturduysanız bunu not edin.** Adım A4'teki yeniden başlatma o zaman şarttır.
3. `www` klasörüne tıklayıp içine girin. Onun içinde bir yeni klasör daha oluşturun: `gece-paneli`
4. `gece-paneli` klasörüne girin.
5. **Dosya yükle** simgesine (yukarı ok) tıklayın ve bu bilgisayardan şu dosyayı seçin:

   ```
   dist\gece-paneli.js  (GitHub sayfasından Code > Download ZIP ile indirdiğiniz klasörde)
   ```

6. Listede `gece-paneli.js` görünüyorsa tamam. Dosyanın tam yeri şu olmalı:

   ```
   /config/www/gece-paneli/gece-paneli.js
   ```

### A3. configuration.yaml dosyasına paneli ekleyin

1. File editor'da klasör simgesine tıklayın, üst klasöre çıkıp **`configuration.yaml`** dosyasını açın.
2. Dosyanın **en altına** inin, boş bir satır bırakın ve aşağıdaki bloğu **olduğu gibi** yapıştırın:

   ```yaml
   panel_custom:
     - name: gece-paneli
       url_path: gece-paneli
       sidebar_title: Gece Paneli
       sidebar_icon: mdi:view-dashboard-variant
       module_url: /local/gece-paneli/gece-paneli.js?v=1.3.0
       config:
         title: Evim
         price: 2.6
   ```

   Dikkat:
   - Satır başlarındaki boşluklar önemli. Kopyala-yapıştır yapın, elle değiştirmeyin.
   - Dosyada zaten `panel_custom:` diye bir satır varsa ikincisini eklemeyin. `- name: gece-paneli` ile başlayan kısmı onun altına ekleyin.
   - `price` sizin kWh elektrik fiyatınızdır (₺). Bilmiyorsanız satırı silebilirsiniz.
3. Sağ üstteki **kırmızı kaydet (disket) simgesine** basın. Simgenin yanında yeşil bir onay işareti görünürse yazım doğru demektir.

### A4. Kontrol edip yeniden başlatın

1. **Geliştirici araçları > YAML** sayfasını açın ve **Yapılandırmayı kontrol et** butonuna basın.
   - "Yapılandırma geçerli" yazarsa devam edin.
   - Hata yazarsa büyük ihtimalle girintiler kaymıştır. A3'teki bloğu silip yeniden yapıştırın.
2. **Ayarlar > Sistem** sayfasını açın. Sağ üstteki **güç simgesine** basın ve **Home Assistant'ı yeniden başlat** seçin.
3. Bir dakika bekleyin, sayfayı yenileyin (F5).
4. Sol menüde **Gece Paneli** görünür. Tıklayın, bitti! 🎉

---

## Yol B: Container (Docker) veya Core

Bu kurulumlarda eklenti mağazası yoktur. Dosyayı Mac'teki Home Assistant klasörüne kendiniz koyacaksınız.

### B1. Dosyayı Mac'e taşıyın

GitHub sayfasından **Code > Download ZIP** ile indirdiğiniz klasördeki `dist/gece-paneli.js` dosyasını Mac'e aktarın (ya da ZIP'i doğrudan Mac'te indirin). Hangisi kolayınıza gelirse:

- kendinize e-posta ile gönderin,
- USB belleğe kopyalayın,
- Google Drive veya iCloud'a yükleyin.

### B2. Home Assistant klasörünü bulun

**Docker** kullanıyorsanız:
- Docker Desktop'ı açın, Home Assistant konteynerine tıklayın ve **Bind mounts** (Mounts) bölümüne bakın.
- `/config` karşısında yazan Mac klasörü aradığınız yerdir, örneğin `/Users/adiniz/homeassistant`.

**Core** kullanıyorsanız klasör genelde `/Users/adiniz/.homeassistant` olur.

İki durumda da klasörü açmak için Finder'da **Git > Klasöre Git…** (⇧⌘G) seçin ve yolu yapıştırın. Klasörün içinde `configuration.yaml` dosyasını görmelisiniz.

### B3. Dosyayı yerleştirin

1. Bu klasörün içinde `www` klasörü yoksa oluşturun (sağ tık > **Yeni Klasör**).
2. `www` içinde `gece-paneli` adlı bir klasör oluşturun.
3. `gece-paneli.js` dosyasını oraya sürükleyin. Sonuç şöyle olmalı:

   ```
   homeassistant/www/gece-paneli/gece-paneli.js
   ```

### B4. configuration.yaml dosyasını düzenleyin

`configuration.yaml` dosyasını açın.

- **TextEdit kullanacaksanız:** önce menüden **Biçim > Düz Metin Yap** seçin. Yoksa TextEdit tırnakları bozabilir.
- Daha güvenlisi Visual Studio Code gibi bir kod editörüdür.

Dosyanın sonuna Yol A'daki **A3** bloğunu ekleyip kaydedin. Ardından **A4**'teki adımlarla kontrol edip yeniden başlatın. Docker'da Home Assistant'ı arayüzden yeniden başlatmak yeterlidir.

---

## Yol C: HACS ile, GitHub'dan otomatik (güncellemeler tek tıkla)

Bu yolda dosya taşımazsınız; Home Assistant dosyayı GitHub'dan kendisi indirir. İlk kurulum biraz daha uzun sürer, ama sonraki güncellemeler tek tıkla olur. Home Assistant OS için anlatılmıştır.

### C1. HACS'ı kurun (bir kerelik)

1. **Ayarlar > Eklentiler > Eklenti Mağazası** sayfasında **Terminal & SSH** eklentisini bulun. **Yükle** ve **Başlat**'a basın, **Kenar çubuğunda göster** seçeneğini açın.
2. Sol menüdeki **Terminal**'i açın, şu komutu yapıştırıp Enter'a basın:

   ```
   wget -O - https://get.hacs.xyz | bash -
   ```

3. İş bitince **Ayarlar > Sistem > güç simgesi > Yeniden başlat**.
4. **Ayarlar > Cihazlar ve hizmetler > Entegrasyon ekle** sayfasında **HACS**'ı aratıp seçin. Kutucukları işaretleyip ilerleyin.
5. Ekranda bir kod çıkar. Bağlantıya tıklayın, GitHub hesabınızla giriş yapın ve kodu girin. Hesabınız yoksa github.com'dan ücretsiz açabilirsiniz.
6. Sol menüde **HACS** belirir.

### C2. Gece Paneli'ni HACS'tan indirin

1. **HACS**'ı açın, sağ üstteki **⋮ > Özel depolar** menüsüne girin.
2. **Depo** kutusuna `https://github.com/srht290/gece-paneli` yazın, **Tür** olarak **Dashboard** seçin ve **Ekle**'ye basın.
3. HACS arama kutusuna `Gece Paneli` yazın, açın ve sağ alttaki **İndir** butonuna basın.

### C3. configuration.yaml ve yeniden başlatma

A3 ve A4 adımlarının aynısı, tek farkla: `module_url` satırı şöyle olmalı.

```yaml
    module_url: /hacsfiles/gece-paneli/gece-paneli.js?v=1.3.0
```

`configuration.yaml` dosyasını düzenlemek için File editor'a ihtiyacınız var (A1).

**Güncelleme:**
1. HACS'ta Gece Paneli için güncelleme görününce **Güncelle**'ye basın.
2. `configuration.yaml` içindeki `?v=` numarasını yeni sürümle değiştirin.
3. Home Assistant'ı yeniden başlatın.

---

## Adım 3: Odaların dolması için cihazları alanlara atayın

Panel odaları Home Assistant'taki **Alanlar** üzerinden bulur.

1. **Ayarlar > Alanlar, etiketler ve bölgeler** sayfasında odalarınızı oluşturun (Salon, Mutfak, Yatak odası…).
2. **Ayarlar > Cihazlar ve hizmetler > Cihazlar** sayfasında bir cihaza tıklayın, sağ üstteki **kalem** simgesine basın ve **Alan** seçin.
3. Bunu her cihaz için yapın. Panel değişikliği anında görür, yeniden başlatma gerekmez.

---

## Adım 4: Telefonda ve tablette açın

- **Telefon:** Home Assistant uygulamasını açın. Sol menüde (☰) **Gece Paneli** görünür. Görünmüyorsa uygulamayı tamamen kapatıp yeniden açın.
- **Tablet veya başka bir bilgisayar:** tarayıcıda `http://homeassistant.local:8123/gece-paneli` adresini açın.
- **Sol menü dursun istemiyorsanız:** sol alttaki adınıza tıklayın (profil) ve **Kenar çubuğunu her zaman gizle** seçeneğini açın.

---

## Güncelleme (ileride yeni sürüm verdiğimde)

1. Yeni `gece-paneli.js` dosyasını aynı yere yükleyin; eskisinin üzerine yazsın.
2. `configuration.yaml` içindeki `?v=1.3.0` kısmını yeni sürüm numarasıyla değiştirin, ör. `?v=1.3.0`.
3. Home Assistant'ı yeniden başlatın.

Sürüm numarasını değiştirmezseniz tarayıcı ve telefon eski sürümü göstermeye devam edebilir.

---

## Bir şey ters giderse

| Belirti | Çözüm |
|---|---|
| `homeassistant.local` açılmıyor | Mac'in IP adresini kullanın (Adım 1, madde 3). Mac uykuda olmasın. |
| Eklenti Mağazası yok | Kurulumunuz Container veya Core'dur, **Yol B**'yi izleyin |
| Sol menüde Gece Paneli yok | `configuration.yaml` girintilerini kontrol edin, **Yapılandırmayı kontrol et** deyin, yeniden başlatın |
| Panel boş, "Custom element not found" yazıyor | Tarayıcıda `http://homeassistant.local:8123/local/gece-paneli/gece-paneli.js` adresini açın. Kod görünmüyorsa dosya yanlış yerde, ya da `www` klasörü yeni oluşturulduğu için yeniden başlatma gerekiyor. |
| Odalar görünmüyor | Cihazları alanlara atayın (Adım 3) |
| Telefonda eski görünüm | Uygulamayı kapatıp açın. Olmazsa uygulama ayarlarında **Hata ayıklama > Ön uç önbelleğini sıfırla** seçin. |
| Kamera siyah | Kamerayı Home Assistant'ın kendi ekranında deneyin. Akış ağır geliyorsa `config:` altına `camera_stream: false` ekleyin. |
| Enerji kartında bugünkü değerler yok | **Ayarlar > Paneller > Enerji** sayfasını yapılandırın |

Daha fazla ayar (güneş paneli, batarya, hangi odaların görüneceği vb.) için `README.md` dosyasındaki **İsteğe bağlı ayarlar** tablosuna bakın.
