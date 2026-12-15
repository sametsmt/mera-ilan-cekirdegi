// KALIP: Command (Davranışsal) | ROL: Invoker
// Komutları çalıştırır, başarılıları geçmişte tutar, sırayla geri alır.
// Başarılı her işlemi AuditLog'a yazar; başarısız işlem kaydedilmez.
import type { AuditAction, AuditLog } from '../singleton/AuditLog.js';
import { ModerationAuditLog } from '../singleton/ModerationAuditLog.js';
import { CommandUndoError, type ListingCommand } from './ListingCommand.js';

export class ListingCommandInvoker {
  private readonly history: ListingCommand[] = [];

  constructor(private readonly auditLog: AuditLog = ModerationAuditLog.getInstance()) {}

  execute(command: ListingCommand): void {
    command.execute();
    this.history.push(command);
    this.audit(command, 'EXECUTE');
  }

  canUndo(): boolean {
    return this.history.length > 0;
  }

  undoLast(): void {
    const command = this.history[this.history.length - 1];
    if (!command) {
      throw new CommandUndoError('-', 'geri alınacak komut yok');
    }
    command.undo();
    this.history.pop();
    this.audit(command, 'UNDO');
  }

  getHistory(): readonly ListingCommand[] {
    return [...this.history];
  }

  private audit(command: ListingCommand, action: AuditAction): void {
    const undo = action === 'UNDO';
    this.auditLog.record({
      listingId: command.listingId,
      commandName: command.name,
      actor: command.actor ?? 'system',
      action,
      fromState: undo ? command.toState : command.fromState,
      toState: undo ? command.fromState : command.toState,
    });
  }
}
