import React, { useMemo } from 'react';
import { Alert, Platform, Pressable, Share, Text, View } from 'react-native';
import { Card } from '../../components/ui';
import {
  computeMerchantStats,
  merchantDataset,
  type MerchantDataset,
  type MerchantStats,
} from '../../services/merchant';
import { useApp } from '../../store/AppStore';
import { RADIUS } from '../../theme';
import type { MerchantProfile } from '../../types';

export interface MerchantContext {
  /** The merchant profile registered on this device, or null. */
  profile: MerchantProfile | null;
  /** The merchant's own real stored requests and transactions. */
  dataset: MerchantDataset;
  stats: MerchantStats;
}

export function useMerchantContext(): MerchantContext {
  const { merchant, requests, history, paidRefs } = useApp();
  return useMemo(() => {
    if (!merchant) {
      const empty: MerchantDataset = { requests: [], transactions: [] };
      return { profile: null, dataset: empty, stats: computeMerchantStats(empty, paidRefs) };
    }
    const dataset = merchantDataset({
      profile: merchant,
      storedRequests: requests,
      storedHistory: history,
    });
    return { profile: merchant, dataset, stats: computeMerchantStats(dataset, paidRefs) };
  }, [merchant, requests, history, paidRefs]);
}

export function MerchantAvatar({
  profile,
  size = 56,
}: {
  profile: Pick<MerchantProfile, 'logoInitial' | 'logoColor'>;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        backgroundColor: profile.logoColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.45 }}>
        {profile.logoInitial}
      </Text>
    </View>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const { palette } = useApp();
  return (
    <Card style={{ flex: 1, minWidth: 150, gap: 2 }}>
      <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: palette.text, fontSize: 22, fontWeight: '900' }}>{value}</Text>
      {hint ? <Text style={{ color: palette.textMuted, fontSize: 12 }}>{hint}</Text> : null}
    </Card>
  );
}

export function SectionTitle({ title, right }: { title: string; right?: React.ReactNode }) {
  const { palette } = useApp();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 17 }}>{title}</Text>
      {right}
    </View>
  );
}

export function ChipRow({
  options,
  value,
  onChange,
}: {
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const { palette } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((option) => (
        <Pressable
          key={option}
          onPress={() => onChange(option)}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: RADIUS.chip,
            backgroundColor: value === option ? palette.primary : palette.surfaceAlt,
          }}
        >
          <Text
            style={{
              color: value === option ? palette.onPrimary : palette.text,
              fontWeight: '700',
              fontSize: 13,
            }}
          >
            {option}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function FieldLabel({ label }: { label: string }) {
  const { palette } = useApp();
  return (
    <Text style={{ color: palette.textMuted, fontWeight: '600', marginBottom: -4 }}>{label}</Text>
  );
}

/** Copy via clipboard on web; share sheet elsewhere (no extra native dep). */
export async function copyText(text: string, label = 'Copied'): Promise<void> {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      Alert.alert(label, text.length > 90 ? `${text.slice(0, 90)}…` : text);
      return;
    }
    await Share.share({ message: text });
  } catch {
    Alert.alert('Copy failed', 'Long-press the text to copy it manually.');
  }
}
