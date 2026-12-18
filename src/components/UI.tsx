import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DARK_STATUS_COLORS, LEAD_STATUS_LABELS, STATUS_COLORS } from '@/src/constants/crm';
import { useAppTheme } from '@/src/context/ThemeContext';

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
}) {
  const { theme } = useAppTheme();
  const baseStyle: ViewStyle = {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [baseStyle, pressed && { opacity: 0.85 }, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[baseStyle, style]}>{children}</View>;
}

export function StatCard({
  label,
  value,
  icon,
  accent,
  subtitle,
  onPress,
}: {
  label: string;
  value: string | number;
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  subtitle?: string;
  onPress?: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <Card onPress={onPress} style={styles.statCard}>
      <View style={styles.statTop}>
        <View style={[styles.statIconWrap, { backgroundColor: `${accent}18` }]}>
          <Ionicons name={icon} size={18} color={accent} />
        </View>
        {subtitle ? (
          <Text style={[styles.statSub, { color: theme.textSubtle }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.statValue, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.textSubtle }]} numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status?: string;
  label?: string;
}) {
  const { isDark } = useAppTheme();
  const key = (status || 'new').toLowerCase();
  const palette = (isDark ? DARK_STATUS_COLORS : STATUS_COLORS)[key] ||
    (isDark ? DARK_STATUS_COLORS.closed : STATUS_COLORS.closed);
  const display = label || LEAD_STATUS_LABELS[key] || key.replace(/[-_]/g, ' ');

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
      ]}
    >
      <Text style={[styles.badgeText, { color: palette.text }]} numberOfLines={1}>
        {display}
      </Text>
    </View>
  );
}

export function AvatarBadge({
  name,
  size = 42,
  color,
}: {
  name?: string;
  size?: number;
  color?: string;
}) {
  const { theme } = useAppTheme();
  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color || theme.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: color ? '#ffffff' : theme.primary,
          fontWeight: '700',
          fontSize: Math.round(size * 0.36),
        }}
      >
        {initials || 'U'}
      </Text>
    </View>
  );
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search...',
  onSubmit,
  rightAction,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  rightAction?: React.ReactNode;
}) {
  const { theme } = useAppTheme();
  return (
    <View
      style={[
        styles.searchBox,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <Ionicons name="search" size={18} color={theme.textSubtle} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSubtle}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        style={[styles.searchInput, { color: theme.text }]}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={18} color={theme.textSubtle} />
        </Pressable>
      ) : null}
      {rightAction}
    </View>
  );
}

export function FilterChips({
  options,
  selected,
  onSelect,
}: {
  options: { value: string; label: string }[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  const { theme } = useAppTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsRow}
    >
      {options.map((opt) => {
        const active = selected === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            style={[
              styles.chip,
              {
                backgroundColor: active ? theme.primary : theme.surface,
                borderColor: active ? theme.primary : theme.border,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: active ? '#ffffff' : theme.textMuted },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction}>
          <Text style={[styles.sectionAction, { color: theme.primary }]}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  icon,
  variant = 'primary',
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  style?: ViewStyle;
}) {
  const { theme } = useAppTheme();
  const bg =
    variant === 'danger'
      ? theme.danger
      : variant === 'success'
      ? theme.success
      : variant === 'secondary'
      ? theme.surfaceAlt
      : theme.primary;
  const fg = variant === 'secondary' ? theme.text : '#ffffff';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.primaryBtn,
        {
          backgroundColor: bg,
          borderColor: variant === 'secondary' ? theme.border : bg,
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: disabled || loading ? 0.6 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={17} color={fg} /> : null}
          <Text style={[styles.primaryBtnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function LoadingState({ message = 'Loading Smart CRM...' }: { message?: string }) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator size="large" color={theme.primary} />
      <Text style={[styles.centerText, { color: theme.textSubtle }]}>{message}</Text>
    </View>
  );
}

export function EmptyState({
  icon = 'folder-open-outline',
  title,
  subtitle,
  actionTitle,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.centerBox}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.primaryLight }]}>
        <Ionicons name={icon} size={28} color={theme.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.emptySub, { color: theme.textSubtle }]}>{subtitle}</Text>
      ) : null}
      {actionTitle && onAction ? (
        <PrimaryButton
          title={actionTitle}
          onPress={onAction}
          style={{ marginTop: 14, paddingHorizontal: 20 }}
        />
      ) : null}
    </View>
  );
}

export function AccessRestricted({
  title = 'Access Restricted',
  subtitle = 'You do not have permission to view this section.',
  onBack,
}: {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  return (
    <EmptyState
      icon="lock-closed-outline"
      title={title}
      subtitle={subtitle}
      actionTitle={onBack ? 'Back to Home' : undefined}
      onAction={onBack}
    />
  );
}

const styles = StyleSheet.create({
  statCard: {
    flex: 1,
    minWidth: 145,
    gap: 6,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtn: {
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  centerText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
});
