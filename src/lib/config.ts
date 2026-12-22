import 'server-only';

/**
 * Where the web app gets its data.
 * - Sign-up, sign-in, password reset and everything a signed-in user does: always the real SkyHaven API at `API_URL`.
 * - Public listing reads (search, listing pages, cities, inspection slots): the 16 sample homes until
 *   `SKYHAVEN_LISTINGS_SOURCE=api`, then the real API.
 */
export const API_URL = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1';

/**
 * Shared secret with the API (its INTERNAL_API_KEY). Lets this server pass on the visitor's IP and browser,
 * so the API rate-limits and audits each visitor instead of treating every request as this server.
 */
export const API_INTERNAL_KEY = process.env.API_INTERNAL_KEY;

export const LISTINGS_SOURCE: 'sample' | 'api' = process.env.SKYHAVEN_LISTINGS_SOURCE === 'api' ? 'api' : 'sample';

/** Sample homes use stock photos, so the whole site stays out of search engines while they are shown. */
export const SHOWS_SAMPLE_LISTINGS = LISTINGS_SOURCE === 'sample';

/**
 * The site's public address, for canonical links, the sitemap and the footer. NEXT_PUBLIC_SITE_URL wins; on Vercel it
 * falls back to the project's production domain (VERCEL_PROJECT_PRODUCTION_URL, set by Vercel), never to localhost.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
).replace(/\/$/, '');

/** How tenants and landlords reach the SkyHaven team. The dashboard's "Need help?" card stays hidden until one is set. */
export const SUPPORT_PHONE = process.env.SUPPORT_PHONE?.trim() || '';
export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL?.trim() || '';
/** WhatsApp number for the help card, e.g. +2348012345678. Optional: the WhatsApp button stays hidden without it. */
export const SUPPORT_WHATSAPP = process.env.SUPPORT_WHATSAPP?.trim() || '';
/** When the team answers, e.g. "Mon to Sat, 8am to 6pm". Optional. */
export const SUPPORT_HOURS = process.env.SUPPORT_HOURS?.trim() || '';

/** SkyHaven's registration number with the Corporate Affairs Commission (CAC), shown in the site footer. Hidden while empty. */
export const RC_NUMBER = process.env.SKYHAVEN_RC_NUMBER?.trim().replace(/^RC\s*/i, '') || '';
