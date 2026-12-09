import 'server-only';
import QRCode from 'qrcode';

/**
 * A QR code for a certificate's public verification link (PRD §15), as an
 * SVG data URI. Built on the server from the URL the API returned; the
 * module colour is the ink token's light-mode value so it prints crisply.
 */
export async function qrDataUri(url: string): Promise<string | null> {
  try {
    const svg = await QRCode.toString(url, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 1,
      color: { dark: '#18221D', light: '#FFFFFF' },
    });
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  } catch {
    return null;
  }
}
