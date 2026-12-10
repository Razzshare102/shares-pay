import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { Button, Card, ScreenHeader } from '../components/ui';
import { decodePaymentPayload } from '../services/payments';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';

/**
 * NFC tap-to-pay handoff: the merchant terminal/device shares a payment
 * deep link over NDEF. We read it, show the request, and the user still
 * confirms in Universal Pay — NFC never initiates a payment by itself.
 * Any failure falls back to QR scanning.
 */
export default function NFCPaymentScreen({ navigation }: any) {
  const { palette, saveRequest } = useApp();
  const [status, setStatus] = useState<'idle' | 'listening' | 'unsupported' | 'error'>('idle');
  const [detail, setDetail] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      void stopNfc();
    };
  }, []);

  const stopNfc = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const NfcManager = require('react-native-nfc-manager').default;
      await NfcManager.cancelTechnologyRequest();
    } catch {
      // Already stopped / unsupported.
    }
  };

  const startListening = async () => {
    if (Platform.OS === 'web') {
      setStatus('unsupported');
      setDetail('NFC is available in the Android app on NFC-capable phones.');
      return;
    }
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nfc = require('react-native-nfc-manager');
      const NfcManager = nfc.default;
      const { NfcTech, Ndef } = nfc;
      const supported = await NfcManager.isSupported();
      if (!supported) {
        setStatus('unsupported');
        setDetail('This device does not support NFC. Use QR payment instead.');
        return;
      }
      await NfcManager.start();
      const enabled = await NfcManager.isEnabled();
      if (!enabled) {
        setStatus('error');
        setDetail('NFC is turned off. Enable NFC in Android settings, or pay by QR.');
        return;
      }
      setStatus('listening');
      setDetail('Hold your phone near the merchant terminal…');
      await NfcManager.requestTechnology(NfcTech.Ndef);
      const tag = await NfcManager.getTag();
      const records = tag?.ndefMessage ?? [];
      let payload: string | null = null;
      for (const record of records) {
        try {
          const text = Ndef.text.decodePayload(record.payload);
          if (text) payload = text;
        } catch {
          try {
            const uri = Ndef.uri.decodePayload(record.payload);
            if (uri) payload = uri;
          } catch {
            // Try next record.
          }
        }
      }
      await stopNfc();
      if (!mountedRef.current) return;
      if (!payload) {
        setStatus('error');
        setDetail('No payment request found on that tag. Try QR instead.');
        return;
      }
      const req = decodePaymentPayload(payload);
      if (!req) {
        setStatus('error');
        setDetail('That NFC tag is not a SHARES PAY payment request.');
        return;
      }
      saveRequest(req);
      navigation.replace('QRPayment', { request: req });
    } catch (e) {
      if (!mountedRef.current) return;
      setStatus('error');
      setDetail(
        e instanceof Error
          ? `NFC read failed: ${e.message}. QR fallback is ready.`
          : 'NFC read failed. QR fallback is ready.',
      );
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="NFC Pay" subtitle="Tap to pay" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 32 }}>
          <Text style={{ fontSize: 72, color: palette.purple, fontWeight: '900' }}>)))</Text>
          <Text style={{ color: palette.text, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>
            {status === 'listening'
              ? 'Listening for payment request…'
              : 'Tap your phone to pay'}
          </Text>
          <Text style={{ color: palette.textMuted, textAlign: 'center', lineHeight: 21 }}>
            {detail ??
              'The merchant terminal shares a secure payment request over NFC. You review and confirm before anything is paid — tapping alone never charges you.'}
          </Text>
        </Card>

        {status !== 'listening' ? (
          <Button title="Start NFC tap" onPress={() => void startListening()} />
        ) : (
          <Button
            title="Cancel"
            variant="secondary"
            onPress={() => {
              void stopNfc();
              setStatus('idle');
              setDetail(null);
            }}
          />
        )}
        <Button
          title="Pay by QR instead"
          variant="secondary"
          onPress={() => navigation.replace('QRScanner')}
        />
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          Not every Android phone supports NFC payment handoff. QR always works
          as the fallback.
        </Text>
      </ScrollView>
    </View>
  );
}
