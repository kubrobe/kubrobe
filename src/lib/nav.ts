import { getCounts } from '@/lib/entries';
import { profile } from '@/data/profile';
import { contact } from '@/data/site';

/**
 * Primary destinations. Contact is a page and also closes every other page (footer).
 * Certificates are reached from the home page. A destination with no real entries is hidden rather than shown empty.
 */
export async function getNav() {
  const counts = await getCounts();
  const hasAbout = Boolean(profile.intro || profile.about.length);
  return [
    { href: '/work/', label: 'Projects', show: counts.work > 0 },
    { href: '/writing/', label: 'Writing', show: counts.writing > 0 },
    { href: '/about/', label: 'About', show: hasAbout },
    { href: '/contact/', label: 'Contact', show: contact.channels.length > 0 },
  ].filter((n) => n.show);
}
export type NavItem = Awaited<ReturnType<typeof getNav>>[number];
