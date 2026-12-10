import React, { useRef, useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { AmountInput, Button, Card, ScreenHeader } from '../components/ui';
import { decodePaymentPayload } from '../services/payments';
import { isValidSolanaAddress } from '../utils/format';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';

export default function QRScannerScreen({ navigation }: any) {
  const { palette, saveRequest } = useApp();
  const [permission, requestPermission] = useCameraPermissions();
  const [paste, setPaste] = useState('');
  const handledRef = useRef(false);

  const openPayload = (raw: string) => {
    const text = raw.trim();
    const req = decodePaymentPayload(text);
    if (req) {
      saveRequest(req);
      navigation.replace('QRPayment', { request: req });
      return;
    }
    // Plain wallet-address QR (e.g. SHARES PAY "Your wallet QR") or a
    // Solana Pay URI: open Send with the recipient prefilled.
    const solanaUri = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})/.exec(text);
    const address = solanaUri ? solanaUri[1] : text;
    if (isValidSolanaAddress(address)) {
      navigation.replace('SendMoney', { toAddress: address });
      return;
    }
    Alert.alert(
      'Not a SHARES PAY code',
      'This QR code is not a SHARES PAY payment request or a Solana wallet address.',
      [{ text: 'OK', onPress: () => (handledRef.current = false) }],
    );
  };

  const onScanned = ({ data }: { data: string }) => {
    if (handledRef.current) return;
    handledRef.current = true;
    openPayload(data);
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Scan QR" subtitle="Merchant payment code" onBack={() => navigation.goBack()} />
      <View style={{ flex: 1, padding: SPACING.md, gap: SPACING.md }}>
        {Platform.OS === 'web' ? (
          <Card style={{ gap: 10 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Camera scanning on web
            </Text>
            <Text style={{ color: palette.textMuted }}>
              QR camera scanning works in the Android app. Here, paste the
              merchant payment link below to open the request.
            </Text>
          </Card>
        ) : !permission ? (
          <Card>
            <Text style={{ color: palette.textMuted }}>Checking camera permission…</Text>
          </Card>
        ) : !permission.granted ? (
          <Card style={{ gap: 12 }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              Camera permission needed
            </Text>
            <Text style={{ color: palette.textMuted }}>
              SHARES PAY uses the camera only to scan payment QR codes.
            </Text>
            {permission.canAskAgain ? (
              <Button title="Allow camera" onPress={() => void requestPermission()} />
            ) : (
              <Button
                title="Open settings to allow camera"
                onPress={() => void Linking.openSettings()}
              />
            )}
          </Card>
        ) : (
          <View style={styles.cameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={onScanned}
            />
            <View style={styles.frame} />
          </View>
        )}

        <Card style={{ gap: 10 }}>
          <Text style={{ color: palette.text, fontWeight: '800' }}>Or paste a payment link</Text>
          <AmountInput
            placeholder="sharespay://pay?ref=…"
            autoCapitalize="none"
            value={paste}
            onChangeText={setPaste}
          />
          <Button
            title="Open payment request"
            variant="secondary"
            onPress={() => {
              handledRef.current = true;
              openPayload(paste);
            }}
          />
        </Card>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cameraWrap: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 230,
    height: 230,
    borderWidth: 3,
    borderColor: '#fff',
    borderRadius: 24,
  },
});
