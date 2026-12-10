import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { AmountInput, Button, Card, DemoBadge, InfoRow, ScreenHeader, TokenAvatar } from '../../components/ui';
import { SUPPORTED_TOKENS, USDC_MINT } from '../../data/tokens';
import { getSwapQuote } from '../../services/jupiter';
import {
  ADMIN_DEMO_AUDIT,
  ADMIN_DEMO_MERCHANTS,
  ADMIN_DEMO_USERS,
  DEMO_LIQUIDITY,
  seedDemoMerchantData,
} from '../../services/merchant';
import { useApp } from '../../store/AppStore';
import { SPACING } from '../../theme';
import { formatDateTime, formatUsd, shortAddress, timeAgo } from '../../utils/format';
import { SectionTitle, StatCard } from '../merchant/shared';

interface LiquidityRow {
  symbol: string;
  route: string;
  priceImpactPct: number;
  source: 'jupiter' | 'demo';
}

/**
 * Admin dashboard (demo). One rich scrollable screen with sections.
 * Platform data is seeded sample data labeled DEMO; token toggles, the
 * platform fee, and audit entries are real, persisted locally, and the
 * fee is applied by the payments service. In production this screen is
 * backed by the backend admin API with role-based access (see backend/).
 */
export default function AdminDashboardScreen({ navigation }: any) {
  const {
    palette,
    settings,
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

  const demoSeed = useMemo(() => seedDemoMerchantData(), []);
  const allTxs = useMemo(() => {
    const ids = new Set(history.map((t) => t.id));
    return [...history, ...demoSeed.transactions.filter((t) => !ids.has(t.id))].sort(
      (a, b) => b.createdAt - a.createdAt,
    );
  }, [history, demoSeed]);

  const confirmed = allTxs.filter((t) => t.status === 'Confirmed');
  const failedTxs = allTxs.filter((t) => t.status === 'Failed');
  const settlementVolume = confirmed.reduce((sum, t) => sum + (t.usdcSettled ?? 0), 0);
  const paymentVolume = confirmed.reduce(
    (sum, t) => sum + (t.usdcSettled ?? 0) + t.platformFeeUsd,
    0,
  );
  const merchantCount = ADMIN_DEMO_MERCHANTS.length + (merchant ? 1 : 0);
  const auditEntries = [...auditLog, ...ADMIN_DEMO_AUDIT].slice(0, 12);

  const probeLiquidity = useCallback(async () => {
    setProbing(true);
    const rows: LiquidityRow[] = [];
    for (const token of SUPPORTED_TOKENS) {
      if (token.symbol === 'USDC') {
        rows.push({ symbol: 'USDC', route: 'Direct settlement', priceImpactPct: 0, source: 'jupiter' });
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
          source: 'jupiter',
        });
      } catch {
        const demo = DEMO_LIQUIDITY[token.symbol];
        rows.push({
          symbol: token.symbol,
          route: demo?.route ?? 'Unknown',
          priceImpactPct: demo?.priceImpactPct ?? 0,
          source: 'demo',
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

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Admin dashboard"
        subtitle="Platform operations"
        onBack={() => navigation.goBack()}
        right={<DemoBadge />}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <DemoBadge />
          <Text style={{ color: palette.textMuted, flex: 1, fontSize: 13 }}>
            Demo admin view. Platform lists are sample data; token toggles,
            fee changes, and audit entries persist on this device. Production
            access is role-gated via the backend admin API.
            {settings.mode === 'live' ? ' You are in Live mode — sample data is still labeled DEMO.' : ''}
          </Text>
        </Card>

        <SectionTitle title="Platform overview" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm }}>
          <StatCard label="TOTAL USERS" value={String(ADMIN_DEMO_USERS.length)} hint="DEMO" />
          <StatCard label="MERCHANTS" value={String(merchantCount)} hint="DEMO" />
          <StatCard label="TRANSACTIONS" value={String(allTxs.length)} hint={`${requests.length} local requests`} />
          <StatCard label="PAYMENT VOLUME" value={formatUsd(paymentVolume)} hint="incl. fees" />
          <StatCard label="USDC SETTLEMENT" value={formatUsd(settlementVolume)} />
          <StatCard label="FAILED" value={String(failedTxs.length)} />
        </View>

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
              <InfoRow
                key={row.symbol}
                label={`${row.symbol} → USDC`}
                value={`${row.route} · impact ${row.priceImpactPct.toFixed(2)}%${row.source === 'demo' ? ' · DEMO' : ''}`}
              />
            ))
          )}
          <Text style={{ color: palette.textMuted, fontSize: 12, marginTop: 6 }}>
            Live Jupiter Quote API probe; DEMO values shown only if a probe fails.
          </Text>
        </Card>

        <SectionTitle title="Payment monitoring" />
        <Card>
          {allTxs.slice(0, 8).map((tx) => (
            <View key={tx.id} style={{ paddingVertical: 5 }}>
              <InfoRow
                label={`${tx.counterparty} · ${timeAgo(tx.createdAt)}`}
                value={`${tx.usdcSettled !== null ? formatUsd(tx.usdcSettled) : '—'} · ${tx.status}`}
              />
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                {tx.tokenSymbol}
                {tx.demo ? ' · DEMO' : ''} · {tx.signature ? shortAddress(tx.signature, 8) : 'no signature'}
              </Text>
            </View>
          ))}
        </Card>

        <SectionTitle title="Failed transactions" />
        <Card>
          {failedTxs.length === 0 ? (
            <Text style={{ color: palette.textMuted }}>No failed transactions.</Text>
          ) : (
            failedTxs.slice(0, 6).map((tx) => (
              <InfoRow
                key={tx.id}
                label={`${tx.counterparty} · ${formatDateTime(tx.createdAt)}`}
                value={`${tx.tokenSymbol} · Failed${tx.demo ? ' · DEMO' : ''}`}
              />
            ))
          )}
        </Card>

        <SectionTitle title="Merchants" />
        <Card>
          {merchant ? (
            <InfoRow
              label={`${merchant.businessName} (you)`}
              value={`${merchant.category} · active`}
            />
          ) : null}
          {ADMIN_DEMO_MERCHANTS.map((m) => (
            <View key={m.businessName} style={{ paddingVertical: 5 }}>
              <InfoRow
                label={m.businessName}
                value={`${m.payments} payments · ${formatUsd(m.volumeUsd)} · ${m.status}`}
              />
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                {m.category} · {m.country} · {shortAddress(m.settlementWallet, 6)} · DEMO
              </Text>
            </View>
          ))}
        </Card>

        <SectionTitle title="Users" />
        <Card>
          {ADMIN_DEMO_USERS.map((u) => (
            <View key={u.email} style={{ paddingVertical: 5 }}>
              <InfoRow label={u.name} value={`${u.payments} payments · ${u.status}`} />
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                {u.email} · {shortAddress(u.wallet, 6)} · joined {timeAgo(u.joinedAt)} · DEMO
              </Text>
            </View>
          ))}
        </Card>

        <SectionTitle title="Security / audit log" />
        <Card>
          {auditEntries.map((entry) => (
            <View key={entry.id} style={{ paddingVertical: 5 }}>
              <InfoRow label={entry.action} value={timeAgo(entry.createdAt)} />
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                {entry.detail} · {entry.actor}
                {entry.demo ? ' · DEMO' : ''}
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
