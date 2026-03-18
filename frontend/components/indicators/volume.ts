export interface VolumeDataPoint {
  time: number;
  value: number;
  color: string;
}

export function mapVolumeData(
  klines: { time: number; open: number; close: number; volume?: number }[],
  upColor = "rgba(34, 197, 94, 0.5)",
  downColor = "rgba(239, 68, 68, 0.5)"
): VolumeDataPoint[] {
  return klines.map((k) => ({
    time: k.time,
    value: k.volume ?? 0,
    color: k.close >= k.open ? upColor : downColor,
  }));
}
