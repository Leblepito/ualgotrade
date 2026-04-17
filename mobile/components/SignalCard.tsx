import { View, Text, StyleSheet, Platform } from "react-native";
import { colors } from "@/lib/theme";
import type { Signal } from "@/lib/api";

const mono = Platform.OS === "ios" ? "Menlo" : "monospace";

const statusColors: Record<string, string> = {
  approved: colors.green,
  executed: colors.cyan,
  rejected: colors.red,
  pending: colors.amber,
};

export function SignalCard({ signal: s }: { signal: Signal }) {
  const isLong = s.direction === "LONG" || s.direction === "BUY";
  const sc = statusColors[s.status] || colors.textMuted;
  const time = new Date(s.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <View style={st.card}>
      <View style={st.top}>
        <View style={st.left}>
          <Text style={[st.dir, { color: isLong ? colors.green : s.direction === "NEUTRAL" ? colors.amber : colors.red }]}>
            {isLong ? "🟢" : s.direction === "NEUTRAL" ? "🟡" : "🔴"} {s.direction}
          </Text>
          <Text style={st.symbol}>{s.symbol.replace("USDT", "")}</Text>
        </View>
        <View style={st.right}>
          <View style={[st.statusBadge, { backgroundColor: sc + "20" }]}>
            <Text style={[st.statusText, { color: sc }]}>{s.status}</Text>
          </View>
          <Text style={st.time}>{time}</Text>
        </View>
      </View>

      <View style={st.prices}>
        <Text style={st.conf}>Conf: {(s.confidence * 100).toFixed(0)}%</Text>
        {s.timeframe && <Text style={st.tf}>{s.timeframe}</Text>}
        {s.entry_price && <Text style={st.price}>Entry: <Text style={st.mono}>${s.entry_price.toLocaleString()}</Text></Text>}
        {s.stop_loss && <Text style={st.price}>SL: <Text style={[st.mono, { color: colors.red }]}>${s.stop_loss.toLocaleString()}</Text></Text>}
        {s.take_profit && <Text style={st.price}>TP: <Text style={[st.mono, { color: colors.green }]}>${s.take_profit.toLocaleString()}</Text></Text>}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 8,
    borderWidth: 1, borderColor: colors.border,
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  left: { flexDirection: "row", alignItems: "center", gap: 8 },
  right: { alignItems: "flex-end" },
  dir: { fontSize: 12, fontWeight: "700" },
  symbol: { fontSize: 15, fontWeight: "800", color: colors.text },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  statusText: { fontSize: 9, fontWeight: "800", textTransform: "uppercase" },
  time: { fontSize: 9, color: colors.textMuted, marginTop: 2 },
  prices: { flexDirection: "row", gap: 12, marginTop: 8, flexWrap: "wrap" },
  conf: { fontSize: 10, color: colors.amber, fontWeight: "700" },
  tf: { fontSize: 10, color: colors.purple, fontWeight: "700" },
  price: { fontSize: 10, color: colors.textMuted },
  mono: { fontFamily: mono },
});
