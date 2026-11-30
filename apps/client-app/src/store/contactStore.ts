import { create } from 'zustand';
import type { Provider } from '../types';

type ContactMode = 'request' | null;

interface ContactState {
  mode: ContactMode;
  provider: Provider | null;
  openRequest(provider: Provider): void;
  /** @deprecated Use openRequest — public Call removed under contact privacy. */
  openCall(provider: Provider): void;
  /** @deprecated Use openRequest — public WhatsApp removed under contact privacy. */
  openWhatsapp(provider: Provider): void;
  close(): void;
}

/** Drives the global Request-contact sheet from anywhere. */
export const useContactStore = create<ContactState>((set) => ({
  mode: null,
  provider: null,
  openRequest: (provider) => set({ mode: 'request', provider }),
  openCall: (provider) => set({ mode: 'request', provider }),
  openWhatsapp: (provider) => set({ mode: 'request', provider }),
  close: () => set({ mode: null, provider: null }),
}));
