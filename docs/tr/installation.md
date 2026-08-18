# Kurulum nasıl çalışıyor

*İngilizce aslı: [../installation.md](../installation.md) — çelişki hâlinde
İngilizce olan geçerlidir.*

CLI'ın hangi sırayla ne yaptığı ve neden iki kez çalıştırmanın güvenli olduğu.

## Boru hattı

```
content/            registry        çözümle        planla          uygula
skills/*  ────────► metadata  ────► bağımlılıklar► var olması ───► yaz / atla
contexts/*          doğrula         + context'ler  gereken         + manifest
integrations/*                                        ▲
                                        adapter'lar ──┘
```

| Aşama | Kod | Sorumluluk |
|---|---|---|
| Registry | [`core/registry.ts`](../../src/core/registry.ts) | `content/` içeriğini keşfet ve doğrula. Bozuk metadata'da yüksek sesle çöker. |
| Tespit | [`core/detect.ts`](../../src/core/detect.ts) | Bir entegrasyonun harici aracı burada var mı — salt okuma. Hiçbir şey kurmaz. |
| Çözümleme | `resolveSelection` | Seçimi, başka skill'lerin ve context'lerin gerektirdiği skill'lerle genişletir. Döngüleri yakalar. |
| Plan | [`core/plan.ts`](../../src/core/plan.ts) | Var olması gereken her dosyayı üretir: kanonik kopyalar, üretilmiş setup script'leri, sonra adapter giriş noktaları. Tamamen bellekte. |
| Uygulama | [`core/installer.ts`](../../src/core/installer.ts) | Diskle ve manifest'le karşılaştırır, yazılması gerekeni yazar, sahipsiz kalanı temizler. |
| Manifest | [`core/manifest.ts`](../../src/core/manifest.ts) | Ne kurulduğunu ve yazılan her byte'ın hash'ini kaydeder. |

Plan, hedef projeye dokunulmadan önce tamamen belleğe alınır; yani `content/`
okunurken oluşan bir hata yarım kurulum bırakamaz.

## Projeye ne iniyor

```
.ai-context/                                 kanonik, araçtan bağımsız, tek kopya
├── manifest.json                            ne kurulu, nerede, hangi sürümde
├── README.md                                bu klasörü ilk açan için üretilmiş indeks
├── skills/<id>/SKILL.md
├── contexts/<id>/
│   ├── ...
│   └── FILL-IN.md                           context.json'dan üretildi — doldurma brief'i
├── integrations/<id>/
│   ├── INTEGRATION.md                       burada kurulu harici araç nasıl kullanılır
│   ├── setup.sh                             integration.json'dan üretildi
│   └── setup.ps1                            aynısı, PowerShell için
└── sources/integrations/<id>/               projenin kendi eklediği tanımlar
    ├── integration.json                     doğruluk kaynağı — düzenlenecek dosya
    ├── README.source.md                     komutların çıkarıldığı kaynak README
    └── REVIEW.md                            hâlâ kontrol edilmesi gerekenler

.claude/skills/<id>/SKILL.md                 üretilmiş yönlendirici (claude-code)
CLAUDE.md                                    yönetilen blok     (claude-code)
AGENTS.md                                    yönetilen blok     (codex, agents-md)
GEMINI.md                                    yönetilen blok     (gemini-cli)
.cursor/rules/*.mdc                          üretilmiş yönlendiriciler (cursor)
```

Gövdeler tam olarak tek bir yerde. Araç dosyaları onlara işaret eder. Altıncı bir
araç eklemek hiçbir şeyi çoğaltmaz.

`sources/` hariç yukarıdaki her şey yönetilir: manifest'te hash'lenir, `update`
ile yeniden üretilir, `remove` ile silinir. **`sources/` yönetilmez.** İçinde
projenin kendi yazdığı tanımlar durur; orayı budamak kullanıcının emeğini silmek
olurdu — `integrations/` içinde değil de dışında olmasının sebebi tam olarak bu.

## Idempotency

CLI'ın yazdığı her dosya, yazılan byte'ların SHA-256'sı ile manifest'e kaydedilir
(yönetilen blok için bloğun gövdesinin). Bir sonraki çalıştırmada her dosya dört
durumdan birine düşer:

