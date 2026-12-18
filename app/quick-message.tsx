import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WhatsAppModal } from '@/src/components/ActionModals';
import { Card, EmptyState, FilterChips, PrimaryButton, SearchBar } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { getStoredItem, setStoredItem } from '@/src/utils/storage';

interface QuickTemplate {
  id: string;
  title: string;
  body: string;
  isHidden: boolean;
}

const STORAGE_KEY_PREFIX = 'smartcrm_quick_messages';
const DEFAULT_TEMPLATES: QuickTemplate[] = [
  {
    id: 'qm_1',
    title: 'After Call Follow-Up Greeting',
    body: 'Hello! Thank you for speaking with us today. Please let us know if you need any further information or would like to schedule a demo.',
    isHidden: false,
  },
  {
    id: 'qm_2',
    title: 'Missed Call Callback',
    body: 'Hi! We tried reaching you from Smart CRM. When would be a good time to connect for a quick 5-minute call?',
    isHidden: false,
  },
];

export default function QuickMessageScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const uid = user?._id || user?.id;
  const storageKey = uid ? `${STORAGE_KEY_PREFIX}_${uid}` : STORAGE_KEY_PREFIX;
  const [templates, setTemplates] = useState<QuickTemplate[]>(DEFAULT_TEMPLATES);
  const [tab, setTab] = useState<'active' | 'hidden'>('active');
  const [search, setSearch] = useState('');

  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState<QuickTemplate | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const [sendTarget, setSendTarget] = useState<QuickTemplate | null>(null);

  useEffect(() => {
    setTemplates(DEFAULT_TEMPLATES);
    if (!user) return;
    getStoredItem(storageKey).then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) setTemplates(parsed);
        } catch {
          // Keep defaults
        }
      }
    });
  }, [user, storageKey]);

  const persist = (next: QuickTemplate[]) => {
    setTemplates(next);
    if (user) {
      setStoredItem(storageKey, JSON.stringify(next));
    }
  };

  const openEditor = (tpl?: QuickTemplate) => {
    if (tpl) {
      setEditing(tpl);
      setTitle(tpl.title);
      setBody(tpl.body);
    } else {
      setEditing(null);
      setTitle('');
      setBody('');
    }
    setShowEditor(true);
  };

  const handleSave = () => {
    if (!title.trim() || !body.trim()) {
      showAlert('Required', 'Title and message text are required.');
      return;
    }
    if (editing) {
      persist(
        templates.map((t) =>
          t.id === editing.id ? { ...t, title: title.trim(), body: body.trim() } : t
        )
      );
    } else {
      persist([
        { id: `qm_${Date.now()}`, title: title.trim(), body: body.trim(), isHidden: false },
        ...templates,
      ]);
    }
    setShowEditor(false);
  };

  const filtered = templates.filter((t) => {
    const matchTab = tab === 'hidden' ? t.isHidden : !t.isHidden;
    const matchSearch =
      !search.trim() ||
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.body.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search quick messages..." />
        <FilterChips
          options={[
            { value: 'active', label: `Active (${templates.filter((t) => !t.isHidden).length})` },
            { value: 'hidden', label: `Hidden (${templates.filter((t) => t.isHidden).length})` },
          ]}
          selected={tab}
          onSelect={(v) => setTab(v as any)}
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="flash-outline"
            title="No quick templates"
            subtitle="Create reusable templates for instant WhatsApp replies."
            actionTitle="New Template"
            onAction={() => openEditor()}
          />
        }
        renderItem={({ item }) => (
          <Card style={{ marginBottom: 10, gap: 8 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, lineHeight: 19 }}>{item.body}</Text>
            <View style={[styles.actions, { borderTopColor: theme.border }]}>
              <Pressable onPress={() => setSendTarget(item)} style={styles.actBtn}>
                <Ionicons name="logo-whatsapp" size={16} color="#16a34a" />
                <Text style={{ color: '#16a34a', fontWeight: '700', fontSize: 12 }}>Send</Text>
              </Pressable>
              <Pressable onPress={() => openEditor(item)} style={styles.actBtn}>
                <Ionicons name="create-outline" size={16} color={theme.primary} />
                <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 12 }}>Edit</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  persist(
                    templates.map((t) => (t.id === item.id ? { ...t, isHidden: !t.isHidden } : t))
                  )
                }
                style={styles.actBtn}
              >
                <Ionicons
                  name={item.isHidden ? 'eye-outline' : 'eye-off-outline'}
                  size={16}
                  color={theme.textMuted}
                />
                <Text style={{ color: theme.textMuted, fontWeight: '700', fontSize: 12 }}>
                  {item.isHidden ? 'Unhide' : 'Hide'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  showConfirm(
                    'Delete Template',
                    'Remove this template?',
                    () => persist(templates.filter((t) => t.id !== item.id)),
                    'Delete'
                  )
                }
                style={styles.actBtn}
              >
                <Ionicons name="trash-outline" size={16} color={theme.danger} />
              </Pressable>
            </View>
          </Card>
        )}
      />

      <Pressable onPress={() => openEditor()} style={[styles.fab, { backgroundColor: theme.primary }]}>
        <Ionicons name="add" size={26} color="#ffffff" />
      </Pressable>

      <Modal visible={showEditor} transparent animationType="slide" onRequestClose={() => setShowEditor(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
              {editing ? 'Edit Quick Message' : 'New Quick Message'}
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Template Title *"
              placeholderTextColor={theme.textSubtle}
              style={[styles.input, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Message Body *"
              placeholderTextColor={theme.textSubtle}
              multiline
              style={[styles.area, { color: theme.text, backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={() => setShowEditor(false)} style={{ flex: 1 }} />
              <PrimaryButton title="Save" onPress={handleSave} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <WhatsAppModal
        visible={!!sendTarget}
        onClose={() => setSendTarget(null)}
        customerName={sendTarget?.title}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, gap: 8 },
  list: { padding: 16, paddingBottom: 90 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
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
  area: { height: 110, borderRadius: 12, borderWidth: 1, padding: 12, textAlignVertical: 'top', fontSize: 14 },
});
