# Skill oluşturma

*İngilizce aslı: [../skill-development.md](../skill-development.md) — çelişki
hâlinde İngilizce olan geçerlidir.*

Bu doküman bir **sözleşmedir**. Onu okuyan bir agent, kod tabanının geri kalanını
incelemeye gerek kalmadan bu repoya doğru bir skill ekleyebilmelidir.

## Skill nedir

Skill, bir AI agent'ının uygulayabileceği **tek bir yeniden kullanılabilir
yetenek veya davranıştır**; düz metin talimat olarak yazılır. Kod değildir,
konfigürasyon değildir ve projeye özel değildir.

Test şu: *bu, alakasız bir projeye taşınsa hâlâ işe yarar mıydı?* Senin klasör
yapından, kütüphanelerinden veya ürününden bahsediyorsa skill değildir — bir
context'e aittir ([context-development.md](context-development.md)).

## Skill / rule / context ayrımı

Bunlar sürekli karıştırılıyor, o yüzden açıkça yazmaya değer:

| Kavram | Cevapladığı soru | Kapsam | Yeri |
|---|---|---|---|
| **Skill** | Agent *ne yapabilir*? | Projeden bağımsız | `content/skills/<id>/` |
| **Rule** | Ne yapmalı / yapmamalı? | Projeye özel | context'in `rules/` klasörü |
| **Architecture** | Sistem nasıl çalışıyor? | Projeye özel | context'in `architecture/` klasörü |
| **Decision** | Neden böyle çalışıyor? | Projeye özel | context'in `decisions/` klasörü |
| **Workflow** | Hangi sırayla? | İkisi de | context'in `workflows/` klasörü |
| **Verification** | Doğru yaptığımı nasıl bilirim? | Projeye özel | context'in `verification/` klasörü |
| **Integration** | Bunu benim yerime hangi harici araç yapabilir? | Projeden bağımsız | `content/integrations/<id>/` |

Bir skill kural *içerebilir* — `coach` içeriyor. Fark şu: skill'in kuralları
yeteneğin her yerde nasıl kullanılacağını anlatır, context'in kuralları ise tek
bir kod tabanının kısıtlarını.

## Ne zaman oluşturulur

**Hepsi** doğruysa bir skill oluştur:

- Bu davranışı her oturumda yeniden anlatmak zorunda kalıyorsun.
- Belirli bir kod tabanından bağımsız.
- 100–300 satır talimata değecek kadar dolu. Daha azı bir context'te tek cümledir;
  çok daha fazlası genelde iki ayrı skill anlatıyorsun demektir.
- Doğru uygulanıp uygulanmadığını nasıl anlayacağını söyleyebiliyorsun.

Şunlar için skill **oluşturma**:

- mevcut bir skill'in zaten kapsadığı şey — onu genişlet
- projeye özel convention'lar — onlar context kuralıdır
- tek bir talimat — gerektiği yere yaz
- yalnızca tek bir alanda anlamlı olan workflow — o bir context workflow'udur

## Klasör yapısı

```
content/skills/<id>/
├── skill.json      zorunlu - metadata
├── SKILL.md        zorunlu - skill'in kendisi
└── templates/      opsiyonel - okuyucunun doldurup saklayacağı dosyalar
```

Ek dosyalar serbesttir ve `SKILL.md` ile birlikte aynen kopyalanır. Talimatların
arasında kaybolacak uzun referans materyali için kullan ve `SKILL.md` içinden
link ver. Kimsenin link vermediği dosya ekleme.

`templates/`, okuyucunun düzenlemesi beklenen bir başlangıç noktası için
alışılmış yerdir — `orchestrator` oraya bir işçi prelude'ü ve araç kaydı şablonu
koyar. Şablon dokümantasyon değildir: okuyucunun projesinde, onun değerleriyle
dolu olarak son bulan bir dosyadır; boşlukları belirgin bırak ve neyle
doldurulacağını `SKILL.md` içinde söyle.

### `skill.json`

```json
{
  "id": "coach",
  "name": "Coach",
  "description": "Tek cümle; bir aracın bu skill'i ne zaman yükleyeceğine karar vermesini sağlayacak şekilde yazılır.",
  "version": "1.0.0",
  "tags": ["collaboration"],
  "requires": []
}
```

| Alan | Zorunlu | Kurallar |
|---|---|---|
| `id` | evet | küçük harf kebab-case; **klasör adıyla aynı olmalı**; asla değişmez |
| `name` | evet | insan tarafından okunabilir başlık |
| `description` | evet | tek cümle; her aracın frontmatter'ına kopyalanır, yani skill'in ne zaman tetikleneceğine karar veren şey budur |
| `version` | evet | semver; `SKILL.md` anlamlı şekilde değiştiğinde artır |
| `tags` | hayır | gruplama etiketleri |
| `requires` | hayır | bu skill ile birlikte kurulacak skill id'leri |

Registry bunların hepsini yükleme anında doğrular. Bozuk bir `skill.json` yarım
bir kurulum yapmak yerine tüm CLI'ı hata ile durdurur.

## İsimlendirme

- **id**: bir isim veya rol, küçük harf kebab-case — `coach`, `api-designer`,
  `test-writer`. Cümle değil, fiil öbeği değil, sürüm eki yok.
- id kalıcıdır. Hem manifest anahtarı hem de kurulu her projedeki dosya adıdır;
  değiştirmek o skill'i kuran her projede dosyaları sahipsiz bırakır.

