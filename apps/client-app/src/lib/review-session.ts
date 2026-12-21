import { decodeJwt } from './session-manager';
import { providerSession } from './provider-session';
import { secureSession } from './secure-session';

/**
 * Play-review / review-code sessions must not edit profile, cover photo,
 * gallery, phone, or KYC. Detected from JWT `auth_method === 'review'`.
 */
export async function isReviewAuthSession(): Promise<boolean> {
  try {
    const provider = await providerSession.read();
    if (provider?.sessionToken) {
      const claims = decodeJwt(provider.sessionToken) as { auth_method?: string } | null;
      if (claims?.auth_method === 'review') return true;
    }
  } catch {
    // ignore
  }

  try {
    const customer = await secureSession.read();
    if (customer?.accessToken) {
      const claims = decodeJwt(customer.accessToken) as { auth_method?: string } | null;
      if (claims?.auth_method === 'review') return true;
    }
  } catch {
    // ignore
  }

  return false;
}
