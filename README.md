# MERA İlan Çekirdeği

MERA; büyükbaş, küçükbaş ve kanatlı hayvan ilanları için sahibinden tarzı bir uygulamadır (asıl uygulama React Native + Supabase). Bu repo, MERA'nın **ilan çekirdeğinin** ders için hazırlanmış, bağımsız ve arayüzsüz TypeScript sürümüdür: ilan kurma, moderasyon, yaşam döngüsü ve vitrin özellikleri. **9 GoF tasarım kalıbı** ile yazılmıştır ve her kalıp kendi klasöründe açıkça görünür.

## Çözülen 4 problem

1. **Kategoriye göre değişen opsiyonel alanlar.** Süt verimi, gebelik, doğum sayısı, küpe no ve video her ilanda geçerli değildir. İlan adım adım kurulur ve `build()` anında doğrulanır (**Builder**).
2. **Yayın öncesi maliyetli AI kontrolleri.** Yapay zekâ çağrısı pahalı ve yavaştır. Önce ucuz kontroller (regex, kopya fotoğraf) çalışır, kesin reddedilen ilan AI'a gitmez (**Chain of Responsibility**). AI sağlayıcısı değiştirilebilir (**Adapter**), çağrılar önbelleklenir ve sınırlanır (**Proxy**), test ortamı gerçek AI yerine sahte sağlayıcı kurar (**Factory Method**).
3. **İlan yaşam döngüsü ve birleştirilebilir özellikler.** İlanın hangi durumda hangi işleme izin verdiği tek yerde tutulur (**State**). Doping, mağaza rozeti ve Kurban etiketi iç içe eklenebilir (**Decorator**).
4. **Geri alınabilir moderatör işlemleri ve denetim kaydı.** Manuel onay, ret, satıldı işaretleme ve doping birer nesne olur, geri alınabilir (**Command**). Her başarılı işlem ve geri alma, uygulama genelinde tek olan işlem kaydına yazılır (**Singleton**).

## Genel akış

```mermaid
flowchart LR
    B["Builder<br/>LivestockListingBuilder<br/>ilanı kurar ve doğrular"] --> L["ListingLifecycle<br/>submit(): DRAFT → IN_MODERATION"]
    L --> C["Chain of Responsibility<br/>TextPattern → DuplicateImage → TextAI → ImageCategory"]
    C --> S["State<br/>verdict'e göre geçiş"]
    S -->|APPROVED| P["PUBLISHED"]
    S -->|REJECTED| R["REJECTED"]
    S -->|NEEDS_REVIEW| M["IN_MODERATION<br/>manuel inceleme"]
    P --> D["Decorator<br/>Boosted / StoreBadge / Kurban"]
    F["Factory Method<br/>ModerationPipelineFactory"] -.->|zinciri kurar| C
    A["Adapter + Proxy<br/>AI sağlayıcısı"] -.->|AI adımlarına verilir| F
    M -->|moderatör işlemi| I["Command / Invoker<br/>ListingCommandInvoker<br/>onay, ret, satıldı, doping, geri al"]
    P -->|moderatör işlemi| I
    I -->|durum geçişi| S
    I -->|EXECUTE / UNDO kaydı| AL["Singleton<br/>ModerationAuditLog (AuditLog)"]
    AL -.->|getAuditTrail| LS["ListingService"]
```

Akışı `src/services/ListingService.ts` yürütür. Moderatör işlemleri için `approveManually`, `rejectManually`, `markSold`, `applyBoost`, `undoLast` ve `getAuditTrail` metotlarını sunar.

## Kalıp tablosu

