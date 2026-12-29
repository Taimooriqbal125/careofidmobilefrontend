import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppLayout, Card, PrimaryButton, PublicInput } from '@/components/AppLayout';
import { AdminCoidFilters } from '@/components/AdminCoidFilters';
import { listAdminCoids } from '@/services/api/admin-coids';
import { getAdminGeneration } from '@/services/auth/admin-session';

const initialResult = {
  rows: [],
  page: 0,
  total: 0,
  perPage: 25,
  loading: false,
  error: '',
  loaded: false,
};

const defaults = { q: '', status: 'all', type: 'all', visibility: 'all' };

export function AdminCoidList({ manage = false }) {
  const [draft, setDraft] = useState(defaults);
  const [open, setOpen] = useState(null);
  const searchLabel = manage ? 'COID, owner, email, or phone' : 'COID, name, email, or phone';
  const [result, setResult] = useState(initialResult);
  const sequence = useRef(0);
  const applied = useRef(defaults);
  const failedPage = useRef(1);

  const load = useCallback(async (page, filters) => {
    failedPage.current = page;
    const requestId = ++sequence.current;
    const generation = getAdminGeneration();
    setResult((current) => ({
      ...(page === 1 ? initialResult : current),
      loading: true,
      error: '',
    }));

    try {
      const data = await listAdminCoids({
        ...filters,
        page,
      });
      if (requestId !== sequence.current || generation !== getAdminGeneration()) return;

      setResult((current) => {
        const existing = page === 1 ? [] : current.rows;
        const ids = new Set(existing.map((item) => item.id));
        return {
          ...data,
          rows: [...existing, ...data.rows.filter((item) => !ids.has(item.id))],
          loading: false,
          error: '',
          loaded: true,
        };
      });
    } catch {
      if (requestId === sequence.current && generation === getAdminGeneration()) {
        setResult((current) => ({
          ...current,
          loading: false,
          error: 'Could not load COID records. Please try again.',
        }));
      }
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let focused = true;
    Promise.resolve().then(() => {
      if (focused) load(1, applied.current);
    });
    return () => {
      focused = false;
      sequence.current += 1;
    };
  }, [load]));

  function apply(filters) {
    setOpen(null);
    applied.current = filters;
    load(1, filters);
  }

  function search() {
    apply({ ...draft, q: draft.q.trim() });
  }

  function clear() {
    setDraft(defaults);
    apply(defaults);
  }

  function loadMore() {
    if (result.loading || result.page * result.perPage >= result.total) return;
    load(result.page + 1, applied.current);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppLayout header="none" scrollable>
        <Card style={styles.mainCard}>
          <Pressable accessibilityRole="link" onPress={() => router.dismissTo('/admin')}>
            <Text style={styles.backLink}>{'\u2190'} Administrator dashboard</Text>
          </Pressable>

          <Text style={styles.title}>{manage ? 'Manage all COIDs' : 'COID directory'}</Text>

          {!manage && (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>
                <Text style={styles.noticeBold}>Private administrative view. </Text>
                Use personal data only for authorized support work.
              </Text>
            </View>
          )}

          <Text style={styles.label}>{searchLabel}</Text>
          <PublicInput
            accessibilityLabel={searchLabel}
            value={draft.q}
            onChangeText={(q) => setDraft({ ...draft, q })}
            onFocus={() => setOpen(null)}
            onSubmitEditing={manage ? undefined : search}
            returnKeyType={manage ? 'done' : 'search'}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          {manage ? (
            <AdminCoidFilters draft={draft} setDraft={setDraft} open={open} setOpen={setOpen} apply={search} clear={clear} />
          ) : (
            <PrimaryButton label="Search" onPress={search} style={styles.searchButton} />
          )}

          {result.loading && !result.loaded && (
            <ActivityIndicator color="#0866D9" style={styles.loading} accessibilityLabel="Loading COID directory" />
          )}

          {!!result.error && (
            <View style={styles.stateBlock}>
              <Text accessibilityRole="alert" style={styles.error}>{result.error}</Text>
              <Pressable accessibilityRole="link" onPress={() => load(failedPage.current, applied.current)}>
                <Text style={styles.stateLink}>Retry</Text>
              </Pressable>
            </View>
          )}

          {result.loaded && !result.loading && result.rows.length === 0 && !result.error && (
            <Text style={styles.empty}>No matching COID records.</Text>
          )}

          <View style={styles.results}>
            {result.rows.map((item) => {
              const name = [item.firstName, item.lastName].filter(Boolean).join(' ') || 'Name unavailable';
              const visibility = item.status === 'active' && !item.isMasked ? 'visible' : 'hidden';
              const details = manage
                ? [name, item.accountType, item.status, visibility]
                : [name, item.email || 'No email'];
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="link"
                  onPress={() => router.push({
                    pathname: manage ? '/admin/coids/manage/[id]' : '/admin/coids/[id]',
                    params: { id: String(item.id) },
                  })}
                  style={styles.resultCard}
                >
                  <Text style={styles.coid}>{item.coid}</Text>
                  <Text style={styles.resultDetails}>
                    {details.join(' \u00b7 ')}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {result.loaded && !result.error && result.page * result.perPage < result.total && (
            <PrimaryButton
              label={result.loading ? 'Loading...' : 'Load more'}
              disabled={result.loading}
              onPress={loadMore}
              style={styles.loadMoreButton}
            />
          )}
        </Card>
      </AppLayout>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8FB' },
  mainCard: {
    width: 'auto',
    marginHorizontal: 4,
    marginTop: 8,
    padding: 13,
  },
  backLink: {
    color: '#005A9C',
    fontSize: 13,
    lineHeight: 19,
    textDecorationLine: 'underline',
  },
  title: {
    color: '#142334',
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 10,
    includeFontPadding: false,
  },
  notice: {
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#142334',
    backgroundColor: '#FFFFFF',
    marginBottom: 14,
  },
  noticeText: { color: '#142334', fontSize: 13, lineHeight: 18, includeFontPadding: false },
  noticeBold: { fontWeight: '700' },
  label: {
    color: '#142334',
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    marginBottom: 5,
    includeFontPadding: false,
  },
  input: { paddingVertical: 0 },
  searchButton: { width: '100%', marginTop: 8 },
  loading: { marginTop: 16 },
  stateBlock: { gap: 6, marginTop: 14 },
  error: { color: '#A12626', fontSize: 13, lineHeight: 19 },
  stateLink: { color: '#005A9C', fontSize: 13, lineHeight: 19, textDecorationLine: 'underline' },
  empty: { color: '#52647A', fontSize: 14, lineHeight: 20, marginTop: 14 },
  results: { gap: 8, marginTop: 14 },
  resultCard: {
    width: '100%',
    minHeight: 60,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#D0D1D8',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  coid: { color: '#005A9C', fontSize: 14, lineHeight: 19, fontWeight: '700', includeFontPadding: false },
  resultDetails: { color: '#52647A', fontSize: 14, lineHeight: 19, includeFontPadding: false },
  loadMoreButton: { width: '100%', marginTop: 10 },
});
