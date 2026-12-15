// KALIP: Command (Davranışsal) | ROL: Command
// İlan işlemini geri alınabilir bir nesne yapar.
import type { ListingStatus } from '../state/ListingState.js';

export interface ListingCommand {
  readonly name: string;
  readonly listingId: string;
  readonly actor?: string;
  readonly fromState?: ListingStatus;
  readonly toState?: ListingStatus;
  execute(): void;
  undo(): void;
}

export class CommandUndoError extends Error {
  constructor(commandName: string, reason: string) {
    super(`Geri alınamaz: "${commandName}" — ${reason}`);
    this.name = 'CommandUndoError';
  }
}
