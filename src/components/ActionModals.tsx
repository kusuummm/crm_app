import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createCall } from '@/src/api/calls';
import { extractApiError } from '@/src/api/client';
import { sendEmail, sendWhatsAppMessage } from '@/src/api/communications';
import { createCustomer } from '@/src/api/customers';
import { createFollowUp } from '@/src/api/followups';
import {
  CALL_STATUSES,
  CALL_TYPES,
  FOLLOWUP_PRIORITIES,
  FOLLOWUP_TYPES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
} from '@/src/constants/crm';
import { useAppTheme } from '@/src/context/ThemeContext';
import { showAlert, showConfirm } from '@/src/utils/notify';
import { safeDialPhone, safeOpenExternalUrl } from '@/src/utils/sanitizeUrl';
import { PrimaryButton } from './UI';

function ModalFrame({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { theme } = useAppTheme();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.sheetHeader, { borderBottomColor: theme.border }]}>
            <Text style={[styles.sheetTitle, { color: theme.text }]}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function FormLabel({ label }: { label: string }) {
  const { theme } = useAppTheme();
  return <Text style={[styles.label, { color: theme.textMuted }]}>{label}</Text>;
}

function FormInput(props: React.ComponentProps<typeof TextInput>) {
  const { theme } = useAppTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSubtle}
      {...props}
      style={[
        styles.input,
        {
          color: theme.text,
          backgroundColor: theme.surfaceAlt,
          borderColor: theme.border,
        },
        props.style,
      ]}
    />
  );
}

