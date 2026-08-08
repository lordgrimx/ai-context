# `docs-sync` dokümantasyon sistemi

*İngilizce aslı: [../documentation-system.md](../documentation-system.md) —
çelişki hâlinde İngilizce olan geçerlidir.*

Kaynak dosya başına üç adet insan için doküman, artı üretilmiş ve aranabilir bir
indeks.

Karıştırılmaması gereken iki yarım:

| Yarım | Nedir | Kim üretir |
|---|---|---|
| Sayfalar | `docs-sync/` altında, kaynak ağacını yansıtan markdown | `docs-sync` skill'ini izleyen agent |
| İndeks | `docs-sync/index.html` | `npx aictx docs` — **asla** elle düzenlenmez |

## Neden üç sayfa

Üç farklı okuyucunun, üç farklı anda sorduğu üç farklı soruyu cevaplıyorlar.
Birleştirmek, okunamayacak kadar uzun ve işe yaramayacak kadar yüzeysel tek bir
sayfa üretir.

| Sayfa | Soru | Okuyucu |
|---|---|---|
| `<dosya>.architecture.md` | Bu dosya ne ve neden var? | Modülle ilk tanışan |
| `<dosya>.functions.md` | Her fonksiyon nasıl çalışıyor? | Onu değiştirmek üzere olan |
| `<dosya>.usage.md` | Nasıl çağırırım? | Onu kullanmak üzere olan |

```
src/core/installer.ts
  ↓
docs-sync/src/core/installer.architecture.md
docs-sync/src/core/installer.functions.md
docs-sync/src/core/installer.usage.md
```

Kaynak ağacını yansıtmak, bir dosyanın dokümanının yolundan türetilebilmesi
demek — hem de iki yönlü. Bakımı yapılacak bir indeks dosyası ve akılda tutulacak
bir isimlendirme kuralı yok.

## Frontmatter

Her sayfa düz bir `key: value` bloğuyla başlar:

```markdown
---
title: installer
kind: architecture
source: src/core/installer.ts
summary: Tek cümle. İndeks kartında görünen metin bu.
related: src/core/plan.ts, src/core/manifest.ts
---
```

`title`, `kind` ve `source` zorunlu — indeks bunlar olmadan sayfayı
yerleştiremez. `kind` tam olarak `architecture`, `functions` veya `usage`.

Bilinçli olarak **YAML değil**: şema dört düz string'den ibaret ve bir YAML
bağımlılığı, kimsenin okumadığı iç içe yapılar kullanmaya davetiye çıkarırdı.
Parser [`core/docs-index.ts`](../../src/core/docs-index.ts) içinde 20 satır ve
uymayan her şeyi, dosya adını ve sorunu söyleyen bir mesajla reddediyor.

## İndeks

`npx aictx docs`, `docs-sync/**/*.md` dosyalarını tarar, frontmatter'ı okur,
kaynak ağacıyla karşılaştırır ve `docs-sync/index.html` yazar.

Zorunlu olarak kendi kendine yeterli: sayfa `file://` üzerinden açılıyor ve orada
`fetch` bugün her tarayıcı tarafından engelleniyor. Bu yüzden doküman listesi —
arama metni dâhil — JSON olarak gömülü. Arama sadece başlıkları değil **sayfa
gövdelerini** kapsıyor, çünkü insanlar gördüklerini hatırladıkları bir terimi
arar, o terimi içeren sayfanın başlığını değil. Her sayfanın gövdesi
düzleştiriliyor, markdown noktalaması ayıklanıyor ve dosya boyutunu sınırlamak
için 6000 karakterde kesiliyor.

Çıktı deterministik — timestamp yok. `--check`'in bayatlığı sadece yeniden
üretip karşılaştırarak tespit edebilmesinin sebebi bu.

### Neden elle yazmak yerine üretiliyor

Elle yazılan bir indeks, ikinci dosya eklenene kadar doğrudur. Üretilen bir
indeks, neyin var olduğu konusunda yanılamaz. Daha önemlisi, üretmek **kapsam
raporunu** mümkün kılıyor ve asıl ürün o rapor:

| Raporlanan | Anlamı |
|---|---|
| Dokümantasyonu olmayan kaynak dosyalar | Bunları henüz kimse belgelememiş |
| Kaynağı silinmiş sayfalar | Silinmiş kodun dokümantasyonu — sil |
| Bazı sayfaları eksik dosyalar | Yarım kalmış bir tur |
| Okunamayan sayfalar | Bozuk frontmatter, sebebiyle birlikte |

Kimsenin kontrol etmediği bir `docs/` klasörü zamanla kurgu hâline gelir. Bu,
"dokümantasyonumuz var" ifadesini bir komutun doğrulayabileceği bir iddiaya
çeviriyor.

## Komutlar

```bash
npx aictx docs                 # indeksi yeniden üret, kapsam raporunu bas
npx aictx docs --check         # bayat veya eksikse 1 ile çık; hiçbir şey yazma
npx aictx docs --dry-run       # ne değişirdi
npx aictx docs --docs-root d   # dokümanlar docs-sync/ dışında bir yerdeyse
npx aictx docs --source-root src --source-root lib
```

## Senkron tutma

Bir dosyanın sayfalarını **public yüzeyi** değiştiğinde güncelle — export
eklendi, silindi, adı veya imzası değişti; dönüş tipi değişti; bağımlılıkları
değişti.

Sadece bir fonksiyonun içi değiştiyse ve çağrılma şekli aynı kaldıysa
güncelleme. Değişmemiş bir sözleşmeyi yeniden belgelemek gürültüdür ve gürültü,
insanlara diff okumayı bıraktıran şeydir.

Bunu üç yer zorluyor:

1. [`AGENTS.md`](../../AGENTS.md), bu repoda çalışan agent'a public yüzey
   değişikliğinden sonra `/docs-sync` çalıştırmasını ve işi bitti demeden önce
   `npx aictx docs --check` koşmasını söylüyor.
2. `docs-sync` skill'i format sözleşmesini ve bayat sayfaları silme kuralını
   taşıyor.
3. `--check` yüksek sesle başarısız oluyor, yani CI'a konabilir:

   ```yaml
   - run: npx aictx docs --check
   ```

Hatırlamak yerine zorunlu kılmak istersen, `npx aictx docs --check` çalıştıran
bir `pre-commit` hook'u en küçük çözüm. Bu proje senin için böyle bir hook
kurmuyor — commit'leri reddetmeye başlayan bir hook, birinin makinesine sorulmadan
eklenecek bir şey değil.

## Sayfaları yazmak

`docs-sync` skill'ini kullan. Claude Code'da `/docs-sync`; diğer araçlarda
açıklamasından yükleniyor. Şablonları `content/skills/docs-sync/templates/`
altında.

En çok önem taşıyan iki kural, çünkü dokümantasyonu süs değil güvenilir yapan
şey bunlar:

**Okumadığın kodu asla belgeleme.** Dosya adından yazılmış bir sayfa
araştırılmış gibi görünür, değildir.

**Kodu düzyazıya çevirme.** "Plan üzerinde döner ve her dosyayı uygular" zaten
kaynakta görünüyor. Neden o sıra, biri başarısız olunca ne oluyor ve hangi
çağıran bu sıraya bağımlı — bunları yaz.
