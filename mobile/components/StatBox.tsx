import { View, Text, StyleSheet } from "react-native";
import { colors } from "@/lib/theme";

export function StatBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={s.box}>
      <Text style={s.label}>{label}</Text>
      <Text style={[s.value, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    flex: 1, backgroundColor: colors.card, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: colors.border, alignItems: "center",
  },
  label: { fontSize: 10, color: colors.textMuted, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  value: { fontSize: 18, fontWeight: "800", color: colors.text, marginTop: 4 },
});
