# Context manager oluşturma

*İngilizce aslı: [../context-development.md](../context-development.md) — çelişki
hâlinde İngilizce olan geçerlidir.*

**Context manager**, bir agent'ın tek bir alanda yetkin çalışabilmesi için gereken
her şeydir: sistem nasıl kurulmuş, neden öyle kurulmuş, nelerin bozulmaması
gerekiyor, hangi sırayla çalışılmalı ve sonuç nasıl doğrulanmalı.

Skill agent'ı her yerde belirli bir şekilde davrandırır. Context onu *burada*
etkili kılar. Tam karşılaştırma tablosu
[skill-development.md](skill-development.md) içinde.

## Ne zaman oluşturulur

Bir alanda, sıfırdan başlayan bir agent'ın yanlış yapacağı kadar birikmiş bilgi
varsa context oluştur — yazılmaya değer bir mimari, tekrar tartışılmaması gereken
kararlar, korunması gereken değişmezler.

Bir paragrafta anlatabildiğin bir alan için oluşturma. Mevcut bir context'e kural
ekle.

## Klasör yapısı

```
content/contexts/<id>/
├── context.json                    zorunlu - metadata
├── context.md                      zorunlu - giriş noktası, ilk okunan
├── README.md                       kuran insan için
├── architecture/architecture.md    sistem şu an nasıl çalışıyor
├── decisions/decisions.md          neden öyle çalışıyor
├── decisions/TEMPLATE.md           yeni karar eklerken kullanılan format
├── rules/*.md                      kesin kısıtlar, temaya göre gruplanmış
├── workflows/*.md                  iş sırası
└── verification/verification.md    bir şeyin bozulmadığı nasıl kanıtlanır
```

**Sadece içeriği olan katmanları oluştur.** İçinde "TODO: sonra doldurulacak"
yazan tek dosya bulunan bir klasör, agent'a bu dizinin okunmaya değmediğini
öğretir. `frontend-developer` bütün katmanları içeriyor çünkü her birinin gerçek
içeriği var; daha dar bir context'in haklı olarak üç katmanı olabilir.

### `context.json`

```json
{
  "id": "frontend-developer",
  "name": "Frontend Developer",
  "description": "Tek cümle - bir aracın bu context'i ne zaman yükleyeceğine karar verir.",
  "version": "1.0.0",
  "entry": "context.md",
  "skills": ["coach"],
  "fillIn": [
    {
      "path": "architecture/architecture.md",
      "purpose": "Tek cümle: bu dosya sonunda ne içermeli.",
      "sources": ["Cevapların hedef repoda gerçekte nerede olduğu."],
      "done": ["Dosya bittiğinde doğru olan, kontrol edilebilir bir ifade."]
    }
  ]
}
```

`id` klasör adıyla aynı olmalı ve kalıcıdır. `entry` gerçekten var olmalı —
registry bunu yükleme anında kontrol eder. `skills`, context ile birlikte kurulan
skill id'lerini listeler; context'ler bir skill gövdesini asla kopyalamaz, id ile
referans verir, böylece her skill'in tek bir doğruluk kaynağı kalır.

`fillIn` aşağıda anlatılıyor.

## Katmanlar

Her katman kendi bilgisinin **tek** sahibidir. Bir şeyin nereye ait olduğuna karar
verme kuralı, cevapladığı sorudur:

### `context.md` — giriş noktası

Agent'ın okuduğu ilk şey. Şunları içermeli ve çoğunlukla sadece bunları:

- bu context neyi kapsıyor
- katmanların tablosu ve her birinin ne zaman okunacağı
- çalışma protokolü: numaralı iş sırası
- hangi kısımların şablon olduğuna dair dürüst bir not

Kısa tut. Pek çok oturumun başında yükleniyor.

### `architecture/` — şu an nasıl çalışıyor

Şimdiki zaman, betimleyici. Stack, klasör düzeni, ortak kodun nerede olduğu,
component modeli, state, uçtan uca işlenmiş tek bir veri akışı örneği, bağımlılık
kuralları ve — önemlisi — bilinen pürüzler; böylece agent, emekliye ayırmaya
çalıştığın bir kalıbı kendinden emin şekilde yaymaz.

Burada gerekçe yok (o `decisions/`), talimat yok (o `rules/`).

### `decisions/` — neden öyle çalışıyor

Yalnızca ekleme yapılan bir kayıt. Her girdi: karar, bağlam, değerlendirilen
alternatifler, sonuçlar, durum. Geçersiz kılınan girdiler işaretlenerek kalır.
Reddedilen alternatifler değerin çoğunu oluşturur — onlar olmadan bir sonraki
oturum aynı seçenekleri sıfırdan değerlendirir, ki bu katmanın engellemeye
çalıştığı tam olarak budur.

Bu katmandaki `TEMPLATE.md`, yeni girdi eklemenin sözleşmesidir.

### `rules/` — ne yapılır, ne yapılmaz

Deterministik kısıtlar; dosya başına bir tema, her kural sabit bir id ile
(`R-REUSE-1`) böylece başka dosyalar atıfta bulunabilir. Emir kipi. Her kural ne
yapılacağını *ve* nedenini bir iki cümlede söyler — gerekçesiz bir kural,
işine gelmediği ilk anda göz ardı edilir.

### `workflows/` — hangi sırayla

