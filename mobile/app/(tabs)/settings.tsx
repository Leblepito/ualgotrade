import { useState, useEffect } from "react";
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/lib/api";
import { usePolling } from "@/hooks/usePolling";
import { registerForPushNotifications } from "@/lib/notifications";
import { colors } from "@/lib/theme";

export default function SettingsTab() {
  const { data: health } = usePolling(api.health, 30000);
  const { data: agents } = usePolling(api.agentStatus, 30000);
  const [pushToken, setPushToken] = useState<string | null>(null);

  useEffect(() => {
    registerForPushNotifications().then(setPushToken);
  }, []);

  const aliveCount = agents?.agents?.filter((a) => a.status === "alive").length || 0;
  const totalAgents = agents?.agents?.length || 0;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll}>
        <Text style={s.title}>Settings</Text>

        {/* Connection Status */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Connection</Text>
          <Row label="API" value={health?.pong ? "Connected" : "Offline"} ok={!!health?.pong} />
          <Row label="Agents" value={`${aliveCount}/${totalAgents} alive`} ok={aliveCount === totalAgents} />
          <Row label="Signals Today" value={String(agents?.total_signals_today || 0)} />
        </View>

        {/* Agents */}
        {agents?.agents && (
          <View style={s.card}>
            <Text style={s.cardTitle}>AI Agents</Text>
            {agents.agents.map((a) => (
              <Row key={a.name} label={a.name} value={a.status} ok={a.status === "alive"} />
            ))}
          </View>
        )}

        {/* Push Notifications */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Push Notifications</Text>
          <Row label="Status" value={pushToken ? "Enabled" : "Disabled"} ok={!!pushToken} />
          {pushToken && (
            <TouchableOpacity
              onPress={() => Alert.alert("Push Token", pushToken)}
              style={s.tokenBtn}
            >
              <Text style={s.tokenBtnText}>Show Token</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* About */}
        <View style={s.card}>
          <Text style={s.cardTitle}>About</Text>
          <Row label="Version" value="1.0.0" />
          <Row label="Platform" value="u2algo.com" />
          <Row label="Engine" value="EW + SMC + AI Swarm" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {ok !== undefined && (
          <View style={[s.statusDot, { backgroundColor: ok ? colors.green : colors.red }]} />
        )}
        <Text style={s.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 24, fontWeight: "800", color: colors.text, marginTop: 8, marginBottom: 16 },
  card: {
    backgroundColor: colors.card, borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: colors.border,
  },
  cardTitle: { fontSize: 13, fontWeight: "700", color: colors.textSecondary, marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  rowLabel: { fontSize: 13, color: colors.textSecondary },
  rowValue: { fontSize: 13, color: colors.text, fontWeight: "600" },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  tokenBtn: { marginTop: 8, paddingVertical: 8, borderRadius: 8, backgroundColor: colors.cyanDim, alignItems: "center" },
  tokenBtnText: { color: colors.cyan, fontSize: 12, fontWeight: "600" },
});
