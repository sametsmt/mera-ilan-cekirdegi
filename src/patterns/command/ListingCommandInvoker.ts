// KALIP: Command (Davranışsal) | ROL: Invoker
// Komutları çalıştırır, başarılıları geçmişte tutar, sırayla geri alır.
import { CommandUndoError, type ListingCommand } from './ListingCommand.js';

export class ListingCommandInvoker {
  private readonly history: ListingCommand[] = [];

  execute(command: ListingCommand): void {
    command.execute();
    this.history.push(command);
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
  }

  getHistory(): readonly ListingCommand[] {
    return [...this.history];
  }
}
