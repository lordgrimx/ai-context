# @sabrialperenkaya/ai-context

Bir projeye skill, domain context ve harici araç entegrasyonu kurar; sonra bunları
o projenin kullandığı her AI kodlama aracı için otomatik yapılandırır.

*[English README →](README.md)*

```bash
npx @sabrialperenkaya/ai-context
```

Dört soruluk bir sihirbaz açılır:

1. **Skill'ler ve kurallar** — agent'ın her projede nasıl davranacağı. `coach`,
   `orchestrator`.
2. **Context** — *bu* repo hakkında bilmesi gerekenler. Hem klasör yapısını kurar,
   hem de bir agent'a içeriği nasıl dolduracağını anlatan brief'i yazar.
3. **Harici araçlar** — hazır gelenler, artı isim verdiğin herhangi bir GitHub
   projesi: kurulum komutları README'sinden okunur.
4. **AI araçları** — yukarıdakilerin hepsini hangi araçların okuyacağı.

Sonunda kendi yapamayacağı kısmı sana devreder: bir agent'a yönlendireceğin
brief'lerin listesi.

Yayınlanmamış `main` dalını denemek istersen npm doğrudan repodan da kurabilir —
`prepare` script'i derlemeyi kendisi yapar:

```bash
npx github:lordgrimx/ai-context
```

## Hangi problemi çözüyor

Bir agent senin repona ilk kez girdiğinde projeyi hiç tanımıyor. Mimariyi
rastgele açtığı dosyalardan çıkarmaya çalışıyor, convention'ları tahmin ediyor,
zaten var olan şeyleri yeniden yazıyor ve bir ekranı düzeltirken ortak bir
component'i paylaşan başka bir ekranı bozuyor.

Genel çözüm: kimsenin güncellemediği uzun bir `CLAUDE.md`, sonra ikinci araç için
kopyalanmış hâli, sonra üçüncüsü.

Bu proje o içeriği yönetilen bir artifact hâline getiriyor: bir kez yazılıyor,
sürümleniyor, projeye kuruluyor ve tek bir kaynaktan her aracın kendi formatına
dönüştürülüyor.

**Bu bir dosya kopyalayıcı değil.** Dosya kopyalamak sürecin son adımı, amacı
değil.

## Dört kavram

| | Nedir | Örnek |
|---|---|---|
| **Skill** | Tek bir yeniden kullanılabilir yetenek. Projeden bağımsız. | `coach` — kod yazmadan önce kararı ortaya koy; `orchestrator` — işi işçilere devret, dönen raporu doğrula |
| **Context manager** | Bir alanda çalışmak için gereken her şey: mimari, kararlar, kurallar, workflow'lar, doğrulama | `frontend-developer` |
| **Integration** | Projede kurulu harici bir araçtan nasıl faydalanılacağı | `codegraph`, `ponytail` ya da GitHub'dan eklediğin herhangi bir araç |
| **Adapter** | Bir AI aracının nasıl yapılandırılmak istediği | `claude-code`, `codex`, `cursor`, `gemini-cli` |

Skill agent'ın *nasıl davranacağını* her yerde belirler. Context *burada* neyi
bilmesi gerektiğini. Integration neyi başka bir araca devredebileceğini. Adapter
ise sadece teslimat katmanı.

## Projene ne kurulur

```
.ai-context/                       kanonik içerik — tek kopya, araçtan bağımsız
├── manifest.json                  ne kurulu, nereye, hangi sürümde
├── skills/coach/SKILL.md
├── integrations/<id>/INTEGRATION.md
├── sources/integrations/<id>/     projenin kendi eklediği tanımlar
└── contexts/frontend-developer/
    ├── context.md                 giriş noktası
    ├── FILL-IN.md                 aşağıdaki üçünü doldurma brief'i
    ├── architecture/              sistem nasıl çalışıyor      ← doldurulacak
    ├── decisions/                 neden böyle çalışıyor       ← doldurulacak
    ├── rules/                     kesin kurallar
    ├── workflows/                 iş sırası, impact analysis
    └── verification/              bir şeyi bozmadığını nasıl kanıtlarsın ← doldurulacak

.claude/skills/…    CLAUDE.md    AGENTS.md    .cursor/rules/…    GEMINI.md
```

