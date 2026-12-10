import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, DemoBadge, InfoRow, ScreenHeader, TokenRow } from '../components/ui';
import { USDC_MINT, tokenBySymbol } from '../data/tokens';
import { fiatToUsd } from '../services/fiat';
import { DEFAULT_SLIPPAGE_BPS, getSwapQuote } from '../services/jupiter';
import { getPlatformFeePct, platformFeeUsd } from '../services/payments';
import { useApp } from '../store/AppStore';
import { SPACING } from '../theme';
import {
  formatFiat,
  formatTokenAmount,
  formatUsd,
  shortAddress,
  timeAgo,
} from '../utils/format';
import type { PaymentRequest, SwapQuoteInfo } from '../types';

export default function UniversalPayScreen({ navigation, route }: any) {
  const { palette, settings, balances, prices, fiatRates } = useApp();
  const request = route.params.request as PaymentRequest;
  const tokenSymbol: string = route.params.tokenSymbol ?? 'SOL';
  const token = tokenBySymbol(tokenSymbol);
  const isDemo = settings.mode === 'demo';

  const amountUsd = fiatToUsd(request.fiatAmount, request.fiatCurrency, fiatRates);
  const feeUsd = platformFeeUsd(amountUsd);
  const price = prices[tokenSymbol]?.priceUsd ?? token.samplePriceUsd;
  const available = balances[tokenSymbol] ?? 0;

  const [quote, setQuote] = useState<SwapQuoteInfo | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const needsSwap = !isDemo && tokenSymbol !== 'USDC';

  const fetchQuote = useCallback(async () => {
    if (!needsSwap) return;
    setLoadingQuote(true);
    setQuoteError(null);
    try {
      const q = await getSwapQuote({
        inputMint: token.mint,
        outputMint: USDC_MINT,
        outAmountRaw: BigInt(Math.round(amountUsd * 1e6)),
      });
      setQuote(q);
    } catch (e) {
      setQuoteError(
        e instanceof Error ? e.message : 'Could not fetch a swap quote. Check liquidity and retry.',
      );
    } finally {
      setLoadingQuote(false);
    }
  }, [needsSwap, token.mint, amountUsd]);

  useEffect(() => {
    void fetchQuote();
  }, [fetchQuote]);

  useEffect(() => {
    if (!quote) {
      setSecondsLeft(null);
      return;
    }
    const tick = () =>
      setSecondsLeft(Math.max(0, Math.round((quote.expiresAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [quote]);

  const tokenAmount = useMemo(() => {
    if (needsSwap) return quote?.inAmountUi ?? null;
    if (isDemo) return (amountUsd + feeUsd) / price;
    return amountUsd; // live USDC: 1:1
  }, [needsSwap, quote, isDemo, amountUsd, feeUsd, price]);

  const insufficient = tokenAmount !== null && tokenAmount > available;
  const quoteExpired = needsSwap && quote !== null && secondsLeft === 0;
  const canConfirm =
    tokenAmount !== null && !insufficient && !loadingQuote && !quoteError && !quoteExpired;

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader title="Universal Pay" subtitle="Any token → USDC settlement" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}>
        <Card style={{ alignItems: 'center', gap: 4, paddingVertical: 22 }}>
          {isDemo || request.demo ? <DemoBadge /> : null}
          <Text style={{ color: palette.textMuted, fontWeight: '600' }}>{request.merchantName}</Text>
          <Text style={{ color: palette.text, fontSize: 36, fontWeight: '900' }}>
            {formatFiat(request.fiatAmount, request.fiatCurrency)}
          </Text>
          <Text style={{ color: palette.textMuted }}>
            ≈ {formatUsd(amountUsd)} · merchant receives {formatUsd(amountUsd)} USDC
          </Text>
        </Card>

        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16 }}>Pay with</Text>
            <Pressable
              onPress={() =>
                navigation.navigate('TokenSelection', {
                  selected: tokenSymbol,
                  returnTo: 'UniversalPay',
                })
              }
            >
              <Text style={{ color: palette.primary, fontWeight: '800' }}>Change ›</Text>
            </Pressable>
          </View>
          <TokenRow
            token={token}
            amount={available}
            priceUsd={price}
            change24hPct={prices[tokenSymbol]?.change24hPct}
          />
          {insufficient ? (
            <Text style={{ color: palette.danger, fontWeight: '700' }}>
              Insufficient {tokenSymbol} balance for this payment.
            </Text>
          ) : null}
        </Card>

        <Card>
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 16, marginBottom: 6 }}>
            {isDemo ? 'Demo quote' : needsSwap ? 'Jupiter swap quote' : 'Payment details'}
          </Text>
          {loadingQuote ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 10 }}>
              <ActivityIndicator color={palette.primary} />
              <Text style={{ color: palette.textMuted }}>
                Finding best {tokenSymbol} → USDC route…
              </Text>
            </View>
          ) : quoteError ? (
            <View style={{ gap: 10 }}>
              <Text style={{ color: palette.danger }}>{quoteError}</Text>
              <Button title="Retry quote" variant="secondary" onPress={() => void fetchQuote()} />
            </View>
          ) : (
            <>
              <InfoRow
                label="You pay"
                value={tokenAmount !== null ? formatTokenAmount(tokenAmount, tokenSymbol) : '—'}
                bold
              />
              <InfoRow label="Merchant receives" value={`${formatUsd(amountUsd)} USDC`} bold />
              <InfoRow
                label="Exchange rate"
                value={`1 ${tokenSymbol} = ${formatUsd(price, price < 0.01 ? 6 : 2)} (CoinGecko)`}
              />
              {needsSwap && quote ? (
                <>
                  <InfoRow label="Route" value={quote.routeLabels.join(' → ') || 'Jupiter'} />
                  <InfoRow label="Price impact" value={`${quote.priceImpactPct.toFixed(3)}%`} />
                  <InfoRow
                    label="Slippage tolerance"
                    value={`${(quote.slippageBps / 100).toFixed(2)}%`}
                  />
                  <InfoRow
                    label="Quote expires"
                    value={quoteExpired ? 'Expired — refresh' : `in ${secondsLeft ?? 0}s`}
                  />
                </>
              ) : null}
              {isDemo ? (
                <InfoRow label="Price impact (simulated)" value="0.050%" />
              ) : null}
              <InfoRow label="Network fee (est.)" value="≈ $0.002" />
              <InfoRow
                label={`Platform fee (${getPlatformFeePct()}%)`}
                value={formatUsd(feeUsd)}
              />
              <InfoRow label="Merchant wallet" value={shortAddress(request.merchantWallet, 8)} />
              <InfoRow
                label="FX rate"
                value={`1 USD = ${(fiatRates.rates[request.fiatCurrency] ?? 1).toFixed(4)} ${request.fiatCurrency} · ${timeAgo(fiatRates.fetchedAt)}`}
              />
            </>
          )}
          {needsSwap && !loadingQuote ? (
            <Pressable onPress={() => void fetchQuote()} style={{ paddingTop: 8 }}>
              <Text style={{ color: palette.primary, fontWeight: '700' }}>↻ Refresh quote</Text>
            </Pressable>
          ) : null}
        </Card>

        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          {isDemo
            ? 'Demo mode: this payment is simulated and clearly labeled DEMO. No real funds move.'
            : 'Live mode: your wallet will ask you to authorize. Success shows only after on-chain verification of the USDC settlement.'}
        </Text>

        <Button
          title={
            tokenAmount !== null
              ? `Pay ${formatTokenAmount(tokenAmount, tokenSymbol)}`
              : 'Pay'
          }
          disabled={!canConfirm}
          onPress={() =>
            navigation.navigate('PaymentConfirmation', {
              request,
              tokenSymbol,
              tokenAmount,
              amountUsd,
              feeUsd,
              quote: needsSwap ? quote : null,
              slippageBps: DEFAULT_SLIPPAGE_BPS,
            })
          }
        />
      </ScrollView>
    </View>
  );
}
