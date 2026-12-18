import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import { createNote, deleteNote, getNotes } from '@/src/api/communications';
import { Card, EmptyState, LoadingState, PrimaryButton } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { NoteItem } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isManagerOrAbove } from '@/src/utils/permissions';

export default function NotesScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const supervisor = isManagerOrAbove(user);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [noteFull, setNoteFull] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await getNotes(
        { limit: 50, ...(supervisor ? {} : { myOnly: 'true' }) },
        true
      );
      setNotes(res?.notes || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, supervisor]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!customerName.trim() || !customerPhone.trim() || !noteFull.trim()) {
      showAlert('Required', 'Lead name, phone, and note text are required.');
      return;
    }
    setSaving(true);
    try {
      await createNote({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        noteShort: noteFull.trim().slice(0, 48),
        noteFull: noteFull.trim(),
      });
      setCustomerName('');
      setCustomerPhone('');
      setNoteFull('');
      setShowModal(false);
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    showConfirm(
      'Delete Note',
      'Remove this note permanently?',
      async () => {
        await deleteNote(id);
        load();
      },
      'Delete'
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      {loading ? (
        <LoadingState message="Loading notes..." />
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="create-outline"
              title="No notes yet"
              subtitle="Capture quick call summaries and client memos."
              actionTitle="New Note"
              onAction={() => setShowModal(true)}
            />
          }
          renderItem={({ item }) => (
            <Card style={{ marginBottom: 10, gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                  {item.customerName}
                </Text>
                <Pressable onPress={() => handleDelete(item._id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={18} color={theme.danger} />
                </Pressable>
              </View>
              <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                {item.customerPhone} • {item.dateOfCreation || ''}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 13, lineHeight: 19 }}>
                {item.noteFull}
              </Text>
            </Card>
          )}
        />
      )}

      <Pressable
        onPress={() => setShowModal(true)}
        style={[styles.fab, { backgroundColor: theme.primary }]}
      >
        <Ionicons name="add" size={26} color="#ffffff" />
      </Pressable>

      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800', marginBottom: 12 }}>
              New Note
            </Text>
            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Lead Name *"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={customerPhone}
              onChangeText={setCustomerPhone}
              placeholder="Lead Phone *"
              placeholderTextColor={theme.textSubtle}
              keyboardType="phone-pad"
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={noteFull}
              onChangeText={setNoteFull}
              placeholder="Write your note *"
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setShowModal(false)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Save Note"
                loading={saving}
                onPress={handleCreate}
                style={{ flex: 1 }}
              />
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
  input: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  area: { height: 100, borderRadius: 12, borderWidth: 1, padding: 12, textAlignVertical: 'top', fontSize: 14 },
});
