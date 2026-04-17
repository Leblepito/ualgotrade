import { useState, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, RefreshControl,
  StyleSheet, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, Signal, getAuthToken } from "@/lib/api";
import { usePolling } from "@/hooks/usePolling";
import { colors } from "@/lib/theme";
import { SignalCard } from "@/components/SignalCard";

const FILTERS = ["all", "approved", "executed", "rejected"] as const;

export default function SignalsTab() {
  const isAuthenticated = !!getAuthToken();
  const { data, loading, refresh } = usePolling(() => api.signals(20), 10000, isAuthenticated);
  const { data: agents } = usePolling(api.agentStatus, 30000, isAuthenticated);
  const [filter, setFilter] = useState<string>("all");
  const [refreshing, setRefreshing] = useState(false);

  const signals = data?.signals || [];
  const filtered = filter === "all" ? signals : signals.filter((s) => s.status === filter);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const counts = {
    all: signals.length,
    approved: signals.filter((s) => s.status === "approved").length,
    executed: signals.filter((s) => s.status === "executed").length,
    rejected: signals.filter((s) => s.status === "rejected").length,
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.authPrompt}>
          <Text style={s.authIcon}>🔒</Text>
          <Text style={s.authTitle}>Sign in to view signals</Text>
          <Text style={s.authSubtitle}>
            Authenticate to access real-time trading signals from the swarm agents.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        style={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.cyan} />}
      >
        <Text style={s.title}>Signals</Text>
        <Text style={s.subtitle}>
          {agents?.total_signals_today || 0} signals today &middot;{" "}
          {agents?.agents?.filter((a) => a.status === "alive").length || 0} agents alive
        </Text>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterRow}>
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f}
              style={[s.filterBtn, filter === f && s.filterActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[s.filterText, filter === f && s.filterTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)} ({counts[f as keyof typeof counts] || 0})
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Signal List */}
        {loading && signals.length === 0 ? (
          <ActivityIndicator color={colors.cyan} size="large" style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.emptyText}>No {filter} signals</Text>
          </View>
        ) : (
          filtered.map((sig) => <SignalCard key={sig.id} signal={sig} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 24, fontWeight: "800", color: colors.text, marginTop: 8 },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 4, marginBottom: 12 },
  filterRow: { flexDirection: "row", marginBottom: 12 },
  filterBtn: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, marginRight: 6,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
  },
  filterActive: { backgroundColor: colors.cyanDim, borderColor: colors.cyan },
  filterText: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  filterTextActive: { color: colors.cyan },
  empty: { alignItems: "center", paddingVertical: 40 },
  emptyText: { color: colors.textMuted, fontSize: 14 },
  authPrompt: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 32 },
  authIcon: { fontSize: 48, marginBottom: 16 },
  authTitle: { fontSize: 20, fontWeight: "700", color: colors.text, marginBottom: 8, textAlign: "center" },
  authSubtitle: { fontSize: 14, color: colors.textMuted, textAlign: "center", lineHeight: 20 },
});
