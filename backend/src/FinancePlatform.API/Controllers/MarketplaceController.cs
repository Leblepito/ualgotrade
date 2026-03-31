using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Auth;
using Microsoft.Extensions.Logging;
using Npgsql;
using NpgsqlTypes;
using System.Text.Json;

namespace FinancePlatform.API.Controllers
{
    /// <summary>
    /// Indicator marketplace — browse, purchase, and manage indicators.
    /// </summary>
    [ApiController]
    [Route("api/marketplace")]
    public class MarketplaceController : ControllerBase
    {
        private readonly NpgsqlDataSource _db;
        private readonly ILogger<MarketplaceController> _logger;

        public MarketplaceController(NpgsqlDataSource db, ILogger<MarketplaceController> logger)
        {
            _db = db;
            _logger = logger;
        }

        /// <summary>Get all available indicators in the marketplace.</summary>
        [HttpGet("indicators")]
        public async Task<IActionResult> GetIndicators([FromQuery] string category = null, CancellationToken ct = default)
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

        /// <summary>Purchase an indicator using U2Coin balance.</summary>
        [HttpPost("purchase-with-coins")]
        [Authorize]
        public async Task<IActionResult> PurchaseWithCoins([FromBody] CoinPurchaseMarketplaceRequest request, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request?.IndicatorSlug))
                return BadRequest(new { error = "IndicatorSlug is required." });

            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);

            // Get indicator price
            await using var indCmd = conn.CreateCommand();
            indCmd.CommandText = "SELECT id, price_usd, is_free, coin_price FROM indicator_catalog WHERE slug = $1 AND is_published = true";
            indCmd.Parameters.AddWithValue(request.IndicatorSlug);

            await using var indReader = await indCmd.ExecuteReaderAsync(ct);
            if (!await indReader.ReadAsync(ct))
                return NotFound(new { error = "Indicator not found." });

            var indicatorId = indReader.GetGuid(0);
            var priceUsd = indReader.GetDecimal(1);
            var isFree = indReader.GetBoolean(2);
            // coin_price column may not exist yet — fall back to USD*100
            long coinCost = 0;
            if (!indReader.IsDBNull(3)) coinCost = (long)indReader.GetDecimal(3);
            else coinCost = isFree ? 0 : (long)(priceUsd * 100);
            await indReader.CloseAsync();

            // Atomic transaction: ownership check + debit + insert (prevents double-spend)
            await using var tx = await conn.BeginTransactionAsync(ct);

            // 1. Check ownership FIRST (inside transaction)
            await using var checkCmd = conn.CreateCommand();
            checkCmd.Transaction = tx;
            checkCmd.CommandText = "SELECT id FROM user_indicator_purchase WHERE user_id = $1 AND indicator_id = $2 AND is_active = true";
            checkCmd.Parameters.AddWithValue(userId);
            checkCmd.Parameters.AddWithValue(indicatorId);
            var existing = await checkCmd.ExecuteScalarAsync(ct);
            if (existing != null)
            {
                await tx.RollbackAsync(ct);
                return Conflict(new { error = "You already own this indicator." });
            }

            // 2. Debit wallet (with row lock)
            if (coinCost > 0)
            {
                await using var lockCmd = conn.CreateCommand();
                lockCmd.Transaction = tx;
                lockCmd.CommandText = "SELECT balance FROM u2coin_wallet WHERE user_id = $1 FOR UPDATE";
                lockCmd.Parameters.AddWithValue(userId);
                var balObj = await lockCmd.ExecuteScalarAsync(ct);

                if (balObj == null || (long)balObj < coinCost)
                {
                    await tx.RollbackAsync(ct);
                    return BadRequest(new { error = "Insufficient U2Coin balance.", required = coinCost, balance = balObj ?? (object)0L });
                }

                var newBal = (long)balObj - coinCost;
                await using var updateBal = conn.CreateCommand();
                updateBal.Transaction = tx;
                updateBal.CommandText = "UPDATE u2coin_wallet SET balance = $1, total_spent = total_spent + $2, updated_at = NOW() WHERE user_id = $3";
                updateBal.Parameters.AddWithValue(newBal);
                updateBal.Parameters.AddWithValue(coinCost);
                updateBal.Parameters.AddWithValue(userId);
                await updateBal.ExecuteNonQueryAsync(ct);

                await using var txLog = conn.CreateCommand();
                txLog.Transaction = tx;
                txLog.CommandText = @"
                    INSERT INTO u2coin_transaction (user_id, type, amount, balance_after, reference_id, description)
                    VALUES ($1, 'marketplace_purchase', $2, $3, $4, $5)";
                txLog.Parameters.AddWithValue(userId);
                txLog.Parameters.AddWithValue(-coinCost);
                txLog.Parameters.AddWithValue(newBal);
                txLog.Parameters.AddWithValue(request.IndicatorSlug);
                txLog.Parameters.AddWithValue($"Purchase: {request.IndicatorSlug}");
                await txLog.ExecuteNonQueryAsync(ct);
            }

            // 3. Record ownership (inside same transaction)
            await using var purchaseCmd = conn.CreateCommand();
            purchaseCmd.Transaction = tx;
            purchaseCmd.CommandText = @"
                INSERT INTO user_indicator_purchase (user_id, indicator_id, purchase_type, amount_usd, payment_ref)
                VALUES ($1, $2, 'coin_purchase', $3, $4)
                RETURNING id";
            purchaseCmd.Parameters.AddWithValue(userId);
            purchaseCmd.Parameters.AddWithValue(indicatorId);
            purchaseCmd.Parameters.AddWithValue(0m);
            purchaseCmd.Parameters.AddWithValue($"u2coin:{coinCost}");
            var purchaseId = (Guid)await purchaseCmd.ExecuteScalarAsync(ct);

            await using var dlCmd = conn.CreateCommand();
            dlCmd.Transaction = tx;
            dlCmd.CommandText = "UPDATE indicator_catalog SET download_count = download_count + 1 WHERE id = $1";
            dlCmd.Parameters.AddWithValue(indicatorId);
            await dlCmd.ExecuteNonQueryAsync(ct);

            await tx.CommitAsync(ct);

            return Ok(new { purchaseId, indicatorSlug = request.IndicatorSlug, purchased = true, coinCost });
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

            var purchaseId = (Guid)await purchaseCmd.ExecuteScalarAsync(ct);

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
            reviewCmd.Parameters.AddWithValue((object)request.ReviewText ?? DBNull.Value);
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
    }

    public class CoinPurchaseMarketplaceRequest
    {
        public string IndicatorSlug { get; set; }
    }

    public class PurchaseRequest
    {
        public string IndicatorSlug { get; set; }
        public string PaymentRef { get; set; }
    }

    public class ReviewRequest
    {
        public string IndicatorSlug { get; set; }
        public int Rating { get; set; }
        public string ReviewText { get; set; }
    }
}
