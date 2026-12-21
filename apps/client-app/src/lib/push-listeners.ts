import { Platform } from 'react-native';
import { router } from 'expo-router';
import * as api from '../api';
import { ENABLE_PUSH_CONTACT_ACTIONS } from './feature-flags';
import { logger } from './logger';
import { inboxRequestRoute, savePendingNav } from './pending-nav';
import {
  CONTACT_ACTION_ACCEPT,
  CONTACT_ACTION_DECLINE,
  isSafeContactPushContent,
  parseContactPushData,
  registerContactRequestCategories,
  resolveContactPushAction,
} from './push-contact-actions';
import { useAppStore } from '../store/appStore';

type NotificationsModule = typeof import('expo-notifications');

function loadNotificationsModule(): NotificationsModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationsModule;
  } catch {
    return null;
  }
}

let wired = false;
const ANDROID_CHANNEL_ID = 'serrale-basic';

function providerSessionActive(): boolean {
  try {
    const state = useAppStore.getState();
    return state.activeSession === 'provider' && !!state.providerProfile;
  } catch {
    return false;
  }
}

async function routeToInboxRequest(requestId: string): Promise<void> {
  const route = inboxRequestRoute(requestId);
  if (!providerSessionActive()) {
    await savePendingNav(route, requestId);
    router.push({ pathname: '/auth/login', params: { role: 'provider', next: route } });
    return;
  }
  router.push({ pathname: '/provider/inbox', params: { requestId } });
}

function routeFromPushData(data: Record<string, unknown>) {
  const contact = parseContactPushData(data);
  if (contact?.request_id && ENABLE_PUSH_CONTACT_ACTIONS) {
    void routeToInboxRequest(String(contact.request_id));
    return;
  }

  const type = String(data.type || '');
  const actorCustomerId = data.actor_customer_id ? String(data.actor_customer_id) : '';
  const actorProviderId = data.actor_provider_id ? String(data.actor_provider_id) : '';
  const jobId = data.job_id ? String(data.job_id) : '';
  const requestId = data.request_id ? String(data.request_id) : '';

  // Prefer inbox deep-link for contact pushes even when the action flag is off,
  // as long as a request id is present (read-only navigation).
  if ((type === 'contact_received' || type === 'contact_request') && requestId) {
    void routeToInboxRequest(requestId);
    return;
  }
  if (type === 'contact_received' && actorCustomerId) {
    router.push({ pathname: '/customer/[id]', params: { id: actorCustomerId } });
    return;
  }
  if ((type === 'provider_reviewed' || type === 'contact_received') && actorProviderId) {
    router.push({ pathname: '/provider/[id]', params: { id: actorProviderId } });
    return;
  }
  if (type === 'job_application' && jobId) {
    router.push('/notifications');
    return;
  }
  router.push('/notifications');
}

async function handleContactAction(
  actionIdentifier: string,
  data: Record<string, unknown>,
  content: { title?: string | null; body?: string | null },
): Promise<void> {
  if (!ENABLE_PUSH_CONTACT_ACTIONS) {
    routeFromPushData(data);
    return;
  }

  if (!isSafeContactPushContent({ title: content.title, body: content.body, data })) {
    logger.warn('push_contact_pii_blocked', { type: String(data.type || '') });
    // Still deep-link to inbox without echoing unsafe body.
    const requestId = data.request_id ? String(data.request_id) : '';
    if (requestId) {
      await routeToInboxRequest(requestId);
      return;
    }
    router.push('/notifications');
    return;
  }

  const action = resolveContactPushAction(actionIdentifier);
  const requestId = data.request_id ? String(data.request_id) : '';
  const actionToken = data.action_token ? String(data.action_token) : '';

  if ((action === 'accept' || action === 'decline') && requestId && actionToken) {
    if (!providerSessionActive()) {
      await savePendingNav(inboxRequestRoute(requestId), requestId);
      router.push({
        pathname: '/auth/login',
        params: { role: 'provider', next: inboxRequestRoute(requestId) },
      });
      return;
    }
    try {
      await api.actOnContactRequestFromPush({
        id: requestId,
        action,
        actionToken,
      });
      const showToast = useAppStore.getState().showToast;
      showToast(
        action === 'accept' ? 'Request accepted' : 'Request declined',
        'ph-check-circle',
      );
      await routeToInboxRequest(requestId);
      return;
    } catch (err) {
      logger.warn('push_contact_action_failed', { err: String(err) });
      await routeToInboxRequest(requestId);
      return;
    }
  }

  // Default: open the specific request in inbox.
  if (requestId) {
    await routeToInboxRequest(requestId);
    return;
  }
  routeFromPushData(data);
}

/**
 * Foreground presentation + tap/deep-link handling for Basic directory pushes.
 * Safe no-op when expo-notifications is not linked in the binary.
 * Includes Android channel + cold-start last-response handling.
 * When ENABLE_PUSH_CONTACT_ACTIONS is on: Accept/Decline categories + inbox deep-link.
 */
export function wireDirectoryPushListeners(): () => void {
  if (wired) return () => {};
  const Notifications = loadNotificationsModule();
  if (!Notifications) return () => {};

  wired = true;

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (err) {
    logger.warn('push_handler_failed', { err: String(err) });
  }

  void registerContactRequestCategories();

  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'SERRALE',
      importance: Notifications.AndroidImportance?.DEFAULT ?? 3,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0B6E4F',
    }).catch((err: unknown) => {
      logger.warn('push_channel_failed', { err: String(err) });
    });
  }

  // Cold-start: app opened from a killed-state notification tap.
  void Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (!response) return;
      const content = response.notification.request.content;
      const data = (content.data || {}) as Record<string, unknown>;
      const actionId = response.actionIdentifier || '';
      try {
        if (
          actionId === CONTACT_ACTION_ACCEPT ||
          actionId === CONTACT_ACTION_DECLINE ||
          (ENABLE_PUSH_CONTACT_ACTIONS && data.request_id)
        ) {
          void handleContactAction(actionId, data, {
            title: content.title,
            body: content.body,
          });
          return;
        }
        routeFromPushData(data);
      } catch (err) {
        logger.warn('push_cold_start_nav_failed', { err: String(err) });
        router.push('/notifications');
      }
    })
    .catch(() => {});

  const receivedSub = Notifications.addNotificationReceivedListener((event) => {
    const data = (event.request.content.data || {}) as Record<string, unknown>;
    const safe = isSafeContactPushContent({
      title: event.request.content.title,
      body: event.request.content.body,
      data,
    });
    logger.info('push_foreground_received', {
      type: String(data.type || ''),
      safe,
    });
  });

  const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    try {
      const content = response.notification.request.content;
      const data = (content.data || {}) as Record<string, unknown>;
      const actionId = response.actionIdentifier || '';
      if (
        actionId === CONTACT_ACTION_ACCEPT ||
        actionId === CONTACT_ACTION_DECLINE ||
        (ENABLE_PUSH_CONTACT_ACTIONS && parseContactPushData(data)?.request_id)
      ) {
        void handleContactAction(actionId, data, {
          title: content.title,
          body: content.body,
        });
        return;
      }
      routeFromPushData(data);
    } catch (err) {
      logger.warn('push_tap_nav_failed', { err: String(err) });
      router.push('/notifications');
    }
  });

  return () => {
    receivedSub.remove();
    responseSub.remove();
    wired = false;
  };
}

/** Test seam — reset the module-level wired latch between Jest cases. */
export function __resetPushListenersForTests(): void {
  wired = false;
}