function OptionStrip({
  items,
  selected,
  onSelect,
  labelMap,
}: {
  items: string[];
  selected: string;
  onSelect: (v: string) => void;
  labelMap?: Record<string, string>;
}) {
  const { theme } = useAppTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {items.map((item) => {
        const active = selected === item;
        return (
          <Pressable
            key={item}
            onPress={() => onSelect(item)}
            style={[
              styles.optionPill,
              {
                backgroundColor: active ? theme.primary : theme.surfaceAlt,
                borderColor: active ? theme.primary : theme.border,
              },
            ]}
          >
            <Text style={{ color: active ? '#ffffff' : theme.textMuted, fontSize: 12, fontWeight: '600' }}>
              {labelMap?.[item] || item}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function AddCustomerModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [city, setCity] = useState('');
  const [leadSource, setLeadSource] = useState('Website');
  const [leadStatus, setLeadStatus] = useState('new');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setName('');
    setMobile('');
    setEmail('');
    setCompany('');
    setCity('');
    setLeadSource('Website');
    setLeadStatus('new');
    setRemarks('');
  };

  const handleSubmit = async () => {
    if (!name.trim() || !mobile.trim()) {
      showAlert('Required', 'Lead name and 10-digit mobile number are required.');
      return;
    }
    setSaving(true);
    try {
      await createCustomer({
        name: name.trim(),
        mobile: mobile.trim(),
        email: email.trim() || undefined,
        company: company.trim() || undefined,
        city: city.trim() || undefined,
        leadSource,
        leadStatus,
        remarks: remarks.trim() || undefined,
      });
      reset();
      onCreated();
      onClose();
    } catch (err) {
      showAlert('Could Not Create Lead', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame visible={visible} title="New Lead" onClose={onClose}>
      <FormLabel label="Full Name *" />
      <FormInput value={name} onChangeText={setName} placeholder="e.g. Rajesh Sharma" />

      <FormLabel label="Mobile Number *" />
      <FormInput
        value={mobile}
        onChangeText={setMobile}
        placeholder="10-digit mobile number"
        keyboardType="phone-pad"
      />

      <FormLabel label="Email" />
      <FormInput
        value={email}
        onChangeText={setEmail}
        placeholder="email@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <FormLabel label="Company / Business" />
      <FormInput value={company} onChangeText={setCompany} placeholder="Company name" />

      <FormLabel label="City" />
      <FormInput value={city} onChangeText={setCity} placeholder="City" />

      <FormLabel label="Lead Source" />
      <OptionStrip items={LEAD_SOURCES} selected={leadSource} onSelect={setLeadSource} />

      <FormLabel label="Initial Pipeline Stage" />
      <OptionStrip
        items={LEAD_STATUSES}
        selected={leadStatus}
        onSelect={setLeadStatus}
        labelMap={LEAD_STATUS_LABELS}
      />

      <FormLabel label="Remarks" />
      <FormInput
        value={remarks}
        onChangeText={setRemarks}
        placeholder="Initial notes..."
        multiline
        style={{ height: 76, textAlignVertical: 'top', paddingTop: 10 }}
      />

      <PrimaryButton
        title="Save Lead"
        icon="person-add"
        loading={saving}
        onPress={handleSubmit}
        style={{ marginTop: 16 }}
      />
    </ModalFrame>
  );
}

export function CallLoggerModal({
  visible,
  onClose,
  onLogged,
  customerId,
  customerName,
  customerPhone,
}: {
  visible: boolean;
  onClose: () => void;
  onLogged: () => void;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
}) {
  const [phone, setPhone] = useState(customerPhone || '');
  const [name, setName] = useState(customerName || '');
  const [callType, setCallType] = useState('Outgoing');
  const [status, setStatus] = useState('connected');
  const [duration, setDuration] = useState('2m 30s');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setPhone(customerPhone || '');
      setName(customerName || '');
      setRemarks('');
    }
  }, [visible, customerName, customerPhone]);

  const dialPhone = async () => {
    const clean = phone.trim();
    if (!clean) {
      showAlert('Phone Required', 'Enter a phone number to dial.');
      return;
    }
    const opened = await safeDialPhone(clean);
    if (!opened) {
      showAlert('Dialer Unavailable', `Number: ${clean}`);
    }
  };

  const handleLog = async () => {
    if (!customerId && !phone.trim()) {
      showAlert('Required', 'Phone number is required to log a call.');
      return;
    }
    setSaving(true);
    const now = new Date();
    try {
      await createCall({
        customerId,
        customerName: name.trim() || 'Lead',
        customerPhone: phone.trim(),
        callType,
        status,
        duration: duration.trim() || '0s',
        date: now.toISOString().split('T')[0],
        time: now.toTimeString().slice(0, 5),
        remarks: remarks.trim(),
      });
      onLogged();
      onClose();
    } catch (err) {
      showAlert('Error Logging Call', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame visible={visible} title="Call & Log Activity" onClose={onClose}>
      <FormLabel label="Lead Name" />
      <FormInput value={name} onChangeText={setName} placeholder="Lead name" />

      <FormLabel label="Phone Number *" />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <FormInput
          value={phone}
          onChangeText={setPhone}
          placeholder="+91 98765 43210"
          keyboardType="phone-pad"
          style={{ flex: 1 }}
        />
        <PrimaryButton
          title="Dial"
          icon="call"
          variant="success"
          onPress={dialPhone}
          style={{ height: 44 }}
        />
      </View>

      <FormLabel label="Call Type" />
      <OptionStrip items={CALL_TYPES} selected={callType} onSelect={setCallType} />

      <FormLabel label="Outcome Status" />
      <OptionStrip items={CALL_STATUSES} selected={status} onSelect={setStatus} />

      <FormLabel label="Duration" />
      <FormInput value={duration} onChangeText={setDuration} placeholder="e.g. 3m 15s" />

      <FormLabel label="Call Notes / Remarks" />
      <FormInput
        value={remarks}
        onChangeText={setRemarks}
        placeholder="Summary of conversation..."
        multiline
        style={{ height: 80, textAlignVertical: 'top', paddingTop: 10 }}
      />

      <PrimaryButton
        title="Save Call Log"
        icon="checkmark-circle"
        loading={saving}
        onPress={handleLog}
        style={{ marginTop: 16 }}
      />
    </ModalFrame>
  );
}

export function WhatsAppModal({
  visible,
  onClose,
  onSent,
  customerId,
  customerName,
  customerPhone,
}: {
  visible: boolean;
  onClose: () => void;
  onSent?: () => void;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
}) {
  const [phone, setPhone] = useState(customerPhone || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (visible) {
      setPhone(customerPhone || '');
      setMessage(
        `Hello ${customerName || 'there'}, following up from Smart CRM regarding your inquiry.`
      );
    }
  }, [visible, customerName, customerPhone]);

  const handleSend = async () => {
    if (!phone.trim() || !message.trim()) {
      showAlert('Required', 'Phone number and message are required.');
      return;
    }
    setSending(true);
    try {
      const res = await sendWhatsAppMessage({
        customerId,
        phone: phone.trim(),
        name: customerName,
        message: message.trim(),
      });
      onSent?.();
      onClose();
      const link = res?.waMeLink || res?.waLink;
      if (link) {
        showConfirm(
          'WhatsApp Logged',
          'Open in WhatsApp app as well?',
          () => {
            safeOpenExternalUrl(link);
          },
          'Open WhatsApp'
        );
      } else {
        showAlert('Sent', 'WhatsApp message dispatched and logged.');
      }
    } catch (err) {
      showAlert('WhatsApp Failed', extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalFrame visible={visible} title="Send WhatsApp" onClose={onClose}>
      <FormLabel label="Recipient Phone *" />
      <FormInput
        value={phone}
        onChangeText={setPhone}
        placeholder="10-digit mobile"
        keyboardType="phone-pad"
      />

      <FormLabel label="Message *" />
      <FormInput
        value={message}
        onChangeText={setMessage}
        multiline
        style={{ height: 110, textAlignVertical: 'top', paddingTop: 10 }}
      />

      <PrimaryButton
        title="Send WhatsApp Message"
        icon="logo-whatsapp"
        variant="success"
        loading={sending}
        onPress={handleSend}
        style={{ marginTop: 16 }}
      />
    </ModalFrame>
  );
}

export function EmailModal({
  visible,
  onClose,
  onSent,
  customerId,
  leadId,
  customerName,
  customerEmail,
}: {
  visible: boolean;
  onClose: () => void;
  onSent?: () => void;
  customerId?: string;
  leadId?: string;
  customerName?: string;
  customerEmail?: string;
}) {
  const [to, setTo] = useState(customerEmail || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (visible) {
      setTo(customerEmail || '');
      setSubject(`Following up - ${customerName || 'Smart CRM'}`);
      setBody(`Hi ${customerName || 'there'},\n\nThank you for connecting with us.\n\nBest regards,`);
    }
  }, [visible, customerEmail, customerName]);

  const handleSend = async () => {
    if (!to.trim() || !subject.trim() || !body.trim()) {
      showAlert('Required', 'Recipient email, subject, and message are required.');
      return;
    }
    setSending(true);
    try {
      await sendEmail({
        customerId,
        leadId,
        to: to.trim(),
        subject: subject.trim(),
        body: body.trim(),
        text: body.trim(),
      });
      onSent?.();
      onClose();
      showAlert('Email Sent', 'Email dispatched and recorded in communication history.');
    } catch (err) {
      showAlert('Email Error', extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <ModalFrame visible={visible} title="Send Email" onClose={onClose}>
      <FormLabel label="To *" />
      <FormInput
        value={to}
        onChangeText={setTo}
        placeholder="client@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <FormLabel label="Subject *" />
      <FormInput value={subject} onChangeText={setSubject} placeholder="Email subject" />
      <FormLabel label="Message *" />
      <FormInput
        value={body}
        onChangeText={setBody}
        multiline
        style={{ height: 120, textAlignVertical: 'top', paddingTop: 10 }}
      />
      <PrimaryButton
        title="Send Email"
        icon="mail"
        loading={sending}
        onPress={handleSend}
        style={{ marginTop: 16 }}
      />
    </ModalFrame>
  );
}

export function AddFollowUpModal({
  visible,
  onClose,
  onCreated,
  customerId,
  customerName,
  customerPhone,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
}) {
  const today = new Date().toISOString().split('T')[0];
  const [name, setName] = useState(customerName || '');
  const [phone, setPhone] = useState(customerPhone || '');
  const [type, setType] = useState('CALL');
  const [priority, setPriority] = useState('medium');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('11:00');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(customerName || '');
      setPhone(customerPhone || '');
      setDate(new Date().toISOString().split('T')[0]);
      setRemarks('');
    }
  }, [visible, customerName, customerPhone]);

  const handleSave = async () => {
    if (!date.trim() || !time.trim()) {
      showAlert('Required', 'Date (YYYY-MM-DD) and Time (HH:mm) are required.');
      return;
    }
    if (!customerId && !phone.trim() && !name.trim()) {
      showAlert('Required', 'Provide lead name and phone.');
      return;
    }
    setSaving(true);
    try {
      await createFollowUp({
        customerId,
        customerName: name.trim() || undefined,
        phone: phone.trim() || undefined,
        type,
        priority,
        date: date.trim(),
        time: time.trim(),
        remarks: remarks.trim(),
      });
      onCreated();
      onClose();
    } catch (err) {
      showAlert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame visible={visible} title="Schedule Follow-Up" onClose={onClose}>
      {!customerId ? (
        <>
          <FormLabel label="Lead Name *" />
          <FormInput value={name} onChangeText={setName} placeholder="Lead name" />
          <FormLabel label="Mobile *" />
          <FormInput
            value={phone}
            onChangeText={setPhone}
            placeholder="10-digit mobile"
            keyboardType="phone-pad"
          />
        </>
      ) : null}

      <FormLabel label="Follow-Up Type" />
      <OptionStrip items={FOLLOWUP_TYPES} selected={type} onSelect={setType} />

      <FormLabel label="Priority" />
      <OptionStrip items={FOLLOWUP_PRIORITIES} selected={priority} onSelect={setPriority} />

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <FormLabel label="Date (YYYY-MM-DD) *" />
          <FormInput value={date} onChangeText={setDate} placeholder="2026-12-08" />
        </View>
        <View style={{ flex: 1 }}>
          <FormLabel label="Time (HH:mm) *" />
          <FormInput value={time} onChangeText={setTime} placeholder="14:30" />
        </View>
      </View>

      <FormLabel label="Remarks" />
      <FormInput
        value={remarks}
        onChangeText={setRemarks}
        placeholder="Goal of follow-up..."
        multiline
        style={{ height: 76, textAlignVertical: 'top', paddingTop: 10 }}
      />

      <PrimaryButton
        title="Schedule Follow-Up"
        icon="calendar"
        loading={saving}
        onPress={handleSave}
        style={{ marginTop: 16 }}
      />
    </ModalFrame>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 13, 30, 0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: '88%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  sheetBody: {
    padding: 20,
    paddingBottom: 34,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '500',
  },
  optionPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
});
