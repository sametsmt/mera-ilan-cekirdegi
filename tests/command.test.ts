import { describe, expect, it } from 'vitest';
import { ApplyBoostCommand } from '../src/patterns/command/ApplyBoostCommand.js';
import { ApproveListingCommand } from '../src/patterns/command/ApproveListingCommand.js';
import { CommandUndoError } from '../src/patterns/command/ListingCommand.js';
import { ListingCommandInvoker } from '../src/patterns/command/ListingCommandInvoker.js';
import { MarkSoldCommand } from '../src/patterns/command/MarkSoldCommand.js';
import { RejectListingCommand } from '../src/patterns/command/RejectListingCommand.js';
import { SubmitListingCommand } from '../src/patterns/command/SubmitListingCommand.js';
import { ListingLifecycle } from '../src/patterns/state/ListingLifecycle.js';
import { InvalidTransitionError } from '../src/patterns/state/ListingState.js';
import { validListing } from './helpers.js';

const boostOptions = { endsAt: new Date(Date.now() + 86_400_000) };

function draft() {
  return new ListingLifecycle(validListing());
}

function inModeration() {
  const lifecycle = draft();
  lifecycle.submit();
  return lifecycle;
}

function published() {
  const lifecycle = inModeration();
  lifecycle.approveManually();
  return lifecycle;
}

describe('Command: ConcreteCommand execute + undo', () => {
  it('SubmitListingCommand: DRAFT ↔ IN_MODERATION', () => {
    const lifecycle = draft();
    const command = new SubmitListingCommand(lifecycle);
    command.execute();
    expect(lifecycle.status).toBe('IN_MODERATION');
    command.undo();
    expect(lifecycle.status).toBe('DRAFT');
  });

  it('ApproveListingCommand: IN_MODERATION ↔ PUBLISHED', () => {
    const lifecycle = inModeration();
    const command = new ApproveListingCommand(lifecycle);
    command.execute();
    expect(lifecycle.status).toBe('PUBLISHED');
    command.undo();
    expect(lifecycle.status).toBe('IN_MODERATION');
  });

  it('RejectListingCommand: IN_MODERATION ↔ REJECTED, undo nedeni temizler', () => {
    const lifecycle = inModeration();
    const command = new RejectListingCommand(lifecycle, 'Sahte ilan');
    command.execute();
    expect(lifecycle.status).toBe('REJECTED');
    expect(lifecycle.rejectionReason).toBe('Sahte ilan');
    command.undo();
    expect(lifecycle.status).toBe('IN_MODERATION');
    expect(lifecycle.rejectionReason).toBeUndefined();
  });

  it('MarkSoldCommand: PUBLISHED ↔ SOLD', () => {
    const lifecycle = published();
    const command = new MarkSoldCommand(lifecycle);
    command.execute();
    expect(lifecycle.status).toBe('SOLD');
    command.undo();
    expect(lifecycle.status).toBe('PUBLISHED');
  });

  it('ApplyBoostCommand: sarar, getResult döner, undo önceki referansı geri koyar', () => {
    const lifecycle = published();
    const original = lifecycle.listing;
    const command = new ApplyBoostCommand(lifecycle, boostOptions);
    command.execute();
    expect(lifecycle.listing).not.toBe(original);
    expect(command.getResult()).toBe(lifecycle.listing);
    command.undo();
    expect(lifecycle.listing).toBe(original);
  });

  it('boost undo rozetleri ve sıralama puanını geri alır', () => {
    const lifecycle = published();
    const baseBadges = lifecycle.listing.getBadges();
    const baseScore = lifecycle.listing.getRankScore();
    const command = new ApplyBoostCommand(lifecycle, boostOptions);
    command.execute();
    expect(lifecycle.listing.getBadges()).toContain('Doping');
    expect(lifecycle.listing.getRankScore()).toBeGreaterThan(baseScore);
    command.undo();
    expect(lifecycle.listing.getBadges()).toEqual(baseBadges);
    expect(lifecycle.listing.getBadges()).not.toContain('Doping');
    expect(lifecycle.listing.getRankScore()).toBe(baseScore);
  });

  it('komutlar ilan kimliğini ve adını taşır', () => {
    const lifecycle = draft();
    const command = new SubmitListingCommand(lifecycle);
    expect(command.listingId).toBe(lifecycle.listing.data.id);
    expect(command.name).toBe('SubmitListing');
  });
});

