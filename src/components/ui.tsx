import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useApp } from '../store/AppStore';
import { BRAND, RADIUS, SPACING } from '../theme';
import { formatTokenAmount, formatUsd } from '../utils/format';
import type { SupportedToken } from '../types';

export function Logo({ size = 40 }: { size?: number }) {
  const { palette } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <LinearGradient
        colors={[...BRAND.gradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.3,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.5 }}>S</Text>
      </LinearGradient>
      <View>
        <Text style={{ color: palette.text, fontWeight: '900', fontSize: size * 0.45, letterSpacing: 0.5 }}>
          SHARES PAY
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: size * 0.3 }}>
          Tap. Pay. Done.
        </Text>
      </View>
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { palette } = useApp();
  return (
    <View
      style={[
        {
          backgroundColor: palette.surface,
          borderRadius: RADIUS.card,
          borderWidth: 1,
          borderColor: palette.border,
          padding: SPACING.md,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { palette, themeName } = useApp();
  const isDisabled = disabled || loading;
  const content = loading ? (
    <ActivityIndicator
      color={variant === 'primary' ? palette.onPrimary : palette.primary}
    />
  ) : (
    <Text
      style={{
        color:
          variant === 'primary'
            ? palette.onPrimary
            : variant === 'danger'
              ? palette.danger
              : palette.primary,
        fontWeight: '700',
        fontSize: 16,
      }}
    >
      {title}
    </Text>
  );
  const base: ViewStyle = {
    borderRadius: RADIUS.button,
    paddingVertical: 15,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: isDisabled ? 0.55 : 1,
  };
  if (variant === 'primary') {
    // Dark wallet theme: solid lime. Light theme: brand gradient.
    if (themeName === 'dark') {
      return (
        <Pressable
          onPress={onPress}
          disabled={isDisabled}
          style={[base, { backgroundColor: palette.accent }, style]}
        >
          {content}
        </Pressable>
      );
    }
    return (
      <Pressable onPress={onPress} disabled={isDisabled} style={style}>
        <LinearGradient
          colors={[...BRAND.gradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={base}
        >
          {content}
        </LinearGradient>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={[
        base,
        variant === 'secondary'
          ? { backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border }
          : { backgroundColor: 'transparent' },
        style,
      ]}
    >
      {content}
    </Pressable>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  const { palette } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.sm,
      }}
    >
      {onBack ? (
        <Pressable
          onPress={onBack}
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: palette.text, fontSize: 18, fontWeight: '700' }}>‹</Text>
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.text, fontSize: 22, fontWeight: '800' }}>{title}</Text>
        {subtitle ? (
          <Text style={{ color: palette.textMuted, fontSize: 13, marginTop: 2 }}>{subtitle}</Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function TokenAvatar({ token, size = 44 }: { token: SupportedToken; size?: number }) {
  const [failed, setFailed] = React.useState(false);
  if (token.logoUrl && !failed) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#fff',
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Image
          source={{ uri: token.logoUrl }}
          style={{ width: size, height: size }}
          resizeMode="contain"
          onError={() => setFailed(true)}
          accessibilityLabel={`${token.name} logo`}
        />
      </View>
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: token.color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.32 }}>
        {token.symbol.slice(0, 1)}
      </Text>
    </View>
  );
}

export function TokenRow({
  token,
  amount,
  priceUsd,
  change24hPct,
  onPress,
  selected,
  rightText,
}: {
  token: SupportedToken;
  amount?: number;
  priceUsd?: number;
  change24hPct?: number | null;
  onPress?: () => void;
  selected?: boolean;
  rightText?: string;
}) {
  const { palette } = useApp();
  const changeColor =
    change24hPct === null || change24hPct === undefined
      ? palette.textMuted
      : change24hPct >= 0
        ? palette.success
        : palette.danger;
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <TokenAvatar token={token} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
            {token.symbol}
          </Text>
          <Text style={{ color: palette.accent, fontSize: 12, fontWeight: '900' }}>✓</Text>
        </View>
        <Text style={{ fontSize: 13 }}>
          <Text style={{ color: palette.textMuted }}>
            {priceUsd !== undefined
              ? formatUsd(priceUsd, priceUsd < 0.01 ? 6 : priceUsd < 1 ? 4 : 2)
              : token.name}
          </Text>
          {change24hPct !== null && change24hPct !== undefined ? (
            <Text style={{ color: changeColor, fontWeight: '700' }}>
              {`  ${change24hPct >= 0 ? '+' : ''}${change24hPct.toFixed(2)}%`}
            </Text>
          ) : null}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {rightText ? (
          <Text style={{ color: palette.primary, fontWeight: '700' }}>{rightText}</Text>
        ) : amount !== undefined ? (
          <>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>
              {priceUsd !== undefined ? formatUsd(amount * priceUsd) : '—'}
            </Text>
            <Text style={{ color: palette.textMuted, fontSize: 13 }}>
              {formatTokenAmount(amount)}
            </Text>
          </>
        ) : (
          <Text style={{ color: palette.textMuted, fontSize: 16 }}>—</Text>
        )}
        {selected ? (
          <Text style={{ color: palette.success, fontWeight: '800', fontSize: 12 }}>
            ✓ Selected
          </Text>
        ) : null}
      </View>
    </View>
  );
  if (!onPress) return <View style={{ paddingVertical: 8 }}>{inner}</View>;
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: RADIUS.card,
        backgroundColor: selected ? palette.surfaceAlt : 'transparent',
        borderWidth: selected ? 1 : 0,
        borderColor: palette.accent,
      }}
    >
      {inner}
    </Pressable>
  );
}

