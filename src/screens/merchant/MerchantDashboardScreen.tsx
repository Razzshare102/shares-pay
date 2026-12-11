import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, EmptyState, InfoRow, ScreenHeader } from '../../components/ui';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { useApp } from '../../store/AppStore';
import { SPACING } from '../../theme';
import { formatFiat, formatUsd, shortAddress, timeAgo } from '../../utils/format';
import { MerchantAvatar, SectionTitle, StatCard, useMerchantContext } from './shared';

export default function MerchantDashboardScreen({ navigation }: any) {
  const { palette, paidRefs } = useApp();
  const { profile, dataset, stats } = useMerchantContext();
  const { isDesktop } = useIsDesktop();

  if (!profile) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Merchant" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
          <Card style={{ gap: 10, paddingVertical: 28, alignItems: 'center' }}>
            <Text style={{ color: palette.text, fontWeight: '900', fontSize: 20, textAlign: 'center' }}>
              Accept any token. Settle in USDC.
            </Text>
            <Text style={{ color: palette.textMuted, textAlign: 'center' }}>
              Register your business, create payment QR codes, and track
              settlement revenue.
            </Text>
            <Button
              title="Become a merchant"
              onPress={() => navigation.navigate('MerchantRegistration')}
            />
          </Card>
        </ScrollView>
      </View>
    );
  }

  const recent = dataset.transactions.slice(0, 6);
  const openRequests = dataset.requests
    .filter((r) => r.expiresAt > Date.now() && !paidRefs.includes(r.reference))
    .slice(0, 4);

  // Blocks shared by the mobile (single column) and desktop (two-column)
  // layouts — same content, different arrangement.
  const profileCard = (
    <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <MerchantAvatar profile={profile} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.text, fontWeight: '900', fontSize: 20 }}>
          {profile.businessName}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          Settlement wallet {shortAddress(profile.settlementWallet, 6)}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          Prices in {profile.defaultCurrency} · settles in USDC
        </Text>
      </View>
    </Card>
  );

  const statsBlock = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm }}>
      <StatCard label="TOTAL PAYMENTS" value={String(stats.totalPayments)} />
      <StatCard label="TODAY'S REVENUE" value={formatUsd(stats.todayRevenueUsd)} hint="USDC settled" />
      <StatCard label="MONTHLY REVENUE" value={formatUsd(stats.monthlyRevenueUsd)} hint="Last 30 days" />
      <StatCard label="TOTAL USDC SETTLED" value={formatUsd(stats.totalUsdcSettled)} />
      <StatCard label="PENDING" value={String(stats.pending)} hint="Open / processing" />
      <StatCard label="FAILED" value={String(stats.failed)} hint={`${stats.successRatePct}% success`} />
    </View>
  );

  const actionsBlock = (
    <>
      <Button
        title="Create payment request"
        onPress={() => navigation.navigate('MerchantCreatePayment')}
      />
      <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
        <Button
          title="Analytics"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => navigation.navigate('MerchantAnalytics')}
        />
        <Button
          title="Settings"
          variant="secondary"
          style={{ flex: 1 }}
          onPress={() => navigation.navigate('MerchantSettings')}
        />
      </View>
    </>
  );

  const requestsBlock = (
    <>
      {openRequests.length > 0 ? (
        <>
          <SectionTitle title="Open payment requests" />
          <Card style={{ gap: 4 }}>
            {openRequests.map((req) => (
              <Pressable
                key={req.reference}
                onPress={() => navigation.navigate('MerchantQR', { request: req })}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: palette.border,
                }}
              >
                <View>
                  <Text style={{ color: palette.text, fontWeight: '700' }}>
                    {formatFiat(req.fiatAmount, req.fiatCurrency)}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                    {req.description || 'Payment request'} · {timeAgo(req.createdAt)}
                  </Text>
                </View>
                <Text style={{ color: palette.primary, fontWeight: '700' }}>Show QR ›</Text>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle title="Recent payments" />
      {recent.length === 0 ? (
        <>
          <EmptyState
            title="No payments yet"
            message="No payments yet — create your first payment request and share its QR code with a customer."
          />
          <Button
            title="Create your first payment request"
            onPress={() => navigation.navigate('MerchantCreatePayment')}
          />
        </>
      ) : (
        <Card>
          {recent.map((tx) => (
            <View key={tx.id} style={{ paddingVertical: 6 }}>
              <InfoRow
                label={`${tx.description ?? 'Payment'} · ${timeAgo(tx.createdAt)}`}
                value={`${tx.usdcSettled !== null ? formatUsd(tx.usdcSettled) : '—'} · ${tx.status}`}
              />
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                Paid with {tx.tokenSymbol}
                {tx.signature ? ` · ${shortAddress(tx.signature, 8)}` : ''}
              </Text>
            </View>
          ))}
        </Card>
      )}
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Merchant dashboard"
        subtitle={`${profile.category} · ${profile.country}`}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{
          padding: isDesktop ? SPACING.lg : SPACING.md,
          gap: SPACING.md,
          paddingBottom: SPACING.xl,
        }}
      >
        {profileCard}
        {isDesktop ? (
          <View style={{ flexDirection: 'row', gap: SPACING.lg, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: SPACING.md }}>
              {statsBlock}
              {actionsBlock}
            </View>
            <View style={{ flex: 1, gap: SPACING.md }}>{requestsBlock}</View>
          </View>
        ) : (
          <>
            {statsBlock}
            {actionsBlock}
            {requestsBlock}
          </>
        )}
      </ScrollView>
    </View>
  );
}
