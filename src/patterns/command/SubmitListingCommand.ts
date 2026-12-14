// KALIP: Command (Davranışsal) | ROL: ConcreteCommand
// Taslağı moderasyona gönderir; undo taslağa döndürür.
import { StatusTransitionCommand } from './StatusTransitionCommand.js';

export class SubmitListingCommand extends StatusTransitionCommand {
  readonly name = 'SubmitListing';
  protected readonly from = 'DRAFT' as const;
  protected readonly to = 'IN_MODERATION' as const;

  protected run(): void {
    this.lifecycle.submit();
  }
}
