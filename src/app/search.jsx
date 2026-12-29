import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";

import { Header, Footer, Card, PrimaryButton } from "@/components/AppLayout";

import { searchPublicCoids } from "@/services/api/public-coids";

export default function SearchScreen() {
  const params = useLocalSearchParams();

  const initialQuery = (Array.isArray(params.q) ? params.q[0] : params.q) || "";

  const [query, setQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [results, setResults] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const seq = useRef(0);

  const search = useCallback(async (value, nextPage = 1, append = false) => {
    const searchValue = value.trim();

    if (!searchValue) return;

    const id = ++seq.current;

    setLoading(true);
    setError("");

    if (!append) {
      setResults([]);
      setPage(1);
      setHasMore(false);
      setSubmittedQuery(searchValue);
    }

    try {
      const data = await searchPublicCoids(searchValue, nextPage);

      if (id !== seq.current) return;

      const nextResults = data.results || [];

      setResults((current) =>
        append ? [...current, ...nextResults] : nextResults,
      );

      setPage(data.page || nextPage);
      setHasMore(data.hasMore === true);
    } catch {
      if (id === seq.current) {
        setError("Could not load search results. Please try again.");
      }
    } finally {
      if (id === seq.current) {
        setSearched(true);
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!initialQuery.trim()) return undefined;
    const timer = setTimeout(() => search(initialQuery), 0);
    return () => { clearTimeout(timer); seq.current += 1; };
  }, [initialQuery, search]);

  const submitSearch = () => {
    search(query, 1, false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Header />

        <Card style={styles.card}>
          <Text style={styles.title}>Find a COID</Text>

          <Text style={styles.label}>
            COID, name, public phone, or provider profile URL
          </Text>

          <TextInput
            accessibilityLabel="COID, name, public phone, or provider profile URL"
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submitSearch}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />

          <PrimaryButton
            label="Search"
            onPress={submitSearch}
            disabled={loading}
            style={styles.fullButton}
          />

          <Text style={styles.filter}>▸ Filter results</Text>

          <Text style={styles.heading}>Search results</Text>

          {loading && (
            <ActivityIndicator color="#0866D9" style={styles.loader} />
          )}

          {!!error && <Text style={styles.error}>{error}</Text>}

          {searched && !loading && !error && results.length === 0 && (
            <Text style={styles.muted}>No results found.</Text>
          )}

          {results.map((item, index) => (
            <Pressable
              key={`${item.coid}-${index}`}
              accessibilityRole="link"
              onPress={() =>
                router.push({
                  pathname: "/public-profile",
                  params: { coid: item.coid },
                })
              }
              style={styles.result}
            >
              <Text style={styles.resultName}>{item.name}</Text>

              <Text style={styles.resultCoid}>@{item.coid}</Text>
            </Pressable>
          ))}

          {hasMore && (
            <PrimaryButton
              label={loading ? "Loading..." : "Load more"}
              disabled={loading}
              onPress={() => search(submittedQuery, page + 1, true)}
              style={styles.fullButton}
            />
          )}
        </Card>

        <Footer />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F4F8FB",
  },
  content: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  card: {
    marginHorizontal: 2,
    marginTop: 8,
    padding: 13,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    color: "#142334",
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
    color: "#142334",
    marginBottom: 5,
  },
  input: {
    width: "100%",
    height: 44,
    borderWidth: 1,
    borderColor: "#909090",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    color: "#142334",
    backgroundColor: "#FFFFFF",
  },
  fullButton: {
    width: "100%",
    minHeight: 44,
    marginTop: 8,
  },
  filter: {
    fontSize: 13,
    lineHeight: 18,
    color: "#142334",
    marginTop: 12,
  },
  heading: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "700",
    color: "#142334",
    marginTop: 14,
    marginBottom: 6,
  },
  result: {
    padding: 10,
    borderWidth: 1,
    borderColor: "#D0D1D8",
    borderRadius: 8,
    marginBottom: 5,
    backgroundColor: "#FFFFFF",
  },
  resultName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#005A9C",
  },
  resultCoid: {
    fontSize: 12,
    lineHeight: 16,
    color: "#52647A",
    marginTop: 2,
  },
  muted: {
    fontSize: 13,
    color: "#52647A",
  },
  error: {
    fontSize: 13,
    color: "#A12626",
  },
  loader: {
    marginVertical: 12,
  },
});
