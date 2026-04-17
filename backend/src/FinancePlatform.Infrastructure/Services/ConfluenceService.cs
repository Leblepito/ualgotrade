using System;
using System.Collections.Generic;
using System.Linq;
using FinancePlatform.Application.Interfaces;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.Infrastructure.Services
{
    public class ConfluenceService : IConfluenceService
    {
        public List<TradingSignal> MergeSignals(
            List<List<TradingSignal>> signalSets,
            string confluenceMode,
            int minConfluence,
            int toleranceBars = 2)
        {
            if (signalSets == null || signalSets.Count == 0)
                return new List<TradingSignal>();

            // Flatten: remove empty sets
            signalSets = signalSets.Where(s => s != null && s.Count > 0).ToList();
            if (signalSets.Count == 0)
                return new List<TradingSignal>();

            var mode = (confluenceMode ?? "AND").ToUpperInvariant();

            return mode switch
            {
                "OR" => MergeOR(signalSets),
                "THRESHOLD" => MergeTHRESHOLD(signalSets, minConfluence, toleranceBars),
                _ => MergeAND(signalSets, toleranceBars) // default AND
            };
        }

        /// <summary>OR: Union of all signals (de-duplicated by candle index proximity).</summary>
        private List<TradingSignal> MergeOR(List<List<TradingSignal>> signalSets)
        {
            var allSignals = signalSets.SelectMany(s => s).OrderBy(s => s.CandleIndex).ToList();

            // De-duplicate: keep the first signal per candle index window (±1 bar)
            var result = new List<TradingSignal>();
            int lastIndex = -5;

            foreach (var signal in allSignals)
            {
                if (signal.CandleIndex - lastIndex < 2)
                    continue;

                // Combine source info
                var nearbySignals = allSignals
                    .Where(s => Math.Abs(s.CandleIndex - signal.CandleIndex) <= 1 && s.Direction == signal.Direction)
                    .ToList();

                var sources = nearbySignals.Select(s => s.Source).Distinct();
                var merged = CloneSignal(signal);
                merged.Source = $"[OR] {string.Join(" + ", sources)}";
                result.Add(merged);
                lastIndex = signal.CandleIndex;
            }

            return result;
        }

        /// <summary>AND: Only emit a signal when ALL signal sets agree within toleranceBars window.</summary>
        private List<TradingSignal> MergeAND(List<List<TradingSignal>> signalSets, int toleranceBars)
        {
            if (signalSets.Count < 2)
                return signalSets.Count == 1 ? signalSets[0] : new List<TradingSignal>();

            // Use the first set as anchor, find matching signals in all other sets
            var anchor = signalSets[0];
            var result = new List<TradingSignal>();
            int lastMergedIndex = -10;

            foreach (var anchorSignal in anchor)
            {
                if (anchorSignal.CandleIndex - lastMergedIndex < 3)
                    continue;

                bool allAgree = true;
                var matchingSources = new List<string> { anchorSignal.Source };

                for (int i = 1; i < signalSets.Count; i++)
                {
                    var match = signalSets[i].FirstOrDefault(s =>
                        Math.Abs(s.CandleIndex - anchorSignal.CandleIndex) <= toleranceBars &&
                        s.Direction == anchorSignal.Direction);

                    if (match == null)
                    {
                        allAgree = false;
                        break;
                    }

                    matchingSources.Add(match.Source);
                }

                if (allAgree)
                {
                    var merged = CloneSignal(anchorSignal);
                    merged.Source = $"[AND {signalSets.Count}/{signalSets.Count}] {string.Join(" + ", matchingSources)}";
                    result.Add(merged);
                    lastMergedIndex = anchorSignal.CandleIndex;
                }
            }

            return result;
        }

        /// <summary>THRESHOLD: Emit a signal when at least minConfluence sets agree.</summary>
        private List<TradingSignal> MergeTHRESHOLD(List<List<TradingSignal>> signalSets, int minConfluence, int toleranceBars)
        {
            if (minConfluence < 1) minConfluence = 1;
            if (minConfluence > signalSets.Count) minConfluence = signalSets.Count;

            // Collect all candle indices that have signals
            var allSignals = signalSets.SelectMany((set, idx) => set.Select(s => (Signal: s, SetIndex: idx)))
                .OrderBy(x => x.Signal.CandleIndex)
                .ToList();

            var result = new List<TradingSignal>();
            int lastMergedIndex = -10;
            var processed = new HashSet<int>(); // candle indices already used

            foreach (var (signal, _) in allSignals)
            {
                if (processed.Contains(signal.CandleIndex))
                    continue;
                if (signal.CandleIndex - lastMergedIndex < 3)
                    continue;

                // Count how many distinct sets agree on this direction within tolerance
                var agreeingSets = new HashSet<int>();
                var matchingSources = new List<string>();

                for (int i = 0; i < signalSets.Count; i++)
                {
                    var match = signalSets[i].FirstOrDefault(s =>
                        Math.Abs(s.CandleIndex - signal.CandleIndex) <= toleranceBars &&
                        s.Direction == signal.Direction);

                    if (match != null)
                    {
                        agreeingSets.Add(i);
                        matchingSources.Add(match.Source);
                    }
                }

                if (agreeingSets.Count >= minConfluence)
                {
                    var merged = CloneSignal(signal);
                    merged.Source = $"[CONFLUENCE {agreeingSets.Count}/{signalSets.Count}] {string.Join(" + ", matchingSources)}";
                    result.Add(merged);
                    lastMergedIndex = signal.CandleIndex;

                    // Mark nearby indices as processed
                    for (int ci = signal.CandleIndex - toleranceBars; ci <= signal.CandleIndex + toleranceBars; ci++)
                        processed.Add(ci);
                }
            }

            return result;
        }

        private static TradingSignal CloneSignal(TradingSignal s)
        {
            return new TradingSignal
            {
                Date = s.Date,
                CandleIndex = s.CandleIndex,
                Direction = s.Direction,
                Price = s.Price,
                Source = s.Source,
                SuggestedStopLoss = s.SuggestedStopLoss,
                SuggestedTakeProfit = s.SuggestedTakeProfit,
                IndicatorType = s.IndicatorType,
                SignalType = s.SignalType,
            };
        }
    }
}
