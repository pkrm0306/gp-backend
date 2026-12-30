import { Logger } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import type { Attachment } from 'nodemailer/lib/mailer';

const assetLogger = new Logger('GreenProEmailLayout');

/** Inline CID ids used in the branded shell (must match attachment cid). */
export const GREENPRO_EMAIL_CIDS = {
  logo: 'greenpro-logo',
  pageHeader: 'greenpro-page-header',
  socialFb: 'greenpro-social-fb',
  socialTw: 'greenpro-social-t',
  socialIn: 'greenpro-social-in',
} as const;

const ASSET_FILENAMES = {
  logo: 'logo.png',
  pageHeader: 'page-header.png',
  socialFb: 'social_fb.png',
  socialTw: 'social_t.png',
  socialIn: 'social_in.png',
} as const;

/**
 * Directories that may contain the branded images.
 * Walk up from this file so both `src/common/email` and
 * `dist/src/common/email` resolve the project `public/` folder.
 * `process.cwd()` is a second candidate when the process starts elsewhere.
 */
export function greenProEmailAssetDirs(): string[] {
  const dirs: string[] = [];
  let dir = __dirname;
  for (let i = 0; i < 6; i += 1) {
    dirs.push(join(dir, 'public', 'email_template_img'));
    const parent = join(dir, '..');
    if (parent === dir) break;
    dir = parent;
  }
  dirs.push(join(process.cwd(), 'public', 'email_template_img'));
  return [...new Set(dirs)];
}

function resolveAssetPath(filename: string, assetDir?: string): string | null {
  const dirs = assetDir ? [assetDir] : greenProEmailAssetDirs();
  for (const dir of dirs) {
    const path = join(dir, filename);
    if (existsSync(path)) return path;
  }
  return null;
}

/** Resolved paths for the branded images. Missing files keep the first candidate path. */
export function getGreenProEmailAssetPaths(
  assetDir?: string,
): Record<keyof typeof ASSET_FILENAMES, string> {
  const fallbackDir = assetDir ?? greenProEmailAssetDirs()[0];
  const resolved = {} as Record<keyof typeof ASSET_FILENAMES, string>;
  for (const key of Object.keys(ASSET_FILENAMES) as Array<
    keyof typeof ASSET_FILENAMES
  >) {
    const filename = ASSET_FILENAMES[key];
    resolved[key] =
      resolveAssetPath(filename, assetDir) ?? join(fallbackDir, filename);
  }
  return resolved;
}

/** Peach highlight used for key terms (GreenPro, OTP, etc.). */
export const GREENPRO_HIGHLIGHT_STYLE =
  'background-color:#ffe5b4;padding:2px 6px;border-radius:2px;';

const DEFAULT_CONTACT_EMAIL = 'greenpro@cii.in';

export type GreenProEmailLayoutOptions = {
  subject?: string;
  /** Trusted HTML body fragment (no full document). */
  bodyHtml: string;
  contactEmail?: string;
  year?: number;
  aboutUrl?: string;
  contactUrl?: string;
  facebookUrl?: string;
  twitterUrl?: string;
  linkedinUrl?: string;
  /**
   * When true (default), append standard contact + regards lines under bodyHtml.
   * Set false when the body already includes its own sign-off chrome.
   */
  includeStandardSignOff?: boolean;
  /** Test override for the branded image directory. */
  assetDir?: string;
};

export function escapeEmailHtml(input: string): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Wrap plain text in the soft peach highlight span. */
export function highlightTerm(text: string): string {
  return `<span style="${GREENPRO_HIGHLIGHT_STYLE}">${escapeEmailHtml(text)}</span>`;
}

/**
 * Case-insensitive highlight of whole-word-ish tokens inside already-escaped
 * or trusted HTML text nodes. Prefer highlightTerm for dynamic values.
 */
