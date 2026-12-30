import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Logger } from '@nestjs/common';
import {
  GREENPRO_EMAIL_CIDS,
  buildGreenProEmailHtml,
  getGreenProEmailAssetPaths,
  getGreenProEmailInlineAttachments,
  highlightTerm,
  mergeGreenProEmailAttachments,
} from './greenpro-email-layout';

describe('greenpro-email-layout', () => {
  it('builds branded HTML with logo, page-header, social CIDs, body, and year', () => {
    const year = 2026;
    const html = buildGreenProEmailHtml({
      subject: 'Test Subject',
      bodyHtml: '<p>Middle body content</p>',
      year,
      aboutUrl: 'https://example.com/about',
      contactUrl: 'https://example.com/contact',
    });

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain(`cid:${GREENPRO_EMAIL_CIDS.logo}`);
    expect(html).toContain(`cid:${GREENPRO_EMAIL_CIDS.pageHeader}`);
    expect(html).toContain(`cid:${GREENPRO_EMAIL_CIDS.socialFb}`);
    expect(html).toContain(`cid:${GREENPRO_EMAIL_CIDS.socialTw}`);
    expect(html).toContain(`cid:${GREENPRO_EMAIL_CIDS.socialIn}`);
    expect(html).toContain('Middle body content');
    expect(html).toContain('Greeting from');
    expect(html).toContain('ABOUT');
    expect(html).toContain('CONTACT');
    expect(html).toContain(`Copyright ${year}`);
    expect(html).toContain('mailto:greenpro@cii.in');
  });

  it('highlightTerm wraps text in peach highlight span', () => {
    expect(highlightTerm('OTP')).toContain('OTP');
    expect(highlightTerm('OTP')).toContain('background-color:#ffe5b4');
    expect(highlightTerm('<script>')).not.toContain('<script>');
  });

  it('loads all five inline attachments from the branded image directory', () => {
    const attachments = getGreenProEmailInlineAttachments();
    expect(attachments).toHaveLength(5);
    expect(attachments.every((a) => a.contentDisposition === 'inline')).toBe(
      true,
    );
    expect(attachments.map((a) => a.cid)).toEqual([
      GREENPRO_EMAIL_CIDS.logo,
      GREENPRO_EMAIL_CIDS.pageHeader,
      GREENPRO_EMAIL_CIDS.socialFb,
      GREENPRO_EMAIL_CIDS.socialTw,
      GREENPRO_EMAIL_CIDS.socialIn,
    ]);
    expect(
      Object.values(getGreenProEmailAssetPaths()).every((path) =>
        path.endsWith('.png'),
      ),
    ).toBe(true);
  });

  it('logs a missing branded image and omits its CID from the HTML', () => {
    const dir = mkdtempSync(join(tmpdir(), 'greenpro-email-'));
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    try {
      writeFileSync(join(dir, 'logo.png'), Buffer.from('logo'));
      const attachments = getGreenProEmailInlineAttachments(dir);
      expect(attachments.map((a) => a.cid)).toEqual([GREENPRO_EMAIL_CIDS.logo]);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('page-header.png'),
      );

      const html = buildGreenProEmailHtml({
        bodyHtml: '<p>Body</p>',
        assetDir: dir,
      });
      expect(html).toContain(`cid:${GREENPRO_EMAIL_CIDS.logo}`);
      expect(html).not.toContain(`cid:${GREENPRO_EMAIL_CIDS.pageHeader}`);
      expect(html).not.toContain(`cid:${GREENPRO_EMAIL_CIDS.socialFb}`);
    } finally {
      error.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('mergeGreenProEmailAttachments keeps extra CIDs and dedupes layout CIDs', () => {
    const merged = mergeGreenProEmailAttachments([
      {
        filename: 'product.png',
        content: Buffer.from('x'),
        cid: 'greenpro-product-share-image',
        contentDisposition: 'inline',
      },
      {
        filename: 'logo-override.png',
        content: Buffer.from('y'),
        cid: GREENPRO_EMAIL_CIDS.logo,
        contentDisposition: 'inline',
      },
    ]);
    const logoHits = merged.filter((a) => a.cid === GREENPRO_EMAIL_CIDS.logo);
    expect(logoHits).toHaveLength(1);
    expect(logoHits[0].filename).toBe('logo.png');
    expect(merged.some((a) => a.cid === 'greenpro-product-share-image')).toBe(
      true,
    );
  });
});