describe('Command: hata durumları', () => {
  it('geçersiz geçişte State’in kendi hatası fırlar', () => {
    const lifecycle = draft();
    expect(() => new ApproveListingCommand(lifecycle).execute()).toThrow(InvalidTransitionError);
    expect(lifecycle.status).toBe('DRAFT');
    expect(() => new ApplyBoostCommand(lifecycle, boostOptions).execute()).toThrow(InvalidTransitionError);
  });

  it('durum değiştiyse undo hata verir (onaylanıp satılan ilan)', () => {
    const lifecycle = inModeration();
    const approve = new ApproveListingCommand(lifecycle);
    approve.execute();
    new MarkSoldCommand(lifecycle).execute();
    expect(() => approve.undo()).toThrow(CommandUndoError);
    expect(lifecycle.status).toBe('SOLD');
  });

  it('onaydan sonra boost uygulandıysa onayı geri alma hata verir', () => {
    const lifecycle = inModeration();
    const approve = new ApproveListingCommand(lifecycle);
    approve.execute();
    new ApplyBoostCommand(lifecycle, boostOptions).execute();
    expect(() => approve.undo()).toThrow(CommandUndoError);
    expect(lifecycle.status).toBe('PUBLISHED');
  });

  it('boost undo: ilan satıldıysa hata verir', () => {
    const lifecycle = published();
    const boost = new ApplyBoostCommand(lifecycle, boostOptions);
    boost.execute();
    new MarkSoldCommand(lifecycle).execute();
    expect(() => boost.undo()).toThrow(CommandUndoError);
  });

  it('çalıştırılmamış komutta undo ve getResult hata verir', () => {
    const lifecycle = published();
    expect(() => new MarkSoldCommand(lifecycle).undo()).toThrow(CommandUndoError);
    expect(() => new ApplyBoostCommand(lifecycle, boostOptions).getResult()).toThrow();
  });
});

describe('Command: ListingCommandInvoker', () => {
  it('geçmişi tutar, salt okunur kopya döner', () => {
    const lifecycle = draft();
    const invoker = new ListingCommandInvoker();
    expect(invoker.canUndo()).toBe(false);
    invoker.execute(new SubmitListingCommand(lifecycle));
    invoker.execute(new ApproveListingCommand(lifecycle));
    expect(invoker.getHistory().map((c) => c.name)).toEqual(['SubmitListing', 'ApproveListing']);
    (invoker.getHistory() as unknown[]).pop();
    expect(invoker.getHistory()).toHaveLength(2);
  });

  it('birden çok undo sırayla geri alır', () => {
    const lifecycle = draft();
    const invoker = new ListingCommandInvoker();
    invoker.execute(new SubmitListingCommand(lifecycle));
    invoker.execute(new ApproveListingCommand(lifecycle));
    invoker.execute(new MarkSoldCommand(lifecycle));
    expect(lifecycle.status).toBe('SOLD');
    invoker.undoLast();
    expect(lifecycle.status).toBe('PUBLISHED');
    invoker.undoLast();
    expect(lifecycle.status).toBe('IN_MODERATION');
    invoker.undoLast();
    expect(lifecycle.status).toBe('DRAFT');
    expect(invoker.canUndo()).toBe(false);
    expect(() => invoker.undoLast()).toThrow(CommandUndoError);
  });

  it('başarısız komut geçmişe girmez', () => {
    const lifecycle = draft();
    const invoker = new ListingCommandInvoker();
    expect(() => invoker.execute(new MarkSoldCommand(lifecycle))).toThrow(InvalidTransitionError);
    expect(invoker.getHistory()).toHaveLength(0);
    expect(invoker.canUndo()).toBe(false);
  });

  it('başarısız undo komutu geçmişte bırakır', () => {
    const lifecycle = inModeration();
    const invoker = new ListingCommandInvoker();
    invoker.execute(new ApproveListingCommand(lifecycle));
    lifecycle.markSold();
    expect(() => invoker.undoLast()).toThrow(CommandUndoError);
    expect(invoker.getHistory()).toHaveLength(1);
  });
});
