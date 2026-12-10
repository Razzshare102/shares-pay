import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';
import { Button, Card, EmptyState, InfoRow, ScreenHeader } from '../../components/ui';
import { tokenBySymbol } from '../../data/tokens';
import { useApp } from '../../store/AppStore';
import { SPACING } from '../../theme';
import { formatUsd } from '../../utils/format';
import { SectionTitle, StatCard, useMerchantContext } from './shared';

const CHART_W = 320;
const CHART_H = 150;

export default function MerchantAnalyticsScreen({ navigation }: any) {
  const { palette } = useApp();
  const { profile, stats } = useMerchantContext();

  if (!profile) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.background }}>
        <ScreenHeader title="Merchant analytics" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
          <Card style={{ gap: 10 }}>
            <Text style={{ color: palette.textMuted }}>
              Register as a merchant to see payment analytics.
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

  const maxDay = Math.max(...stats.revenueByDay.map((d) => d.usd), 1);
  const barW = CHART_W / stats.revenueByDay.length;
  const maxTokenCount = Math.max(...stats.paymentsByToken.map((t) => t.count), 1);

  // Success-rate donut.
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const filled = (stats.successRatePct / 100) * circumference;

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <ScreenHeader
        title="Merchant analytics"
        subtitle={profile.businessName}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md, paddingBottom: SPACING.xl }}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm }}>
          <StatCard label="MONTHLY REVENUE" value={formatUsd(stats.monthlyRevenueUsd)} />
          <StatCard label="TOTAL PAYMENTS" value={String(stats.totalPayments)} />
        </View>

        {stats.totalPayments === 0 ? (
          <>
            <EmptyState
              title="No payments yet"
              message="No payments yet — create your first payment request and analytics will build from your real settled payments."
            />
            <Button
              title="Create your first payment request"
              onPress={() => navigation.navigate('MerchantCreatePayment')}
            />
          </>
        ) : (
          <>
            <SectionTitle title="Revenue by day (USDC, last 7 days)" />
            <Card style={{ alignItems: 'center' }}>
              <Svg width={CHART_W} height={CHART_H + 24}>
                {stats.revenueByDay.map((day, i) => {
                  const h = Math.max(3, (day.usd / maxDay) * (CHART_H - 24));
                  return (
                    <React.Fragment key={`${day.label}-${i}`}>
                      <Rect
                        x={i * barW + 8}
                        y={CHART_H - h}
                        width={barW - 16}
                        height={h}
                        rx={6}
                        fill={i === stats.revenueByDay.length - 1 ? palette.purple : palette.primary}
                      />
                      <SvgText
                        x={i * barW + barW / 2}
                        y={CHART_H - h - 6}
                        fontSize={10}
                        fill={palette.textMuted}
                        textAnchor="middle"
                      >
                        {day.usd > 0 ? `$${Math.round(day.usd)}` : ''}
                      </SvgText>
                      <SvgText
                        x={i * barW + barW / 2}
                        y={CHART_H + 16}
                        fontSize={11}
                        fill={palette.textMuted}
                        textAnchor="middle"
                      >
                        {day.label}
                      </SvgText>
                    </React.Fragment>
                  );
                })}
              </Svg>
            </Card>

            <SectionTitle title="Payments by token" />
            <Card style={{ gap: 12 }}>
              {stats.paymentsByToken.length === 0 ? (
                <Text style={{ color: palette.textMuted }}>No confirmed payments yet.</Text>
              ) : (
                stats.paymentsByToken.map((row) => {
                  let color = palette.primary;
                  try {
                    color = tokenBySymbol(row.symbol).color;
                  } catch {
                    // Unknown symbol keeps the primary color.
                  }
                  return (
                    <View key={row.symbol} style={{ gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ color: palette.text, fontWeight: '700' }}>{row.symbol}</Text>
                        <Text style={{ color: palette.textMuted }}>
                          {row.count} payments · {formatUsd(row.usd)}
                        </Text>
                      </View>
                      <View
                        style={{
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: palette.surfaceAlt,
                          overflow: 'hidden',
                        }}
                      >
                        <View
                          style={{
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: color,
                            width: `${Math.max(4, (row.count / maxTokenCount) * 100)}%`,
                          }}
                        />
                      </View>
                    </View>
                  );
                })
              )}
            </Card>

            <SectionTitle title="Success rate" />
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
              <Svg width={110} height={110}>
                <Circle cx={55} cy={55} r={radius} stroke={palette.surfaceAlt} strokeWidth={12} fill="none" />
                <Circle
                  cx={55}
                  cy={55}
                  r={radius}
                  stroke={palette.success}
                  strokeWidth={12}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${filled} ${circumference}`}
                  transform="rotate(-90 55 55)"
                />
                <SvgText x={55} y={60} fontSize={18} fontWeight="800" fill={palette.text} textAnchor="middle">
                  {`${stats.successRatePct}%`}
                </SvgText>
              </Svg>
              <View style={{ flex: 1 }}>
                <InfoRow label="Confirmed" value={String(stats.confirmed)} />
                <InfoRow label="Failed" value={String(stats.failed)} />
                <InfoRow label="Pending" value={String(stats.pending)} />
                <InfoRow label="Total USDC settled" value={formatUsd(stats.totalUsdcSettled)} bold />
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
}
