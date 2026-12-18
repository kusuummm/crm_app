import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { getCalls } from '@/src/api/calls';
import { getTelephonyConfig, initiateServerCall } from '@/src/api/extras';
import { CallLoggerModal } from '@/src/components/ActionModals';
import {
  Card,
  EmptyState,
  FilterChips,
  LoadingState,
  StatusBadge,
} from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { CallRecord } from '@/src/types/crm';
import { showAlert } from '@/src/utils/notify';
import { isManagerOrAbove } from '@/src/utils/permissions';
import { safeDialPhone } from '@/src/utils/sanitizeUrl';

const CALL_FILTERS = [
  { value: '', label: 'All Calls' },
  { value: 'connected', label: 'Connected' },
  { value: 'missed', label: 'Missed' },
  { value: 'busy', label: 'Busy' },
  { value: 'not-answered', label: 'No Answer' },
];

export default function CallsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const supervisor = isManagerOrAbove(user);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [telephony, setTelephony] = useState<{ mode?: string; virtualNumbers?: string[] } | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDialer, setShowDialer] = useState(false);
  const [target, setTarget] = useState<CallRecord | null>(null);

  const load = useCallback(
    async (force = false) => {
      if (!user) {
        setCalls([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      try {
        const [res, telRes] = await Promise.all([
          getCalls(
            {
              status: statusFilter || undefined,
              limit: 50,
              ...(supervisor ? {} : { myCalls: 'true' }),
            },
            force
          ),
          getTelephonyConfig().catch(() => null),
        ]);
        setCalls(res?.calls || []);
        if (telRes?.telephony) setTelephony(telRes.telephony);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, user, supervisor]
  );

  const handleCloudCall = async (item: CallRecord) => {
    if (!item.customerPhone) return;
    try {
      const res = await initiateServerCall({
        customerPhone: item.customerPhone,
        customerName: item.customerName,
        fromVirtualNumber: telephony?.virtualNumbers?.[0],
      });
      showAlert('Cloud Call Initiated', res?.message || `Bridging call to ${item.customerPhone}...`);
      load(true);
    } catch (err) {
      showAlert('Cloud Call Error', extractApiError(err));
    }
  };

  useEffect(() => {
    setLoading(true);
    load(false);
  }, [load]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <FilterChips options={CALL_FILTERS} selected={statusFilter} onSelect={setStatusFilter} />
      </View>

      {loading ? (
        <LoadingState message="Loading call history..." />
      ) : (
        <FlatList
          data={calls}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(true);
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="call-outline"
              title="No call logs found"
              subtitle="Use the dialer button below to place and log calls."
              actionTitle="Dial & Log Call"
              onAction={() => {
                setTarget(null);
                setShowDialer(true);
              }}
            />
          }
          renderItem={({ item }) => {
            const cid = typeof item.customerId === 'string' ? item.customerId : item.customerId?._id;
            return (
              <Card
                onPress={() => cid && router.push(`/customer/${cid}`)}
                style={{ marginBottom: 10 }}
              >
                <View style={styles.row}>
                  <View
                    style={[
                      styles.iconWrap,
                      { backgroundColor: item.status === 'missed' ? '#fff1f2' : '#ecfdf5' },
                    ]}
                  >
                    <Ionicons
                      name={item.callType === 'Incoming' ? 'arrow-down' : 'arrow-up'}
                      size={18}
                      color={item.status === 'missed' ? '#e11d48' : '#059669'}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontSize: 15, fontWeight: '700' }}>
                      {item.customerName}
                    </Text>
                    <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                      {item.customerPhone || 'No number'} • {item.date} {item.time} • {item.duration}
                    </Text>
                  </View>
                  <StatusBadge status={item.status} />
                </View>

                {item.remarks ? (
                  <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 8 }}>
                    {item.remarks}
                  </Text>
                ) : null}

                {item.customerPhone ? (
                  <View style={[styles.redial, { borderTopColor: theme.border, justifyContent: 'space-around' }]}>
                    <Pressable
                      onPress={() => {
                        safeDialPhone(item.customerPhone);
                        setTarget(item);
                        setShowDialer(true);
                      }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                    >
                      <Ionicons name="call" size={15} color="#059669" />
                      <Text style={{ color: '#059669', fontWeight: '700', fontSize: 12 }}>
                        Dial & Log
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleCloudCall(item)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                    >
                      <Ionicons name="cloud-outline" size={15} color={theme.primary} />
                      <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 12 }}>
                        Cloud Call ({telephony?.mode || 'bridge'})
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </Card>
            );
          }}
        />
      )}

      <Pressable
        onPress={() => {
          setTarget(null);
          setShowDialer(true);
        }}
        style={[styles.fab, { backgroundColor: '#059669' }]}
      >
        <Ionicons name="call" size={24} color="#ffffff" />
      </Pressable>

      <CallLoggerModal
        visible={showDialer}
        onClose={() => setShowDialer(false)}
        onLogged={() => load(true)}
        customerId={
          target
            ? typeof target.customerId === 'string'
              ? target.customerId
              : target.customerId?._id
            : undefined
        }
        customerName={target?.customerName}
        customerPhone={target?.customerPhone}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  list: { paddingHorizontal: 16, paddingBottom: 90 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  redial: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
});
