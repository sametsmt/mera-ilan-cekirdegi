// KALIP: Command (Davranışsal) | ROL: ConcreteCommand (ortak taban)
// Durum geçişi yapan komutların ortak undo koruması ve geri yüklemesi.
import type { Listing } from '../../domain/Listing.js';
import type { ListingLifecycle } from '../state/ListingLifecycle.js';
import type { ListingStatus } from '../state/ListingState.js';
import { CommandUndoError, type ListingCommand } from './ListingCommand.js';

export abstract class StatusTransitionCommand implements ListingCommand {
  abstract readonly name: string;
  protected abstract readonly from: ListingStatus;
  protected abstract readonly to: ListingStatus;
  private listingAfter?: Listing;

  constructor(
    protected readonly lifecycle: ListingLifecycle,
    readonly actor: string = 'system',
  ) {}

  get fromState(): ListingStatus {
    return this.from;
  }

  get toState(): ListingStatus {
    return this.to;
  }

  get listingId(): string {
    return this.lifecycle.listing.data.id;
  }

  protected abstract run(): void;

  execute(): void {
    this.run();
    this.listingAfter = this.lifecycle.listing;
  }

  undo(): void {
    if (!this.listingAfter) {
      throw new CommandUndoError(this.name, 'komut henüz çalıştırılmadı');
    }
    if (this.lifecycle.status !== this.to || this.lifecycle.listing !== this.listingAfter) {
      throw new CommandUndoError(
        this.name,
        `ilan artık komutun bıraktığı durumda değil (${this.lifecycle.status})`,
      );
    }
    this.onUndo();
    this.lifecycle.revertTo(this.from);
    this.listingAfter = undefined;
  }

  protected onUndo(): void {}
}
