using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.Application.Interfaces;

public interface ICopyTradeService
{
    Task<CopyTradeSubscription> SubscribeAsync(
        Guid followerId, Guid leaderId,
        decimal riskMultiplier, decimal maxPositionSize,
        CancellationToken ct = default);

    Task UnsubscribeAsync(Guid subscriptionId, Guid userId, CancellationToken ct = default);

    Task<List<CopyTradeSubscription>> GetSubscriptionsAsync(Guid userId, CancellationToken ct = default);

    Task<List<CopyTradeLeader>> GetLeadersAsync(int limit = 20, CancellationToken ct = default);

    Task<CopyTradeExecution> ExecuteCopyTradeAsync(
        Guid subscriptionId, Guid originalTradeId,
        string symbol, string side, decimal quantity,
        CancellationToken ct = default);
}
