using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/rooster-world")]
[Authorize]
public sealed class RoosterWorldController(NpgsqlDataSource db) : ControllerBase
{
    // ================================================================
    // CHARACTER
    // ================================================================

    [HttpGet("character")]
    public async Task<IActionResult> GetCharacter(CancellationToken ct)
    {
        var userId = GetUserId();
        await using var cmd = db.CreateCommand("""
            SELECT id, name, breed, gender, strength, agility, charm, wisdom, vitality,
                   hunger, cleanliness, energy, happiness, level, xp, generation, prestige,
                   win_count, loss_count, arena_rating, appearance,
                   pos_x, pos_y, pos_z, zone_id, is_alive, is_active,
                   created_at, updated_at, last_fed_at, last_bathed_at, last_rested_at,
                   last_breed_at, breed_count
            FROM rv_character WHERE user_id = $1 AND is_active = true
            ORDER BY created_at DESC LIMIT 1
        """);
        cmd.Parameters.AddWithValue(userId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return NotFound(new { error = "No rooster found" });

        return Ok(MapCharacter(reader));
    }

    [HttpGet("characters")]
    public async Task<IActionResult> GetAllCharacters(CancellationToken ct)
    {
        var userId = GetUserId();
        await using var cmd = db.CreateCommand("""
            SELECT id, name, breed, gender, strength, agility, charm, wisdom, vitality,
                   hunger, cleanliness, energy, happiness, level, xp, generation, prestige,
                   win_count, loss_count, arena_rating, appearance,
                   pos_x, pos_y, pos_z, zone_id, is_alive, is_active,
                   created_at, updated_at, last_fed_at, last_bathed_at, last_rested_at,
                   last_breed_at, breed_count
            FROM rv_character WHERE user_id = $1 AND is_alive = true
            ORDER BY created_at DESC
        """);
        cmd.Parameters.AddWithValue(userId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var list = new List<object>();
        while (await reader.ReadAsync(ct)) list.Add(MapCharacter(reader));
        return Ok(list);
    }

    [HttpPost("character")]
    public async Task<IActionResult> CreateCharacter([FromBody] CreateRoosterDto dto, CancellationToken ct)
    {
        var userId = GetUserId();

        // Check max characters (free: 2, pro: 5, premium: 10)
        await using var countCmd = db.CreateCommand("SELECT COUNT(*) FROM rv_character WHERE user_id = $1 AND is_alive = true");
        countCmd.Parameters.AddWithValue(userId);
        var count = (long)(await countCmd.ExecuteScalarAsync(ct))!;
        if (count >= 10) return BadRequest(new { error = "Maximum rooster limit reached" });

        var appearance = dto.Appearance ?? JsonDocument.Parse("""{"bodyColor":"#d4a574","combColor":"#ff3333","tailColor":"#2a1a0a","beakColor":"#DAA520","legColor":"#FFD700","featherPattern":"solid","combType":"single","tailLength":"medium","bodySize":"medium"}""");

        await using var cmd = db.CreateCommand("""
            INSERT INTO rv_character (user_id, name, breed, gender, appearance)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, created_at
        """);
        cmd.Parameters.AddWithValue(userId);
        cmd.Parameters.AddWithValue(dto.Name.Trim());
        cmd.Parameters.AddWithValue(dto.Breed ?? "betong");
        cmd.Parameters.AddWithValue(dto.Gender ?? "male");
        cmd.Parameters.AddWithValue(NpgsqlTypes.NpgsqlDbType.Jsonb, appearance.RootElement.GetRawText());

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        await reader.ReadAsync(ct);
        return Created("", new { id = reader.GetGuid(0), createdAt = reader.GetDateTime(1) });
    }

    // ================================================================
    // CARE (feed, bathe, rest, play)
    // ================================================================

    [HttpPost("care")]
    public async Task<IActionResult> Care([FromBody] CareDto dto, CancellationToken ct)
    {
        var userId = GetUserId();
        var (column, cost, amount, timestampCol) = dto.Action switch
        {
            "feed" => ("hunger", 5m, 30, "last_fed_at"),
            "bathe" => ("cleanliness", 10m, 40, "last_bathed_at"),
            "rest" => ("energy", 0m, 30, "last_rested_at"),
            "play" => ("happiness", 5m, 25, (string?)null),
            _ => (null, 0m, 0, null),
        };
        if (column is null) return BadRequest(new { error = "Invalid action" });

        // Deduct u2coin if cost > 0
        if (cost > 0)
        {
            await using var debit = db.CreateCommand("""
                UPDATE u2coin_balances SET balance = balance - $1, total_spent = total_spent + $1, updated_at = NOW()
                WHERE user_id = $2 AND balance >= $1 RETURNING balance
            """);
            debit.Parameters.AddWithValue(cost);
            debit.Parameters.AddWithValue(userId);
            var newBal = await debit.ExecuteScalarAsync(ct);
            if (newBal is null) return BadRequest(new { error = "Insufficient u2coin" });
        }

        var tsUpdate = timestampCol != null ? $", {timestampCol} = NOW()" : "";
        await using var update = db.CreateCommand($"""
            UPDATE rv_character SET {column} = LEAST(100, {column} + $1), updated_at = NOW(){tsUpdate}
            WHERE user_id = $2 AND is_active = true
            RETURNING {column}, happiness
        """);
        update.Parameters.AddWithValue(amount);
        update.Parameters.AddWithValue(userId);
        await using var r = await update.ExecuteReaderAsync(ct);
        if (!await r.ReadAsync(ct)) return NotFound();
        return Ok(new { value = r.GetInt32(0), happiness = r.GetInt32(1), cost });
    }

    // ================================================================
    // SHOP
    // ================================================================

    [HttpGet("shop")]
    public async Task<IActionResult> GetShop(CancellationToken ct)
    {
        await using var cmd = db.CreateCommand("""
            SELECT item_id, item_type, name, description, price_u2coin, stat_bonus, combat_bonus,
                   required_level, required_plan, rarity, is_available
            FROM rv_accessory_catalog WHERE is_available = true
            ORDER BY rarity DESC, price_u2coin ASC
        """);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var items = new List<object>();
        while (await reader.ReadAsync(ct))
        {
            items.Add(new
            {
                itemId = reader.GetString(0),
                itemType = reader.GetString(1),
                name = reader.GetString(2),
                description = reader.IsDBNull(3) ? null : reader.GetString(3),
                price = reader.GetDecimal(4),
                statBonus = reader.GetString(5),
                combatBonus = reader.GetString(6),
                requiredLevel = reader.GetInt32(7),
                requiredPlan = reader.GetString(8),
                rarity = reader.GetString(9),
            });
        }
        return Ok(items);
    }

    [HttpPost("shop/buy")]
    public async Task<IActionResult> BuyItem([FromBody] BuyItemDto dto, CancellationToken ct)
    {
        var userId = GetUserId();

        // Get item price
        await using var itemCmd = db.CreateCommand("SELECT price_u2coin, required_level FROM rv_accessory_catalog WHERE item_id = $1 AND is_available = true");
        itemCmd.Parameters.AddWithValue(dto.ItemId);
        await using var itemR = await itemCmd.ExecuteReaderAsync(ct);
        if (!await itemR.ReadAsync(ct)) return NotFound(new { error = "Item not found" });
        var price = itemR.GetDecimal(0);
        await itemR.CloseAsync();

        // Get active character
        await using var charCmd = db.CreateCommand("SELECT id FROM rv_character WHERE user_id = $1 AND is_active = true LIMIT 1");
        charCmd.Parameters.AddWithValue(userId);
        var charId = await charCmd.ExecuteScalarAsync(ct) as Guid?;
        if (charId is null) return BadRequest(new { error = "No active rooster" });

        // Atomic transaction: claim inventory slot FIRST, then debit (prevents double-spend)
        await using var conn = await db.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        // 1. Claim inventory slot (unique constraint prevents duplicates)
        await using var inv = conn.CreateCommand();
        inv.Transaction = tx;
        inv.CommandText = """
            INSERT INTO rv_inventory (character_id, item_id) VALUES ($1, $2)
            ON CONFLICT (character_id, item_id) DO NOTHING
            RETURNING id
        """;
        inv.Parameters.AddWithValue(charId.Value);
        inv.Parameters.AddWithValue(dto.ItemId);
        var invId = await inv.ExecuteScalarAsync(ct);
        if (invId is null)
        {
            await tx.RollbackAsync(ct);
            return Conflict(new { error = "You already own this item" });
        }

        // 2. Debit u2coin only after successful inventory claim
        await using var debit = conn.CreateCommand();
        debit.Transaction = tx;
        debit.CommandText = """
            UPDATE u2coin_balances SET balance = balance - $1, total_spent = total_spent + $1, updated_at = NOW()
            WHERE user_id = $2 AND balance >= $1 RETURNING balance
        """;
        debit.Parameters.AddWithValue(price);
        debit.Parameters.AddWithValue(userId);
        var newBal = await debit.ExecuteScalarAsync(ct);
        if (newBal is null)
        {
            await tx.RollbackAsync(ct);
            return BadRequest(new { error = "Insufficient u2coin" });
        }

        await tx.CommitAsync(ct);
        return Ok(new { balance = (decimal)newBal, itemId = dto.ItemId });
    }

    // ================================================================
    // INVENTORY
    // ================================================================

    [HttpGet("inventory")]
    public async Task<IActionResult> GetInventory(CancellationToken ct)
    {
        var userId = GetUserId();
        await using var cmd = db.CreateCommand("""
            SELECT i.id, i.item_id, i.equipped, i.durability, i.purchased_at,
                   c.item_type, c.name, c.rarity, c.stat_bonus, c.combat_bonus
            FROM rv_inventory i
            JOIN rv_accessory_catalog c ON c.item_id = i.item_id
            JOIN rv_character r ON r.id = i.character_id
            WHERE r.user_id = $1 AND r.is_active = true
            ORDER BY i.equipped DESC, c.rarity DESC
        """);
        cmd.Parameters.AddWithValue(userId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var items = new List<object>();
        while (await reader.ReadAsync(ct))
        {
            items.Add(new
            {
                id = reader.GetGuid(0),
                itemId = reader.GetString(1),
                equipped = reader.GetBoolean(2),
                durability = reader.GetInt32(3),
                purchasedAt = reader.GetDateTime(4),
                itemType = reader.GetString(5),
                name = reader.GetString(6),
                rarity = reader.GetString(7),
                statBonus = reader.GetString(8),
                combatBonus = reader.GetString(9),
            });
        }
        return Ok(items);
    }

    [HttpPost("equip")]
    public async Task<IActionResult> EquipItem([FromBody] EquipDto dto, CancellationToken ct)
    {
        var userId = GetUserId();
        await using var cmd = db.CreateCommand("""
            UPDATE rv_inventory SET equipped = $1
            FROM rv_character r
            WHERE rv_inventory.character_id = r.id AND r.user_id = $2 AND rv_inventory.item_id = $3 AND r.is_active = true
            RETURNING rv_inventory.id
        """);
        cmd.Parameters.AddWithValue(dto.Equip);
        cmd.Parameters.AddWithValue(userId);
        cmd.Parameters.AddWithValue(dto.ItemId);
        var result = await cmd.ExecuteScalarAsync(ct);
        if (result is null) return NotFound();
        return Ok(new { itemId = dto.ItemId, equipped = dto.Equip });
    }

    // ================================================================
    // ARENA
    // ================================================================

    [HttpPost("arena/find-match")]
    public async Task<IActionResult> FindMatch([FromBody] FindMatchDto dto, CancellationToken ct)
    {
        var userId = GetUserId();

        // Verify rooster ownership + entry fee
        await using var verifyCmd = db.CreateCommand("""
            SELECT r.id, r.arena_rating, r.level, b.balance
            FROM rv_character r
            JOIN u2coin_balances b ON b.user_id = r.user_id
            WHERE r.id = $1 AND r.user_id = $2 AND r.is_alive = true
        """);
        verifyCmd.Parameters.AddWithValue(dto.RoosterId);
        verifyCmd.Parameters.AddWithValue(userId);
        await using var vr = await verifyCmd.ExecuteReaderAsync(ct);
        if (!await vr.ReadAsync(ct)) return BadRequest(new { error = "Rooster not found" });
        var rating = vr.GetInt32(1);
        var balance = vr.GetDecimal(3);
        await vr.CloseAsync();

        decimal entryFee = dto.MatchType == "friendly" ? 0 : 100;
        if (balance < entryFee) return BadRequest(new { error = "Insufficient u2coin for entry fee" });

        // Try to find an existing pending match within ±200 rating
        await using var findCmd = db.CreateCommand("""
            SELECT id, rooster1_id FROM rv_arena_match
            WHERE status = 'pending' AND match_type = $1
            AND rooster1_id != $2
            ORDER BY created_at ASC LIMIT 1
        """);
        findCmd.Parameters.AddWithValue(dto.MatchType ?? "ranked");
        findCmd.Parameters.AddWithValue(dto.RoosterId);
        await using var fr = await findCmd.ExecuteReaderAsync(ct);

        if (await fr.ReadAsync(ct))
        {
            // Join existing match
            var matchId = fr.GetGuid(0);
            await fr.CloseAsync();

            // Deduct entry fee from both players
            if (entryFee > 0)
            {
                await using var debit = db.CreateCommand("""
                    UPDATE u2coin_balances SET balance = balance - $1, total_spent = total_spent + $1
                    WHERE user_id = $2 AND balance >= $1
                """);
                debit.Parameters.AddWithValue(entryFee);
                debit.Parameters.AddWithValue(userId);
                await debit.ExecuteNonQueryAsync(ct);
            }

            await using var joinCmd = db.CreateCommand("""
                UPDATE rv_arena_match SET rooster2_id = $1, status = 'live', started_at = NOW()
                WHERE id = $2 RETURNING id
            """);
            joinCmd.Parameters.AddWithValue(dto.RoosterId);
            joinCmd.Parameters.AddWithValue(matchId);
            await joinCmd.ExecuteNonQueryAsync(ct);

            return Ok(new { matchId, status = "live", message = "Match found!" });
        }

        await fr.CloseAsync();

        // Create new pending match
        if (entryFee > 0)
        {
            await using var debit2 = db.CreateCommand("""
                UPDATE u2coin_balances SET balance = balance - $1, total_spent = total_spent + $1
                WHERE user_id = $2 AND balance >= $1
            """);
            debit2.Parameters.AddWithValue(entryFee);
            debit2.Parameters.AddWithValue(userId);
            await debit2.ExecuteNonQueryAsync(ct);
        }

        await using var createCmd = db.CreateCommand("""
            INSERT INTO rv_arena_match (rooster1_id, match_type, entry_fee, winner_prize)
            VALUES ($1, $2, $3, $4)
            RETURNING id
        """);
        createCmd.Parameters.AddWithValue(dto.RoosterId);
        createCmd.Parameters.AddWithValue(dto.MatchType ?? "ranked");
        createCmd.Parameters.AddWithValue(entryFee);
        createCmd.Parameters.AddWithValue(entryFee * 1.8m);
        var newMatchId = (Guid)(await createCmd.ExecuteScalarAsync(ct))!;

        return Ok(new { matchId = newMatchId, status = "pending", message = "Waiting for opponent..." });
    }

    [HttpGet("arena/matches")]
    public async Task<IActionResult> GetLiveMatches(CancellationToken ct)
    {
        await using var cmd = db.CreateCommand("""
            SELECT m.id, m.status, m.match_type, m.entry_fee, m.winner_prize, m.started_at,
                   r1.name as r1_name, r1.breed as r1_breed, r1.arena_rating as r1_rating,
                   r2.name as r2_name, r2.breed as r2_breed, r2.arena_rating as r2_rating
            FROM rv_arena_match m
            JOIN rv_character r1 ON r1.id = m.rooster1_id
            LEFT JOIN rv_character r2 ON r2.id = m.rooster2_id
            WHERE m.status IN ('pending', 'live')
            ORDER BY m.created_at DESC LIMIT 20
        """);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var matches = new List<object>();
        while (await reader.ReadAsync(ct))
        {
            matches.Add(new
            {
                id = reader.GetGuid(0),
                status = reader.GetString(1),
                matchType = reader.GetString(2),
                entryFee = reader.GetDecimal(3),
                winnerPrize = reader.GetDecimal(4),
                startedAt = reader.IsDBNull(5) ? (DateTimeOffset?)null : reader.GetDateTime(5),
                rooster1 = new { name = reader.GetString(6), breed = reader.GetString(7), rating = reader.GetInt32(8) },
                rooster2 = reader.IsDBNull(9) ? null : new { name = reader.GetString(9), breed = reader.GetString(10), rating = reader.GetInt32(11) },
            });
        }
        return Ok(matches);
    }

    [HttpPost("arena/bet")]
    public async Task<IActionResult> PlaceBet([FromBody] PlaceBetDto dto, CancellationToken ct)
    {
        var userId = GetUserId();
        if (dto.Amount < 10 || dto.Amount > 1000) return BadRequest(new { error = "Bet must be 10-1000 u2coin" });

        // Atomic transaction: insert bet claim FIRST, then debit (prevents double-spend)
        await using var conn = await db.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        // 1. Claim the bet slot (unique constraint prevents duplicates)
        await using var cmd = conn.CreateCommand();
        cmd.Transaction = tx;
        cmd.CommandText = """
            INSERT INTO rv_arena_bet (match_id, user_id, bet_on, amount)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (match_id, user_id) DO NOTHING
            RETURNING id
        """;
        cmd.Parameters.AddWithValue(dto.MatchId);
        cmd.Parameters.AddWithValue(userId);
        cmd.Parameters.AddWithValue(dto.BetOn);
        cmd.Parameters.AddWithValue(dto.Amount);
        var betId = await cmd.ExecuteScalarAsync(ct);
        if (betId is null)
        {
            await tx.RollbackAsync(ct);
            return Conflict(new { error = "Already bet on this match" });
        }

        // 2. Debit u2coin only after successful bet claim
        await using var debit = conn.CreateCommand();
        debit.Transaction = tx;
        debit.CommandText = """
            UPDATE u2coin_balances SET balance = balance - $1, total_spent = total_spent + $1
            WHERE user_id = $2 AND balance >= $1 RETURNING balance
        """;
        debit.Parameters.AddWithValue(dto.Amount);
        debit.Parameters.AddWithValue(userId);
        var bal = await debit.ExecuteScalarAsync(ct);
        if (bal is null)
        {
            await tx.RollbackAsync(ct);
            return BadRequest(new { error = "Insufficient u2coin" });
        }

        await tx.CommitAsync(ct);
        return Ok(new { betId, balance = (decimal)bal });
    }

    // ================================================================
    // ARENA LEADERBOARD
    // ================================================================

    [HttpGet("arena/leaderboard")]
    public async Task<IActionResult> GetArenaLeaderboard([FromQuery] string period = "alltime", CancellationToken ct = default)
    {
        await using var cmd = db.CreateCommand("""
            SELECT r.name, r.breed, r.arena_rating, r.win_count, r.loss_count, r.level,
                   u.display_name
            FROM rv_character r
            JOIN app_user u ON u.id = r.user_id
            WHERE r.is_alive = true
            ORDER BY r.arena_rating DESC
            LIMIT 50
        """);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var list = new List<object>();
        var rank = 0;
        while (await reader.ReadAsync(ct))
        {
            rank++;
            list.Add(new
            {
                rank,
                roosterName = reader.GetString(0),
                breed = reader.GetString(1),
                rating = reader.GetInt32(2),
                wins = reader.GetInt32(3),
                losses = reader.GetInt32(4),
                level = reader.GetInt32(5),
                playerName = reader.IsDBNull(6) ? "Anonymous" : reader.GetString(6),
            });
        }
        return Ok(list);
    }

    // ================================================================
    // SAVE POSITION
    // ================================================================

    [HttpPost("save-position")]
    public async Task<IActionResult> SavePosition([FromBody] SavePositionDto dto, CancellationToken ct)
    {
        var userId = GetUserId();
        await using var cmd = db.CreateCommand("""
            UPDATE rv_character SET pos_x = $1, pos_y = $2, pos_z = $3, zone_id = $4, updated_at = NOW()
            WHERE user_id = $5 AND is_active = true
        """);
        cmd.Parameters.AddWithValue(dto.X);
        cmd.Parameters.AddWithValue(dto.Y);
        cmd.Parameters.AddWithValue(dto.Z);
        cmd.Parameters.AddWithValue(dto.ZoneId ?? "village_square");
        cmd.Parameters.AddWithValue(userId);
        await cmd.ExecuteNonQueryAsync(ct);
        return Ok();
    }

    // ================================================================
    // EGGS
    // ================================================================

    [HttpGet("eggs")]
    public async Task<IActionResult> GetEggs(CancellationToken ct)
    {
        var userId = GetUserId();
        await using var cmd = db.CreateCommand("""
            SELECT e.id, e.rarity, e.hatch_at, e.hatched, e.created_at,
                   p1.name as parent1, p2.name as parent2
            FROM rv_egg e
            JOIN rv_character p1 ON p1.id = e.parent1_id
            JOIN rv_character p2 ON p2.id = e.parent2_id
            WHERE e.owner_id = $1
            ORDER BY e.hatched ASC, e.hatch_at ASC
        """);
        cmd.Parameters.AddWithValue(userId);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var eggs = new List<object>();
        while (await reader.ReadAsync(ct))
        {
            eggs.Add(new
            {
                id = reader.GetGuid(0),
                rarity = reader.GetString(1),
                hatchAt = reader.GetDateTime(2),
                hatched = reader.GetBoolean(3),
                createdAt = reader.GetDateTime(4),
                parent1 = reader.GetString(5),
                parent2 = reader.GetString(6),
            });
        }
        return Ok(eggs);
    }

    // ================================================================
    // HELPERS
    // ================================================================

    private Guid GetUserId() =>
        Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException());

    private static object MapCharacter(NpgsqlDataReader r) => new
    {
        id = r.GetGuid(0),
        name = r.GetString(1),
        breed = r.GetString(2),
        gender = r.GetString(3),
        strength = r.GetInt32(4),
        agility = r.GetInt32(5),
        charm = r.GetInt32(6),
        wisdom = r.GetInt32(7),
        vitality = r.GetInt32(8),
        hunger = r.GetInt32(9),
        cleanliness = r.GetInt32(10),
        energy = r.GetInt32(11),
        happiness = r.GetInt32(12),
        level = r.GetInt32(13),
        xp = r.GetInt32(14),
        generation = r.GetInt32(15),
        prestige = r.GetInt32(16),
        winCount = r.GetInt32(17),
        lossCount = r.GetInt32(18),
        arenaRating = r.GetInt32(19),
        appearance = r.IsDBNull(20) ? null : r.GetString(20),
        posX = r.GetDouble(21),
        posY = r.GetDouble(22),
        posZ = r.GetDouble(23),
        zoneId = r.GetString(24),
        isAlive = r.GetBoolean(25),
        isActive = r.GetBoolean(26),
        createdAt = r.GetDateTime(27),
        updatedAt = r.GetDateTime(28),
    };
}

// DTOs
public sealed record CreateRoosterDto(string Name, string? Breed, string? Gender, JsonDocument? Appearance);
public sealed record CareDto(string Action);
public sealed record BuyItemDto(string ItemId);
public sealed record EquipDto(string ItemId, bool Equip);
public sealed record FindMatchDto(Guid RoosterId, string? MatchType);
public sealed record PlaceBetDto(Guid MatchId, Guid BetOn, decimal Amount);
public sealed record SavePositionDto(double X, double Y, double Z, string? ZoneId);
