import React from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Button, Card, DemoBadge, InfoRow } from '../components/ui';
import { explorerTxUrl } from '../services/solana';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';
import { formatFiat, formatTokenAmount, formatUsd, shortAddress } from '../utils/format';

export function PaymentSuccessScreen({ navigation, route }: any) {
  const { palette, history } = useApp();
  const tx = history.find((t) => t.id === route.params.txId);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingTop: 48 }}
    >
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: palette.success,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontSize: 48, fontWeight: '900' }}>✓</Text>
        </View>
        <Text style={{ color: palette.text, fontSize: 26, fontWeight: '900' }}>
          Payment successful
        </Text>
        {tx?.demo ? <DemoBadge /> : null}
        <Text style={{ color: palette.textMuted, textAlign: 'center' }}>
          {tx?.demo
            ? 'Simulated demo payment. No real funds moved.'
            : 'Verified on Solana. The merchant received USDC settlement.'}
        </Text>
      </View>

      {tx ? (
        <Card>
          <InfoRow label="Merchant" value={tx.counterparty} />
          {tx.fiatAmount !== null && tx.fiatCurrency ? (
            <InfoRow label="Amount" value={formatFiat(tx.fiatAmount, tx.fiatCurrency)} />
          ) : null}
          <InfoRow label="Paid with" value={formatTokenAmount(tx.tokenAmount, tx.tokenSymbol)} bold />
          {tx.usdcSettled !== null ? (
            <InfoRow label="USDC settled" value={formatUsd(tx.usdcSettled)} bold />
          ) : null}
          <InfoRow label="Platform fee" value={formatUsd(tx.platformFeeUsd)} />
          <InfoRow label="Status" value={tx.status} />
          {tx.signature ? (
            <InfoRow label="Transaction" value={shortAddress(tx.signature, 10)} />
          ) : null}
        </Card>
      ) : null}

      {tx && !tx.demo && tx.signature ? (
        <Button
          title="View on Solana Explorer"
          variant="secondary"
          onPress={() => void Linking.openURL(explorerTxUrl(tx.signature as string))}
        />
      ) : null}
      <Button title="Done" onPress={() => navigation.navigate('Main', { screen: 'Home' })} />
      <Button
        title="View activity"
        variant="ghost"
        onPress={() => navigation.navigate('Main', { screen: 'Activity' })}
      />
    </ScrollView>
  );
}

export function PaymentFailedScreen({ navigation, route }: any) {
  const { palette } = useApp();
  const message: string = route.params.message ?? 'Payment failed.';
  const request = route.params.request;
  const tokenSymbol: string | undefined = route.params.tokenSymbol;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingTop: 48 }}
    >
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: palette.danger,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontSize: 48, fontWeight: '900' }}>✕</Text>
        </View>
        <Text style={{ color: palette.text, fontSize: 26, fontWeight: '900' }}>
          Payment failed
        </Text>
      </View>
      <Card>
        <Text style={{ color: palette.text, fontSize: 15, lineHeight: 22 }}>{message}</Text>
        <Text style={{ color: palette.textMuted, marginTop: 10, fontSize: 13 }}>
          No success was shown without on-chain verification. If a transaction
          was submitted, check Activity before retrying to avoid a duplicate.
        </Text>
      </Card>
      {request ? (
        <Button
          title="Try again"
          onPress={() => navigation.replace('UniversalPay', { request, tokenSymbol })}
        />
      ) : null}
      <Button
        title="Back to Pay"
        variant="secondary"
        onPress={() => navigation.navigate('Main', { screen: 'Pay' })}
      />
      <View style={{ borderRadius: RADIUS.card }} />
    </ScrollView>
  );
}
