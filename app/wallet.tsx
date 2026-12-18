import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import {
  calculateCheckoutPricing,
  createWalletOrder,
  getPricingCatalog,
  getWallet,
  getWalletOrders,
  payWithWallet,
} from '@/src/api/operations';
import { AccessRestricted, Card, FilterChips, LoadingState, PrimaryButton, SectionHeader, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { WalletTransaction } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isAdminOrOwner } from '@/src/utils/permissions';

export default function WalletPlansScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const allowed = isAdminOrOwner(user);
  const [tab, setTab] = useState<'wallet' | 'plans' | 'orders'>('wallet');
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user || !allowed) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [wRes, pRes, oRes] = await Promise.all([
        getWallet().catch(() => null),
        getPricingCatalog().catch(() => null),
        getWalletOrders().catch(() => null),
      ]);
      if (wRes) {
        setBalance(Number(wRes.balance ?? wRes.wallet?.balance ?? 0));
        setTransactions(wRes.wallet?.transactions || []);
      }
      if (pRes) setProducts(pRes.products || []);
      if (oRes) setOrders(oRes.orders || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, allowed]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePurchaseProduct = async (product: any) => {
    try {
      const pricingRes = await calculateCheckoutPricing({
        items: [{ productId: product.id || product.productId, quantity: 1 }],
      });
      const total = pricingRes?.pricing?.total ?? product.price ?? 0;
      showConfirm(
        'Confirm Order',
        `${product.name}\nTotal (incl. GST): ₹${Number(total).toLocaleString()}\n\nCreate order and pay with Wallet?`,
        async () => {
          try {
            const orderRes = await createWalletOrder({
              items: [{ productId: product.id || product.productId, quantity: 1 }],
            });
            if (orderRes?.orderId) {
              await payWithWallet({ orderId: orderRes.orderId });
              showAlert('Success', `Order ${orderRes.orderId} paid from wallet.`);
              load();
            }
          } catch (err) {
            showAlert('Checkout Notice', extractApiError(err));
            load();
          }
        },
        'Proceed'
      );
    } catch (err) {
      showAlert('Pricing Error', extractApiError(err));
    }
  };

  if (!allowed) {
    return (
      <AccessRestricted
        subtitle="Wallet, billing, and subscription plans are restricted to Admins and Owners."
        onBack={() => router.replace('/(tabs)')}
      />
    );
  }

  if (loading) return <LoadingState message="Loading wallet & plans..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
      }
    >
      <View style={[styles.balanceBanner, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border }]}>
        <Text style={{ color: theme.textSubtle, fontSize: 12, fontWeight: '700' }}>AVAILABLE WALLET BALANCE</Text>
        <Text style={{ color: theme.text, fontSize: 32, fontWeight: '800', marginTop: 4 }}>
          ₹{balance.toFixed(2)}
        </Text>
        <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 4 }}>
          {transactions.length} transactions • {orders.length} orders
        </Text>
      </View>

      <View style={{ marginVertical: 12 }}>
        <FilterChips
          options={[
            { value: 'wallet', label: `Transactions (${transactions.length})` },
            { value: 'plans', label: `Plans & Add-ons (${products.length})` },
            { value: 'orders', label: `Orders (${orders.length})` },
          ]}
          selected={tab}
          onSelect={(v) => setTab(v as any)}
        />
      </View>

      {tab === 'wallet' ? (
        transactions.length === 0 ? (
          <Card><Text style={{ color: theme.textSubtle }}>No wallet transactions yet.</Text></Card>
        ) : (
          <View style={{ gap: 8 }}>
            {transactions.map((tx, idx) => (
              <Card key={tx._id || idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>
                    {tx.description || tx.type}
                  </Text>
                  <Text style={{ color: theme.textSubtle, fontSize: 11 }}>
                    {tx.createdAt || tx.date ? new Date(tx.createdAt || tx.date!).toLocaleString() : ''}
                  </Text>
                </View>
                <Text
                  style={{
                    color: tx.type === 'credit' ? '#059669' : '#e11d48',
                    fontWeight: '800',
                    fontSize: 15,
                  }}
                >
                  {tx.type === 'credit' ? '+' : '-'}₹{Number(tx.amount || 0).toFixed(2)}
                </Text>
              </Card>
            ))}
          </View>
        )
      ) : null}

      {tab === 'plans' ? (
        <View style={{ gap: 10 }}>
          <SectionHeader title="Plans & Add-On Catalog" />
          {products.map((prod, idx) => (
            <Card key={prod.id || idx} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 15, flex: 1 }}>
                  {prod.name}
                </Text>
                <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 16 }}>
                  ₹{Number(prod.price || 0).toLocaleString()}
                </Text>
              </View>
              {prod.description ? (
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>{prod.description}</Text>
              ) : null}
              <PrimaryButton
                title="Purchase with Wallet"
                icon="card-outline"
                onPress={() => handlePurchaseProduct(prod)}
              />
            </Card>
          ))}
        </View>
      ) : null}

      {tab === 'orders' ? (
        orders.length === 0 ? (
          <Card><Text style={{ color: theme.textSubtle }}>No billing orders yet.</Text></Card>
        ) : (
          <View style={{ gap: 8 }}>
            {orders.map((ord, idx) => (
              <Card key={ord._id || ord.orderId || idx} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: theme.text, fontWeight: '700' }}>
                    {ord.orderId || ord._id}
                  </Text>
                  <StatusBadge status={ord.status || 'pending'} />
                </View>
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  Total: ₹{Number(ord.totalAmount || ord.amount || 0).toLocaleString()}
                </Text>
              </Card>
            ))}
          </View>
        )
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 36 },
  balanceBanner: {
    borderRadius: 18,
    padding: 20,
  },
});
