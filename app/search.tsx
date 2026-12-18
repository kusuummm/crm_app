import React, { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { extractApiError } from '@/src/api/client';
import { globalSearch } from '@/src/api/communications';
import { AvatarBadge, Card, EmptyState, LoadingState, SearchBar, StatusBadge } from '@/src/components/UI';
import { useAuth } from '@/src/context/AuthContext';
import { useAppTheme } from '@/src/context/ThemeContext';
import { Customer } from '@/src/types/crm';

export default function GlobalSearchScreen() {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  const executeSearch = async (raw: string) => {
    const trimmed = raw.trim();
    if (!user || !trimmed) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const reqId = ++reqIdRef.current;
    setLoading(true);
    setSearched(true);
    setErrorMsg(null);
    try {
      const res = await globalSearch(trimmed);
      if (reqId === reqIdRef.current) {
        setResults(res?.results || []);
      }
    } catch (err) {
      if (reqId === reqIdRef.current) {
        setResults([]);
        setErrorMsg(extractApiError(err, 'Search failed.'));
      }
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!user || !query.trim()) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      setErrorMsg(null);
      return;
    }
    const timer = setTimeout(() => {
      executeSearch(query);
    }, 260);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, user]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.bg }]}>
      <View style={styles.top}>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, mobile, email, company, city..."
          onSubmit={() => executeSearch(query)}
        />
        {errorMsg ? (
          <Text style={{ color: '#be123c', fontSize: 12, fontWeight: '700', marginTop: 6 }}>
            {errorMsg}
          </Text>
        ) : null}
      </View>

      {loading ? (
        <LoadingState message="Searching Smart CRM..." />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={searched ? 'No matching leads' : 'Search across Smart CRM'}
              subtitle={
                searched
                  ? 'Try another name, 10-digit phone number, company, or city.'
                  : 'Enter a keyword above to quickly locate leads.'
              }
            />
          }
          renderItem={({ item }) => (
            <Card
              onPress={() => router.push(`/customer/${item._id}`)}
              style={{ marginBottom: 10 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <AvatarBadge name={item.name} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontSize: 15, fontWeight: '700' }}>
                    {item.name}
                  </Text>
                  <Text style={{ color: theme.textSubtle, fontSize: 12 }}>
                    {item.mobile || item.phone} {item.company ? `• ${item.company}` : ''}
                  </Text>
                </View>
                <StatusBadge status={item.status || 'active'} />
              </View>
            </Card>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { padding: 16, paddingBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
});
