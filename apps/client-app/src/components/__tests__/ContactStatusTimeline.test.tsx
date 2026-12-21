import { render } from '@testing-library/react-native';
import ContactStatusTimeline from '../ContactStatusTimeline';

jest.mock('../../store/appStore', () => {
  const state = { lang: 'en' as const };
  const useAppStore = (selector: (s: typeof state) => unknown) => selector(state);
  return { useAppStore };
});

describe('ContactStatusTimeline', () => {
  it('renders bilingual status steps with timestamps', () => {
    const screen = render(
      <ContactStatusTimeline
        countdownLabel="2h left"
        events={[
          { type: 'sent', at: '2026-12-21T10:00:00.000Z' },
          { type: 'provider_notified', at: '2026-12-21T10:05:00.000Z' },
          { type: 'accepted', at: '2026-12-21T11:00:00.000Z' },
        ]}
      />,
    );
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Sent')).toBeTruthy();
    expect(screen.getByText('Provider notified')).toBeTruthy();
    expect(screen.getByText('Accepted')).toBeTruthy();
    expect(screen.getByText('2h left')).toBeTruthy();
  });

  it('renders nothing for an empty event list', () => {
    const screen = render(<ContactStatusTimeline events={[]} />);
    expect(screen.toJSON()).toBeNull();
  });
});
