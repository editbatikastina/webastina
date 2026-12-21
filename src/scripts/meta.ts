/**
 * Pelacakan Meta Pixel (issue #6). Semua fungsi di sini aman dipanggil walau
 * Pixel belum dipasang: kalau `fbq` tidak ada, tidak terjadi apa-apa.
 * ID Pixel diatur di `src/layouts/Base.astro`, bukan di sini.
 */
type Fbq = (aksi: 'track', event: string, data?: Record<string, unknown>, opsi?: { eventID?: string }) => void;

function fbq(): Fbq | null {
  const f = (window as unknown as { fbq?: Fbq }).fbq;
  return typeof f === 'function' ? f : null;
}

export function lacak(event: string, data?: Record<string, unknown>, eventID?: string): void {
  try {
    fbq()?.('track', event, data, eventID ? { eventID } : undefined);
  } catch {
    /* Pelacakan tidak boleh mengganggu pembeli. */
  }
}

/** Klik tautan WhatsApp mana pun dicatat sebagai `Contact`. */
export function lacakKlikWhatsApp(): void {
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href*="wa.me/"]');
      if (a) lacak('Contact');
    },
    { capture: true },
  );
}
