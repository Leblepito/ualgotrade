using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Services;
using Microsoft.Extensions.Logging;
using Npgsql;
using NpgsqlTypes;
using System.Text.Json;

namespace FinancePlatform.API.Controllers
{
    /// <summary>
    /// Marketplace — browse, buy, rent indicators/bots/strategies.
    /// Buy/rent endpoints require Pro or Premium subscription.
    /// Platform commission: 20% on all transactions (seller receives 80%).
    /// </summary>
    [ApiController]
    [Route("api/marketplace")]
    public class MarketplaceController : ControllerBase
    {
        private readonly NpgsqlDataSource _db;
        private readonly ILogger<MarketplaceController> _logger;
        private readonly PostgresAuthRepository _repo;

        /// <summary>Platform commission percentage on marketplace sales.</summary>
        private const decimal PlatformFeePct = 20.0m;

        /// <summary>Default rent duration in days.</summary>
        private const int DefaultRentDays = 30;

        public MarketplaceController(NpgsqlDataSource db, ILogger<MarketplaceController> logger, PostgresAuthRepository repo)
        {
            _db = db;
            _logger = logger;
            _repo = repo;
        }

        // ── Helpers ──────────────────────────────────────────────────────────

        /// <summary>
        /// Verifies the user has an active Pro or Premium subscription.
        /// Returns the plan code or null if unauthorized.
        /// </summary>
        private async Task<string?> RequireProOrPremiumAsync(Guid userId, CancellationToken ct)
        {
            var (planCode, _, _) = await _repo.GetEntitlementAsync(userId, ct);
            if (planCode is "pro" or "premium")
                return planCode;
            return null;
        }

        /// <summary>Get all available indicators in the marketplace.</summary>
        [HttpGet("indicators")]
        public async Task<IActionResult> GetIndicators([FromQuery] string? category = null, CancellationToken ct = default)
        {
            Guid? userId = null;
            try { userId = AuthService.GetUserId(User); }
            catch (Exception ex) { _logger.LogDebug(ex, "Anonymous access — could not resolve userId"); }

            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();

            var sql = @"
                SELECT ic.id, ic.slug, ic.name, ic.description, ic.category, ic.provider,
                       ic.price_usd, ic.is_free, ic.is_subscription, ic.min_plan,
                       ic.icon_emoji, ic.preview_image, ic.features_json,
                       ic.rating_avg, ic.rating_count, ic.download_count,
                       CASE WHEN uip.id IS NOT NULL THEN true ELSE false END AS is_owned
                FROM indicator_catalog ic
                LEFT JOIN user_indicator_purchase uip ON uip.indicator_id = ic.id AND uip.user_id = $1 AND uip.is_active = true
                WHERE ic.is_published = true";

            cmd.Parameters.AddWithValue(userId.HasValue ? (object)userId.Value : DBNull.Value);

            if (!string.IsNullOrEmpty(category))
            {
                sql += " AND ic.category = $2";
                cmd.Parameters.AddWithValue(category);
            }

            sql += " ORDER BY ic.is_free DESC, ic.download_count DESC, ic.name ASC";
            cmd.CommandText = sql;

            var indicators = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                var featuresJson = reader.IsDBNull(12) ? "[]" : reader.GetString(12);
                var features = JsonSerializer.Deserialize<List<string>>(featuresJson) ?? new List<string>();

                indicators.Add(new
                {
                    id = reader.GetGuid(0),
                    slug = reader.GetString(1),
                    name = reader.GetString(2),
                    description = reader.IsDBNull(3) ? null : reader.GetString(3),
                    category = reader.GetString(4),
                    provider = reader.GetString(5),
                    priceUsd = reader.GetDecimal(6),
                    isFree = reader.GetBoolean(7),
                    isSubscription = reader.GetBoolean(8),
                    minPlan = reader.GetString(9),
                    iconEmoji = reader.GetString(10),
                    previewImage = reader.IsDBNull(11) ? null : reader.GetString(11),
                    features,
                    ratingAvg = reader.GetDecimal(13),
                    ratingCount = reader.GetInt32(14),
                    downloadCount = reader.GetInt32(15),
                    isOwned = reader.GetBoolean(16),
                });
            }

            return Ok(indicators);
        }

