import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import ContactSheets from '../ContactSheets';
import { useContactStore } from '../../store/contactStore';
import { useAppStore } from '../../store/appStore';
import * as api from '../../api';
import type { Provider } from '../../types';

jest.mock('../../api', () => ({
  __esModule: true,
  createContactRequest: jest.fn(),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('@react-native-async-storage/async-storage', () => {
  let store: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItem: jest.fn(async (key: string) => store[key] || null),
      setItem: jest.fn(async (key: string, value: string) => {
        store[key] = value;
        return null;
      }),
      removeItem: jest.fn(async (key: string) => {
        delete store[key];
        return null;
      }),
      _clear: () => {
        store = {};
      },
    },
  };
});

const mockCreate = api.createContactRequest as jest.MockedFunction<typeof api.createContactRequest>;

const PROVIDER: Provider = {
  id: 'prov-1',
  name: 'Tekle Plumbing',
  service: 'Plumbers',
  categoryId: 'plumbers',
  rating: 0,
  reviewCount: 0,
  area: 'Bole',
  verified: false,
  adminReviewed: true,
  availableToday: false,
  hasPastWork: false,
  exp: 8,
  price: 'Standard',
  description: '',
  phone: undefined,
  whatsapp: undefined,
};

describe('ContactSheets — private contact request (no tel:/whatsapp)', () => {
  beforeEach(() => {
    mockCreate.mockReset();
    useContactStore.setState({ mode: null, provider: null });
    useAppStore.setState({ loggedIn: true, activeSession: 'customer' });
    jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
  });

  afterEach(() => {
    (Linking.openURL as jest.Mock).mockRestore();
    // Clear the toast auto-hide timer so the jest worker can exit cleanly.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    require('../../store/appStore').useAppStore.getState().hideToast();
  });

  it('submits a contact request without opening tel: or WhatsApp', async () => {
    mockCreate.mockResolvedValue({
      request: {
        id: 'req-1',
        provider_id: 'prov-1',
        customer_id: 'c1',
        service: 'Plumbers',
        general_area: 'Bole',
        preferred_time: null,
        status: 'pending',
        counter_message: null,
        created_at: '2026-11-30T00:00:00Z',
      },
      replayed: false,
    });
    useContactStore.getState().openRequest(PROVIDER);
    render(<ContactSheets />);

    fireEvent.press(screen.getByText('Send request'));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(Linking.openURL).not.toHaveBeenCalled();
  });

  it('maps deprecated openCall to the request sheet (no dialer)', async () => {
    mockCreate.mockResolvedValue({
      request: {
        id: 'req-2',
        provider_id: 'prov-1',
        customer_id: 'c1',
        service: 'Plumbers',
        general_area: 'Bole',
        preferred_time: null,
        status: 'pending',
        counter_message: null,
        created_at: '2026-11-30T00:00:00Z',
      },
      replayed: false,
    });
    useContactStore.getState().openCall(PROVIDER);
    render(<ContactSheets />);

    expect(screen.getByText(/Request contact/)).toBeTruthy();
    fireEvent.press(screen.getByText('Send request'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(Linking.openURL).not.toHaveBeenCalled();
  });
});
