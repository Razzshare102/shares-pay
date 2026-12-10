import React from 'react';
import { Linking, ScrollView, Share, Text, View } from 'react-native';
import { Button, Card, DemoBadge, InfoRow, ScreenHeader } from '../components/ui';
import { explorerTxUrl } from '../services/solana';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import { formatDateTime, formatFiat, formatTokenAmount, formatUsd } from '../utils/format';
import { statusColor } from './TransactionHistoryScreen';

export default function TransactionDetailsScreen({ navigation, route }: any) {
  const { palette, history } = useApp();
  const tx = history.find((t) => t.id === route.params.txId);

  if (!tx) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Transaction" onBack={() => navigation.goBack()} />
        <View style={{ padding: SPACING.md }}>
          <Card>
            <Text style={{ color: palette.textMuted }}>Transaction not found.</Text>
          </Card>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Transaction details" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 24 }}>
          {tx.demo ? <DemoBadge /> : null}
          <Text style={{ color: palette.text, fontSize: 30, fontWeight: '900' }}>
            {tx.type === 'receive' ? '+' : '-'}
            {formatTokenAmount(tx.tokenAmount, tx.tokenSymbol)}
          </Text>
          <Text style={{ color: statusColor(tx.status, palette), fontWeight: '800' }}>
            {tx.status}
            {tx.demo ? ' · simulated' : ''}
          </Text>
        </Card>

        <Card>
          <InfoRow label="Type" value={tx.type} />
          <InfoRow label="Counterparty" value={tx.counterparty} />
          {tx.fiatAmount !== null && tx.fiatCurrency ? (
            <InfoRow label="Fiat amount" value={formatFiat(tx.fiatAmount, tx.fiatCurrency)} />
          ) : null}
          <InfoRow label="Token" value={formatTokenAmount(tx.tokenAmount, tx.tokenSymbol)} />
          {tx.usdcSettled !== null ? (
            <InfoRow label="USDC settled" value={formatUsd(tx.usdcSettled)} bold />
          ) : null}
          <InfoRow label="Network fee" value={formatUsd(tx.networkFeeUsd)} />
          <InfoRow label="Platform fee" value={formatUsd(tx.platformFeeUsd)} />
          <InfoRow label="Time" value={formatDateTime(tx.createdAt)} />
          {tx.description ? <InfoRow label="Description" value={tx.description} /> : null}
          {tx.reference ? <InfoRow label="Reference" value={tx.reference} /> : null}
          {tx.signature ? (
            <View style={{ paddingTop: 6 }}>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>Transaction hash</Text>
              <Text style={{ color: palette.text, fontSize: 12 }} selectable>
                {tx.signature}
              </Text>
            </View>
          ) : null}
        </Card>

        {tx.signature && !tx.demo ? (
          <Button
            title="View on Solana Explorer"
            variant="secondary"
            onPress={() => void Linking.openURL(explorerTxUrl(tx.signature as string))}
          />
        ) : null}
        <Button
          title="Share receipt"
          variant="ghost"
          onPress={() =>
            void Share.share({
              message:
                `SHARES PAY receipt${tx.demo ? ' (DEMO)' : ''}\n` +
                `${tx.counterparty}: ${formatTokenAmount(tx.tokenAmount, tx.tokenSymbol)}` +
                (tx.usdcSettled !== null ? ` → ${formatUsd(tx.usdcSettled)} USDC` : '') +
                `\nStatus: ${tx.status}` +
                (tx.signature ? `\nTx: ${tx.signature}` : ''),
            })
          }
        />
      </ScrollView>
    </View>
  );
}