        /// <summary>Get a single indicator details.</summary>
        [HttpGet("indicators/{slug}")]
        public async Task<IActionResult> GetIndicatorBySlug(string slug, CancellationToken ct)
        {
            Guid? userId = null;
            try { userId = AuthService.GetUserId(User); }
            catch (Exception ex) { _logger.LogDebug(ex, "Anonymous access — could not resolve userId"); }

            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT ic.id, ic.slug, ic.name, ic.description, ic.category, ic.provider,
                       ic.price_usd, ic.is_free, ic.is_subscription, ic.min_plan,
                       ic.icon_emoji, ic.preview_image, ic.features_json,
                       ic.rating_avg, ic.rating_count, ic.download_count,
                       CASE WHEN uip.id IS NOT NULL THEN true ELSE false END AS is_owned
                FROM indicator_catalog ic
                LEFT JOIN user_indicator_purchase uip ON uip.indicator_id = ic.id AND uip.user_id = $1 AND uip.is_active = true
                WHERE ic.slug = $2 AND ic.is_published = true";
            cmd.Parameters.AddWithValue(userId.HasValue ? (object)userId.Value : DBNull.Value);
            cmd.Parameters.AddWithValue(slug);

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return NotFound(new { error = "Indicator not found." });

            var featuresJson = reader.IsDBNull(12) ? "[]" : reader.GetString(12);
            var features = JsonSerializer.Deserialize<List<string>>(featuresJson) ?? new List<string>();

            // Capture all fields before closing the reader
            var itemId        = reader.GetGuid(0);
            var itemSlug      = reader.GetString(1);
            var itemName      = reader.GetString(2);
            var itemDesc      = reader.IsDBNull(3) ? null : reader.GetString(3);
            var itemCategory  = reader.GetString(4);
            var itemProvider  = reader.GetString(5);
            var itemPriceUsd  = reader.GetDecimal(6);
            var itemIsFree    = reader.GetBoolean(7);
            var itemIsSub     = reader.GetBoolean(8);
            var itemMinPlan   = reader.GetString(9);
            var itemIcon      = reader.GetString(10);
            var itemPreview   = reader.IsDBNull(11) ? null : reader.GetString(11);
            var itemRatingAvg = reader.GetDecimal(13);
            var itemRatingCnt = reader.GetInt32(14);
            var itemDlCount   = reader.GetInt32(15);
            var itemIsOwned   = reader.GetBoolean(16);

            await reader.CloseAsync();

            // Get reviews
            await using var reviewCmd = conn.CreateCommand();
            reviewCmd.CommandText = @"
                SELECT ir.rating, ir.review_text, ir.created_at
                FROM indicator_review ir
                JOIN indicator_catalog ic ON ic.id = ir.indicator_id
                WHERE ic.slug = $1
                ORDER BY ir.created_at DESC LIMIT 20";
            reviewCmd.Parameters.AddWithValue(slug);

            var reviews = new List<object>();
            await using var reviewReader = await reviewCmd.ExecuteReaderAsync(ct);
            while (await reviewReader.ReadAsync(ct))
            {
                reviews.Add(new
                {
                    rating = reviewReader.GetInt32(0),
                    reviewText = reviewReader.IsDBNull(1) ? null : reviewReader.GetString(1),
                    createdAt = reviewReader.GetDateTime(2),
                });
            }

            return Ok(new
            {
                id = itemId,
                slug = itemSlug,
                name = itemName,
                description = itemDesc,
                category = itemCategory,
                provider = itemProvider,
                priceUsd = itemPriceUsd,
                isFree = itemIsFree,
                isSubscription = itemIsSub,
                minPlan = itemMinPlan,
                iconEmoji = itemIcon,
                previewImage = itemPreview,
                features,
                ratingAvg = itemRatingAvg,
                ratingCount = itemRatingCnt,
                downloadCount = itemDlCount,
                isOwned = itemIsOwned,
                reviews,
            });
        }

