// Akış: Builder ile ilan kur → Lifecycle ile submit et → Factory'nin zincirini çalıştır → verdict'e
// göre state geçişi → (opsiyonel) Decorator.
import type { Listing } from '../domain/Listing.js';
import type { ModerationReport } from '../domain/moderation.js';
import type { ListingBuilder } from '../patterns/builder/ListingBuilder.js';
import { LivestockListingBuilder } from '../patterns/builder/LivestockListingBuilder.js';
import type { ModerationHandler } from '../patterns/chain-of-responsibility/ModerationHandler.js';
import type { ModerationPipelineFactory } from '../patterns/factory-method/ModerationPipelineFactory.js';
import { ApplyBoostCommand } from '../patterns/command/ApplyBoostCommand.js';
import { ApproveListingCommand } from '../patterns/command/ApproveListingCommand.js';
import { ListingCommandInvoker } from '../patterns/command/ListingCommandInvoker.js';
import { MarkSoldCommand } from '../patterns/command/MarkSoldCommand.js';
import { RejectListingCommand } from '../patterns/command/RejectListingCommand.js';
import type { BoostOptions } from '../patterns/decorator/BoostedListing.js';
import type { AuditEntry, AuditLog } from '../patterns/singleton/AuditLog.js';
import { ModerationAuditLog } from '../patterns/singleton/ModerationAuditLog.js';
import { ListingLifecycle } from '../patterns/state/ListingLifecycle.js';

export interface SubmitOptions {
  // Yalnızca ilan yayına çıkarsa uygulanır.
  decorate?: (listing: Listing) => Listing;
}

export interface SubmitOutcome {
  lifecycle: ListingLifecycle;
  report: ModerationReport;
}

export class ListingService {
  private readonly chain: ModerationHandler;
  private readonly invoker: ListingCommandInvoker;
  private readonly auditLog: AuditLog;

  constructor(factory: ModerationPipelineFactory, auditLog: AuditLog = ModerationAuditLog.getInstance()) {
    this.chain = factory.createChain();
    this.auditLog = auditLog;
    this.invoker = new ListingCommandInvoker(auditLog);
  }

  buildListing(configure: (builder: ListingBuilder) => ListingBuilder): Listing {
    return configure(new LivestockListingBuilder()).build();
  }

  async submit(listing: Listing, options: SubmitOptions = {}): Promise<SubmitOutcome> {
    const lifecycle = new ListingLifecycle(listing);
    lifecycle.submit();
    const report = await this.chain.handle({ listing });
    lifecycle.applyModeration(report);
    if (lifecycle.status === 'PUBLISHED' && options.decorate) {
      lifecycle.decorate(options.decorate);
    }
    return { lifecycle, report };
  }

  async createAndSubmit(
    configure: (builder: ListingBuilder) => ListingBuilder,
    options: SubmitOptions = {},
  ): Promise<SubmitOutcome> {
    return this.submit(this.buildListing(configure), options);
  }

  // Aşağıdaki metotlar Command kalıbıyla çalışır; her başarılı işlem AuditLog'a yazılır.
  approveManually(lifecycle: ListingLifecycle, actor: string): void {
    this.invoker.execute(new ApproveListingCommand(lifecycle, actor));
  }

  rejectManually(lifecycle: ListingLifecycle, reason: string, actor: string): void {
    this.invoker.execute(new RejectListingCommand(lifecycle, reason, actor));
  }

  markSold(lifecycle: ListingLifecycle, actor: string): void {
    this.invoker.execute(new MarkSoldCommand(lifecycle, actor));
  }

  applyBoost(lifecycle: ListingLifecycle, options: BoostOptions, actor: string): void {
    this.invoker.execute(new ApplyBoostCommand(lifecycle, options, actor));
  }

  // Bu servisin son komutunu geri alır (tüm ilanlar için ortak geçmiş).
  undoLast(): void {
    this.invoker.undoLast();
  }

  getAuditTrail(listingId: string): readonly AuditEntry[] {
    return this.auditLog.getEntriesForListing(listingId);
  }
}
