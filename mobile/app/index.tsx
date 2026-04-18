import { useQueryInput } from "../src/features/query-input/query-input-state";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

function formatList(values: string[]): string {
  return values.length > 0 ? values.join(", ") : "—";
}

function formatNullable(value: string | null): string {
  return value ?? "—";
}

export default function IndexScreen(): React.ReactElement {
  const { query, setQuery, isSubmitting, error, result, submit } = useQueryInput();
  const trimmed = query.trim();
  const canSubmit = trimmed.length > 0 && !isSubmitting;

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.container}>
        <Text style={styles.title}>Поиск мест</Text>
        <Text style={styles.subtitle}>
          Опишите своими словами, какое место ищете — мы разберём намерение и параметры.
        </Text>
        {typeof __DEV__ !== "undefined" && __DEV__ ? (
          <Text style={styles.devHint}>
            Проверка только LLM: в .env задайте EXPO_PUBLIC_DEBUG_AI_ONLY=1 (fallback выкл., ошибки remote —
            на экране и в логах Metro [query-parse]).
          </Text>
        ) : null}

        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder={
            "Например:\n• уютное место для свидания\n• тихая кофейня для работы\n• ресторан в мирабадском районе"
          }
          placeholderTextColor="#9ca3af"
          multiline
          editable={!isSubmitting}
        />

        <Pressable
          style={({ pressed }) => [
            styles.button,
            !canSubmit && styles.buttonDisabled,
            pressed && canSubmit && styles.buttonPressed,
          ]}
          onPress={() => void submit()}
          disabled={!canSubmit}
        >
          <Text style={styles.buttonText}>Разобрать запрос</Text>
        </Pressable>

        {isSubmitting ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator />
            <Text style={styles.loadingText}>Обрабатываем…</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Ошибка</Text>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {result ? (
          <View
            style={[
              styles.resultBox,
              result.parserSource === "remote" ? styles.resultBoxRemote : styles.resultBoxFallback,
            ]}
          >
            <Text style={styles.resultTitle}>Результат разбора</Text>
            <View style={styles.sourceBanner}>
              <Text style={styles.sourceBannerLabel}>Источник парсера</Text>
              <Text
                style={[
                  styles.sourceBannerValue,
                  result.parserSource === "remote" ? styles.sourceRemote : styles.sourceFallback,
                ]}
              >
                {result.parserSource === "remote"
                  ? "remote — LLM (backend)"
                  : "fallback — правила по ключевым словам"}
              </Text>
            </View>
            <Text style={styles.row}>
              <Text style={styles.label}>parserSource: </Text>
              <Text style={styles.value}>{result.parserSource}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>originalQuery: </Text>
              <Text style={styles.value}>{result.originalQuery}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>normalizedQuery: </Text>
              <Text style={styles.value}>{result.normalizedQuery}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>intents: </Text>
              <Text style={styles.value}>{formatList(result.intents)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>placeTypes: </Text>
              <Text style={styles.value}>{formatList(result.placeTypes)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>atmosphere: </Text>
              <Text style={styles.value}>{formatList(result.atmosphere)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>districts: </Text>
              <Text style={styles.value}>{formatList(result.districts)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>noiseLevel: </Text>
              <Text style={styles.value}>{formatNullable(result.noiseLevel)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>timeOfDay: </Text>
              <Text style={styles.value}>{formatNullable(result.timeOfDay)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>budget: </Text>
              <Text style={styles.value}>{formatNullable(result.budget)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>companion: </Text>
              <Text style={styles.value}>{formatNullable(result.companion)}</Text>
            </Text>
            <Text style={styles.row}>
              <Text style={styles.label}>features: </Text>
              <Text style={styles.value}>{formatList(result.features)}</Text>
            </Text>
          </View>
        ) : null}

        {!result && !isSubmitting && !error ? (
          <Text style={styles.hint}>Введите запрос и нажмите «Разобрать запрос».</Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 40,
  },
  container: {
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: "#4b5563",
    marginBottom: 16,
    lineHeight: 22,
  },
  devHint: {
    fontSize: 12,
    color: "#7c3aed",
    marginBottom: 12,
    lineHeight: 18,
  },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    padding: 12,
    minHeight: 120,
    fontSize: 16,
    textAlignVertical: "top",
    backgroundColor: "#fff",
  },
  button: {
    marginTop: 14,
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: "center",
  },
  buttonDisabled: {
    backgroundColor: "#93c5fd",
  },
  buttonPressed: {
    opacity: 0.9,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
  },
  loadingText: {
    fontSize: 15,
    color: "#374151",
  },
  errorBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  errorTitle: {
    fontWeight: "700",
    color: "#991b1b",
    marginBottom: 4,
  },
  errorText: {
    color: "#7f1d1d",
    fontSize: 14,
  },
  resultBox: {
    marginTop: 20,
    padding: 16,
    borderRadius: 8,
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  resultBoxRemote: {
    borderColor: "#93c5fd",
    backgroundColor: "#eff6ff",
  },
  resultBoxFallback: {
    borderColor: "#fcd34d",
    backgroundColor: "#fffbeb",
  },
  sourceBanner: {
    marginBottom: 12,
    padding: 10,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.7)",
  },
  sourceBannerLabel: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 4,
  },
  sourceBannerValue: {
    fontSize: 15,
    fontWeight: "700",
  },
  sourceRemote: {
    color: "#1d4ed8",
  },
  sourceFallback: {
    color: "#b45309",
  },
  resultTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 12,
  },
  row: {
    marginBottom: 8,
    flexWrap: "wrap",
  },
  label: {
    fontWeight: "600",
    color: "#374151",
  },
  value: {
    color: "#111827",
  },
  hint: {
    marginTop: 16,
    fontSize: 14,
    color: "#6b7280",
  },
});
