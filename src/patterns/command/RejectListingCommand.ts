// KALIP: Command (Davranışsal) | ROL: ConcreteCommand
// Manuel reddeder; undo moderasyona döndürür ve red nedenini temizler.
import type { ListingLifecycle } from '../state/ListingLifecycle.js';
import { StatusTransitionCommand } from './StatusTransitionCommand.js';

export class RejectListingCommand extends StatusTransitionCommand {
  readonly name = 'RejectListing';
  protected readonly from = 'IN_MODERATION' as const;
  protected readonly to = 'REJECTED' as const;

  constructor(
    lifecycle: ListingLifecycle,
    private readonly reason?: string,
    actor?: string,
  ) {
    super(lifecycle, actor);
  }

  protected run(): void {
    this.lifecycle.rejectManually(this.reason);
  }

  protected override onUndo(): void {
    this.lifecycle.rejectionReason = undefined;
  }
}
