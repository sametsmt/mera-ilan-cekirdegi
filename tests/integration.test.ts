import { beforeEach, describe, expect, it } from 'vitest';
import { BoostedListing } from '../src/patterns/decorator/BoostedListing.js';
import { StoreBadgeListing } from '../src/patterns/decorator/StoreBadgeListing.js';
import { TestPipelineFactory } from '../src/patterns/factory-method/TestPipelineFactory.js';
import { ListingService } from '../src/services/ListingService.js';
import { ModerationAuditLog } from '../src/patterns/singleton/ModerationAuditLog.js';
import { photo } from './helpers.js';

function setup() {
  const factory = new TestPipelineFactory();
  return { fake: factory.fake, service: new ListingService(factory) };
}

describe('Entegrasyon: ListingService', () => {
  it('temiz ilan → Published, dekorasyon uygulanır', async () => {
    const { service } = setup();
    const { lifecycle, report } = await service.createAndSubmit(
      (b) =>
        b
          .setTitle('Holstein inek')
          .setCategory('BUYUKBAS')
          .setSpecies('cattle')
          .setSex('female')
          .setMilkYield(28)
          .setPrice(95000)
          .setProvince('Konya')
          .addPhoto(photo('cow-1')),
      {
        decorate: (l) =>
          new StoreBadgeListing(new BoostedListing(l, { endsAt: new Date(2100, 0, 1) }), 'Çiftlik'),
      },
    );
    expect(report.verdict).toBe('APPROVED');
    expect(lifecycle.status).toBe('PUBLISHED');
    expect(lifecycle.listing.getBadges()).toEqual(['Doping', 'Kurumsal Mağaza: Çiftlik']);
    expect(lifecycle.listing.getRankScore()).toBe(170);
  });

  it('dolandırıcı ilan → Rejected, AI hiç çağrılmaz, dekorasyon uygulanmaz', async () => {
    const { service, fake } = setup();
    const { lifecycle, report } = await service.createAndSubmit(
      (b) =>
        b
          .setTitle('Acil koyun')
          .setDescription('Kapora için IBAN TR33 0006 1005 1978 6457 8413 26')
          .setCategory('KUCUKBAS')
          .setSpecies('sheep')
          .setPrice(8000)
          .setProvince('Ankara')
          .addPhoto(photo('sheep-1')),
      { decorate: (l) => new StoreBadgeListing(l, 'X') },
    );
    expect(report.verdict).toBe('REJECTED');
    expect(lifecycle.status).toBe('REJECTED');
    expect(lifecycle.rejectionReason).toContain('IBAN');
    expect(lifecycle.listing.getBadges()).toEqual([]);
    expect(fake.totalCalls).toBe(0);
  });

  it('belirsiz ilan → InModeration; manuel onayla yayına çıkar', async () => {
    const { service } = setup();
    const { lifecycle, report } = await service.createAndSubmit((b) =>
      b
        .setTitle('Keçi sürüsü')
        .setCategory('KUCUKBAS')
        .setSpecies('goat')
        .setPrice(40000)
        .setProvince('İzmir')
        .addPhoto(photo('blurry-goat')),
    );
    expect(report.verdict).toBe('NEEDS_REVIEW');
    expect(lifecycle.status).toBe('IN_MODERATION');
    lifecycle.approveManually();
    expect(lifecycle.status).toBe('PUBLISHED');
  });

  it('geçersiz ilan Builder aşamasında hata verir, zincire girmez', async () => {
    const { service, fake } = setup();
    await expect(service.createAndSubmit((b) => b.setTitle('eksik'))).rejects.toThrow(/Geçersiz ilan/);
    expect(fake.totalCalls).toBe(0);
  });

  describe('manuel moderasyon (Command + Singleton)', () => {
    beforeEach(() => {
      ModerationAuditLog.resetForTests(() => Date.UTC(2026, 11, 16, 9, 0, 0));
    });

    async function submitUnsure(service: ListingService) {
      return service.createAndSubmit((b) =>
        b
          .setTitle('Keçi sürüsü')
          .setCategory('KUCUKBAS')
          .setSpecies('goat')
          .setPrice(40000)
          .setProvince('İzmir')
          .addPhoto(photo('blurry-goat')),
      );
    }

    it('onay → geri alma → ret: durumlar ve audit trail sırayla tutulur', async () => {
      const { service } = setup();
      const { lifecycle } = await submitUnsure(service);
      const id = lifecycle.listing.data.id;

      service.approveManually(lifecycle, 'moderator:ayse');
      expect(lifecycle.status).toBe('PUBLISHED');
      service.undoLast();
      expect(lifecycle.status).toBe('IN_MODERATION');
      service.rejectManually(lifecycle, 'Tür doğrulanamadı', 'moderator:ayse');
      expect(lifecycle.status).toBe('REJECTED');
      expect(lifecycle.rejectionReason).toBe('Tür doğrulanamadı');

      const trail = service.getAuditTrail(id);
      expect(trail.map((e) => `${e.action}:${e.commandName}`)).toEqual([
        'EXECUTE:ApproveListing',
        'UNDO:ApproveListing',
        'EXECUTE:RejectListing',
      ]);
      expect(trail.every((e) => e.actor === 'moderator:ayse')).toBe(true);
    });

    it('audit trail yalnızca ilgili ilanın kayıtlarını döner', async () => {
      const { service } = setup();
      const first = await submitUnsure(service);
      const second = await submitUnsure(service);
      service.approveManually(first.lifecycle, 'moderator:ayse');
      service.approveManually(second.lifecycle, 'moderator:can');

      const trail = service.getAuditTrail(first.lifecycle.listing.data.id);
      expect(trail).toHaveLength(1);
      expect(trail[0]?.actor).toBe('moderator:ayse');
    });

    it('satıldı işaretleme ve doping komutları da kayda geçer; geri alma sırayla çalışır', async () => {
      const { service } = setup();
      const { lifecycle } = await submitUnsure(service);
      service.approveManually(lifecycle, 'moderator:ayse');
      service.applyBoost(lifecycle, { endsAt: new Date(2100, 0, 1) }, 'seller:ali');
      expect(lifecycle.listing.getBadges()).toEqual(['Doping']);
      service.undoLast();
      expect(lifecycle.listing.getBadges()).toEqual([]);
      service.markSold(lifecycle, 'seller:ali');
      expect(lifecycle.status).toBe('SOLD');
      expect(service.getAuditTrail(lifecycle.listing.data.id)).toHaveLength(4);
    });
  });
});