| Diskte | Manifest'e göre | İstenene göre | Sonuç |
|---|---|---|---|
| yok | — | — | **created** |
| var | eşleşiyor | birebir aynı | **unchanged** — hiçbir şey yazılmaz |
| var | eşleşiyor | farklı | **updated** — biz yazmıştık, kimse dokunmadı, kaynak değişti |
| var | eşleşmiyor | fark etmez | **conflict** — kullanıcı düzenlemiş |

Hash'lemeden önce satır sonları normalize edilir; böylece bir git `core.autocrlf`
checkout'u elle düzenleme gibi görünmez.

### Çakışmalar

Manifest'in yazdığımızı söylediğinden farklı olan bir dosya elle düzenlenmiştir.

- interaktif: dosya başına sorulur, varsayılan "koru"
- `--force`: üzerine yaz
- `--force` olmadan interaktif değilse: kullanıcının hâlini koru ve uyar

CI, cevap verecek kimse yok diye emeği yok etmez.

## Ekleme ve değiştirme

`install`, yeni seçimleri manifest'te kayıtlı olanlarla **birleştirir**. Cursor
eklemek için sihirbazı tekrar çalıştırmak Claude Code'u kaldırmaz.

`update` seçimi tamamen yok sayar ve manifest'te kayıtlı olanı olduğu gibi
yeniden üretir. Bir projenin, zaten sahip olduğu bir skill'in yeni sürümünü
almasının yolu budur.

`remove`, "daha küçük bir seçimi üret" olarak ifade edilir. Temizlik adımı yeni
planın artık üretmediği her şeyi siler; yani kaldırma mantığının tamamını install
ile paylaşır ve ondan ayrışamaz. Her şeyi kaldırmak manifest'i ve `.ai-context/`
klasörünü de siler.

Temizlik, hash'i eşleşmeyen bir dosyayı asla silmez — düzenlenmiş dosya yerinde
bırakılır ve raporlanır.

## Manifest

`.ai-context/manifest.json`:

```json
{
  "manifestVersion": 1,
  "cliVersion": "0.3.0",
  "updatedAt": "2026-01-01T00:00:00.000Z",
  "skills":       [{ "id": "coach", "version": "1.0.0" }],
  "contexts":     [{ "id": "frontend-developer", "version": "1.0.0" }],
  "integrations": [{ "id": "codegraph", "version": "1.1.0" }],
  "targets":      ["claude-code", "codex"],
  "files": [
    { "path": ".claude/skills/coach/SKILL.md", "hash": "sha256:...", "mode": "file", "owner": "adapter:claude-code" }
  ]
}
```

Commit'le. Başka bir makinede `update` ve `remove` işlemlerini mümkün kılan şey
bu; `list` komutunun bir skill'in kurduğun günden beri ilerlediğini söylemesini
sağlayan şey de.

Anahtarlar sıralı ve yollar POSIX ayraçlı; böylece dosya diff'lerde gereksiz yere
değişmez ve Windows ile macOS checkout'ları arasında farklılaşmaz. Daha yeni bir
`manifestVersion` ile yazılmış manifest, tahmin yürütülecek bir şey değil, sert
bir hatadır.

## Komutlar

```bash
npx aictx                                        # sihirbaz
npx aictx install --skill coach --integration codegraph --target codex
npx aictx add owner/repo                         # README'sini oku, entegrasyon olarak ekle
npx aictx update --dry-run                       # ne değişirdi
npx aictx setup codegraph                        # kurulum komutlarını onay alarak çalıştır
npx aictx remove coach --target cursor
npx aictx list                                   # katalog + bu projede ne var
```

Bayraklar: `--skill`, `--context`, `--integration`, `--target` (tekrarlanabilir),
`--id`, `--cwd`, `--force`, `--dry-run`, `--verbose`, `--yes`.

Ağa dokunan tek komut `add` ve sadece okur: `raw.githubusercontent.com` adresine
tek bir GET. Bir tanım yazar ve onu kurar; bulduğu komutları çalıştırmaz. Oradaki
`--force` "README'yi yeniden oku ve mevcut tanımı at" demektir — ikinci bir
`add`'in yıkıcı olduğu tek durum budur; bayrak olmadan mevcut tanım korunur.

`--dry-run` tüm boru hattını çalıştırır ve hiçbir şey yazmadan sonuçları
raporlar — çakışma tespiti dâhil, yani bir güncellemeyi önizlemenin güvenli yolu.

Hata durumunda stack trace görmek için `AICTX_DEBUG=1`.
