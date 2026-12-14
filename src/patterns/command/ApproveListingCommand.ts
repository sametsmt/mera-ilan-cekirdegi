// KALIP: Command (Davranışsal) | ROL: ConcreteCommand
// Manuel onayla yayınlar; undo moderasyona döndürür.
import { StatusTransitionCommand } from './StatusTransitionCommand.js';

export class ApproveListingCommand extends StatusTransitionCommand {
  readonly name = 'ApproveListing';
  protected readonly from = 'IN_MODERATION' as const;
  protected readonly to = 'PUBLISHED' as const;

  protected run(): void {
    this.lifecycle.approveManually();
  }
}
