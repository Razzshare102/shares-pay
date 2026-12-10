import React, { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Card, DemoBadge, ScreenHeader } from '../components/ui';
import { useApp } from '../store/AppStore';
import { RADIUS, SPACING } from '../theme';
import { formatDateTime, formatFiat, formatTokenAmount, formatUsd } from '../utils/format';
import type { TxRecord, TxStatus } from '../types';

const FILTERS: ('All' | TxStatus)[] = [
  'All',
  'Confirmed',
  'Pending',
  'Processing',
  'Failed',
  'Refunded',
];

export function statusColor(status: TxStatus, palette: ReturnType<typeof useApp>['palette']) {
  switch (status) {
    case 'Confirmed':
      return palette.success;
    case 'Failed':
      return palette.danger;
    case 'Refunded':
      return palette.purple;
    default:
      return palette.warning;
  }
}

export default function TransactionHistoryScreen({ navigation }: any) {
  const { palette, history } = useApp();
  const [filter, setFilter] = useState<'All' | TxStatus>('All');
  const rows = history.filter((t) => filter === 'All' || t.status === filter);

  const renderItem = ({ item }: { item: TxRecord }) => (
    <Pressable
      onPress={() => navigation.navigate('TransactionDetails', { txId: item.id })}
      style={{ marginBottom: SPACING.sm }}
    >
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Text style={{ color: palette.text, fontWeight: '800' }} numberOfLines={1}>
                {item.type === 'receive' ? 'From ' : ''}
                {item.counterparty}
              </Text>
              {item.demo ? <DemoBadge small /> : null}
            </View>
            <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 2 }}>
              {formatDateTime(item.createdAt)} · {item.type}
              {item.fiatAmount !== null && item.fiatCurrency
                ? ` · ${formatFiat(item.fiatAmount, item.fiatCurrency)}`
                : ''}
            </Text>
            <Text style={{ color: statusColor(item.status, palette), fontWeight: '700', fontSize: 12, marginTop: 2 }}>
              {item.status}
              {item.usdcSettled !== null ? ` · ${formatUsd(item.usdcSettled)} USDC settled` : ''}
            </Text>
          </View>
          <Text style={{ color: palette.text, fontWeight: '800' }}>
            {item.type === 'receive' ? '+' : '-'}
            {formatTokenAmount(item.tokenAmount, item.tokenSymbol)}
          </Text>
        </View>
      </Card>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Activity" subtitle="Transaction history" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: SPACING.md }}>
        {FILTERS.map((f) => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: RADIUS.chip,
              backgroundColor: filter === f ? palette.primary : palette.surfaceAlt,
            }}
          >
            <Text style={{ color: filter === f ? '#fff' : palette.text, fontWeight: '700', fontSize: 13 }}>
              {f}
            </Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={rows}
        keyExtractor={(t) => t.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: SPACING.md, paddingBottom: SPACING.xl }}
        ListEmptyComponent={
          <Card>
            <Text style={{ color: palette.textMuted }}>
              No {filter === 'All' ? '' : filter.toLowerCase() + ' '}transactions yet.
              Payments and transfers will appear here.
            </Text>
          </Card>
        }
      />
    </View>
  );
}