export function highlightHtml(html: string, terms: string[]): string {
  let out = String(html ?? '');
  for (const term of terms) {
    const t = String(term ?? '').trim();
    if (!t) continue;
    const re = new RegExp(`(?<![\\w@])(${escapeRegExp(t)})(?![\\w])`, 'gi');
    out = out.replace(
      re,
      `<span style="${GREENPRO_HIGHLIGHT_STYLE}">$1</span>`,
    );
  }
  return out;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readAssetBuffer(path: string): Buffer | null {
  try {
    if (!existsSync(path)) return null;
    const content = readFileSync(path);
    return content.length > 0 ? content : null;
  } catch {
    return null;
  }
}

/**
 * Nodemailer inline attachments for the branded shell.
 * A missing file is logged and omitted. The HTML must not reference its CID.
 */
export function getGreenProEmailInlineAttachments(
  assetDir?: string,
): Attachment[] {
  const specs: Array<{
    cid: string;
    filename: string;
  }> = [
    { cid: GREENPRO_EMAIL_CIDS.logo, filename: ASSET_FILENAMES.logo },
    {
      cid: GREENPRO_EMAIL_CIDS.pageHeader,
      filename: ASSET_FILENAMES.pageHeader,
    },
    { cid: GREENPRO_EMAIL_CIDS.socialFb, filename: ASSET_FILENAMES.socialFb },
    { cid: GREENPRO_EMAIL_CIDS.socialTw, filename: ASSET_FILENAMES.socialTw },
    { cid: GREENPRO_EMAIL_CIDS.socialIn, filename: ASSET_FILENAMES.socialIn },
  ];

  const lookedIn = (assetDir ? [assetDir] : greenProEmailAssetDirs()).join(
    ', ',
  );
  const attachments: Attachment[] = [];
  for (const spec of specs) {
    const path = resolveAssetPath(spec.filename, assetDir);
    const content = path ? readAssetBuffer(path) : null;
    if (!content) {
      assetLogger.error(
        `Missing branded email image: ${spec.filename}. Looked in: ${lookedIn}`,
      );
      continue;
    }
    attachments.push({
      filename: spec.filename,
      content,
      cid: spec.cid,
      contentType: 'image/png',
      contentDisposition: 'inline',
    });
  }
  return attachments;
}

/** Merge caller attachments with layout CIDs; layout wins on cid collision. */
export function mergeGreenProEmailAttachments(
  explicit?: Attachment[] | null,
  assetDir?: string,
): Attachment[] {
  const layout = getGreenProEmailInlineAttachments(assetDir);
  const layoutCids = new Set(
    layout.map((a) => String(a.cid ?? '').toLowerCase()).filter(Boolean),
  );
  const extra = (explicit ?? []).filter((a) => {
    const cid = String(a.cid ?? '').toLowerCase();
    return !cid || !layoutCids.has(cid);
  });
  return [...layout, ...extra];
}

function attachedCids(assetDir?: string): Set<string> {
  return new Set(
    getGreenProEmailInlineAttachments(assetDir)
      .map((attachment) => String(attachment.cid ?? ''))
      .filter(Boolean),
  );
}

function navLink(label: string, href?: string): string {
  const text = escapeEmailHtml(label);
  const url = String(href ?? '').trim();
  if (!url) {
    return `<span style="color:#6b7280;font-size:12px;letter-spacing:0.08em;font-family:Arial,Helvetica,sans-serif;">${text}</span>`;
  }
  return `<a href="${escapeEmailHtml(url)}" style="color:#6b7280;font-size:12px;letter-spacing:0.08em;text-decoration:none;font-family:Arial,Helvetica,sans-serif;">${text}</a>`;
}

function socialIcon(
  cid: string,
  href: string | undefined,
  alt: string,
  available: Set<string>,
): string {
  if (!available.has(cid)) return '';
  const img = `<img src="cid:${cid}" alt="${escapeEmailHtml(alt)}" width="28" height="28" style="display:inline-block;width:28px;height:28px;border:0;" />`;
  const url = String(href ?? '').trim() || '#';
  return `<a href="${escapeEmailHtml(url)}" style="display:inline-block;margin:0 10px;text-decoration:none;">${img}</a>`;
}

/**
 * Full branded HTML document. bodyHtml is injected into the middle slot.
 */
export function buildGreenProEmailHtml(
  options: GreenProEmailLayoutOptions,
): string {
  const title = escapeEmailHtml(options.subject || 'GreenPro Notification');
  const year = options.year ?? new Date().getFullYear();
  const contactEmail =
    String(options.contactEmail ?? '').trim() || DEFAULT_CONTACT_EMAIL;
  const includeSignOff = options.includeStandardSignOff !== false;

  const available = attachedCids(options.assetDir);
  const about = navLink('ABOUT', options.aboutUrl);
  const contact = navLink('CONTACT', options.contactUrl || options.aboutUrl);
  const logoHtml = available.has(GREENPRO_EMAIL_CIDS.logo)
    ? `<img src="cid:${GREENPRO_EMAIL_CIDS.logo}" alt="GreenPro" width="88" style="display:block;width:88px;max-width:88px;height:auto;border:0;" />`
    : '';
  const headerHtml = available.has(GREENPRO_EMAIL_CIDS.pageHeader)
    ? `<img src="cid:${GREENPRO_EMAIL_CIDS.pageHeader}" alt="GreenPro — IGBC · GreenCo · CII" width="640" style="display:block;width:100%;max-width:640px;height:auto;border:0;" />`
    : '';

  const signOffHtml = includeSignOff
    ? `
      <p style="margin:20px 0 8px;font-size:15px;line-height:1.6;color:#111827;font-family:Arial,Helvetica,sans-serif;">
        Contact ${highlightTerm('GreenPro')} at:
        <a href="mailto:${escapeEmailHtml(contactEmail)}" style="color:#2563eb;text-decoration:underline;">${escapeEmailHtml(contactEmail)}</a>
      </p>
      <p style="margin:16px 0 0;font-size:15px;line-height:1.6;color:#111827;font-family:Arial,Helvetica,sans-serif;">
        Regards,<br/>
        ${highlightTerm('GreenPro')}
      </p>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${title}</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td { font-family: Arial, Helvetica, sans-serif !important; }
  </style>
  <![endif]-->
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f3f4f6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:640px;background:#ffffff;border:1px solid #e5e7eb;">
          <!-- Top green rule -->
          <tr>
            <td style="height:4px;line-height:4px;font-size:0;background:#16a34a;">&nbsp;</td>
          </tr>
          <!-- Logo + ABOUT | CONTACT -->
          <tr>
            <td style="padding:16px 20px 8px 20px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
                <tr>
                  <td align="left" valign="middle" style="width:50%;">
                    ${logoHtml}
                  </td>
                  <td align="right" valign="middle" style="width:50%;">
                    ${about}
                    <span style="color:#9ca3af;font-size:12px;padding:0 6px;font-family:Arial,Helvetica,sans-serif;">|</span>
                    ${contact}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Brand banner -->
          <tr>
            <td style="padding:8px 0 0 0;">
              ${headerHtml}
            </td>
          </tr>
          <!-- Body slot -->
          <tr>
            <td style="padding:28px 28px 8px 28px;font-size:15px;line-height:1.7;color:#111827;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#4ade80;font-family:Arial,Helvetica,sans-serif;">
                Greeting from ${highlightTerm('GreenPro')},
              </p>
              ${options.bodyHtml}
              ${signOffHtml}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#16a34a;padding:22px 16px;text-align:center;">
              <div style="margin:0 0 14px 0;">
                ${socialIcon(GREENPRO_EMAIL_CIDS.socialFb, options.facebookUrl, 'Facebook', available)}
                ${socialIcon(GREENPRO_EMAIL_CIDS.socialTw, options.twitterUrl, 'Twitter', available)}
                ${socialIcon(GREENPRO_EMAIL_CIDS.socialIn, options.linkedinUrl, 'LinkedIn', available)}
              </div>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#ffffff;font-family:Arial,Helvetica,sans-serif;">
                &copy; Copyright ${year} ${highlightTerm('GreenPro')}. All rights Reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
