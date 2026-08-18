# Entegrasyon ekleme

*İngilizce aslı: [../integration-development.md](../integration-development.md) —
çelişki hâlinde İngilizce olan geçerlidir.*

**Entegrasyon**, kurulu context'e bu sistemin dışında yaşayan bir araçtan nasıl
faydalanacağını öğretir — bir kod indeksi, bir agent plugin'i, bir MCP sunucusu.

## Sınır

Bir entegrasyon kurmak **hiçbir zaman yan etki olarak üçüncü taraf kurulumu
çalıştırmaz.** Dosya yazar: bir rehber dokümanı, üretilmiş `setup.sh` /
`setup.ps1` ve bir manifest kaydı.

Bunları çalıştırmak ayrı ve açık bir adımdır — ya kullanıcı script'i çalıştırır ya
da her komutu gösterip onay isteyen `aictx setup <id>` komutunu. Sihirbazda bir
kutu işaretlemek, makineyi değiştirmeye verilen onay değildir.

Bundan iki sınır daha doğuyor:

- **Sadece shell adımları otomatikleştirilir.** Plugin marketplace komutu bir
  AI aracının içine yazılır, terminale değil. Script'ler bunları ekrana basıp
  durur; aksini yapmak, işin yarısını sessizce atlayan bir script üretirdi.
- **`curl … | sh` yok.** Üretici hem uzaktan pipe edilen bir kurulum hem de bir
  paket yöneticisi komutu sunuyorsa script paket yöneticisini kullanır. Birinin
  reposuna commit'lenen üretilmiş bir dosya, kimsenin incelemediği kodu indirip
  çalıştırmamalı. `loadRegistry` böyle bir komutu doğrudan reddeder; pipe'lı hâli
  `INTEGRATION.md` içinde kullanıcının seçebileceği bir alternatif olarak belgele.

## Ürün değil, yetenek

En önemli alan `provides`. Workflow'lar ve kurallar bir **yeteneğe** göre yazılır:

> `code-search` sağlayan bir entegrasyon kuruluysa onu kullan.

bir ürün adına göre değil. Böylece aynı yeteneği sağlayan gelecekteki bir araç tek
bir workflow düzenlenmeden devreye girer ve hiçbir entegrasyonu olmayan bir
context hâlâ eksiksiz, doğru bir manuel prosedüre sahip olur.

Entegrasyon eklerken uyan mevcut bir yetenek etiketi varsa onu kullan. Eşanlamlı
uydurmak (`code-search` yanında `code-lookup`) eşleşmeyi sessizce bozar.

Mevcut etiketler: `code-search`, `impact-analysis`, `architecture-discovery`,
`code-volume-discipline`, `over-engineering-review`.

## Klasör yapısı

```
content/integrations/<id>/
├── integration.json    zorunlu - metadata
└── INTEGRATION.md      zorunlu - agent bu aracı nasıl kullanmalı
```

`setup.sh` ve `setup.ps1` kurulum anında `integration.json` dosyasından
**üretilir** — bunları repoya ekleme. Registry, içinde bu dosyalar bulunan bir
klasörü reddeder; çünkü aynı komutlar için iki kaynak, ekrana basılan çıktı ile
script'in birbirinden ayrışmasının tam yoludur.

### `integration.json`

```json
{
  "id": "codegraph",
  "name": "CodeGraph",
  "description": "Tek cümle: araç agent için ne yapıyor.",
  "version": "1.0.0",
  "homepage": "https://github.com/owner/repo",
  "provides": ["code-search"],
  "detect": { "paths": [".codegraph"] },
  "setup": {
    "shell": [
      { "run": "npm i -g @owner/tool", "description": "CLI'ı global kur" }
    ],
    "manual": [
      { "context": "Claude Code", "commands": ["/plugin install tool@tool"] }
    ]
  }
}
```

