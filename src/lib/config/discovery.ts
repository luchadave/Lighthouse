export const DISCOVERY_SERVERS = [
  {
    id: 'canadian',
    label: 'Canadian',
    domain: 'thecanadian.social'
  },
  {
    id: 'australia',
    label: 'Australia',
    domain: 'mastodon.au'
  },
  {
    id: 'fosstodon',
    label: 'Fosstodon',
    domain: 'fosstodon.org'
  },
  {
    id: 'infosec',
    label: 'InfoSec',
    domain: 'infosec.exchange'
  },
  {
    id: 'bookstodon',
    label: 'Bookstodon',
    domain: 'bookstodon.com'
  }
] as const;

export const DISCOVERY_DEFAULT = 'canadian';
export const DISCOVERY_REFRESH_MS = 90_000;
export const DISCOVERY_PAGE_SIZE = 20;
export const DISCOVERY_ACCENT = '#8fb573';