## `SKILL.md` yazımı

İşe yarayan yapı:

```markdown
# <Ad>

<Bir paragraf: agent'ın davranışında neyi değiştiriyor ve hangi somut hatayı
önlüyor. Hatayı adıyla söyle — skill'i akılda kalıcı yapan şey bu.>

## When this applies
<Tetikleyici koşullar. Ne zaman uygulanmayacağını DA yaz — her zaman geçerli
olduğunu iddia eden bir skill görmezden gelinir.>

## The core loop
<3-6 numaralı adım.>

## Rules
### <Emir kipinde başlık>
<Ne yapılacak, sonra neden. Başlık başına bir kural.>

## Interaction shape
<Kısa bir iyi örnek, kısa bir kötü örnek. Somut olan soyut olanı yener.>

## Verification
<Skill'in gerçekten uygulanıp uygulanmadığı nasıl anlaşılır.>
```

### Yazım rehberi

**Açıklama değil talimat yaz.** "Kod yazmadan önce kararı adlandır" işe yarar.
"Bu skill iş birliği hakkındadır" yaramaz.

**Ne yapılmayacağını söyle.** Bir skill'in değerinin çoğu, dışarıda bıraktığı
hata biçimlerindedir. Somut ol: kötü kalıbı adıyla yaz.

**Olumsuz örnek koy.** Kontrast oluşturan kötü örnek genelde dosyanın en faydalı
parçasıdır.

**Kapatma anahtarı ver.** Her skill'in bir "şu durumda uygulanmaz" bölümü olmalı,
yoksa gürültü olduğu görevlerde de devreye girer.

**~300 satırın altında tut.** Ötesinde baştan sona okunmaz hâle gelir.

**Diğer skill'leri tekrarlama.** Bunun yerine göreli yolla link ver:
`../other-skill/SKILL.md`.

## Bağımlılıklar

`requires` alanında belirt. Bağımlılıklar geçişli olarak çözülür, tekrarlananlar
elenir ve otomatik kurulur; döngü, yükleme anında hata verir.

Bağımlılığı az kullan. Her zaman birlikte görünen iki skill genelde tek skill'dir.

## Bir skill nasıl test edilir

Otomatik testler *tesisatı* kapsar — skill'in keşfedildiğini, doğrulandığını,
kopyalandığını ve her araç için üretildiğini. Yeni bir skill için `test/` altına
bir şey eklemene gerek yok; mevcut registry testleri `content/` içindeki her şeyi
zaten dolaşıyor.

Otomatik testin kontrol edemediği şey, skill'in *işe yarayıp yaramadığı*. Onu
elle yap:

1. `npm run build`
2. Geçici bir projeye kur:
   ```bash
   node dist/cli/index.js install --skill <id> --target claude-code --cwd /tmp/deneme --yes
   ```
3. İki yerde de diskte olduğunu doğrula: `.ai-context/skills/<id>/SKILL.md` ve
   `.claude/skills/<id>/SKILL.md`.
4. Kurulumu ikinci kez çalıştır ve raporun her dosyayı "already up to date"
   dediğini doğrula.
5. O projede gerçek bir agent oturumu aç ve skill'in ele alışını değiştirmesi
   gereken bir görev ver. Aynı görevi skill'siz hâliyle karşılaştır. Farkı
   göremiyorsan skill yeterince spesifik değildir.

## Skill ekleme kontrol listesi

- [ ] `content/skills/<id>/skill.json`, `id` klasör adıyla aynı
- [ ] `content/skills/<id>/SKILL.md`, "ne zaman uygulanmaz" bölümü ile
- [ ] `npm test` geçiyor
- [ ] Geçici bir projeye kuruldu ve diskte doğrulandı
- [ ] Kurulum tekrar çalıştırıldı, hiçbir şeyin değişmediği görüldü
- [ ] Gerçek bir görevde denendi

Kayıt adımı yoktur. Keşif klasör tabanlıdır — `content/skills/` altındaki yeni bir
klasör [`loadRegistry`](../../src/core/registry.ts) tarafından otomatik alınır.
Güncellemeyi unutacağın merkezî bir liste bilinçli olarak yok.

## Bir skill AI aracına nasıl ulaşıyor

Bunu anlamak, yazarken yapılan bir grup hatayı önler:

1. `loadRegistry`, `content/skills/*/skill.json` dosyalarını okur.
2. `buildPlan`, skill dosyalarını hedef projedeki `.ai-context/skills/<id>/`
   klasörüne kopyalar — kanonik kopya budur.
3. Seçilen her adapter, kanonik kopyaya **işaret eden** küçük bir araca özel dosya
   üretir: `.claude/skills/<id>/SKILL.md`, Cursor için bir `.mdc` kuralı,
   `AGENTS.md` bloğunda bir satır.
4. Manifest, güncellenebilmesi veya kaldırılabilmesi için her dosyayı hash'iyle
   kaydeder.

Yani: `SKILL.md`, agent yönlendirmeyi *takip ettikten sonra* okunur. Kendi başına
ayakta durmalı, çünkü stub sadece açıklamayı taşır. Ve `skill.json` içindeki
`description`, agent'ın yönlendirmeyi takip edip etmeyeceğine karar veren şeydir —
onu özet gibi değil, tetikleyici koşul gibi yaz.
