import { useState, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, RefreshControl, Alert,
  StyleSheet, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, BotStatus } from "@/lib/api";
import { usePolling } from "@/hooks/usePolling";
import { colors } from "@/lib/theme";
import { PositionCard } from "@/components/PositionCard";
import { StatBox } from "@/components/StatBox";

const BOT_CONFIG = {
  mode: "paper",
  portfolio_usdt: 5000,
  symbols: ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE"],
  timeframes: ["4h", "1h", "15m"],
  leverage: 1,
  market_type: "futures",
  auto_quote_select: true,
  min_confidence: 0.50,
  min_risk_reward: 1.5,
  max_open_positions: 10,
  max_daily_trades: 50,
  scan_interval_seconds: 120,
  confluence_mode: "OR",
  min_confluence: 1,
  max_drawdown_pct: 15,
  cooldown_after_loss_seconds: 300,
  monthly_target_pct: 0,
};

export default function BotTab() {
  const { data: status, loading, refresh } = usePolling<BotStatus>(api.botStatus, 5000);
  const [acting, setActing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const startBot = async (config: typeof BOT_CONFIG) => {
    setActing(true);
    try {
      await api.botStart(config);
      await refresh();
    } catch (e) {
      Alert.alert("Error", String(e));
    }
    setActing(false);
  };

  const handleStart = async () => {
    // If someone changes BOT_CONFIG to live, require explicit confirmation
    if (BOT_CONFIG.mode === "live") {
      Alert.alert(
        "Live Trading",
        "You are about to start LIVE trading with real funds. Are you sure?",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Start Live", style: "destructive", onPress: () => startBot(BOT_CONFIG) },
        ],
      );
      return;
    }
    await startBot(BOT_CONFIG);
  };

  const handleStop = async () => {
    Alert.alert("Stop Bot", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Stop", style: "destructive",
        onPress: async () => {
          setActing(true);
          try { await api.botStop(); await refresh(); } catch {}
          setActing(false);
        },
      },
    ]);
  };

  const handleCloseAll = async () => {
    Alert.alert("Close All Positions", "This will close ALL positions and cancel ALL orders.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Close All", style: "destructive",
        onPress: async () => {
          setActing(true);
          try { await api.botCloseAll(); await refresh(); } catch {}
          setActing(false);
        },
      },
    ]);
  };

  const w = status?.wallet;
  const positions = w?.positions || [];
  const totalPnl = positions.reduce((s, p) => s + p.unrealized_pnl, 0);

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        style={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.cyan} />}
      >
        {/* Header */}
        <View style={s.header}>
          <Text style={s.title}>u2Algo Bot</Text>
          <View style={[s.badge, { backgroundColor: status?.is_running ? colors.greenDim : colors.redDim }]}>
            <View style={[s.dot, { backgroundColor: status?.is_running ? colors.green : colors.red }]} />
            <Text style={[s.badgeText, { color: status?.is_running ? colors.green : colors.red }]}>
              {status?.is_running ? "LIVE" : "OFF"}
            </Text>
          </View>
        </View>

        {/* Controls */}
        <View style={s.controls}>
          {!status?.is_running ? (
            <TouchableOpacity style={[s.btn, s.btnGreen]} onPress={handleStart} disabled={acting}>
              {acting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.btnText}>▶ Start Bot</Text>}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[s.btn, s.btnRed]} onPress={handleStop} disabled={acting}>
              <Text style={s.btnText}>⏹ Stop</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[s.btn, s.btnAmber]} onPress={handleCloseAll} disabled={acting}>
            <Text style={s.btnText}>🔴 Close All</Text>
          </TouchableOpacity>
        </View>

        {/* Stats */}
        {loading && !status ? (
          <ActivityIndicator color={colors.cyan} size="large" style={{ marginTop: 40 }} />
        ) : status ? (
          <>
            <View style={s.statsRow}>
              <StatBox label="Portfolio" value={`$${w?.total_wallet_balance?.toFixed(0) || "—"}`} />
              <StatBox label="Available" value={`$${w?.available_balance?.toFixed(0) || "—"}`} />
              <StatBox label="Positions" value={String(w?.position_count || 0)} />
            </View>
            <View style={s.statsRow}>
              <StatBox label="Active" value={String(status.active_trades)} color={colors.cyan} />
              <StatBox label="Today" value={String(status.daily_trades)} />
              <StatBox
                label="PnL"
                value={`${totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)}`}
                color={totalPnl >= 0 ? colors.green : colors.red}
              />
            </View>

            {/* Positions */}
            {positions.length > 0 && (
              <View style={s.section}>
                <Text style={s.sectionTitle}>Open Positions ({positions.length})</Text>
                {positions.map((pos) => (
                  <PositionCard key={pos.symbol} position={pos} />
                ))}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, paddingHorizontal: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8, marginBottom: 16 },
  title: { fontSize: 24, fontWeight: "800", color: colors.text },
  badge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  badgeText: { fontSize: 11, fontWeight: "700" },
  controls: { flexDirection: "row", gap: 8, marginBottom: 16 },
  btn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  btnGreen: { backgroundColor: colors.green },
  btnRed: { backgroundColor: colors.red },
  btnAmber: { backgroundColor: colors.amber },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  section: { marginTop: 16 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.textSecondary, marginBottom: 8 },
});
