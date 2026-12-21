/**
 * Client feature flags for contact-request approval (PR C).
 *
 * All flags default OFF. New approval / Telegram / push-action / timeline UI
 * must check these before calling backend endpoints that may not be enabled yet.
 * Parsing matches USE_MOCK: only the exact string "true" opts in.
 */

export function parseFeatureFlag(value: string | undefined): boolean {
  return (value ?? 'false').trim().toLowerCase() === 'true';
}

/** Provider approval preferences (mode, channels, quiet hours, daily cap). */
export const ENABLE_CONTACT_APPROVAL_PREFS = parseFeatureFlag(
  process.env.EXPO_PUBLIC_ENABLE_CONTACT_APPROVAL_PREFS,
);

/** Telegram bot deep-link CTA (link / rebind / revoke). */
export const ENABLE_TELEGRAM_LINK = parseFeatureFlag(
  process.env.EXPO_PUBLIC_ENABLE_TELEGRAM_LINK,
);

/**
 * Push notification Accept/Decline categories and inbox deep-links.
 * Separate from EXPO_PUBLIC_ENABLE_PUSH (token registration).
 */
export const ENABLE_PUSH_CONTACT_ACTIONS = parseFeatureFlag(
  process.env.EXPO_PUBLIC_ENABLE_PUSH_CONTACT_ACTIONS,
);

/** Customer contact-request status timeline + reveal-after-accept. */
export const ENABLE_CONTACT_TIMELINE = parseFeatureFlag(
  process.env.EXPO_PUBLIC_ENABLE_CONTACT_TIMELINE,
);