| Kalıp | Grup | Dosya yolu | GoF rolleri | Çözdüğü problem |
|---|---|---|---|---|
| Builder | Yaratımsal | `src/patterns/builder/` | `ListingBuilder` (Builder), `LivestockListingBuilder` (ConcreteBuilder), `LivestockListing` (Product) | Kategoriye özgü opsiyonel alanlı ilanı doğrulayarak kurmak |
| Factory Method | Yaratımsal | `src/patterns/factory-method/` | `ModerationPipelineFactory` (Creator), `ProductionPipelineFactory` ve `TestPipelineFactory` (ConcreteCreator), `ModerationHandler` zinciri ve `AIModelProvider` (Product) | Zincirin hangi AI sağlayıcısıyla kurulacağını alt sınıfa bırakmak |
| Adapter | Yapısal | `src/patterns/adapter/` | `AIModelProvider` (Target), `ClaudeProviderAdapter` (Adapter), `AnthropicLike` (Adaptee), `FakeAIProvider` (test gerçeklemesi) | Anthropic SDK'sını kendi tiplerimize çevirmek, sağlayıcıyı değiştirilebilir yapmak |
| Proxy | Yapısal | `src/patterns/proxy/` | `CachingRateLimitedProviderProxy` (Proxy), içindeki `AIModelProvider` (RealSubject) | AI çağrılarını önbellekleyip dakikalık sınırlamak |
| Decorator | Yapısal | `src/patterns/decorator/` | `Listing` (Component), `LivestockListing` (ConcreteComponent), `ListingDecorator` (Decorator), `BoostedListing`, `StoreBadgeListing`, `KurbanListing` (ConcreteDecorator) | Rozet ve sıralama puanını sınıf patlaması olmadan birikimli eklemek |
| Chain of Responsibility | Davranışsal | `src/patterns/chain-of-responsibility/` | `ModerationHandler` (Handler), `TextPatternHandler`, `DuplicateImageHandler`, `TextAIHandler`, `ImageCategoryHandler` (ConcreteHandler) | Kontrolleri ucuzdan pahalıya sıralayıp kesin redde AI'ı atlamak |
| State | Davranışsal | `src/patterns/state/` | `ListingLifecycle` (Context), `ListingState` (State), `DraftState`, `InModerationState`, `PublishedState`, `SoldState`, `ExpiredState`, `RejectedState` (ConcreteState) | Yaşam döngüsündeki geçerli ve geçersiz geçişleri durum sınıflarına dağıtmak |
| Command | Davranışsal | `src/patterns/command/` | `ListingCommand` (Command), `StatusTransitionCommand` (ortak taban), `SubmitListingCommand`, `ApproveListingCommand`, `RejectListingCommand`, `MarkSoldCommand`, `ApplyBoostCommand` (ConcreteCommand), `ListingCommandInvoker` (Invoker), `ListingLifecycle` (Receiver) | İlan işlemlerini geri alınabilir nesneler yapmak, geçmişini tutmak |
| Singleton | Yaratımsal | `src/patterns/singleton/` | `AuditLog` (arayüz), `ModerationAuditLog` (Singleton) | Tüm moderatör işlemleri için uygulama genelinde tek bir işlem kaydı tutmak |

## Hızlı başlangıç

```bash
npm install
npm test
npm run demo
```

Node 20 veya üstü gerekir. Ayrıntı için [kurulum rehberine](docs/KURULUM.md) bakın.

## Dokümanlar

- [docs/KURULUM.md](docs/KURULUM.md): gereksinimler, kurulum, `.env`, gerçek AI demosu, sık hatalar
- [docs/TEST.md](docs/TEST.md): test stratejisi, test tablosu, coverage sonucu, manuel senaryolar
- [docs/TASARIM_KALIPLARI.md](docs/TASARIM_KALIPLARI.md): her kalıp için problem, roller, sınıf diyagramı, kod alıntısı, tasarım kararları

## Klasör yapısı

```
src/
  domain/                 ortak tipler (Category, Species, Verdict, ModerationResult)
  patterns/<kalıp-adı>/   her kalıp kendi klasöründe
  services/ListingService.ts
  demo.ts
tests/<kalıp-adı>.test.ts
docs/
```

## Hazırlayan

Asım Samet Simit (bireysel proje). Ders: Tasarım Kalıpları (EBLG443).
