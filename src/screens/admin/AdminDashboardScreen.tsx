import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import {
  AmountInput,
  Button,
  Card,
  EmptyState,
  InfoRow,
  ScreenHeader,
  TokenAvatar,
} from '../../components/ui';
import { SUPPORTED_TOKENS, USDC_MINT } from '../../data/tokens';
import { getSwapQuote } from '../../services/jupiter';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useApp } from '../../store/AppStore';
import { SPACING } from '../../theme';
import { formatDateTime, formatUsd, shortAddress, timeAgo } from '../../utils/format';
import { SectionTitle, StatCard } from '../merchant/shared';

interface LiquidityRow {
  symbol: string;
  /** Real Jupiter route labels, or null when the probe failed. */
  route: string | null;
  priceImpactPct: number | null;
  /** Probe failure message; no substitute values are ever shown. */
  error: string | null;
}

/**
 * Admin dashboard. Everything here is real and local to this device:
 * token toggles and the platform fee persist via admin config (the fee is
 * applied by the payments service), stats and monitoring come from the
 * stored transaction history, the audit log from stored audit entries,
 * and liquidity from a live Jupiter quote probe per token.
 */
export default function AdminDashboardScreen({ navigation }: any) {
  const {
    palette,
    wallet,
    history,
    requests,
    merchant,
    adminConfig,
    updateAdminConfig,
    auditLog,
    addAudit,
  } = useApp();
  const [feeInput, setFeeInput] = useState(String(adminConfig.platformFeePct));
  const [feeError, setFeeError] = useState<string | null>(null);
  const [feeSaved, setFeeSaved] = useState(false);
  const [liquidity, setLiquidity] = useState<LiquidityRow[]>([]);
  const [probing, setProbing] = useState(false);
  const { isDesktop } = useIsDesktop();

  const confirmed = history.filter((t) => t.status === 'Confirmed');
  const failedTxs = history.filter((t) => t.status === 'Failed');
  const settlementVolume = confirmed.reduce((sum, t) => sum + (t.usdcSettled ?? 0), 0);
  const platformFees = confirmed.reduce((sum, t) => sum + t.platformFeeUsd, 0);
  const auditEntries = auditLog.slice(0, 12);

  const probeLiquidity = useCallback(async () => {
    setProbing(true);
    const rows: LiquidityRow[] = [];
    for (const token of SUPPORTED_TOKENS) {
      if (token.symbol === 'USDC') {
        rows.push({ symbol: 'USDC', route: 'Direct settlement', priceImpactPct: 0, error: null });
        continue;
      }
      try {
        // Probe: how much of this token buys exactly 10 USDC right now?
        const quote = await getSwapQuote({
          inputMint: token.mint,
          outputMint: USDC_MINT,
          outAmountRaw: 10_000_000n,
        });
        rows.push({
          symbol: token.symbol,
          route: quote.routeLabels.join(' → ') || 'Jupiter route',
          priceImpactPct: Math.abs(quote.priceImpactPct),
          error: null,
        });
      } catch (err) {
        rows.push({
          symbol: token.symbol,
          route: null,
          priceImpactPct: null,
          error: err instanceof Error ? err.message : 'Jupiter probe failed',
        });
      }
    }
    setLiquidity(rows);
    setProbing(false);
  }, []);

  useEffect(() => {
    void probeLiquidity();
  }, [probeLiquidity]);

  const toggleToken = (symbol: string, enabled: boolean) => {
    const disabled = enabled
      ? adminConfig.disabledTokens.filter((s) => s !== symbol)
      : [...adminConfig.disabledTokens, symbol];
    updateAdminConfig({ disabledTokens: disabled });
    addAudit(enabled ? 'token.enabled' : 'token.disabled', symbol);
  };

  const saveFee = () => {
    const pct = Number(feeInput);
    if (!Number.isFinite(pct) || pct < 0 || pct > 10) {
      setFeeError('Fee must be between 0% and 10%.');
      setFeeSaved(false);
      return;
    }
    updateAdminConfig({ platformFeePct: pct });
    addAudit('fee.updated', `Platform fee set to ${pct}%`);
    setFeeError(null);
    setFeeSaved(true);
  };

  // Tokens + fee blocks shared by the mobile (single column) and desktop
  // (side-by-side) layouts — same content, different arrangement.
  const tokensBlock = (
    <>
      <SectionTitle title="Supported tokens" />
      <Card style={{ gap: 6 }}>
        {SUPPORTED_TOKENS.map((token) => {
          const enabled = !adminConfig.disabledTokens.includes(token.symbol);
          return (
            <View
              key={token.symbol}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 8,
                borderBottomWidth: 1,
                borderBottomColor: palette.border,
              }}
            >
              <TokenAvatar token={token} size={38} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: palette.text, fontWeight: '700' }}>
                  {token.symbol} · {token.name}
                </Text>
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {shortAddress(token.mint, 6)} · {token.decimals} decimals ·{' '}
                  {enabled ? 'enabled' : 'disabled'}
                </Text>
              </View>
              <Switch
                value={enabled}
                onValueChange={(v) => toggleToken(token.symbol, v)}
                trackColor={{ true: palette.primary }}
              />
            </View>
          );
        })}
        <Text style={{ color: palette.textMuted, fontSize: 12 }}>
          Only tokens passing liquidity/security checks are listed. USDC is
          the settlement currency.
        </Text>
      </Card>
    </>
  );

  const feeBlock = (
    <>
      <SectionTitle title="Fee management" />
      <Card style={{ gap: 12 }}>
        <InfoRow label="Current platform fee" value={`${adminConfig.platformFeePct}%`} bold />
        <AmountInput
          label="New platform fee (%)"
          keyboardType="decimal-pad"
          value={feeInput}
          onChangeText={(v) => {
            setFeeInput(v);
            setFeeSaved(false);
          }}
        />
        {feeError ? (
          <Text style={{ color: palette.danger, fontWeight: '700' }}>{feeError}</Text>
        ) : null}
        {feeSaved ? (
          <Text style={{ color: palette.success, fontWeight: '700' }}>
            Fee saved — applied by the payments service ✓
          </Text>
        ) : null}
        <Button title="Save platform fee" onPress={saveFee} />
      </Card>
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Admin"
        subtitle="Platform operations · on this device"
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{
          padding: isDesktop ? SPACING.lg : SPACING.md,
          gap: SPACING.md,
          paddingBottom: SPACING.xl,
        }}
      >
        <Card>
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Admin controls apply on this device: token toggles, the platform
            fee, and audit entries persist locally, and the fee is applied by
            the payments service. Stats below count records stored on this
            device only.
          </Text>
        </Card>

        <SectionTitle title="Platform overview (on this device)" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm }}>
          <StatCard
            label="TOTAL USERS"
            value={String(wallet.connected ? 1 : 0)}
            hint="On this device"
          />
          <StatCard label="MERCHANTS" value={String(merchant ? 1 : 0)} hint="On this device" />
          <StatCard
            label="TRANSACTIONS"
            value={String(history.length)}
            hint={`${requests.length} local requests`}
          />
          <StatCard label="PAYMENT VOLUME" value={formatUsd(settlementVolume)} hint="USDC settled" />
          <StatCard label="PLATFORM FEES" value={formatUsd(platformFees)} hint="Confirmed payments" />
          <StatCard label="FAILED" value={String(failedTxs.length)} hint="On this device" />
        </View>

        {isDesktop ? (
          <View style={{ flexDirection: 'row', gap: SPACING.lg, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: SPACING.md }}>{tokensBlock}</View>
            <View style={{ flex: 1, gap: SPACING.md }}>{feeBlock}</View>
          </View>
        ) : (
          <>
            {tokensBlock}
            {feeBlock}
          </>
        )}

        <SectionTitle
          title="Liquidity monitoring"
          right={
            <Button
              title={probing ? 'Probing…' : 'Re-probe'}
              variant="ghost"
              disabled={probing}
              onPress={() => void probeLiquidity()}
            />
          }
        />
        <Card>
          {liquidity.length === 0 ? (
            <Text style={{ color: palette.textMuted }}>
              Probing Jupiter routes (10 USDC ExactOut per token)…
            </Text>
          ) : (
            liquidity.map((row) => (
              <View key={row.symbol} style={{ paddingVertical: 4 }}>
                <InfoRow
                  label={`${row.symbol} → USDC`}
                  value={
                    row.error !== null
                      ? 'Probe failed'
                      : `${row.route} · impact ${(row.priceImpactPct ?? 0).toFixed(2)}%`
                  }
                />
                {row.error !== null ? (
                  <Text style={{ color: palette.danger, fontSize: 12 }}>{row.error}</Text>
                ) : null}
              </View>
            ))
          )}
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 6 }}>
            Live Jupiter Quote API probe per token. A failed probe shows its
            error — no substitute values.
          </Text>
        </Card>

        <SectionTitle title="Payment monitoring" />
        {history.length === 0 ? (
          <EmptyState
            title="No payments yet"
            message="No transactions recorded on this device yet. Confirmed and pending payments will appear here."
          />
        ) : (
          <Card>
            {history.slice(0, 8).map((tx) => (
              <View key={tx.id} style={{ paddingVertical: 5 }}>
                <InfoRow
                  label={`${tx.counterparty} · ${timeAgo(tx.createdAt)}`}
                  value={`${tx.usdcSettled !== null ? formatUsd(tx.usdcSettled) : '—'} · ${tx.status}`}
                />
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {tx.tokenSymbol} ·{' '}
                  {tx.signature ? shortAddress(tx.signature, 8) : 'no signature'}
                </Text>
              </View>
            ))}
          </Card>
        )}

        <SectionTitle title="Failed transactions" />
        {failedTxs.length === 0 ? (
          <EmptyState
            title="No failed transactions"
            message="Nothing has failed on this device."
          />
        ) : (
          <Card>
            {failedTxs.slice(0, 6).map((tx) => (
              <InfoRow
                key={tx.id}
                label={`${tx.counterparty} · ${formatDateTime(tx.createdAt)}`}
                value={`${tx.tokenSymbol} · Failed`}
              />
            ))}
          </Card>
        )}

        <SectionTitle title="Merchants (on this device)" />
        {merchant ? (
          <Card>
            <InfoRow
              label={`${merchant.businessName} (you)`}
              value={`${merchant.category} · active`}
            />
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>
              {merchant.country} · settlement {shortAddress(merchant.settlementWallet, 6)} ·
              since {formatDateTime(merchant.createdAt)}
            </Text>
          </Card>
        ) : (
          <EmptyState
            title="No merchant registered"
            message="No merchant profile exists on this device yet."
          />
        )}

        <SectionTitle title="Users (on this device)" />
        {wallet.connected && wallet.address ? (
          <Card>
            <InfoRow
              label={wallet.label ?? 'Connected wallet'}
              value={shortAddress(wallet.address, 6)}
            />
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>
              {history.length} transactions recorded on this device
            </Text>
          </Card>
        ) : (
          <EmptyState
            title="No wallet connected"
            message="Connect a wallet on this device and it will appear here."
          />
        )}

        <SectionTitle title="Security / audit log" />
        {auditEntries.length === 0 ? (
          <EmptyState
            title="No audit entries yet"
            message="Admin and merchant actions on this device will be recorded here."
          />
        ) : (
          <Card>
            {auditEntries.map((entry) => (
              <View key={entry.id} style={{ paddingVertical: 5 }}>
                <InfoRow label={entry.action} value={timeAgo(entry.createdAt)} />
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  {entry.detail} ·{' '}
                  {entry.actor.length > 20 ? shortAddress(entry.actor, 6) : entry.actor}
                </Text>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}
