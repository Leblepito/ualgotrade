import { View, Text, StyleSheet, Platform } from "react-native";
import { colors } from "@/lib/theme";
import type { ScanSetup } from "@/lib/api";

const mono = Platform.OS === "ios" ? "Menlo" : "monospace";

export function SetupCard({ setup: s }: { setup: ScanSetup }) {
  const isLong = s.direction === "LONG";
  const slPct = Math.abs(s.stop_loss - s.entry_price) / s.entry_price * 100;
  const tp1Pct = Math.abs(s.take_profit_1 - s.entry_price) / s.entry_price * 100;

  return (
    <View style={[st.card, { borderColor: isLong ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)" }]}>
      {/* Header */}
      <View style={st.header}>
        <Text style={[st.dir, { color: isLong ? colors.green : colors.red }]}>
          {isLong ? "🟢" : "🔴"} {s.direction}
        </Text>
        <Text style={st.setup}>{s.setup_type.replace(/_/g, " ")}</Text>
        <View style={{ flex: 1 }} />
        <Text style={st.conf}>Conf {(s.confidence * 100).toFixed(0)}%</Text>
        <Text style={st.rr}>R:R {s.risk_reward?.toFixed(1) || "—"}x</Text>
      </View>

      {/* Price Grid */}
      <View style={st.grid}>
        <PriceBox label="Entry" value={s.entry_price} />
        <PriceBox label={`SL (${slPct.toFixed(1)}%)`} value={s.stop_loss} color={colors.red} />
        <PriceBox label={`TP1 (${tp1Pct.toFixed(1)}%)`} value={s.take_profit_1} color={colors.green} />
      </View>

      {/* Reasoning */}
      {s.reasoning?.length > 0 && (
        <Text style={st.reasoning} numberOfLines={2}>
          {s.reasoning.slice(0, 2).join(" · ")}
        </Text>
      )}
    </View>
  );
}

function PriceBox({ label, value, color }: { label: string; value: number; color?: string }) {
  const fmt = value < 1 ? value.toFixed(5) : value < 100 ? value.toFixed(2) : value.toLocaleString();
  return (
    <View style={st.priceBox}>
      <Text style={[st.priceLabel, color ? { color } : null]}>{label}</Text>
      <Text style={[st.priceValue, { fontFamily: mono }, color ? { color } : null]}>${fmt}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 10,
    borderWidth: 1,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  dir: { fontSize: 14, fontWeight: "800" },
  setup: { fontSize: 10, color: colors.textMuted, backgroundColor: "rgba(255,255,255,0.05)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  conf: { fontSize: 10, color: colors.text, fontWeight: "700" },
  rr: { fontSize: 10, color: colors.amber, fontWeight: "700", marginLeft: 6 },
  grid: { flexDirection: "row", gap: 6 },
  priceBox: {
    flex: 1, backgroundColor: "rgba(255,255,255,0.03)", borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 6,
  },
  priceLabel: { fontSize: 9, color: colors.textMuted, marginBottom: 2 },
  priceValue: { fontSize: 12, color: colors.text, fontWeight: "600" },
  reasoning: { fontSize: 9, color: colors.textMuted, marginTop: 8, lineHeight: 14 },
});
