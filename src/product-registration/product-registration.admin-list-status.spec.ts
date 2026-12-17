/// <reference types="jest" />
import { readFileSync } from 'fs';
import { join } from 'path';
import { matchCertifiedProductsList } from './constants/certified-product.filter';
import { matchExpiredProducts } from './constants/expired-product.filter';
import { matchWebsitePublicCertifiedProducts } from './constants/website-public-product.filter';

/**
 * Mirrors ProductRegistrationService.buildVendorListProductStatusMatch so the
 * admin tab contract can be asserted without booting the Nest service graph.
 */
function buildAdminTabStatusMatch(statuses: number[], now: Date): Record<string, unknown> {
  const includeExpired = statuses.includes(4);
  const regularStatuses = statuses.filter((s) => s !== 4);

  if (regularStatuses.length === 1 && regularStatuses[0] === 2 && !includeExpired) {
    return matchCertifiedProductsList(now);
  }
  if (includeExpired && regularStatuses.length > 0) {
    return {
      $or: [{ productStatus: { $in: regularStatuses } }, matchExpiredProducts(now)],
    };
  }
  if (includeExpired) {
    return matchExpiredProducts(now);
  }
  if (regularStatuses.length === 1) {
    return { productStatus: regularStatuses[0] };
  }
  return { productStatus: { $in: regularStatuses } };
}

describe('Admin product list productStatus tabs', () => {
  const now = new Date('2026-12-17T09:50:00.000Z');
  const serviceSource = readFileSync(
    join(__dirname, 'product-registration.service.ts'),
    'utf8',
  );

  it('maps each Product submenu to its productStatus match', () => {
    expect(buildAdminTabStatusMatch([0, 1], now)).toEqual({
      productStatus: { $in: [0, 1] },
    });
    expect(buildAdminTabStatusMatch([2], now)).toEqual(matchCertifiedProductsList(now));
    expect(buildAdminTabStatusMatch([3], now)).toEqual({ productStatus: 3 });
    expect(buildAdminTabStatusMatch([4], now)).toEqual(matchExpiredProducts(now));
  });

  it('applies the admin status match on rowBase before manufacturer joins', () => {
    const methodStart = serviceSource.indexOf('private buildAdminListRowBase(');
    const methodSource = serviceSource.slice(methodStart);
    const nativeMatchIndex = methodSource.indexOf(
      'basePipeline.push({ $match: nativeMatch });',
    );
    const statusMatchIndex = methodSource.indexOf(
      'basePipeline.push({ $match: statusMatch });',
    );
    const firstLookupIndex = methodSource.indexOf(
      "from: 'manufacturers'",
      nativeMatchIndex,
    );

    expect(nativeMatchIndex).toBeGreaterThan(-1);
    expect(statusMatchIndex).toBeGreaterThan(nativeMatchIndex);
    expect(firstLookupIndex).toBeGreaterThan(statusMatchIndex);
    expect(serviceSource).not.toContain(
      'if (options?.usePublicWebsiteProductVisibility && statusMatch)',
    );
  });

  it('keeps public website listing on website visibility rules', () => {
    const websiteMatch = matchWebsitePublicCertifiedProducts({}, now);
    expect(websiteMatch).toEqual(
      expect.objectContaining({
        $and: expect.any(Array),
      }),
    );
    expect(serviceSource).toContain(
      'statusMatch = matchWebsitePublicCertifiedProducts({}, now);',
    );
  });
});