Araç dosyaları `.ai-context/` içine işaret eden ince yönlendiricilerdir. Gövdeler
tek yerde durur; beşinci bir araç eklemek hiçbir şeyi çoğaltmaz ve düzenlenecek
tek bir yer olur.

`AGENTS.md` gibi ortak dosyalarda sadece `<!-- ai-context:start -->` işaretleri
arasındaki bölge değiştirilir — kendi yazdıkların korunur.

## Entegrasyonlar

Şu an ikisi geliyor:

**[CodeGraph](https://github.com/colbymchenry/codegraph)** — MCP üzerinden
çalışan, önceden indekslenmiş bir kod bilgi grafiği. *"Bunu gerçekten ne
kullanıyor?"* sorusunu tek çağrıda cevaplıyor. Impact analysis'in tamamen bu
soruya dayandığını ve grep'in bu soruyu kötü cevapladığını düşünürsek — re-export,
alias'lı import ve dinamik erişimi kaçırır — en yüksek getirili araç bu.

```bash
npm i -g @colbymchenry/codegraph && codegraph install && codegraph init
```

**[Ponytail](https://github.com/dietrichgebert/ponytail)** — agent'ı "tembel
senior developer" karar merdivenine tabi tutan, çalışan en az kodu yazdıran bir
plugin.

```
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail
```

### Bunları nasıl kuruyorsun

Bir entegrasyon seçtiğinde şunlar yazılır: agent'ın aracı iyi kullanabilmesi için
gereken rehber (*ne zaman güvenilmemesi gerektiği* dâhil) ve üreticinin kendi
komutlarını içeren, üretilmiş bir `setup.sh` / `setup.ps1`.

Kurulum sırasında hiçbir şey çalıştırılmaz. Aracı gerçekten kurmak için:

```bash
npx aictx setup codegraph          # tüm komutları gösterir, onay ister, çalıştırır
sh .ai-context/integrations/codegraph/setup.sh   # ya da script'i kendin çalıştır
```

İki sınır bilinçli. **Sadece shell adımları otomatikleştirilir** — Ponytail'in
`/plugin install` komutu terminale değil, AI aracının içine yazılır; script onu
çalıştırıyormuş gibi yapmak yerine ekrana basar. Ve **script'ler uzaktaki bir
kurulumu shell'e pipe etmez**; üretici ikisini de sunuyorsa paket yöneticisi
komutu kullanılır. Senin reponun içine üretilen bir dosya, kimsenin incelemediği
kodu indirip çalıştırmamalı.

Tespit salt-okunur ve proje düzeyindedir; "bulunamadı" demek "burada işaret yok"
demektir, "kurulu değil" demek değil.

Workflow'lar bir **yeteneğe** (`code-search`) bağlıdır, bir ürüne değil. O
yeteneği sağlayan bir araç kurulu değilse workflow'daki manuel prosedür geçerli
kalır; kuruluysa onun yerine araç kullanılır. Gelecekteki entegrasyonların hiçbir
şey değiştirmeden devreye girebilmesinin sebebi bu.

Bir entegrasyon kurulu bir skill ile çakışıyorsa, hangisinin kazandığını kendi
dokümanı söyler. Ponytail *ne kadar kod yazılacağının* sahibi; `coach` ise *kararı
ortaya koyup açıklamanın*. Aynı şeyi tekrar eden iki otorite, ikisinin de göz ardı
edilmesiyle sonuçlanır.

### GitHub'daki diğer her şey

Uzun süre sadece iki entegrasyon geldi, çünkü her biri elle yazılmak zorundaydı.
`aictx add` bu adımı ortadan kaldırıyor: bir projenin kesinlikle güncel tuttuğu tek
dokümanı, yani README'sini okuyor.

```bash
npx aictx add BurntSushi/ripgrep
npx aictx add https://github.com/colbymchenry/codegraph --id graph
```

README'yi indirir, içinden kurulum komutlarını çıkarır ve senin projenin sahip
olduğu bir tanımı `.ai-context/sources/integrations/<id>/` altına yazar. Oradan
sonrası sıradan bir entegrasyondur: aynı üretim, aynı script'ler, aynı
`aictx setup`.

Çıkarım bilinçli olarak temkinli, çünkü README bir insan için yazılır ve aynı anda
birden fazla platformu anlatır:

- **Sadece platformdan bağımsız paket yöneticisi komutları adım olur.**
  `brew install` ve `winget install` seçenek olarak kaydedilir, herkesin
  makinesinde çalıştırılmaz.
- **Aynı paketi kuran ikinci bir yol, ikinci bir adım değil bir seçenektir.**
  Hem npm hem pip komutunu çalıştırmak aracı iki kez kurardı.
- **`curl … | sh` kalıcı olarak reddedilir.** Elle yazılmış entegrasyonlarla aynı
  kural: senin reponun içine üretilen bir dosya, kimsenin incelemediği kodu indirip
  çalıştırmaz. Komut, reddedilme gerekçesiyle birlikte kaydedilir — istersen kendin
  çalıştırırsın.
- **Kullanım örnekleri kurulum adımı değildir.** İçinde `<placeholder>` geçen
  satırlar, terminal çıktıları ve her README'nin dibindeki clone-and-build bloğu
  dışarıda bırakılır.

Dönen şey bir **taslaktır**: `provides` alanı `unclassified`, `reviewed` alanı
`false` ve onu gösteren her dosya bunu açıkça yazar. Yanında `REVIEW.md` durur —
işi bitirmek için bir görev listesi. İlk madde yetenek etiketleri, çünkü
`unclassified` kalan bir araç kurulu olsa bile onu kullanabilecek her workflow için
görünmezdir. O brief bir agent'a verilmek üzere yazılmıştır; indirilen README de
kanıt olarak yanında durur.

## İki kez çalıştırmak güvenli

Yazılan her dosyanın hash'i manifest'te tutulur.

- dosya değişmemişse → sessizce atlanır
- kaynak değişmiş ve sen dokunmamışsan → güncellenir
- **sen düzenlediysen** → sorulmadan asla üzerine yazılmaz (`--force` ile zorlanır)
- artık seçiminde yoksa → silinir, sen düzenlemediysen

`install` mevcut kurulumun üstüne **ekler**, değiştirmez.

## Komutlar

```bash
npx @sabrialperenkaya/ai-context                 # sihirbaz
npx aictx install --skill coach --skill orchestrator --target claude-code
npx aictx install --context frontend-developer --integration codegraph --target claude-code
npx aictx add BurntSushi/ripgrep                 # README'sini oku, entegrasyon olarak ekle
npx aictx update                                 # güncel sürümlerle yeniden üret
npx aictx update --dry-run                       # önizle, hiçbir şey yazma
npx aictx setup codegraph                        # kurulum komutlarını onay alarak çalıştır
npx aictx remove coach --target cursor
npx aictx list                                   # katalog + bu projede ne var
npx aictx docs                                   # docs-sync/index.html + kapsam raporu
npx aictx docs --check                           # dokümantasyon bayatsa hata ver
```

Bayraklar: `--skill`, `--context`, `--integration`, `--target` (tekrarlanabilir),
`--id`, `--cwd`, `--force`, `--dry-run`, `--verbose`, `--yes`.

## Kurulumdan sonra: CLI'ın yapamayacağı kısım

Bir context **iskelet** olarak kurulur. `architecture/`, `decisions/` ve
`verification/` içindeki komut tablosu şablon hâlinde gelir, çünkü CLI senin
projeni bilemez — ve kendinden emin şekilde yanlış bir mimari dosyası, hiç
olmamasından kötüdür.

Bu yüzden işi bitirme talimatı context'in *içinde* gelir: `contexts/<id>/FILL-IN.md`.
Her şablon dosya için üç şeyi söyler:

- **dosyanın sonunda ne içermesi gerektiği**, tek cümlede
- **cevapların bu repoda gerçekte nerede olduğu** — stack için `package.json`,
  gerçekten zorunlu tutulan bağımlılık kuralları için lint config'i, birine bir
  hafta sonuna mal olmuş kararlar için git log'u
- **bittiğinin nasıl anlaşılacağı**, his değil kontrol edilebilir maddeler hâlinde

Bu brief bir agent için yazılmıştır ve her araç dosyası ona işaret eder; yani
`CLAUDE.md` veya `AGENTS.md` ile başlayan bir oturum, bu context'in yarım olduğunu
ve nasıl tamamlanacağını hemen görür. Bir agent'ı repoya yönlendir, `FILL-IN.md`
üzerinden çalışmasını iste, sonra **yazdığını gözden geçir** — taslağı gözden
geçirmek sıfırdan yazmaktan çok daha ucuz ve asıl değerli kısım düzeltmeler.
CodeGraph kuruluysa taslak daha iyi çıkar, çünkü agent tahmin etmek yerine
keşfedebilir.

`.ai-context/` klasörünü commit'le — amaç zaten bu. Değişikliklerini kod gibi
gözden geçir.

## Genişletme

| Ne yapmak istiyorsun | Oku |
|---|---|
| Skill ekle | [docs/skill-development.md](docs/skill-development.md) |
| Context manager ekle | [docs/context-development.md](docs/context-development.md) |
| Harici araç entegrasyonu ekle | [docs/integration-development.md](docs/integration-development.md) |
| Yeni AI aracı ekle | [docs/adapter-development.md](docs/adapter-development.md) |
| install / update / remove nasıl çalışıyor | [docs/installation.md](docs/installation.md) |
| Kodu belgele (`/docs-sync`) | [docs/documentation-system.md](docs/documentation-system.md) |

**Türkçeleri:** [docs/tr/](docs/tr/) — aynı dokümanların Türkçe karşılıkları.

Skill, context ve integration'lar klasörlerden keşfedilir — kayıt edilecek merkezî
bir liste yoktur. Sadece adapter'ların listesi vardır, çünkü sihirbazın bir
gösterim sırasına ihtiyacı var.

`content/` altındaki içerik (skill'ler, context'ler, entegrasyon dokümanları)
bilinçli olarak İngilizce: onları okuyan insan değil AI agent'ı ve bu araçlar
İngilizce talimatları belirgin şekilde daha isabetli uyguluyor. Bir kuralı
çevirmek, uygulanma olasılığını düşürmek demek.

## Depo yapısı

```
content/            veri: kurulan içerik
├── skills/<id>/
├── contexts/<id>/
└── integrations/<id>/

src/core/           registry, plan, installer, manifest, tespit — hiçbir AI aracını bilmez
├── fill-in.ts        context'in FILL-IN.md brief'ini üretir
├── readme-install.ts README indirir, kurulum komutlarını çıkarır
└── add-integration.ts bunu taslak tanım + inceleme brief'ine dönüştürür
src/adapters/       araç başına bir dosya — sadece kendi aracını bilir
src/cli/            sihirbaz ve komutlar — dosya formatlarını bilmez
docs/               yukarıdakilerin her birinin nasıl genişletileceği
test/               node:test
```

Bağımlılık yönü tek taraflı: `cli → core → (types)` ve `adapters → core/types`.
Core hiçbir adapter'ın detayını import etmez, dolayısıyla yeni bir araç eklemek
kurulumu bozamaz.

## Geliştirme

```bash
npm install
npm run build       # tsc → dist/
npm test            # node:test, test framework bağımlılığı yok
npm run typecheck
npm run dev -- list # CLI'ı kaynaktan çalıştır
```

Node 20.11+. Tek runtime bağımlılığı: `@clack/prompts` (sihirbaz için).

Bir değişikliği uçtan uca denemek için:

```bash
node dist/cli/index.js install --context frontend-developer --target claude-code --cwd /tmp/deneme --yes
```

## Sürüm çıkarma

npm ve GitHub'ı senkron tutan şey `npm version`: `package.json`'ı yükseltir,
commit atar ve aynı isimde bir git tag'i oluşturur — hepsi tek adımda.

```bash
npm test && npm run build
npm version patch        # ya da minor / major — commit + tag
git push --follow-tags
npm publish
```

Önce push, sonra publish — böylece npm'de var olan her sürüm GitHub'da da vardır.
`prepare` script'i hem yayında hem git kurulumunda `dist/`'i yeniden derler, yani
unutulacak ayrı bir build adımı yok.

## Tasarım kararları

Buraya yazıldılar çünkü en çok yeniden tartışılacak olanlar bunlar:

**Kanonik içerik + ince yönlendiriciler, araç başına kopya değil.** N kopya
zamanla birbirinden ayrışır. Tek kopya + beş adet 10 satırlık stub ayrışmaz ve
`.ai-context/` tek doğruluk kaynağı olarak kalır.

**Timestamp değil, manifest hash'i.** Timestamp bir dosyanın değiştiğini söyler;
hash *bizim yazdığımızdan farklı mı* olduğunu söyler — "kaynak güncellendi" ile
"kullanıcı düzenledi" ayrımını yapan tek soru bu.

**Entegrasyon kurmak dosya yazar; çalıştırmak ayrı bir adımdır.** Sihirbazda bir
kutu işaretlemek, makineyi değiştirmeye verilen onay değildir; bu yüzden `aictx
setup` her komutu gösterip önce onay ister. Üretilen script'ler uzaktaki bir
kurulumu asla shell'e pipe etmez.

**İskelet, kendisini tamamlama brief'iyle birlikte gelir.** "Context kuruldu" ile
"context işe yarıyor" arasındaki boşluk, bu tür araçların genelde öldüğü yerdir:
boşluğu kapatma talimatı bir README'de durur ve onu kapatabilecek agent hiçbir
zaman README açmaz. `FILL-IN.md` context'in kendi metadata'sından üretilir,
şablonların yanında durur ve her araç dosyasından ona işaret edilir.

**README'den türetilen entegrasyon bir taslaktır ve bunu söyler.** Çıkarım işi
ortadan kaldıracak kadar iyi, incelemeyi ortadan kaldıracak kadar değil; bu yüzden
`reviewed` `false`, `provides` `unclassified` kalır ve onu gösteren her şey bunu
tekrarlar. Alternatifi — bir pattern eşleşmesini doğrulanmış kurulum gibi sunmak —
yanlış bir `npm i -g`'nin birinin terminalinde çalışmasının yoludur.

**Projeye özel tanımlar `integrations/` dışında yaşar.**
`.ai-context/integrations/` altındaki her şey üretilir ve seçimden çıkınca silinir;
oraya elle yazılmış bir tanım ilk `remove`'da yok olurdu. `sources/` hiçbir zaman
manifest'te izlenmez — düzenlenmesini güvenli kılan tam olarak bu.

**Workflow'lar ürüne değil yeteneğe bağlıdır.** Gelecekte başka bir kod indeksi
CodeGraph'in yerini hiçbir workflow düzenlenmeden alabilir.

**Silme = daha küçük bir seçimle kurulum.** Ayrı bir silme mantığı olmadığı için
senkronizasyondan çıkabilecek ikinci bir kod yolu da yok.

**Adapter'lar saf fonksiyondur.** Saat yok, dosya sistemi yok. Saf olmayan bir
adapter her çalıştırmada tüm dosyaları düzenlenmiş gibi gösterirdi.

**Klasör tabanlı keşif.** Merkezî bir skill listesi, birinin güncellemeyi
unutacağı bir listedir.

## Teşekkür

Entegrasyonlar, kendi yazarlarına ait üçüncü taraf araçları anlatır:
[CodeGraph](https://github.com/colbymchenry/codegraph) — Colby McHenry ve
[Ponytail](https://github.com/dietrichgebert/ponytail) — Dietrich Gebert, ikisi de
MIT lisanslı. Bu proje onların kodunu değil, kullanım rehberini içerir.

## Lisans

MIT
