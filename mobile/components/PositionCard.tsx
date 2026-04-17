import { View, Text, StyleSheet, Platform } from "react-native";
import { colors } from "@/lib/theme";
import type { Position } from "@/lib/api";

const mono = Platform.OS === "ios" ? "Menlo" : "monospace";

export function PositionCard({ position: p }: { position: Position }) {
  const isProfit = p.unrealized_pnl >= 0;
  const pnlPct = p.entry_price > 0
    ? (p.unrealized_pnl / (p.entry_price * p.position_amt / p.leverage)) * 100
    : 0;

  return (
    <View style={[s.card, { borderColor: isProfit ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)" }]}>
      <View style={s.top}>
        <View style={s.left}>
          <View style={[s.sideBadge, { backgroundColor: p.side === "LONG" ? colors.greenDim : colors.redDim }]}>
            <Text style={[s.sideText, { color: p.side === "LONG" ? colors.green : colors.red }]}>
              {p.side}
            </Text>
          </View>
          <Text style={s.symbol}>{p.symbol.replace("USDT", "")}</Text>
          <Text style={s.leverage}>{p.leverage}x</Text>
        </View>
        <View style={s.right}>
          <Text style={[s.pnl, { color: isProfit ? colors.green : colors.red }]}>
            {isProfit ? "+" : ""}{p.unrealized_pnl.toFixed(2)}
          </Text>
          <Text style={[s.pnlPct, { color: isProfit ? colors.green : colors.red }]}>
            {isProfit ? "+" : ""}{pnlPct.toFixed(2)}%
          </Text>
        </View>
      </View>
      <View style={s.details}>
        <Text style={s.detail}>Entry: <Text style={s.mono}>${p.entry_price.toLocaleString()}</Text></Text>
        <Text style={s.detail}>Mark: <Text style={s.mono}>${p.mark_price.toLocaleString()}</Text></Text>
        <Text style={s.detail}>Qty: {p.position_amt}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: 14, padding: 14, marginBottom: 8,
    borderWidth: 1,
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  left: { flexDirection: "row", alignItems: "center", gap: 8 },
  right: { alignItems: "flex-end" },
  sideBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  sideText: { fontSize: 10, fontWeight: "800" },
  symbol: { fontSize: 15, fontWeight: "800", color: colors.text },
  leverage: { fontSize: 11, color: colors.textMuted },
  pnl: { fontSize: 15, fontWeight: "800", fontFamily: mono },
  pnlPct: { fontSize: 10, fontWeight: "600" },
  details: { flexDirection: "row", gap: 12, marginTop: 8 },
  detail: { fontSize: 10, color: colors.textMuted },
  mono: { fontFamily: mono, color: colors.textSecondary },
});
