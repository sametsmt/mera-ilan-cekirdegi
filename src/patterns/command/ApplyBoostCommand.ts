// KALIP: Command (Davranışsal) | ROL: ConcreteCommand
// İlanı BoostedListing ile sarar; undo önceki Listing referansını geri koyar.
import type { Listing } from '../../domain/Listing.js';
import { BoostedListing, type BoostOptions } from '../decorator/BoostedListing.js';
import type { ListingLifecycle } from '../state/ListingLifecycle.js';
import { CommandUndoError, type ListingCommand } from './ListingCommand.js';

export class ApplyBoostCommand implements ListingCommand {
  readonly name = 'ApplyBoost';
  private previous?: Listing;
  private result?: Listing;

  constructor(
    private readonly lifecycle: ListingLifecycle,
    private readonly options: BoostOptions,
    readonly actor: string = 'system',
  ) {}

  readonly fromState = 'PUBLISHED' as const;
  readonly toState = 'PUBLISHED' as const;

  get listingId(): string {
    return this.lifecycle.listing.data.id;
  }

  execute(): void {
    const previous = this.lifecycle.listing;
    this.lifecycle.decorate((listing) => new BoostedListing(listing, this.options));
    this.previous = previous;
    this.result = this.lifecycle.listing;
  }

  getResult(): Listing {
    if (!this.result) {
      throw new Error('Komut henüz çalıştırılmadı');
    }
    return this.result;
  }

  undo(): void {
    if (!this.previous || !this.result) {
      throw new CommandUndoError(this.name, 'komut henüz çalıştırılmadı');
    }
    if (this.lifecycle.status !== 'PUBLISHED' || this.lifecycle.listing !== this.result) {
      throw new CommandUndoError(
        this.name,
        `ilan artık komutun bıraktığı durumda değil (${this.lifecycle.status})`,
      );
    }
    this.lifecycle.replaceListing(this.previous);
    this.previous = undefined;
    this.result = undefined;
  }
}
