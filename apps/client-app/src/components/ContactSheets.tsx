import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as api from '../api';
import { ApiBusinessError } from '../lib/http';
import { Icon } from '../lib/icons';
import { useLabels } from '../lib/labels';
import { colors, fonts, radius } from '../lib/theme';
import { useAppStore } from '../store/appStore';
import { useContactStore } from '../store/contactStore';
import BottomSheet from './BottomSheet';

/** Global private contact-request sheet (replaces Call/WhatsApp). */
export default function ContactSheets() {
  const { mode, provider, close } = useContactStore();
  const labels = useLabels();
  const router = useRouter();
  const showToast = useAppStore((s) => s.showToast);
  const loggedIn = useAppStore((s) => s.loggedIn);
  const activeSession = useAppStore((s) => s.activeSession);
  const [service, setService] = useState('');
  const [area, setArea] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const identityKnown = loggedIn && activeSession === 'customer';
  const idempotencyKey = useMemo(
    () => `mobile-${provider?.id || 'x'}-${Date.now()}`,
    [mode, provider?.id],
  );

  useEffect(() => {
    if (mode === 'request' && provider) {
      setService(provider.service || '');
      setArea(provider.area || '');
      setError('');
    }
  }, [mode, provider]);

  const onSubmit = async () => {
    if (!provider) return;
    if (!identityKnown) {
      close();
      router.push({
        pathname: '/auth/login',
        params: { next: `/provider/${provider.id}`, reason: 'Sign in to request contact' },
      });
      return;
    }
    if (!service.trim()) {
      setError('Describe the service you need.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.createContactRequest(provider.id, {
        service: service.trim(),
        general_area: area.trim() || undefined,
        idempotency_key: idempotencyKey,
      });
      close();
      showToast('Contact request sent', 'ph-check-circle');
    } catch (err) {
      if (err instanceof ApiBusinessError && err.code === 'CONTACT_AUTH_REQUIRED') {
        close();
        router.push({
          pathname: '/auth/login',
          params: { next: `/provider/${provider.id}`, reason: 'Sign in to request contact' },
        });
        return;
      }
      setError(err instanceof Error ? err.message : 'Could not send request');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={mode === 'request'} onClose={close} contentStyle={styles.pad}>
      <View style={styles.row}>
        <View style={[styles.iconBox, { backgroundColor: colors.green800 }]}>
          <Icon name="ph-chat-circle-dots" size={24} color="#fff" weight="fill" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Request contact with {provider?.name ?? ''}</Text>
          <Text style={styles.sub}>Your phone stays private. The provider replies in Serrale.</Text>
        </View>
      </View>
      <TextInput
        style={styles.input}
        value={service}
        onChangeText={setService}
        placeholder="Service needed"
        placeholderTextColor={colors.muted}
      />
      <TextInput
        style={styles.input}
        value={area}
        onChangeText={setArea}
        placeholder="General area"
        placeholderTextColor={colors.muted}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        style={[styles.primary, { backgroundColor: colors.green800, opacity: busy ? 0.7 : 1 }]}
        onPress={() => void onSubmit()}
        disabled={busy}
      >
        <Icon name="ph-paper-plane-tilt" size={18} color="#fff" weight="fill" />
        <Text style={styles.primaryText}>{busy ? 'Sending…' : 'Send request'}</Text>
      </Pressable>
      <Pressable style={styles.cancel} onPress={close}>
        <Text style={styles.cancelText}>{labels.common.cancel}</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 14 },
  iconBox: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontFamily: fonts.bold, color: colors.text },
  sub: { marginTop: 2, fontSize: 13, fontFamily: fonts.regular, color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    fontFamily: fonts.regular,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  error: { color: colors.danger, marginBottom: 8, fontFamily: fonts.medium },
  primary: {
    marginTop: 4,
    borderRadius: radius.lg,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryText: { color: '#fff', fontFamily: fonts.bold, fontSize: 15 },
  cancel: { paddingVertical: 14, alignItems: 'center' },
  cancelText: { fontFamily: fonts.medium, color: colors.muted },
});
