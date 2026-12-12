export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export const SITE_URL = 'https://whatswrappedinwhatsapp.vercel.app/';

export const WHATSAPP_SHARE_TEXT =
  `Check out my WhatsApp Wrapped! Generate yours privately in your browser: ${SITE_URL}`;

export function buildWhatsAppShareUrl(customText?: string): string {
  const text = customText ?? WHATSAPP_SHARE_TEXT;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof File === 'undefined') {
    return false;
  }
  if (typeof navigator.canShare === 'function') {
    try {
      const probe = new File([''], 'probe.png', { type: 'image/png' });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  }
  return true;
}

export function downloadImageBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareOrDownloadImage(
  blob: Blob,
  filename: string,
  title: string,
): Promise<ShareOutcome> {
  if (canShareFiles()) {
    const file = new File([blob], filename, { type: 'image/png' });
    try {
      await navigator.share({
        title,
        text: WHATSAPP_SHARE_TEXT,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to download fallback if native share fails
    }
  }

  downloadImageBlob(blob, filename);
  return 'downloaded';
}