        /// <summary>Purchase an indicator.</summary>
        [HttpPost("purchase")]
        [Authorize]
        public async Task<IActionResult> PurchaseIndicator([FromBody] PurchaseRequest request, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request?.IndicatorSlug))
                return BadRequest(new { error = "IndicatorSlug is required." });

            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);

            // Get indicator
            await using var indCmd = conn.CreateCommand();
            indCmd.CommandText = "SELECT id, price_usd, is_free FROM indicator_catalog WHERE slug = $1 AND is_published = true";
            indCmd.Parameters.AddWithValue(request.IndicatorSlug);

            await using var indReader = await indCmd.ExecuteReaderAsync(ct);
            if (!await indReader.ReadAsync(ct))
                return NotFound(new { error = "Indicator not found." });

            var indicatorId = indReader.GetGuid(0);
            var price = indReader.GetDecimal(1);
            var isFree = indReader.GetBoolean(2);
            await indReader.CloseAsync();

            // Check if already owned
            await using var checkCmd = conn.CreateCommand();
            checkCmd.CommandText = "SELECT id FROM user_indicator_purchase WHERE user_id = $1 AND indicator_id = $2 AND is_active = true";
            checkCmd.Parameters.AddWithValue(userId);
            checkCmd.Parameters.AddWithValue(indicatorId);
            var existing = await checkCmd.ExecuteScalarAsync(ct);
            if (existing != null)
                return Conflict(new { error = "You already own this indicator." });

            // Create purchase record
            var purchaseType = isFree ? "free_tier" : "one_time";
            await using var purchaseCmd = conn.CreateCommand();
            purchaseCmd.CommandText = @"
                INSERT INTO user_indicator_purchase (user_id, indicator_id, purchase_type, amount_usd, payment_ref)
                VALUES ($1, $2, $3, $4, $5)
                RETURNING id";
            purchaseCmd.Parameters.AddWithValue(userId);
            purchaseCmd.Parameters.AddWithValue(indicatorId);
            purchaseCmd.Parameters.AddWithValue(purchaseType);
            purchaseCmd.Parameters.AddWithValue(isFree ? 0m : price);
            purchaseCmd.Parameters.AddWithValue(request.PaymentRef ?? "pending");

            var purchaseResult = await purchaseCmd.ExecuteScalarAsync(ct);
            if (purchaseResult is not Guid purchaseId)
                return StatusCode(500, new { error = "Failed to create purchase record." });

            // Increment download count
            await using var dlCmd = conn.CreateCommand();
            dlCmd.CommandText = "UPDATE indicator_catalog SET download_count = download_count + 1 WHERE id = $1";
            dlCmd.Parameters.AddWithValue(indicatorId);
            await dlCmd.ExecuteNonQueryAsync(ct);

            return Ok(new { purchaseId, indicatorSlug = request.IndicatorSlug, purchased = true });
        }

        /// <summary>Get user's purchased indicators.</summary>
        [HttpGet("my-indicators")]
        [Authorize]
        public async Task<IActionResult> GetMyIndicators(CancellationToken ct)
        {
            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT ic.slug, ic.name, ic.icon_emoji, ic.category,
                       uip.purchase_type, uip.purchased_at, uip.expires_at
                FROM user_indicator_purchase uip
                JOIN indicator_catalog ic ON ic.id = uip.indicator_id
                WHERE uip.user_id = $1 AND uip.is_active = true
                ORDER BY uip.purchased_at DESC";
            cmd.Parameters.AddWithValue(userId);

            var indicators = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                indicators.Add(new
                {
                    slug = reader.GetString(0),
                    name = reader.GetString(1),
                    iconEmoji = reader.GetString(2),
                    category = reader.GetString(3),
                    purchaseType = reader.GetString(4),
                    purchasedAt = reader.GetDateTime(5),
                    expiresAt = reader.IsDBNull(6) ? (DateTime?)null : reader.GetDateTime(6),
                });
            }

            return Ok(indicators);
        }

        /// <summary>Submit a review for an indicator.</summary>
        [HttpPost("review")]
        [Authorize]
        public async Task<IActionResult> SubmitReview([FromBody] ReviewRequest request, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request?.IndicatorSlug) || request.Rating < 1 || request.Rating > 5)
                return BadRequest(new { error = "Valid indicatorSlug and rating (1-5) are required." });

            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);

            // Get indicator id
            await using var indCmd = conn.CreateCommand();
            indCmd.CommandText = "SELECT id FROM indicator_catalog WHERE slug = $1";
            indCmd.Parameters.AddWithValue(request.IndicatorSlug);
            var indicatorId = (Guid?)await indCmd.ExecuteScalarAsync(ct);
            if (!indicatorId.HasValue)
                return NotFound(new { error = "Indicator not found." });

            // Upsert review
            await using var reviewCmd = conn.CreateCommand();
            reviewCmd.CommandText = @"
                INSERT INTO indicator_review (user_id, indicator_id, rating, review_text)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (user_id, indicator_id) DO UPDATE SET rating = $3, review_text = $4
                RETURNING id";
            reviewCmd.Parameters.AddWithValue(userId);
            reviewCmd.Parameters.AddWithValue(indicatorId.Value);
            reviewCmd.Parameters.AddWithValue(request.Rating);
            reviewCmd.Parameters.AddWithValue((object?)request.ReviewText ?? DBNull.Value);
            var reviewId = await reviewCmd.ExecuteScalarAsync(ct);

            // Update avg rating
            await using var avgCmd = conn.CreateCommand();
            avgCmd.CommandText = @"
                UPDATE indicator_catalog SET
                    rating_avg = (SELECT AVG(rating)::NUMERIC(3,2) FROM indicator_review WHERE indicator_id = $1),
                    rating_count = (SELECT COUNT(*) FROM indicator_review WHERE indicator_id = $1)
                WHERE id = $1";
            avgCmd.Parameters.AddWithValue(indicatorId.Value);
            await avgCmd.ExecuteNonQueryAsync(ct);

            return Ok(new { reviewId, submitted = true });
        }

        // ── Buy Endpoint ─────────────────────────────────────────────────────

        /// <summary>
        /// Buy an indicator, bot, or strategy from the marketplace.
        /// Requires Pro or Premium subscription.
        /// Records marketplace_transaction with platform commission (20%).
        /// </summary>
        [HttpPost("buy")]
        [Authorize]
        public async Task<IActionResult> Buy([FromBody] MarketplaceBuyRequest request, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request?.ListingType) || string.IsNullOrWhiteSpace(request?.ListingSlug))
                return BadRequest(new { error = "listingType and listingSlug are required." });

            if (request.ListingType is not "indicator" and not "bot" and not "strategy")
                return BadRequest(new { error = "listingType must be 'indicator', 'bot', or 'strategy'." });

            var userId = AuthService.GetUserId(User);

            // Plan gate: Pro or Premium required
            var planCode = await RequireProOrPremiumAsync(userId, ct);
            if (planCode is null)
                return StatusCode(403, new { error = "Marketplace purchases require an active Pro or Premium subscription." });

            await using var conn = await _db.OpenConnectionAsync(ct);

            // Resolve listing
            var (listingId, price, sellerId, listingName) = await ResolveListing(conn, request.ListingType, request.ListingSlug, ct);
            if (listingId is null)
                return NotFound(new { error = $"{request.ListingType} not found." });

            // Duplicate check: already bought this listing?
            await using var dupCmd = conn.CreateCommand();
            dupCmd.CommandText = @"
                SELECT id FROM marketplace_transactions
                WHERE buyer_id = $1 AND listing_type = $2 AND listing_id = $3
                  AND transaction_type = 'buy' AND status IN ('pending', 'completed')";
            dupCmd.Parameters.AddWithValue(userId);
            dupCmd.Parameters.AddWithValue(request.ListingType);
            dupCmd.Parameters.AddWithValue(listingId.Value);
            var existingTx = await dupCmd.ExecuteScalarAsync(ct);
            if (existingTx is not null)
                return Conflict(new { error = "You already own this item." });

            // Calculate commission
            var platformFee = Math.Round(price * PlatformFeePct / 100m, 2);
            var sellerPayout = price - platformFee;

            // Insert marketplace_transaction
            await using var txCmd = conn.CreateCommand();
            txCmd.CommandText = @"
                INSERT INTO marketplace_transactions
                  (buyer_id, seller_id, listing_type, listing_id, transaction_type,
                   amount_usd, platform_fee_usd, seller_payout_usd, fee_pct,
                   payment_ref, status)
                VALUES ($1, $2, $3, $4, 'buy', $5, $6, $7, $8, $9, 'completed')
                RETURNING id";
            txCmd.Parameters.AddWithValue(userId);
            txCmd.Parameters.AddWithValue((object?)sellerId ?? DBNull.Value);
            txCmd.Parameters.AddWithValue(request.ListingType);
            txCmd.Parameters.AddWithValue(listingId.Value);
            txCmd.Parameters.AddWithValue(price);
            txCmd.Parameters.AddWithValue(platformFee);
            txCmd.Parameters.AddWithValue(sellerPayout);
            txCmd.Parameters.AddWithValue(PlatformFeePct);
            txCmd.Parameters.AddWithValue(request.PaymentRef ?? $"internal_{Guid.NewGuid():N}");
            var transactionId = (Guid)(await txCmd.ExecuteScalarAsync(ct))!;

            // Also create ownership record in the appropriate table
            await CreateOwnershipRecord(conn, request.ListingType, listingId.Value, userId, price, ct);

            // Update download/subscriber count
            await IncrementListingCounter(conn, request.ListingType, listingId.Value, ct);

            _logger.LogInformation(
                "Marketplace buy: user={UserId}, type={Type}, slug={Slug}, amount={Amount}, fee={Fee}",
                userId, request.ListingType, request.ListingSlug, price, platformFee);

            return Ok(new
            {
                transactionId,
                listingType = request.ListingType,
                listingSlug = request.ListingSlug,
                listingName,
                amountUsd = price,
                platformFeeUsd = platformFee,
                sellerPayoutUsd = sellerPayout,
                transactionType = "buy",
                status = "completed",
            });
        }

        // ── Rent Endpoint ────────────────────────────────────────────────────

        /// <summary>
        /// Rent an indicator, bot, or strategy for a limited period (default 30 days).
        /// Requires Pro or Premium subscription.
        /// </summary>
        [HttpPost("rent")]
        [Authorize]
        public async Task<IActionResult> Rent([FromBody] MarketplaceRentRequest request, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request?.ListingType) || string.IsNullOrWhiteSpace(request?.ListingSlug))
                return BadRequest(new { error = "listingType and listingSlug are required." });

            if (request.ListingType is not "indicator" and not "bot" and not "strategy")
                return BadRequest(new { error = "listingType must be 'indicator', 'bot', or 'strategy'." });

            var userId = AuthService.GetUserId(User);

            // Plan gate: Pro or Premium required
            var planCode = await RequireProOrPremiumAsync(userId, ct);
            if (planCode is null)
                return StatusCode(403, new { error = "Marketplace rentals require an active Pro or Premium subscription." });

            await using var conn = await _db.OpenConnectionAsync(ct);

            // Resolve listing
            var (listingId, fullPrice, sellerId, listingName) = await ResolveListing(conn, request.ListingType, request.ListingSlug, ct);
            if (listingId is null)
                return NotFound(new { error = $"{request.ListingType} not found." });

            // Rent price = 40% of full price (monthly rental)
            var rentDays = request.RentDays > 0 ? request.RentDays : DefaultRentDays;
            var rentPrice = Math.Round(fullPrice * 0.40m, 2);
            if (rentPrice < 1.00m) rentPrice = 1.00m; // Minimum rent price

            // Duplicate check: active rent for same listing?
            await using var dupCmd = conn.CreateCommand();
            dupCmd.CommandText = @"
                SELECT id FROM marketplace_transactions
                WHERE buyer_id = $1 AND listing_type = $2 AND listing_id = $3
                  AND transaction_type = 'rent' AND status = 'completed'
                  AND rent_expires_at > now()";
            dupCmd.Parameters.AddWithValue(userId);
            dupCmd.Parameters.AddWithValue(request.ListingType);
            dupCmd.Parameters.AddWithValue(listingId.Value);
            var existingRent = await dupCmd.ExecuteScalarAsync(ct);
            if (existingRent is not null)
                return Conflict(new { error = "You already have an active rental for this item." });

            // Calculate commission
            var platformFee = Math.Round(rentPrice * PlatformFeePct / 100m, 2);
            var sellerPayout = rentPrice - platformFee;
            var expiresAt = DateTime.UtcNow.AddDays(rentDays);

            // Insert marketplace_transaction
            await using var txCmd = conn.CreateCommand();
            txCmd.CommandText = @"
                INSERT INTO marketplace_transactions
                  (buyer_id, seller_id, listing_type, listing_id, transaction_type,
                   amount_usd, platform_fee_usd, seller_payout_usd, fee_pct,
                   payment_ref, status, rent_expires_at)
                VALUES ($1, $2, $3, $4, 'rent', $5, $6, $7, $8, $9, 'completed', $10)
                RETURNING id";
            txCmd.Parameters.AddWithValue(userId);
            txCmd.Parameters.AddWithValue((object?)sellerId ?? DBNull.Value);
            txCmd.Parameters.AddWithValue(request.ListingType);
            txCmd.Parameters.AddWithValue(listingId.Value);
            txCmd.Parameters.AddWithValue(rentPrice);
            txCmd.Parameters.AddWithValue(platformFee);
            txCmd.Parameters.AddWithValue(sellerPayout);
            txCmd.Parameters.AddWithValue(PlatformFeePct);
            txCmd.Parameters.AddWithValue(request.PaymentRef ?? $"internal_{Guid.NewGuid():N}");
            txCmd.Parameters.AddWithValue(expiresAt);
            var transactionId = (Guid)(await txCmd.ExecuteScalarAsync(ct))!;

            // Create time-limited ownership record
            await CreateOwnershipRecord(conn, request.ListingType, listingId.Value, userId, rentPrice, ct, expiresAt);

            _logger.LogInformation(
                "Marketplace rent: user={UserId}, type={Type}, slug={Slug}, amount={Amount}, expires={Expires}",
                userId, request.ListingType, request.ListingSlug, rentPrice, expiresAt);

            return Ok(new
            {
                transactionId,
                listingType = request.ListingType,
                listingSlug = request.ListingSlug,
                listingName,
                amountUsd = rentPrice,
                platformFeeUsd = platformFee,
                sellerPayoutUsd = sellerPayout,
                transactionType = "rent",
                rentDays,
                expiresAt,
                status = "completed",
            });
        }

        // ── Performance Endpoint ─────────────────────────────────────────────

        /// <summary>
        /// Get real backtest and performance metrics for a marketplace listing.
        /// Returns aggregated backtest results + bot performance data.
        /// </summary>
        [HttpGet("{listingType}/{slug}/performance")]
        public async Task<IActionResult> GetListingPerformance(
            string listingType, string slug, CancellationToken ct)
        {
            if (listingType is not "indicator" and not "bot" and not "strategy")
                return BadRequest(new { error = "listingType must be 'indicator', 'bot', or 'strategy'." });

            await using var conn = await _db.OpenConnectionAsync(ct);

            if (listingType == "bot")
            {
                // Bot performance from bot_catalog + bot_performance + backtest_results
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    SELECT bc.id, bc.slug, bc.name, bc.backtest_results,
                           bc.rating_avg, bc.rating_count, bc.subscriber_count
                    FROM bot_catalog bc
                    WHERE bc.slug = $1 AND bc.is_published = true";
                cmd.Parameters.AddWithValue(slug);

                await using var reader = await cmd.ExecuteReaderAsync(ct);
                if (!await reader.ReadAsync(ct))
                    return NotFound(new { error = "Bot not found." });

                var botId = reader.GetGuid(0);
                var botSlug = reader.GetString(1);
                var botName = reader.GetString(2);
                var backtestJson = reader.IsDBNull(3) ? "{}" : reader.GetString(3);
                var ratingAvg = reader.GetDecimal(4);
                var ratingCount = reader.GetInt32(5);
                var subscriberCount = reader.GetInt32(6);
                await reader.CloseAsync();

                // Aggregate real performance data from bot_performance table
                await using var perfCmd = conn.CreateCommand();
                perfCmd.CommandText = @"
                    SELECT
                        COUNT(DISTINCT user_id) AS active_users,
                        SUM(trades_count) AS total_trades,
                        SUM(wins) AS total_wins,
                        SUM(losses) AS total_losses,
                        SUM(pnl_usd) AS total_pnl_usd,
                        AVG(pnl_pct) AS avg_pnl_pct,
                        MIN(max_drawdown) AS worst_drawdown,
                        MAX(period_date) AS last_activity
                    FROM bot_performance
                    WHERE bot_id = $1 AND period_date >= (CURRENT_DATE - INTERVAL '90 days')";
                perfCmd.Parameters.AddWithValue(botId);

                await using var perfReader = await perfCmd.ExecuteReaderAsync(ct);
                object? livePerformance = null;
                if (await perfReader.ReadAsync(ct) && !perfReader.IsDBNull(0))
                {
                    var totalTrades = perfReader.IsDBNull(1) ? 0 : perfReader.GetInt32(1);
                    var totalWins = perfReader.IsDBNull(2) ? 0 : perfReader.GetInt32(2);
                    livePerformance = new
                    {
                        activeUsers = perfReader.GetInt32(0),
                        totalTrades,
                        totalWins,
                        totalLosses = perfReader.IsDBNull(3) ? 0 : perfReader.GetInt32(3),
                        winRate = totalTrades > 0 ? Math.Round((decimal)totalWins / totalTrades * 100, 2) : 0m,
                        totalPnlUsd = perfReader.IsDBNull(4) ? 0m : perfReader.GetDecimal(4),
                        avgPnlPct = perfReader.IsDBNull(5) ? 0m : Math.Round(perfReader.GetDecimal(5), 4),
                        worstDrawdown = perfReader.IsDBNull(6) ? 0m : perfReader.GetDecimal(6),
                        lastActivity = perfReader.IsDBNull(7) ? (DateTime?)null : perfReader.GetDateTime(7),
                        period = "90d",
                    };
                }

                return Ok(new
                {
                    listingType = "bot",
                    slug = botSlug,
                    name = botName,
                    ratingAvg,
                    ratingCount,
                    subscriberCount,
                    backtestResults = JsonSerializer.Deserialize<object>(backtestJson),
                    livePerformance,
                });
            }

            if (listingType == "strategy")
            {
                // Strategy performance from strategies + backtest_results tables
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    SELECT s.id, s.name, s.status,
                           br.total_return, br.sharpe_ratio, br.sortino_ratio,
                           br.max_drawdown, br.win_rate, br.total_trades,
                           br.profit_factor, br.avg_win_pct, br.avg_loss_pct,
                           br.payoff_ratio, br.created_at AS backtest_date,
                           br.symbol, br.timeframe
                    FROM strategies s
                    LEFT JOIN backtest_results br ON br.strategy_id = s.id
                    WHERE s.name = $1 OR s.id::text = $1
                    ORDER BY br.created_at DESC
                    LIMIT 5";
                cmd.Parameters.AddWithValue(slug);

                var backtests = new List<object>();
                await using var reader = await cmd.ExecuteReaderAsync(ct);
                string? strategyName = null;
                string? strategyStatus = null;

                while (await reader.ReadAsync(ct))
                {
                    strategyName ??= reader.IsDBNull(1) ? null : reader.GetString(1);
                    strategyStatus ??= reader.IsDBNull(2) ? null : reader.GetString(2);

                    if (!reader.IsDBNull(3))
                    {
                        backtests.Add(new
                        {
                            totalReturn = reader.GetDecimal(3),
                            sharpeRatio = reader.IsDBNull(4) ? (decimal?)null : reader.GetDecimal(4),
                            sortinoRatio = reader.IsDBNull(5) ? (decimal?)null : reader.GetDecimal(5),
                            maxDrawdown = reader.IsDBNull(6) ? (decimal?)null : reader.GetDecimal(6),
                            winRate = reader.IsDBNull(7) ? (decimal?)null : reader.GetDecimal(7),
                            totalTrades = reader.IsDBNull(8) ? (int?)null : reader.GetInt32(8),
                            profitFactor = reader.IsDBNull(9) ? (decimal?)null : reader.GetDecimal(9),
                            avgWinPct = reader.IsDBNull(10) ? (decimal?)null : reader.GetDecimal(10),
                            avgLossPct = reader.IsDBNull(11) ? (decimal?)null : reader.GetDecimal(11),
                            payoffRatio = reader.IsDBNull(12) ? (decimal?)null : reader.GetDecimal(12),
                            backtestDate = reader.IsDBNull(13) ? (DateTime?)null : reader.GetDateTime(13),
                            symbol = reader.IsDBNull(14) ? null : reader.GetString(14),
                            timeframe = reader.IsDBNull(15) ? null : reader.GetString(15),
                        });
                    }
                }

                if (strategyName is null)
                    return NotFound(new { error = "Strategy not found." });

                return Ok(new
                {
                    listingType = "strategy",
                    slug,
                    name = strategyName,
                    status = strategyStatus,
                    backtestCount = backtests.Count,
                    backtests,
                });
            }

            // Indicator performance — ratings, download count, review summary
            await using var indCmd = conn.CreateCommand();
            indCmd.CommandText = @"
                SELECT ic.id, ic.slug, ic.name, ic.rating_avg, ic.rating_count,
                       ic.download_count, ic.features_json
                FROM indicator_catalog ic
                WHERE ic.slug = $1 AND ic.is_published = true";
            indCmd.Parameters.AddWithValue(slug);

            await using var indReader = await indCmd.ExecuteReaderAsync(ct);
            if (!await indReader.ReadAsync(ct))
                return NotFound(new { error = "Indicator not found." });

            var indId = indReader.GetGuid(0);
            var indSlug = indReader.GetString(1);
            var indName = indReader.GetString(2);
            var indRatingAvg = indReader.GetDecimal(3);
            var indRatingCount = indReader.GetInt32(4);
            var indDownloadCount = indReader.GetInt32(5);
            var indFeaturesJson = indReader.IsDBNull(6) ? "[]" : indReader.GetString(6);
            await indReader.CloseAsync();

            // Rating distribution
            await using var distCmd = conn.CreateCommand();
            distCmd.CommandText = @"
                SELECT rating, COUNT(*) AS cnt
                FROM indicator_review
                WHERE indicator_id = $1
                GROUP BY rating ORDER BY rating DESC";
            distCmd.Parameters.AddWithValue(indId);

            var ratingDistribution = new Dictionary<int, int>();
            await using var distReader = await distCmd.ExecuteReaderAsync(ct);
            while (await distReader.ReadAsync(ct))
                ratingDistribution[distReader.GetInt32(0)] = distReader.GetInt32(1);

            return Ok(new
            {
                listingType = "indicator",
                slug = indSlug,
                name = indName,
                ratingAvg = indRatingAvg,
                ratingCount = indRatingCount,
                downloadCount = indDownloadCount,
                features = JsonSerializer.Deserialize<List<string>>(indFeaturesJson),
                ratingDistribution,
            });
        }

        // ── My Purchases ─────────────────────────────────────────────────────

        /// <summary>
        /// Get all marketplace transactions for the current user (bought + rented).
        /// </summary>
        [HttpGet("my-purchases")]
        [Authorize]
        public async Task<IActionResult> GetMyPurchases(CancellationToken ct)
        {
            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT mt.id, mt.listing_type, mt.listing_id, mt.transaction_type,
                       mt.amount_usd, mt.status, mt.rent_expires_at, mt.created_at
                FROM marketplace_transactions mt
                WHERE mt.buyer_id = $1
                ORDER BY mt.created_at DESC
                LIMIT 50";
            cmd.Parameters.AddWithValue(userId);

            var purchases = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                purchases.Add(new
                {
                    id = reader.GetGuid(0),
                    listingType = reader.GetString(1),
                    listingId = reader.GetGuid(2),
                    transactionType = reader.GetString(3),
                    amountUsd = reader.GetDecimal(4),
                    status = reader.GetString(5),
                    rentExpiresAt = reader.IsDBNull(6) ? (DateTime?)null : reader.GetDateTime(6),
                    createdAt = reader.GetDateTime(7),
                    isActive = reader.GetString(5) == "completed"
                        && (reader.IsDBNull(6) || reader.GetDateTime(6) > DateTime.UtcNow),
                });
            }

            return Ok(purchases);
        }

        // ── Private helpers ──────────────────────────────────────────────────

        /// <summary>Resolves a listing by type and slug. Returns (id, price, sellerId, name).</summary>
        private static async Task<(Guid? id, decimal price, Guid? sellerId, string? name)> ResolveListing(
            NpgsqlConnection conn, string listingType, string slug, CancellationToken ct)
        {
            string tableName, slugCol, priceCol, nameCol;
            string? sellerCol;

            switch (listingType)
            {
                case "indicator":
                    tableName = "indicator_catalog";
                    slugCol = "slug";
                    priceCol = "price_usd";
                    nameCol = "name";
                    sellerCol = "creator_id";
                    break;
                case "bot":
                    tableName = "bot_catalog";
                    slugCol = "slug";
                    priceCol = "price_usd";
                    nameCol = "name";
                    sellerCol = null; // Platform-owned bots
                    break;
                case "strategy":
                    tableName = "strategies";
                    slugCol = "slug";
                    priceCol = "price_usd";
                    nameCol = "name";
                    sellerCol = "user_id";
                    break;
                default:
                    return (null, 0, null, null);
            }

            await using var cmd = conn.CreateCommand();
            var sellerSelect = sellerCol is not null ? $", {sellerCol}" : ", NULL::uuid";
            cmd.CommandText = $@"
                SELECT id, {priceCol}, {nameCol} {sellerSelect}
                FROM {tableName}
                WHERE {slugCol} = $1
                  AND is_published = true {(listingType == "strategy" ? "AND status != 'stopped'" : "")}
                LIMIT 1";
            cmd.Parameters.AddWithValue(slug);

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct))
                return (null, 0, null, null);

            var id = reader.GetGuid(0);
            var price = reader.GetDecimal(1);
            var name = reader.IsDBNull(2) ? null : reader.GetString(2);
            var sellerId = reader.IsDBNull(3) ? (Guid?)null : reader.GetGuid(3);

            return (id, price, sellerId, name);
        }

        /// <summary>Creates an ownership record in the appropriate purchase table.</summary>
        private static async Task CreateOwnershipRecord(
            NpgsqlConnection conn, string listingType, Guid listingId, Guid userId,
            decimal amount, CancellationToken ct, DateTime? expiresAt = null)
        {
            if (listingType == "indicator")
            {
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    INSERT INTO user_indicator_purchase
                      (user_id, indicator_id, purchase_type, amount_usd, is_active, expires_at)
                    VALUES ($1, $2, $3, $4, true, $5)
                    ON CONFLICT (user_id, indicator_id) DO UPDATE
                    SET is_active = true, amount_usd = $4, expires_at = $5";
                cmd.Parameters.AddWithValue(userId);
                cmd.Parameters.AddWithValue(listingId);
                cmd.Parameters.AddWithValue(expiresAt.HasValue ? "subscription" : "one_time");
                cmd.Parameters.AddWithValue(amount);
                cmd.Parameters.AddWithValue((object?)expiresAt ?? DBNull.Value);
                await cmd.ExecuteNonQueryAsync(ct);
            }
            else if (listingType == "bot")
            {
                await using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    INSERT INTO user_bot_subscription
                      (user_id, bot_id, status, amount_usd, expires_at)
                    VALUES ($1, $2, 'active', $3, $4)
                    ON CONFLICT (user_id, bot_id) DO UPDATE
                    SET status = 'active', amount_usd = $3, expires_at = $4";
                cmd.Parameters.AddWithValue(userId);
                cmd.Parameters.AddWithValue(listingId);
                cmd.Parameters.AddWithValue(amount);
                cmd.Parameters.AddWithValue((object?)expiresAt ?? DBNull.Value);
                await cmd.ExecuteNonQueryAsync(ct);
            }
            // Strategy purchases tracked only via marketplace_transactions (no separate ownership table)
        }

        /// <summary>Increments download/subscriber count for the listing.</summary>
        private static async Task IncrementListingCounter(
            NpgsqlConnection conn, string listingType, Guid listingId, CancellationToken ct)
        {
            string sql = listingType switch
            {
                "indicator" => "UPDATE indicator_catalog SET download_count = download_count + 1 WHERE id = $1",
                "bot" => "UPDATE bot_catalog SET subscriber_count = subscriber_count + 1 WHERE id = $1",
                _ => ""
            };

            if (string.IsNullOrEmpty(sql)) return;

            await using var cmd = conn.CreateCommand();
            cmd.CommandText = sql;
            cmd.Parameters.AddWithValue(listingId);
            await cmd.ExecuteNonQueryAsync(ct);
        }
    }

    // ── Request DTOs ─────────────────────────────────────────────────────

    public class PurchaseRequest
    {
        public required string IndicatorSlug { get; set; }
        public string? PaymentRef { get; set; }
    }

    public class ReviewRequest
    {
        public required string IndicatorSlug { get; set; }
        public int Rating { get; set; }
        public string? ReviewText { get; set; }
    }

    public class MarketplaceBuyRequest
    {
        public required string ListingType { get; set; }
        public required string ListingSlug { get; set; }
        public string? PaymentRef { get; set; }
    }

    public class MarketplaceRentRequest
    {
        public required string ListingType { get; set; }
        public required string ListingSlug { get; set; }
        public int RentDays { get; set; } = 30;
        public string? PaymentRef { get; set; }
    }
}
