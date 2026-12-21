import { isReviewAuthSession } from '../review-session';
import { providerSession } from '../provider-session';
import { secureSession } from '../secure-session';
import { decodeJwt } from '../session-manager';

jest.mock('../provider-session', () => ({
  providerSession: {
    read: jest.fn(),
  },
}));

jest.mock('../secure-session', () => ({
  secureSession: {
    read: jest.fn(),
  },
}));

jest.mock('../session-manager', () => ({
  decodeJwt: jest.fn(),
}));

const mockProviderRead = providerSession.read as jest.MockedFunction<typeof providerSession.read>;
const mockCustomerRead = secureSession.read as jest.MockedFunction<typeof secureSession.read>;
const mockDecode = decodeJwt as jest.MockedFunction<typeof decodeJwt>;

describe('isReviewAuthSession', () => {
  beforeEach(() => {
    mockProviderRead.mockReset();
    mockCustomerRead.mockReset();
    mockDecode.mockReset();
  });

  it('locks review auth_method provider sessions', async () => {
    mockProviderRead.mockResolvedValue({
      sessionToken: 'tok',
      provider: {} as never,
      savedAt: new Date().toISOString(),
    });
    mockDecode.mockReturnValue({ auth_method: 'review' } as never);
    await expect(isReviewAuthSession()).resolves.toBe(true);
  });

  it('allows normal provider sessions', async () => {
    mockProviderRead.mockResolvedValue({
      sessionToken: 'tok',
      provider: {} as never,
      savedAt: new Date().toISOString(),
    });
    mockCustomerRead.mockResolvedValue(null);
    mockDecode.mockReturnValue({ auth_method: 'otp' } as never);
    await expect(isReviewAuthSession()).resolves.toBe(false);
  });
});
