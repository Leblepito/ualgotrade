using System.Text.Json;

namespace FinancePlatform.Domain.Models;

// ============================================================
// CHARACTER
// ============================================================
public sealed record RoosterCharacter
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public string Name { get; init; } = "";
    public string Breed { get; init; } = "betong";
    public string Gender { get; init; } = "male";

    // Stats
    public int Strength { get; init; } = 10;
    public int Agility { get; init; } = 10;
    public int Charm { get; init; } = 10;
    public int Wisdom { get; init; } = 10;
    public int Vitality { get; init; } = 10;

    // Needs
    public int Hunger { get; init; } = 100;
    public int Cleanliness { get; init; } = 100;
    public int Energy { get; init; } = 100;
    public int Happiness { get; init; } = 100;

    // Progression
    public int Level { get; init; } = 1;
    public int Xp { get; init; }
    public int Generation { get; init; } = 1;
    public int Prestige { get; init; }

    // Combat
    public int WinCount { get; init; }
    public int LossCount { get; init; }
    public int ArenaRating { get; init; } = 1000;

    // Appearance
    public JsonDocument? Appearance { get; init; }

    // Position
    public double PosX { get; init; }
    public double PosY { get; init; } = 0.5;
    public double PosZ { get; init; } = 5;
    public string ZoneId { get; init; } = "village_square";

    // State
    public bool IsAlive { get; init; } = true;
    public bool IsActive { get; init; } = true;

    // Timestamps
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset UpdatedAt { get; init; }
    public DateTimeOffset? LastFedAt { get; init; }
    public DateTimeOffset? LastBathedAt { get; init; }
    public DateTimeOffset? LastRestedAt { get; init; }
    public DateTimeOffset? LastBreedAt { get; init; }
    public int BreedCount { get; init; }
}

// ============================================================
// ACCESSORY CATALOG
// ============================================================
public sealed record RoosterAccessory
{
    public string ItemId { get; init; } = "";
    public string ItemType { get; init; } = "";
    public string Name { get; init; } = "";
    public string? Description { get; init; }
    public decimal PriceU2Coin { get; init; }
    public JsonDocument? StatBonus { get; init; }
    public JsonDocument? CombatBonus { get; init; }
    public int RequiredLevel { get; init; } = 1;
    public string RequiredPlan { get; init; } = "free";
    public string Rarity { get; init; } = "common";
    public bool IsAvailable { get; init; } = true;
}

// ============================================================
// INVENTORY
// ============================================================
public sealed record RoosterInventoryItem
{
    public Guid Id { get; init; }
    public Guid CharacterId { get; init; }
    public string ItemId { get; init; } = "";
    public bool Equipped { get; init; }
    public int Durability { get; init; } = 100;
    public DateTimeOffset PurchasedAt { get; init; }

    // Joined from catalog
    public string? ItemType { get; init; }
    public string? ItemName { get; init; }
    public string? Rarity { get; init; }
    public JsonDocument? StatBonus { get; init; }
    public JsonDocument? CombatBonus { get; init; }
}

// ============================================================
// ARENA MATCH
// ============================================================
public sealed record ArenaMatch
{
    public Guid Id { get; init; }
    public Guid Rooster1Id { get; init; }
    public Guid Rooster2Id { get; init; }
    public Guid? WinnerId { get; init; }
    public string Status { get; init; } = "pending";
    public string MatchType { get; init; } = "ranked";
    public int RoundCount { get; init; }
    public int MaxRounds { get; init; } = 3;
    public JsonDocument? CombatLog { get; init; }
    public decimal EntryFee { get; init; } = 100;
    public decimal WinnerPrize { get; init; } = 180;
    public int XpWinner { get; init; } = 50;
    public int XpLoser { get; init; } = 10;
    public int RatingChange1 { get; init; }
    public int RatingChange2 { get; init; }
    public DateTimeOffset? StartedAt { get; init; }
    public DateTimeOffset? FinishedAt { get; init; }
    public DateTimeOffset CreatedAt { get; init; }

    // Joined data for display
    public string? Rooster1Name { get; init; }
    public string? Rooster2Name { get; init; }
    public string? Rooster1Breed { get; init; }
    public string? Rooster2Breed { get; init; }
    public int? Rooster1Rating { get; init; }
    public int? Rooster2Rating { get; init; }
}

// ============================================================
// ARENA BET
// ============================================================
public sealed record ArenaBet
{
    public Guid Id { get; init; }
    public Guid MatchId { get; init; }
    public Guid UserId { get; init; }
    public Guid BetOn { get; init; }
    public decimal Amount { get; init; }
    public decimal Odds { get; init; } = 1.85m;
    public decimal? Payout { get; init; }
    public string Status { get; init; } = "active";
    public DateTimeOffset CreatedAt { get; init; }
}

// ============================================================
// EGG
// ============================================================
public sealed record RoosterEgg
{
    public Guid Id { get; init; }
    public Guid OwnerId { get; init; }
    public Guid Parent1Id { get; init; }
    public Guid Parent2Id { get; init; }
    public string Rarity { get; init; } = "common";
    public DateTimeOffset HatchAt { get; init; }
    public bool Hatched { get; init; }
    public Guid? ChildId { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
}

// ============================================================
// REQUEST / RESPONSE DTOs
// ============================================================
public sealed record CreateRoosterRequest(string Name, string Breed, string Gender, JsonDocument? Appearance);
public sealed record CareRequest(string Action); // feed, bathe, rest, play
public sealed record BuyItemRequest(string ItemId);
public sealed record EquipItemRequest(string ItemId, bool Equip);
public sealed record FindMatchRequest(Guid RoosterId, string MatchType = "ranked");
public sealed record PlaceArenaBetRequest(Guid MatchId, Guid BetOn, decimal Amount);
public sealed record BreedRequest(Guid Parent1Id, Guid Parent2Id);
public sealed record SavePositionRequest(double X, double Y, double Z, string ZoneId);