export function AmountInput(props: TextInputProps & { label?: string }) {
  const { palette } = useApp();
  const { label, style, ...rest } = props;
  return (
    <View>
      {label ? (
        <Text style={{ color: palette.textMuted, fontWeight: '600', marginBottom: 6 }}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={palette.textMuted}
        style={[
          {
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: RADIUS.input,
            paddingHorizontal: 14,
            paddingVertical: 13,
            color: palette.text,
            fontSize: 16,
          },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}

export function InfoRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const { palette } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 5,
        gap: 16,
      }}
    >
      <Text style={{ color: palette.textMuted, fontSize: 14 }}>{label}</Text>
      <Text
        style={{
          color: palette.text,
          fontSize: 14,
          fontWeight: bold ? '800' : '600',
          textAlign: 'right',
          flexShrink: 1,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  const { palette } = useApp();
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16, textAlign: 'center' }}>
        {title}
      </Text>
      <Text
        style={{ color: palette.textMuted, fontSize: 14, textAlign: 'center', marginTop: 6 }}
      >
        {message}
      </Text>
    </Card>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { palette } = useApp();
  return (
    <Card style={{ borderColor: palette.danger, marginBottom: 12 }}>
      <Text style={{ color: palette.danger, fontWeight: '700', fontSize: 14 }}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} style={{ marginTop: 8 }}>
          <Text style={{ color: palette.primary, fontWeight: '800' }}>Retry</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

/**
 * Live-price status line: last CoinGecko update time, loading, rate-limit
 * note, or error with retry. Prices are never substituted.
 */
export function PriceStatus() {
  const { palette, pricesState, pricesError, pricesRateLimited, pricesUpdatedAt, refreshPrices } =
    useApp();
  if (pricesState === 'loading' && pricesUpdatedAt === null) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <ActivityIndicator color={palette.primary} />
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          Loading live prices from CoinGecko…
        </Text>
      </View>
    );
  }
  if (pricesState === 'error') {
    return (
      <ErrorBanner
        message={
          pricesRateLimited
            ? `CoinGecko rate limited — retrying automatically. ${pricesError ?? ''}`
            : (pricesError ?? 'Live prices unavailable.')
        }
        onRetry={() => void refreshPrices(true)}
      />
    );
  }
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
      }}
    >
      <Text style={{ color: palette.textMuted, fontSize: 12 }}>
        Live prices · CoinGecko
        {pricesUpdatedAt
          ? ` · updated ${new Date(pricesUpdatedAt).toLocaleTimeString()}`
          : ''}
      </Text>
      <Pressable onPress={() => void refreshPrices(true)}>
        <Text style={{ color: palette.primary, fontWeight: '800', fontSize: 13 }}>Refresh</Text>
      </Pressable>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl },
});
