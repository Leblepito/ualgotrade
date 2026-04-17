using System.Collections.Generic;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.Application.Interfaces
{
    public interface IConfluenceService
    {
        /// <summary>
        /// Merges signal lists from multiple indicators using the specified confluence logic.
        /// </summary>
        /// <param name="signalSets">One list of TradingSignals per indicator/strategy.</param>
        /// <param name="confluenceMode">AND, OR, or THRESHOLD.</param>
        /// <param name="minConfluence">For THRESHOLD mode: minimum agreeing sets.</param>
        /// <param name="toleranceBars">How many bars apart signals can be and still count as "same time".</param>
        List<TradingSignal> MergeSignals(
            List<List<TradingSignal>> signalSets,
            string confluenceMode,
            int minConfluence,
            int toleranceBars = 2);
    }
}
