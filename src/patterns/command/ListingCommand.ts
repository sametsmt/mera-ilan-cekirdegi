// KALIP: Command (Davranışsal) | ROL: Command
// İlan işlemini geri alınabilir bir nesne yapar.
export interface ListingCommand {
  readonly name: string;
  readonly listingId: string;
  execute(): void;
  undo(): void;
}

export class CommandUndoError extends Error {
  constructor(commandName: string, reason: string) {
    super(`Geri alınamaz: "${commandName}" — ${reason}`);
    this.name = 'CommandUndoError';
  }
}
