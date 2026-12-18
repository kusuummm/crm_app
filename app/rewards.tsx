import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { extractApiError } from '@/src/api/client';
import {
  claimReferral,
  getCoupons,
  getLoyaltyAccount,
  getRedemptionHistory,
  getReferralCode,
  redeemLoyaltyPoints,
  validateCoupon,
} from '@/src/api/extras';
import { Card, FilterChips, LoadingState, PrimaryButton, SectionHeader, StatCard, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { showAlert } from '@/src/utils/notify';

export default function RewardsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const [tab, setTab] = useState<'coupons' | 'referral' | 'loyalty'>('coupons');
  const [coupons, setCoupons] = useState<any[]>([]);
  const [referral, setReferral] = useState<any>(null);
  const [loyalty, setLoyalty] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [couponCode, setCouponCode] = useState('');
  const [orderAmount, setOrderAmount] = useState('1000');
  const [claimCode, setClaimCode] = useState('');
  const [redeemPts, setRedeemPts] = useState('100');

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [cRes, rRes, lRes, hRes] = await Promise.all([
        getCoupons().catch(() => ({ coupons: [] })),
        getReferralCode().catch(() => null),
        getLoyaltyAccount().catch(() => null),
        getRedemptionHistory().catch(() => ({ redemptions: [] })),
      ]);
      setCoupons(cRes?.coupons || []);
      setReferral(rRes);
      setLoyalty(lRes?.loyalty || lRes);
      setHistory(hRes?.redemptions || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleValidateCoupon = async (codeOverride?: string) => {
    const code = (codeOverride || couponCode).trim();
    if (!code) {
      showAlert('Required', 'Enter a coupon code.');
      return;
    }
    try {
      const res = await validateCoupon({ code, amount: Number(orderAmount) || 1000 });
      showAlert(
        'Coupon Valid!',
        `Discount: ₹${res.discount}\nFinal Amount: ₹${res.finalAmount}`
      );
    } catch (err) {
      showAlert('Invalid Coupon', extractApiError(err));
    }
  };

  const handleClaimReferral = async () => {
    if (!claimCode.trim()) return;
    try {
      const res = await claimReferral({ referralCode: claimCode.trim() });
      showAlert('Referral Claimed', res?.message || 'Bonus applied!');
      setClaimCode('');
      load();
    } catch (err) {
      showAlert('Claim Failed', extractApiError(err));
    }
  };

  const handleRedeemPoints = async () => {
    const pts = Number(redeemPts);
    if (!pts || pts <= 0) return;
    try {
      const res = await redeemLoyaltyPoints({ points: pts });
      showAlert('Redeemed', res?.message || `${pts} points redeemed!`);
      load();
    } catch (err) {
      showAlert('Redemption Failed', extractApiError(err));
    }
  };

  if (loading) return <LoadingState message="Loading rewards & referrals..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
      }
    >
      <FilterChips
        options={[
          { value: 'coupons', label: `Coupons (${coupons.length})` },
          { value: 'referral', label: 'Referrals' },
          { value: 'loyalty', label: `Loyalty (${loyalty?.points ?? 0} pts)` },
        ]}
        selected={tab}
        onSelect={(v) => setTab(v as any)}
      />

      {tab === 'coupons' ? (
        <View style={{ marginTop: 12, gap: 10 }}>
          <Card style={{ gap: 8 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>Validate Promo Code</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={couponCode}
                onChangeText={setCouponCode}
                placeholder="COUPON CODE"
                placeholderTextColor={theme.textSubtle}
                autoCapitalize="characters"
                style={[styles.input, { flex: 1, color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
              <TextInput
                value={orderAmount}
                onChangeText={setOrderAmount}
                placeholder="Amt"
                keyboardType="number-pad"
                style={[styles.input, { width: 84, color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              />
            </View>
            <PrimaryButton title="Validate Coupon" onPress={() => handleValidateCoupon()} />
          </Card>

          <SectionHeader title="Available Coupons" />
          {coupons.map((c, idx) => (
            <Card key={c._id || idx} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 15 }}>{c.code}</Text>
                <StatusBadge
                  status="active"
                  label={c.discountType === 'percentage' ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                />
              </View>
              {c.description ? <Text style={{ color: theme.textMuted, fontSize: 12 }}>{c.description}</Text> : null}
              <PrimaryButton
                title="Test Code"
                variant="secondary"
                onPress={() => handleValidateCoupon(c.code)}
                style={{ height: 36 }}
              />
            </Card>
          ))}
        </View>
      ) : null}

      {tab === 'referral' ? (
        <View style={{ marginTop: 12, gap: 12 }}>
          <View style={[styles.banner, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
            <Text style={{ color: theme.textSubtle, fontSize: 12, fontWeight: '700' }}>YOUR REFERRAL CODE</Text>
            <Text style={{ color: theme.primary, fontSize: 26, fontWeight: '800', marginTop: 4, letterSpacing: 1 }}>
              {referral?.referralCode || 'N/A'}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 4 }}>
              Referrals: {referral?.totalReferrals ?? 0} • Successful: {referral?.successfulReferrals ?? 0}
            </Text>
          </View>

          <Card style={{ gap: 10 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>Claim a Partner Referral Code</Text>
            <TextInput
              value={claimCode}
              onChangeText={setClaimCode}
              placeholder="Enter referral code (e.g. REF-...)"
              placeholderTextColor={theme.textSubtle}
              autoCapitalize="characters"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <PrimaryButton title="Claim Referral" icon="gift-outline" onPress={handleClaimReferral} />
          </Card>
        </View>
      ) : null}

      {tab === 'loyalty' ? (
        <View style={{ marginTop: 12, gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StatCard label="Loyalty Points" value={loyalty?.points ?? 0} icon="star" accent="#d97706" />
            <StatCard label="Tier" value={loyalty?.tier || 'Bronze'} icon="ribbon" accent="#7c3aed" />
          </View>

          <Card style={{ gap: 10 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>Redeem Loyalty Points</Text>
            <TextInput
              value={redeemPts}
              onChangeText={setRedeemPts}
              placeholder="Points to redeem"
              keyboardType="number-pad"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <PrimaryButton title="Redeem Points" icon="sparkles" onPress={handleRedeemPoints} />
          </Card>

          <SectionHeader title={`Redemption History (${history.length})`} />
          {history.map((h, i) => (
            <Card key={h._id || i} style={{ gap: 4 }}>
              <Text style={{ color: theme.text, fontWeight: '700' }}>{h.description || h.type || 'Redemption'}</Text>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {h.createdAt ? new Date(h.createdAt).toLocaleString() : ''}
              </Text>
            </Card>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 36 },
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  banner: { borderRadius: 18, padding: 20 },
});
