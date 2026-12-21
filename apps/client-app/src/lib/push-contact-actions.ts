/**
 * Push Accept / Decline category registration + action / deep-link routing.
 * Gated by ENABLE_PUSH_CONTACT_ACTIONS. Never includes phone numbers in payloads.
 */

import { ENABLE_PUSH_CONTACT_ACTIONS } from './feature-flags';
import { assertNoPhoneInNotification } from './contact-request-status';
import { inboxRequestRoute } from './pending-nav';
import { logger } from './logger';

export const CONTACT_REQUEST_CATEGORY = 'contact_request_approval';
export const CONTACT_ACTION_ACCEPT = 'ACCEPT_CONTACT';
export const CONTACT_ACTION_DECLINE = 'DECLINE_CONTACT';

export type ContactPushAction = 'accept' | 'decline' | 'open';

export interface ContactPushPayload {
  type: string;
  request_id?: string;
  action_token?: string;
  actor_customer_id?: string;
  actor_provider_id?: string;
  /** Never include phone / whatsapp fields. */
  [key: string]: unknown;
}

type NotificationsModule = typeof import('expo-notifications');

function loadNotificationsModule(): NotificationsModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationsModule;
  } catch {
    return null;
  }
}

/**
 * Register Accept / Decline notification categories. Safe no-op when the flag
 * is off or expo-notifications is unavailable.
 */
export async function registerContactRequestCategories(): Promise<void> {
  if (!ENABLE_PUSH_CONTACT_ACTIONS) return;
  const Notifications = loadNotificationsModule();
  if (!Notifications?.setNotificationCategoryAsync) return;

  try {
    await Notifications.setNotificationCategoryAsync(CONTACT_REQUEST_CATEGORY, [
      {
        identifier: CONTACT_ACTION_ACCEPT,
        buttonTitle: 'Accept',
        options: { opensAppToForeground: true, isAuthenticationRequired: false },
      },
      {
        identifier: CONTACT_ACTION_DECLINE,
        buttonTitle: 'Decline',
        options: {
          opensAppToForeground: true,
          isDestructive: true,
          isAuthenticationRequired: false,
        },
      },
    ]);
  } catch (err) {
    logger.warn('push_category_register_failed', { err: String(err) });
  }
}

export function resolveContactPushAction(
  actionIdentifier: string | null | undefined,
): ContactPushAction {
  if (actionIdentifier === CONTACT_ACTION_ACCEPT) return 'accept';
  if (actionIdentifier === CONTACT_ACTION_DECLINE) return 'decline';
  return 'open';
}

/**
 * Validate push content has no phone PII before routing or acting.
 * Returns false when unsafe — caller must not surface the body as-is.
 */
export function isSafeContactPushContent(input: {
  title?: string | null;
  body?: string | null;
  data?: Record<string, unknown> | null;
}): boolean {
  return assertNoPhoneInNotification(input).ok;
}

export function contactPushDeepLink(data: ContactPushPayload): string | null {
  const requestId = data.request_id ? String(data.request_id).trim() : '';
  if (!requestId) return null;
  return inboxRequestRoute(requestId);
}

export function parseContactPushData(
  data: Record<string, unknown> | null | undefined,
): ContactPushPayload | null {
  if (!data || typeof data !== 'object') return null;
  const type = String(data.type || '');
  if (
    type !== 'contact_received' &&
    type !== 'contact_request' &&
    type !== 'contact_request_action'
  ) {
    return null;
  }
  return data as ContactPushPayload;
}
