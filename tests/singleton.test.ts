import { beforeEach, describe, expect, it } from 'vitest';
import { ApplyBoostCommand } from '../src/patterns/command/ApplyBoostCommand.js';
import { ApproveListingCommand } from '../src/patterns/command/ApproveListingCommand.js';
import { CommandUndoError } from '../src/patterns/command/ListingCommand.js';
import { ListingCommandInvoker } from '../src/patterns/command/ListingCommandInvoker.js';
import { SubmitListingCommand } from '../src/patterns/command/SubmitListingCommand.js';
import { ListingLifecycle } from '../src/patterns/state/ListingLifecycle.js';
import { InvalidTransitionError } from '../src/patterns/state/ListingState.js';
import { ModerationAuditLog } from '../src/patterns/singleton/ModerationAuditLog.js';
import { validListing } from './helpers.js';

const FIXED_MS = Date.UTC(2026, 11, 15, 10, 0, 0);

beforeEach(() => {
  ModerationAuditLog.resetForTests(() => FIXED_MS);
});

describe('Singleton: ModerationAuditLog', () => {
  it('getInstance her çağrıda aynı örneği döner', () => {
    expect(ModerationAuditLog.getInstance()).toBe(ModerationAuditLog.getInstance());
  });

  it('new ile oluşturulamaz (TS private) ve oluşan örnek singleton değildir', () => {
    // @ts-expect-error constructor private: dışarıdan çağrılamaz
    const rogue = new ModerationAuditLog(() => 0);
    const singleton = ModerationAuditLog.getInstance();
    expect(rogue).not.toBe(singleton);
    rogue.record({
      listingId: 'x', commandName: 'X', actor: 'a', action: 'EXECUTE',
      fromState: undefined, toState: undefined,
    });
    expect(singleton.getEntries()).toHaveLength(0);
  });

  it('iki farklı invoker aynı kayda yazar', () => {
    const a = new ListingCommandInvoker();
    const b = new ListingCommandInvoker();
    a.execute(new SubmitListingCommand(new ListingLifecycle(validListing())));
    b.execute(new SubmitListingCommand(new ListingLifecycle(validListing())));
    expect(ModerationAuditLog.getInstance().getEntries()).toHaveLength(2);
  });

  it('execute ve undo doğru alanlarla kaydedilir (undo yönleri ters)', () => {
    const lifecycle = new ListingLifecycle(validListing());
    lifecycle.submit();
    const invoker = new ListingCommandInvoker();
    invoker.execute(new ApproveListingCommand(lifecycle, 'moderator:ayse'));
    invoker.undoLast();

    const [exec, undo] = ModerationAuditLog.getInstance().getEntries();
    expect(exec).toMatchObject({
      listingId: lifecycle.listing.data.id,
      commandName: 'ApproveListing',
      actor: 'moderator:ayse',
      action: 'EXECUTE',
      fromState: 'IN_MODERATION',
      toState: 'PUBLISHED',
    });
    expect(undo).toMatchObject({
      action: 'UNDO',
      actor: 'moderator:ayse',
      fromState: 'PUBLISHED',
      toState: 'IN_MODERATION',
    });
    expect(exec?.at).toEqual(new Date(FIXED_MS));
  });

  it('actor verilmezse system, boost PUBLISHED→PUBLISHED yazılır', () => {
    const lifecycle = new ListingLifecycle(validListing());
    lifecycle.submit();
    lifecycle.approveManually();
    new ListingCommandInvoker().execute(
      new ApplyBoostCommand(lifecycle, { endsAt: new Date(FIXED_MS + 86_400_000) }),
    );
    expect(ModerationAuditLog.getInstance().getEntries()[0]).toMatchObject({
      actor: 'system',
      fromState: 'PUBLISHED',
      toState: 'PUBLISHED',
    });
  });

  it('başarısız execute ve başarısız undo kaydedilmez', () => {
    const invoker = new ListingCommandInvoker();
    const draft = new ListingLifecycle(validListing());
    expect(() => invoker.execute(new ApproveListingCommand(draft))).toThrow(InvalidTransitionError);

    const lifecycle = new ListingLifecycle(validListing());
    invoker.execute(new SubmitListingCommand(lifecycle));
    lifecycle.approveManually(); // komutun bıraktığı durum bozuldu
    expect(() => invoker.undoLast()).toThrow(CommandUndoError);

    const entries = ModerationAuditLog.getInstance().getEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.action).toBe('EXECUTE');
  });

  it('getEntriesForListing ilana göre filtreler', () => {
    const invoker = new ListingCommandInvoker();
    const a = new ListingLifecycle(validListing());
    const b = new ListingLifecycle(validListing());
    const idA = a.listing.data.id;
    const idB = b.listing.data.id;
    invoker.execute(new SubmitListingCommand(a));
    invoker.execute(new SubmitListingCommand(b));
    const log = ModerationAuditLog.getInstance();
    expect(log.getEntriesForListing(idA)).toHaveLength(1);
    expect(log.getEntriesForListing(idB)[0]?.listingId).toBe(idB);
    expect(log.getEntriesForListing('yok')).toEqual([]);
  });

  it('dönen kayıtlar kopyadır; dışarıdan değiştirmek kaydı bozmaz', () => {
    new ListingCommandInvoker().execute(
      new SubmitListingCommand(new ListingLifecycle(validListing())),
    );
    const log = ModerationAuditLog.getInstance();
    const copy = log.getEntries()[0]!;
    copy.at.setFullYear(1999);
    expect(log.getEntries()[0]?.at).toEqual(new Date(FIXED_MS));
  });

  it('resetForTests kaydı temizler ve yeni örnek verir', () => {
    const before = ModerationAuditLog.getInstance();
    new ListingCommandInvoker().execute(
      new SubmitListingCommand(new ListingLifecycle(validListing())),
    );
    expect(before.getEntries()).toHaveLength(1);
    ModerationAuditLog.resetForTests();
    const after = ModerationAuditLog.getInstance();
    expect(after).not.toBe(before);
    expect(after.getEntries()).toHaveLength(0);
  });

  it('invoker enjekte edilen AuditLog kullanır, singleton boş kalır', () => {
    const calls: string[] = [];
    const fake = {
      record: (e: { action: string }) => void calls.push(e.action),
      getEntries: () => [],
      getEntriesForListing: () => [],
    };
    new ListingCommandInvoker(fake).execute(
      new SubmitListingCommand(new ListingLifecycle(validListing())),
    );
    expect(calls).toEqual(['EXECUTE']);
    expect(ModerationAuditLog.getInstance().getEntries()).toHaveLength(0);
  });
});
