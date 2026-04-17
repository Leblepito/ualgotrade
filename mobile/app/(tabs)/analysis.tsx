import { useState, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api, ScanSetup } from "@/lib/api";
import { colors } from "@/lib/theme";
import { SetupCard } from "@/components/SetupCard";

const SYMBOLS = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT", "DOGEUSDT"];
const TIMEFRAMES = ["15m", "1h", "4h"];

export default function AnalysisTab() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [tf, setTf] = useState("1h");
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState<ScanSetup[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleScan = useCallback(async () => {
    setScanning(true);
    setResults([]);
    setError(null);
    try {
      const data = await api.scan(symbol, tf);
      if (data.setups?.length > 0) setResults(data.setups);
      else setError(`No setups for ${symbol} ${tf}`);
    } catch {
      setError("Scan failed");
    }
    setScanning(false);
  }, [symbol, tf]);

  const coin = (s: string) => s.replace("USDT", "");

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll}>
        <Text style={s.title}>EW+SMC Analysis</Text>

        {/* Symbol Select */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.row}>
          {SYMBOLS.map((sym) => (
            <TouchableOpacity
              key={sym}
              style={[s.chip, symbol === sym && s.chipActive]}
              onPress={() => setSymbol(sym)}
            >
              <Text style={[s.chipText, symbol === sym && s.chipTextActive]}>{coin(sym)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Timeframe Select */}
        <View style={[s.row, { gap: 6 }]}>
          {TIMEFRAMES.map((t) => (
            <TouchableOpacity
              key={t}
              style={[s.tfBtn, tf === t && s.tfActive]}
              onPress={() => setTf(t)}
            >
              <Text style={[s.tfText, tf === t && s.tfTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={s.scanBtn} onPress={handleScan} disabled={scanning}>
            {scanning ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={s.scanBtnText}>🔍 Scan {coin(symbol)}</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Results */}
        {error && (
          <View style={s.emptyCard}>
            <Text style={s.emptyText}>{error}</Text>
          </View>
        )}
        {results.map((setup, i) => (
          <SetupCard key={i} setup={setup} />
        ))}
        {!scanning && results.length === 0 && !error && (
          <View style={s.emptyCard}>
            <Text style={{ fontSize: 32, marginBottom: 8 }}>🔍</Text>
            <Text style={s.emptyTitle}>Run EW+SMC Scan</Text>
            <Text style={s.emptyText}>Select a coin and timeframe, then tap Scan</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 24, fontWeight: "800", color: colors.text, marginTop: 8, marginBottom: 12 },
  row: { flexDirection: "row", marginBottom: 12 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, marginRight: 6,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.cyanDim, borderColor: colors.cyan },
  chipText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  chipTextActive: { color: colors.cyan },
  tfBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
  },
  tfActive: { backgroundColor: colors.amberDim, borderColor: colors.amber },
  tfText: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  tfTextActive: { color: colors.amber },
  scanBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center",
    backgroundColor: colors.cyan, marginLeft: 6,
  },
  scanBtnText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  emptyCard: {
    alignItems: "center", paddingVertical: 40, borderRadius: 16,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, marginTop: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 4 },
  emptyText: { fontSize: 12, color: colors.textMuted, textAlign: "center" },
});
