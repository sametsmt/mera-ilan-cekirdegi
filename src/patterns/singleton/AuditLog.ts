// KALIP: Singleton (Yaratımsal) | ROL: Singleton'ın arayüzü
// Invoker somut sınıfa değil bu arayüze bağlanır; testte sahte kayıt verilebilir.
import type { ListingStatus } from '../state/ListingState.js';

export type AuditAction = 'EXECUTE' | 'UNDO';

export interface AuditEntry {
  readonly listingId: string;
  readonly commandName: string;
  readonly actor: string;
  readonly action: AuditAction;
  readonly fromState: ListingStatus | undefined;
  readonly toState: ListingStatus | undefined;
  readonly at: Date;
}

export interface AuditLog {
  record(entry: Omit<AuditEntry, 'at'>): void;
  getEntries(): readonly AuditEntry[];
  getEntriesForListing(listingId: string): readonly AuditEntry[];
}
