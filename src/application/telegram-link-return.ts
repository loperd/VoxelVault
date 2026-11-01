export type LinkNotice = 'linked' | 'telegram_conflict' | 'session_expired' | 'link_failed';

const ERRORS: readonly LinkNotice[] = ['telegram_conflict', 'session_expired', 'link_failed'];

/**
 * What the Telegram link gateway left in the real query string (`?linked=1` or `?error=…`).
 * Returns the notice and the query to put back without those params; unknown values are ignored.
 */
export function parseLinkReturn(search: string): { notice?: LinkNotice; search: string } {
  const params = new URLSearchParams(search);
  const error = ERRORS.find((code) => code === params.get('error'));
  const notice: LinkNotice | undefined =
    error ?? (params.get('linked') === '1' ? 'linked' : undefined);
  if (!notice) return { search };
  params.delete('linked');
  params.delete('error');
  const rest = params.toString();
  return { notice, search: rest ? `?${rest}` : '' };
}