Tekrarlayan ve hata yapmaya müsait işler için sıralı prosedürler. Neredeyse her
context'te yerini hak eden şey impact analysis: kullanımları bul, sınıflandır,
derleyicinin göremediği runtime kenarlarını kontrol et, planı yaz ve neyi
doğrulayamadığını itiraf et.

### `verification/` — çalıştığı nasıl kanıtlanır

Gerçek komutlar, komutların kapsamadığı manuel kontroller ve bir "bitti" tanımı.
Bu katman proje bazında düzenlenmek zorunda; buradaki bir şablon komut hiç
olmamasından kötüdür, çünkü agent onu gerçekten çalıştırır.

## Şablonlar

Dağıtılan bir context, ineceği projeyi bilemez. Bu yüzden `architecture/` ve
`decisions/` şablon olarak gelir. Bunu yanlış anlaşılmayacak şekilde işaretle:

```markdown
> **Status: placeholder.** Replace with what is true in this repository. An agent
> treats this file as the source of truth, so a wrong entry is more dangerous
> than a missing one — delete what you cannot confirm.
```

Gerçekten taşınabilir olan her yere gerçek içerik koy — yeniden kullanım,
değişiklik güvenliği ve impact analysis rehberliğinin çoğu taşınabilir.

## `fillIn` — iskeleti tamamlama brief'i

Bir dosyayı şablon olarak işaretlemek, okuyucuya ona güvenmemesini söyler. Nasıl
düzeltileceğini söylemez ve "birileri sonra doldurur" cümlesi, bir context'in
sonsuza kadar `TODO` ağacı olarak kalmasının yoludur.

Bu yüzden her şablon dosyanın bir `fillIn` kaydı olur; CLI bunları kurulu
context'in içindeki `FILL-IN.md` dosyasına dönüştürür. O dosya üretilir —
registry, `setup.sh` gibi, elle eklenmiş bir kopyayı reddeder — böylece context'in
artık içermediği bir şablonu asla listeleyemez.

| Alan | İçine ne yazılır |
|---|---|
| `path` | Şablon dosyanın context'e göreli yolu. Context'in gerçekten içerdiği bir dosya olmalı; registry kontrol eder. |
| `purpose` | Tek cümle: dosya sonunda ne içermeli ve yanlış cevabın neden boşluktan pahalı olduğu. |
| `sources` | Cevapların **hedef repoda** nerede olduğu. |
| `done` | Kontrol edilebilir ifadeler; checklist olarak basılır. |

Asıl işi yapan alan `sources`. Engellenmek istenen hata, agent'ın bu kod tabanı
yerine kendi ön yargılarından makul görünen bir mimari yazması; çözümü de açması
gereken dosyaların adını vermek:

```json
"sources": [
  "`package.json` - framework, build aracı, test runner",
  "Lint config - oradaki import kısıtları zaten zorunlu tutulan bağımlılık kurallarıdır",
  "git log - revert'ler ve \"X'ten Y'ye geç\" commit'leri"
]
```

Şu değil — bu, fazladan kelime eklenmiş bir başlıktan ibaret:

```json
"sources": ["Proje yapısına bak", "Convention'ları anla"]
```

`done` maddelerini biri itiraz edebilsin diye ifade olarak yaz. "Mimari dosyası
tamam" kontrol edilemez. "Her `TODO` ya gerçek cevapla değiştirildi ya da satırı
silindi" edilebilir.

Her kayıt için ikisi de zorunlu — registry, bunlar olmadan bir `fillIn` hedefini
reddeder; çünkü sadece dosya yollarından oluşan bir brief, fazladan adımı olan bir
`TODO` listesidir.

## Tekrardan kaçınma

Bir context klasöründeki en yaygın hata, aynı bilginin üç dosyada yazması ve
sonra bunların birbirinden ayrışıp çelişmesidir. Bir paragraf eklemeden önce
hangi soruyu cevapladığını sor, onu o tek katmana koy ve diğerlerinden göreli
yolla link ver.

İki katman aynı cümleye ihtiyaç duyuyor gibi görünüyorsa, biri yanlış şeyi
anlatıyordur.

## Test

Skill'lerdeki gibi — tesisat mevcut test paketiyle kapsanıyor, içerik değil.
Geçici bir projeye kur, ağacın doğru indiğini doğrula, idempotency için tekrar
çalıştır, sonra context'i olan bir projede bir agent'a gerçek bir görev ver ve
katmanları amaçlanan sırayla okuyup okumadığına bak.

## Kontrol listesi

- [ ] `context.json`, `id` klasörle aynı ve `entry` gerçekten var
- [ ] `context.md` katman tablosu ve çalışma protokolü içeriyor
- [ ] Sadece gerçek içeriği olan katmanlar var
- [ ] Şablonlar açıkça şablon olarak işaretli
- [ ] Her şablonun gerçek `sources` ve `done` içeren bir `fillIn` kaydı var
- [ ] Repoda `FILL-IN.md` yok — o üretiliyor
- [ ] Her kuralın bir id'si ve gerekçesi var
- [ ] Hiçbir bilgi iki katmanda birden yazmıyor
- [ ] `npm test` geçiyor
- [ ] Geçici projeye kuruldu ve idempotency için tekrar çalıştırıldı

Keşif klasör tabanlı; kayıt edilecek liste yok.
