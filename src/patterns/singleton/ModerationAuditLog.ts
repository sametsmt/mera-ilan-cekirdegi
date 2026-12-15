// KALIP: Singleton (Yaratımsal) | ROL: Singleton
// Uygulama genelinde tek moderasyon kaydı; yalnızca ekleme ve sorgulama sunar.
import type { Clock } from '../../domain/types.js';
import type { AuditEntry, AuditLog } from './AuditLog.js';

export class ModerationAuditLog implements AuditLog {
  private static instance: ModerationAuditLog | undefined;
  private readonly entries: AuditEntry[] = [];

  private constructor(private readonly clock: Clock) {}

  static getInstance(): ModerationAuditLog {
    ModerationAuditLog.instance ??= new ModerationAuditLog(() => Date.now());
    return ModerationAuditLog.instance;
  }

  // Yalnızca testler için: kaydı sıfırlar, isteğe bağlı saat enjekte eder.
  static resetForTests(clock?: Clock): void {
    ModerationAuditLog.instance = clock ? new ModerationAuditLog(clock) : undefined;
  }

  record(entry: Omit<AuditEntry, 'at'>): void {
    this.entries.push({ ...entry, at: new Date(this.clock()) });
  }

  getEntries(): readonly AuditEntry[] {
    return this.entries.map(copyEntry);
  }

  getEntriesForListing(listingId: string): readonly AuditEntry[] {
    return this.entries.filter((e) => e.listingId === listingId).map(copyEntry);
  }
}

function copyEntry(entry: AuditEntry): AuditEntry {
  return { ...entry, at: new Date(entry.at) };
}
