import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { extractApiError } from '@/src/api/client';
import {
  deleteApplicationDocument,
  getApplicationById,
  updateApplicationPayment,
  updateApplicationStatus,
  updateDocumentStatus,
  uploadApplicationDocument,
} from '@/src/api/workspace';
import { AccessRestricted, Card, LoadingState, PrimaryButton, SectionHeader, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { ApplicationItem } from '@/src/types/crm';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { isManagerOrAbove } from '@/src/utils/permissions';

export default function ApplicationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const supervisor = isManagerOrAbove(user);

  const [app, setApp] = useState<ApplicationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  const load = useCallback(async () => {
    if (!id || !user) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setAccessDenied(false);
    try {
      const res = await getApplicationById(id);
      setApp(res?.application || null);
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setAccessDenied(true);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUploadDoc = async () => {
    if (!app) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];

      const formData = new FormData();
      if (file.file) {
        formData.append('document', file.file as any);
      } else {
        formData.append('document', {
          uri: file.uri,
          name: file.name || 'document.pdf',
          type: file.mimeType || 'application/octet-stream',
        } as any);
      }
      formData.append('name', file.name || 'Uploaded Document');
      formData.append('type', 'other');

      setUploading(true);
      await uploadApplicationDocument(app._id, formData);
      showAlert('Uploaded', 'Document attached to application.');
      load();
    } catch (err) {
      showAlert('Upload Failed', extractApiError(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDocStatus = async (docId: string, status: string) => {
    if (!app) return;
    try {
      await updateDocumentStatus(app._id, docId, { status });
      load();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    }
  };

  const handleDeleteDoc = (docId: string) => {
    if (!app) return;
    showConfirm(
      'Delete Document',
      'Remove this document?',
      async () => {
        try {
          await deleteApplicationDocument(app._id, docId);
          load();
        } catch (err) {
          showAlert('Error', extractApiError(err));
        }
      },
      'Delete'
    );
  };

  if (loading) return <LoadingState message="Loading application..." />;
  if (accessDenied) {
    return (
      <AccessRestricted
        subtitle="You do not have permission to view this application."
        onBack={() => router.back()}
      />
    );
  }
  if (!app) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.text }}>Application not found</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
      }
    >
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13 }}>
            {app.applicationNumber}
          </Text>
          <StatusBadge status={app.status} />
        </View>
        <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>{app.customerName}</Text>
        <Text style={{ color: theme.textSubtle, fontSize: 13 }}>
          {app.customerMobile} • {app.applicationType.replace(/_/g, ' ')}
        </Text>
        <StatusBadge
          status={app.paymentStatus}
          label={`Payment: ${app.paymentStatus} (₹${app.paymentAmount || 0})`}
        />

        {supervisor ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            {['under_review', 'approved', 'resubmission_required', 'rejected'].map((st) => (
              <Pressable
                key={st}
                onPress={async () => {
                  try {
                    await updateApplicationStatus(app._id, { status: st });
                    load();
                  } catch (err) {
                    showAlert('Update Failed', extractApiError(err));
                  }
                }}
                style={[styles.btn, { backgroundColor: theme.primaryLight }]}
              >
                <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>
                  {st.replace(/_/g, ' ')}
                </Text>
              </Pressable>
            ))}
            <Pressable
              onPress={async () => {
                try {
                  await updateApplicationPayment(app._id, {
                    paymentStatus: app.paymentStatus === 'completed' ? 'pending' : 'completed',
                  });
                  load();
                } catch (err) {
                  showAlert('Payment Update Failed', extractApiError(err));
                }
              }}
              style={[styles.btn, { backgroundColor: '#ecfdf5' }]}
            >
              <Text style={{ color: '#047857', fontSize: 11, fontWeight: '700' }}>
                Toggle Payment
              </Text>
            </Pressable>
          </View>
        ) : null}
      </Card>

      <View style={{ marginTop: 16 }}>
        <SectionHeader title={`Documents (${app.documents?.length || 0})`} />
        <PrimaryButton
          title="Upload Document"
          icon="cloud-upload-outline"
          loading={uploading}
          onPress={handleUploadDoc}
          style={{ marginBottom: 10 }}
        />

        {(app.documents || []).length === 0 ? (
          <Card>
            <Text style={{ color: theme.textSubtle, textAlign: 'center' }}>
              No documents uploaded yet.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 8 }}>
            {(app.documents || []).map((doc) => (
              <Card key={doc._id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: theme.text, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                    {doc.name || doc.fileName}
                  </Text>
                  <StatusBadge status={doc.status} />
                </View>
                <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                  Type: {doc.type} {doc.remarks ? `• ${doc.remarks}` : ''}
                </Text>
                {supervisor ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable
                      onPress={() => handleDocStatus(doc._id, 'verified')}
                      style={[styles.btn, { backgroundColor: '#ecfdf5' }]}
                    >
                      <Text style={{ color: '#047857', fontSize: 11, fontWeight: '700' }}>Verify</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDocStatus(doc._id, 'rejected')}
                      style={[styles.btn, { backgroundColor: '#fff1f2' }]}
                    >
                      <Text style={{ color: '#be123c', fontSize: 11, fontWeight: '700' }}>Reject</Text>
                    </Pressable>
                    <Pressable onPress={() => handleDeleteDoc(doc._id)} style={{ marginLeft: 'auto' }}>
                      <Ionicons name="trash-outline" size={18} color={theme.danger} />
                    </Pressable>
                  </View>
                ) : null}
              </Card>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, paddingBottom: 36 },
  btn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
});
