import { router } from 'expo-router';
import { logger } from './logger';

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

/**
 * Foreground presentation + tap/deep-link handling for Basic directory pushes.
 * Safe no-op when expo-notifications is not linked in the binary.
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

  const receivedSub = Notifications.addNotificationReceivedListener((event) => {
    logger.info('push_foreground_received', {
      type: String((event.request.content.data as Record<string, unknown> | undefined)?.type || ''),
    });
  });

  const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    try {
      const data = (response.notification.request.content.data || {}) as Record<string, unknown>;
      const type = String(data.type || '');
      const actorCustomerId = data.actor_customer_id ? String(data.actor_customer_id) : '';
      const actorProviderId = data.actor_provider_id ? String(data.actor_provider_id) : '';
      const jobId = data.job_id ? String(data.job_id) : '';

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
