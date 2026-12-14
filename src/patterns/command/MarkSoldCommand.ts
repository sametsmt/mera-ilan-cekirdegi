// KALIP: Command (Davranışsal) | ROL: ConcreteCommand
// Yayındaki ilanı satıldı yapar; undo yayına döndürür.
import { StatusTransitionCommand } from './StatusTransitionCommand.js';

export class MarkSoldCommand extends StatusTransitionCommand {
  readonly name = 'MarkSold';
  protected readonly from = 'PUBLISHED' as const;
  protected readonly to = 'SOLD' as const;

  protected run(): void {
    this.lifecycle.markSold();
  }
}
