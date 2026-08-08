# AI aracı adapter'ı ekleme

*İngilizce aslı: [../adapter-development.md](../adapter-development.md) — çelişki
hâlinde İngilizce olan geçerlidir.*

Adapter, CLI'a tek bir AI aracının nasıl yapılandırılmak istediğini öğretir. O
aracı bilen tek yerdir. Yeni bir adapter eklemek `src/core/` içinde hiçbir
değişiklik gerektirmez.

## Sözleşme

```ts
export interface Adapter {
  id: string;           // sabit, kebab-case; manifest'te ve --target içinde görünür
  name: string;         // sihirbazdaki etiket
  description: string;  // tek cümle: bu adapter nereye yazıyor
  plan(input: AdapterInput): AdapterFile[];
}

export interface AdapterInput {
  skills: SkillPackage[];
  contexts: ContextPackage[];
  integrations: IntegrationPackage[];
  canonicalDir: string; // ".ai-context"
}

export interface AdapterFile {
  path: string;              // proje göreli, POSIX ayraçları
  contents: string;
  mode: 'file' | 'block';
}
```

`plan` **saf** olmalı: dosya sistemi erişimi yok, tarih yok, rastgelelik yok,
ortam değişkeni okuma yok. Aynı girdi, her seferinde aynı byte'lar.

Bu bir stil tercihi değil. Idempotency, yazılan şeyin hash'lenip bir sonraki
çalıştırmada karşılaştırılmasıyla sağlanıyor. İçine timestamp gömen bir adapter,
her çalıştırmada tüm dosyaları düzenlenmiş gibi gösterir ve kullanıcı kimsenin
dokunmadığı bir dosya için çakışma sorusu alır.

## `mode: 'file'` ve `mode: 'block'`

| Mod | Ne zaman | Davranış |
|---|---|---|
| `file` | Yol tamamen bu araca ait (`.cursor/rules/x.mdc`) | CLI dosyanın tamamının sahibi |
| `block` | Yol ortak bir talimat dosyası (`AGENTS.md`, `CLAUDE.md`) | Sadece `<!-- ai-context:start -->` ve `<!-- ai-context:end -->` arası yönetilir; gerisi korunur |

Dosyanın bu CLI dışında bir hayatı varsa `block` kullan. İnsanlar `AGENTS.md`
içine bir şeyler yazıyor; dosyanın tamamının sahipliğini almak onların emeğini yok
eder.

## Kopyalama, işaret et

Adapter'lar **giriş noktası** üretir, içerik değil. Skill ve context gövdeleri
core tarafından `.ai-context/` içine bir kez kuruluyor ve her adapter dosyası
onlara yolla referans veriyor.

Gövdeleri her aracın dizinine kopyalamak, birbirinden ayrışan N kopya demek olurdu
ve `.ai-context/` doğruluk kaynağı olmaktan çıkardı. Bir araç gerçekten dosya
referansını takip edemiyorsa, bunu etrafından dolaşmadan önce konuşmaya değer —
mimari bir değişmezi değiştiriyor.

[`src/core/render.ts`](../../src/core/render.ts) içindeki ortak üreticileri kullan
— `skillDir`, `contextEntry`, `integrationDoc`, `readingProtocol`,
`sharedInstructionBlock`, `frontmatter` — böylece sistemin kendini nasıl
anlattığını değiştirmek beş adapter'ı değil tek dosyayı düzenlemek olur.

## Adımlar

**1. Aracı araştır.** Talimatları nerede arıyor? Yetenek başına dosya destekliyor
mu, yoksa tek bir talimat dosyası mı var? Frontmatter gerekiyor mu, hangi alanlar
bir dosyanın ne zaman yükleneceğine karar veriyor? Bunu doğru yap; mantıklı
görünen bir tahmin, aracın sessizce yok saydığı dosyalar üretir.

**2. `src/adapters/<tool>.ts` yaz.**

```ts
import type { Adapter, AdapterFile, AdapterInput } from '../core/types.ts';
import { sharedInstructionBlock } from '../core/render.ts';

/** <Tool> proje talimatlarını <path> dosyasından okuyor. */
export const myToolAdapter: Adapter = {
  id: 'my-tool',
  name: 'My Tool',
  description: 'Writes a managed block into MYTOOL.md',
  plan(input: AdapterInput): AdapterFile[] {
    return [{ path: 'MYTOOL.md', mode: 'block', contents: sharedInstructionBlock(input) }];
  },
};
```

**3. Kaydet:** [`src/adapters/index.ts`](../../src/adapters/index.ts). Sistemdeki
tek merkezî liste burasıdır ve sihirbazın sabit bir gösterim sırasına ihtiyacı
olduğu için vardır.

**4. Doğrula.**

```bash
npm run build
node dist/cli/index.js install --context frontend-developer --target my-tool --cwd /tmp/deneme --yes
node dist/cli/index.js install --context frontend-developer --target my-tool --cwd /tmp/deneme --yes
```

İkinci çalıştırma her dosyayı "already up to date" diye raporlamalı. Etmiyorsa
adapter saf değildir.

Sonra kaldır ve projenin eski hâline döndüğünü doğrula:

```bash
node dist/cli/index.js remove --target my-tool --cwd /tmp/deneme --yes
```

**5. Aracı aç** ve geçici projede dosyaları gerçekten aldığını doğrula. Atlanması
kolay olan ve adapter'ın çalıştığını kanıtlayan tek adım budur.

## Başka bir adapter ile aynı yolu paylaşmak

İki adapter aynı yaygın dosyayı hedefleyebilir — `codex` ve `agents-md` ikisi de
`AGENTS.md` yazıyor. Planlayıcı, aynı yola yazılan birebir aynı içerikleri tek bir
yazmaya indirger; yani iki aracı birden seçmek zararsızdır.

İki adapter tek bir yol için *farklı* içerik üretirse, planlayıcı son yazanın
kazanmasına izin vermek yerine hata verir. Ortak çıktıyı ortak bir yardımcıdan
geçir — `src/adapters/agents-md.ts` böyle yapıyor.

## Kontrol listesi

- [ ] `plan` saf — saat yok, dosya sistemi yok, ortam yok
- [ ] İnsanın da yazdığı her dosya için `mode: 'block'`
- [ ] İçerik `.ai-context/` içine işaret ediyor, kopya değil
- [ ] Elle yazılmış metin yerine ortak üreticileri kullanıyor
- [ ] `src/adapters/index.ts` içinde kayıtlı
- [ ] İkinci kurulum hiçbir değişiklik raporlamıyor
- [ ] Kaldırma projeyi eski hâline döndürüyor
- [ ] Gerçek araç dosyaları yüklüyor
