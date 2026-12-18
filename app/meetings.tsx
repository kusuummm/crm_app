import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { getCustomers } from '@/src/api/customers';
import {
  createEvent,
  createMeeting,
  deleteMeeting,
  getMeetings,
  getUpcomingEvents,
  triggerEventReminder,
} from '@/src/api/workspace';
import { Card, EmptyState, FilterChips, LoadingState, PrimaryButton, StatusBadge } from '@/src/components/UI';
import { EVENT_TYPES } from '@/src/constants/crm';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Customer, EventItem, Meeting } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { safeOpenExternalUrl } from '@/src/utils/sanitizeUrl';

export default function MeetingsEventsScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const [tab, setTab] = useState<'meetings' | 'events'>('meetings');
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedCustId, setSelectedCustId] = useState('');
  const [title, setTitle] = useState('Client Consultation & Demo');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('15:00');
  const [meetingLink, setMeetingLink] = useState('');
  const [eventType, setEventType] = useState('birthday');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [mRes, eRes, cRes] = await Promise.all([
        getMeetings({ limit: 40 }, true).catch(() => ({ meetings: [] })),
        getUpcomingEvents(30).catch(() => ({ events: [] })),
        getCustomers({ limit: 30 }, true).catch(() => ({ customers: [] })),
      ]);
      setMeetings(mRes?.meetings || []);
      setEvents(eRes?.events || []);
      const custs = cRes?.customers || [];
      setCustomers(custs);
      if (custs.length > 0 && !selectedCustId) {
        setSelectedCustId(custs[0]._id);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, selectedCustId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!selectedCustId) {
      showAlert('Lead Required', 'Select a lead first.');
      return;
    }
    const cust = customers.find((c) => c._id === selectedCustId);
    setSaving(true);
    try {
      if (tab === 'meetings') {
        await createMeeting({
          customerId: selectedCustId,
          title: title.trim() || 'Client Consultation',
          date: date.trim(),
          time: time.trim(),
          meetingLink: meetingLink.trim() || undefined,
          agenda: description.trim() || undefined,
        });
      } else {
        await createEvent({
          customerId: selectedCustId,
          customerName: cust?.name || 'Lead',
          type: eventType,
          date: date.trim(),
          description: description.trim(),
        });
      }
      setShowCreate(false);
      setDescription('');
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMeeting = (id: string) => {
    showConfirm(
      'Cancel Meeting',
      'Remove this scheduled meeting?',
      async () => {
        await deleteMeeting(id);
        load();
      },
      'Remove'
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 }}>
        <FilterChips
          options={[
            { value: 'meetings', label: `Meetings (${meetings.length})` },
            { value: 'events', label: `Upcoming Events (${events.length})` },
          ]}
          selected={tab}
          onSelect={(v) => setTab(v as 'meetings' | 'events')}
        />
      </View>

      {loading ? (
        <LoadingState message="Loading calendar..." />
      ) : tab === 'meetings' ? (
        <FlatList
          data={meetings}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="videocam-outline"
              title="No scheduled meetings"
              subtitle="Schedule a consultation or demo meeting."
              actionTitle="Schedule Meeting"
              onAction={() => setShowCreate(true)}
            />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15, flex: 1 }}>
                  {item.title}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {item.customerName} • {item.date} at {item.time} ({item.duration || '30 mins'})
              </Text>
              {item.agenda ? (
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{item.agenda}</Text>
              ) : null}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                {item.meetingLink ? (
                  <Pressable
                    onPress={async () => {
                      const ok = await safeOpenExternalUrl(item.meetingLink);
                      if (!ok) showAlert('Invalid Link', 'This meeting link cannot be opened safely.');
                    }}
                    style={[styles.linkBtn, { backgroundColor: theme.primaryLight }]}
                  >
                    <Ionicons name="videocam" size={14} color={theme.primary} />
                    <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 12 }}>
                      Join Meeting
                    </Text>
                  </Pressable>
                ) : <View />}
                <Pressable onPress={() => handleDeleteMeeting(item._id)}>
                  <Ionicons name="trash-outline" size={18} color={theme.danger} />
                </Pressable>
              </View>
            </Card>
          )}
        />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title="No upcoming events"
              subtitle="Lead birthdays, anniversaries, EMIs, and renewals appear here."
              actionTitle="Add Event"
              onAction={() => setShowCreate(true)}
            />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                  {item.customerName}
                </Text>
                <StatusBadge status={item.type} />
              </View>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {item.date} • {item.reminder || 'Reminder active'}
              </Text>
              {item.description ? (
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{item.description}</Text>
              ) : null}
              <Pressable
                onPress={async () => {
                  try {
                    await triggerEventReminder(item._id, 'whatsapp');
                    showAlert('Reminder Sent', 'WhatsApp reminder triggered for this event.');
                  } catch (err) {
                    showAlert('Error', extractApiError(err));
                  }
                }}
                style={[styles.linkBtn, { backgroundColor: '#ecfdf5', alignSelf: 'flex-start' }]}
              >
                <Ionicons name="notifications-outline" size={14} color="#047857" />
                <Text style={{ color: '#047857', fontWeight: '700', fontSize: 12 }}>Send Reminder</Text>
              </Pressable>
            </Card>
          )}
        />
      )}

      <Pressable onPress={() => setShowCreate(true)} style={[styles.fab, { backgroundColor: theme.primary }]}>
        <Ionicons name="add" size={26} color="#ffffff" />
      </Pressable>

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
              {tab === 'meetings' ? 'Schedule Meeting' : 'Add Calendar Event'}
            </Text>

            <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700' }}>Select Lead *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {customers.map((c) => {
                const active = selectedCustId === c._id;
                return (
                  <Pressable
                    key={c._id}
                    onPress={() => setSelectedCustId(c._id)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceAlt,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#fff' : theme.textMuted, fontSize: 12, fontWeight: '600' }}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {tab === 'meetings' ? (
              <>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Meeting Title *"
                  placeholderTextColor={theme.textSubtle}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TextInput
                    value={date}
                    onChangeText={setDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.textSubtle}
                    style={[styles.input, { flex: 1, color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                  />
                  <TextInput
                    value={time}
                    onChangeText={setTime}
                    placeholder="HH:mm"
                    placeholderTextColor={theme.textSubtle}
                    style={[styles.input, { flex: 1, color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                  />
                </View>
                <TextInput
                  value={meetingLink}
                  onChangeText={setMeetingLink}
                  placeholder="Google Meet / Zoom Link (optional)"
                  placeholderTextColor={theme.textSubtle}
                  autoCapitalize="none"
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                />
              </>
            ) : (
              <>
                <FilterChips
                  options={EVENT_TYPES.map((t) => ({ value: t, label: t.toUpperCase() }))}
                  selected={eventType}
                  onSelect={setEventType}
                />
                <TextInput
                  value={date}
                  onChangeText={setDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={theme.textSubtle}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
                />
              </>
            )}

            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder={tab === 'meetings' ? 'Agenda / notes' : 'Event description'}
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowCreate(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Save" loading={saving} onPress={handleCreate} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: 16, paddingBottom: 90 },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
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
  backdrop: { flex: 1, backgroundColor: 'rgba(8,13,30,0.58)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 34,
    gap: 10,
  },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
});