| Alan | Zorunlu | Notlar |
|---|---|---|
| `id` | evet | kebab-case, klasör adıyla aynı, kalıcı |
| `homepage` | evet | `https://` olmalı — kullanıcının kuracağı şeyi doğrulayabileceği bir yer gerekiyor |
| `provides` | evet | en az bir yetenek etiketi |
| `detect.paths` | hayır | proje göreli işaretler; **herhangi** biri eşleşirse sayılır |
| `setup.shell` | — | terminalde çalışan komutlar; üretilen script'lere dönüşür |
| `setup.manual` | — | AI aracına yazılan adımlar; sadece ekrana basılır |

`setup.shell` / `setup.manual` alanlarından en az biri bulunmalı, yoksa
kullanıcının aracı kuracak bir yolu olmaz.

### Shell adımları tekrar çalıştırılabilir olmalı

Bunlar insanların birden çok kez çalıştıracağı bir script'e giriyor. Idempotent
komutları tercih et (`npm i -g` öyledir) ve her birine bir `description` yaz —
komuttan önce ekrana basılıyor, böylece kullanıcı çıplak bir shell satırı yerine
ne olacağını görüyor.

### Tespit "elinden gelenin en iyisi"dir

`detect.paths` yalnızca gerçekten doğruladığın işaretleri içerebilir. Bir plugin
dizinini tahmin etme. Eksik bir işaret *"bu projede bulunamadı"* diye raporlanır,
asla *"kurulu değil"* diye — çünkü global bir kurulum buradan görünmez. Bu yüzden
tahmini bir yol yanlış olduğunda bir maliyeti olmaz, ama kesin bilgi gibi
davranılsaydı raporu yalancı yapardı.

### Kurulum komutları alıntılanır, yeniden yazılmaz

Üreticinin README'sinden harfi harfine kopyala. Bunlar bir insanın çalıştırması
için basılıyor; "temizlenmiş" ama çalışmayan bir komut, hiç komut olmamasından
kötüdür.

## `INTEGRATION.md` yazımı

Agent'ın okuduğu doküman. Yapı:

```markdown
# <Ad>

**Provides:** <etiketler>
**Upstream:** <url>

<Araç nedir, iki üç cümlede.>

## Why this context cares
<Bu sistemdeki hangi somut problemi ucuzlatıyor. Somut ol.>

## When to use it
<Elle yapmaktan daha iyi olduğu durumlar.>

## When *not* to trust it
<Bayatlık, kör noktalar, hâlâ okunarak doğrulanması gerekenler. Agent'ın araç
çıktısını kanıt sanmasını engelleyen bölüm budur.>

## Commands
<Tablo.>

## Installation
<Üreticinin komutları, artı buradaki tespitin ne anlama gelip gelmediği.>

## Interaction with the rest of this context
<Çakışma olduğunda hangi katman neyin sahibi.>
```

İnsanların atladığı iki bölüm, en çok önem taşıyan ikisi:

**"When not to trust it"** — bu araçların hepsi kendinden emin bir şey döndürür.
İndeks bir anlık görüntüdür, linter bir sezgiseldir, plugin'in bir felsefesi
vardır. Bu bölüm olmadan agent çıktıyı mutlak doğru sayar.

**"Interaction with the rest of this context"** — entegrasyonlar zaten kurulu
skill ve kurallarla çakışır. Hangi otoritenin hangi soruda kazandığını açıkça
söyle. Neredeyse aynı talimatı veren iki kaynak, ikisinin de göz ardı edilme
yoludur. `ponytail`'in dokümanı işlenmiş örnek: kod hacminin sahipliğini alıyor,
gerisini geri veriyor.

## Üreticinin içeriğini kopyalama

Aracın nasıl kullanılacağını anlat ve link ver. Kural dosyalarını veya prompt
metnini `content/` içine taşıma. O, kendi lisansı ve kendi sürüm temposu olan
başkasının emeğidir; buradaki bir kopya sessizce bayatlar.

## Kaynak README'den başlamak

Yukarıdaki tanımı elle yazmak, bir yıl boyunca sadece iki entegrasyonun
gelmesinin sebebiydi. `aictx add` işin mekanik yarısını üstleniyor:

```bash
npx aictx add colbymchenry/codegraph
```

README'yi `raw.githubusercontent.com/<owner>/<repo>/HEAD/` adresinden indirir,
kurulum gibi görünen kısmı çıkarır ve tanımı **projenin** içine —
`.ai-context/sources/integrations/<id>/` altına — yazar; `content/` içine değil.
Oradan sonrasında registry onu diğer klasörler gibi keşfeder.

### Neyin adım olduğu, neyin olmadığı

| Sonuç | Oraya ne düşer |
|---|---|
| `setup.shell` | Platformdan bağımsız paket yöneticileri (`npm i -g`, `pip install`, `cargo install`, …) ve bunlardan birinin kurduğu binary'nin çalıştırdığı devam komutları |
| `setup.manual` | `/` ile başlayan satırlar — AI aracına yazılan slash komutları |
| Adaylar | Platforma özgü yöneticiler (`brew`, `winget`), zaten kurulan bir paketi kuran ikinci bir yol, `<placeholder>` içeren kullanım örnekleri |
| Reddedilen | Uzaktaki bir script'i shell'e pipe eden her şey. Gerekçesiyle kaydedilir; hiçbir bayrakla adıma dönüşmez |

Shell bloğundaki diğer her şey atılır: `git clone`, `cd`, paketsiz `npm install`,
`npm test` ve — `console` bloğunda — prompt'u olmayan her satır, çünkü onlar
program çıktısıdır.

### Sonuç bir taslaktır ve bunu söyler

```json
{
  "provides": ["unclassified"],
  "origin": { "kind": "readme", "url": "…", "fetchedAt": "…", "reviewed": false }
}
```

`provides` bilinçli olarak tahmin edilmez. Workflow'lar yeteneğe göre yönlenir;
bir README'nin tanıtım metninden etiket uydurmak, workflow'ların kimsenin
sınıflandırmadığı bir aracı kullanmaya başlaması demektir. `unclassified`,
entegrasyonu birisi ne işe yaradığına karar edene kadar etkisiz bırakır — dürüst
varsayılan bu ve üretilen `REVIEW.md` dosyasının ilk maddesi de bu.

`reviewed` `false` olduğu sürece üretilen `INTEGRATION.md` bir taslak uyarısı
taşır ve CLI her kurulumda uyarır.

### Birini `content/` içine terfi ettirmek

Projeye özel bir entegrasyon genel olarak faydalı çıkarsa buraya taşı:
`integration.json` dosyasını `content/integrations/<id>/` altına kopyala,
`origin` alanını sil, `provides` yerine gerçek etiketleri yaz ve
**`INTEGRATION.md` dosyasını elle yaz** — dağıtılan entegrasyonlar bunu zorunlu
tutar ve "ne zaman güvenilmez" bölümü, bir üreticinin yazamayacağı bölümdür.

## Kontrol listesi

- [ ] `integration.json`: `id` klasörle aynı, https `homepage`, en az bir `provides` etiketi
- [ ] Yetenek etiketleri uyduğu yerde mevcut isimleri kullanıyor
- [ ] `detect.paths` sadece doğrulanmış işaretleri içeriyor
- [ ] `setup.shell` komutları kaynaktan harfi harfine, idempotent, uzaktan pipe yok
- [ ] AI aracına yazılan adımlar `setup.manual` içinde, `setup.shell` içinde değil
- [ ] Repoda `setup.sh` / `setup.ps1` yok — bunlar üretiliyor
- [ ] `INTEGRATION.md` içinde "ne zaman güvenilmez" ve çakışma bölümü var
- [ ] Üretici içeriği kopyalanmamış
- [ ] `npm test` geçiyor
- [ ] Geçici projeye kuruldu ve idempotency için tekrar çalıştırıldı

Keşif klasör tabanlı — kayıt adımı yok.
