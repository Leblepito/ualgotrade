using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Auth;
using FinancePlatform.Domain.Models;
using Npgsql;
using System.Text.Json;

namespace FinancePlatform.API.Controllers
{
    /// <summary>
    /// Education system — age-grouped learning modules, lessons, quizzes, and progress tracking.
    /// </summary>
    [ApiController]
    [Route("api/education")]
    public class EducationController : ControllerBase
    {
        private static readonly string[] ValidAgeGroups = { "kids", "teens", "adults" };
        private static readonly Regex ValidSlug = new Regex(
            @"^[a-z0-9][a-z0-9\-]{0,99}$",
            RegexOptions.Compiled | RegexOptions.CultureInvariant);

        private readonly NpgsqlDataSource _db;

        public EducationController(NpgsqlDataSource db)
        {
            _db = db;
        }

        /// <summary>Get or create education profile for the current user.</summary>
        [HttpGet("profile")]
        [Authorize]
        public async Task<IActionResult> GetProfile(CancellationToken ct)
        {
            var userId = AuthService.GetUserId(User);

            await using var conn = await _db.OpenConnectionAsync(ct);

            // Try to get existing profile
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT id, age_group, display_name, avatar_emoji, xp_total, level,
                       streak_days, last_active, preferred_language
                FROM user_education_profile WHERE user_id = $1";
            cmd.Parameters.AddWithValue(userId);

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct))
            {
                return Ok(new
                {
                    id = reader.GetGuid(0),
                    ageGroup = reader.GetString(1),
                    displayName = reader.IsDBNull(2) ? null : reader.GetString(2),
                    avatarEmoji = reader.GetString(3),
                    xpTotal = reader.GetInt32(4),
                    level = reader.GetInt32(5),
                    streakDays = reader.GetInt32(6),
                    lastActive = reader.IsDBNull(7) ? (DateTime?)null : reader.GetDateTime(7),
                    preferredLanguage = reader.GetString(8),
                });
            }

            // Create default profile
            await reader.CloseAsync();
            await using var insertCmd = conn.CreateCommand();
            insertCmd.CommandText = @"
                INSERT INTO user_education_profile (user_id, age_group, xp_total, level)
                VALUES ($1, 'adults', 0, 1)
                RETURNING id";
            insertCmd.Parameters.AddWithValue(userId);
            var newId = (Guid)await insertCmd.ExecuteScalarAsync(ct);

            return Ok(new
            {
                id = newId,
                ageGroup = "adults",
                displayName = (string?)null,
                avatarEmoji = "🦉",
                xpTotal = 0,
                level = 1,
                streakDays = 0,
                lastActive = (DateTime?)null,
                preferredLanguage = "en",
            });
        }

        /// <summary>Update education profile (age group, language, avatar).</summary>
        [HttpPut("profile")]
        [Authorize]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest request, CancellationToken ct)
        {
            var userId = AuthService.GetUserId(User);

            if (request.AgeGroup != null && !Array.Exists(ValidAgeGroups, x => x == request.AgeGroup))
                return BadRequest(new { error = "Invalid age group. Must be kids, teens, or adults." });

            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                INSERT INTO user_education_profile (user_id, age_group, display_name, avatar_emoji, preferred_language, last_active)
                VALUES ($1, $2, $3, $4, $5, CURRENT_DATE)
                ON CONFLICT (user_id) DO UPDATE SET
                    age_group = COALESCE($2, user_education_profile.age_group),
                    display_name = COALESCE($3, user_education_profile.display_name),
                    avatar_emoji = COALESCE($4, user_education_profile.avatar_emoji),
                    preferred_language = COALESCE($5, user_education_profile.preferred_language),
                    last_active = CURRENT_DATE
                RETURNING id";
            cmd.Parameters.AddWithValue(userId);
            cmd.Parameters.AddWithValue((object)request.AgeGroup ?? DBNull.Value);
            cmd.Parameters.AddWithValue((object)request.DisplayName ?? DBNull.Value);
            cmd.Parameters.AddWithValue((object)request.AvatarEmoji ?? DBNull.Value);
            cmd.Parameters.AddWithValue((object)request.PreferredLanguage ?? DBNull.Value);

            var id = await cmd.ExecuteScalarAsync(ct);
            return Ok(new { id, updated = true });
        }

        /// <summary>Get all modules for a given age group.</summary>
        [HttpGet("modules")]
        public async Task<IActionResult> GetModules([FromQuery] string ageGroup = null, [FromQuery] string category = null, CancellationToken ct = default)
        {
            if (!string.IsNullOrEmpty(ageGroup) && !Array.Exists(ValidAgeGroups, x => x == ageGroup))
                return BadRequest(new { error = "Invalid ageGroup. Must be kids, teens, or adults." });
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();

            var sql = @"
                SELECT id, slug, title, description, age_group, category, difficulty,
                       order_index, icon_emoji, required_plan, xp_reward, estimated_minutes
                FROM education_module
                WHERE is_published = true";

            var paramIdx = 1;
            if (!string.IsNullOrEmpty(ageGroup))
            {
                sql += $" AND age_group = ${paramIdx}";
                cmd.Parameters.AddWithValue(ageGroup);
                paramIdx++;
            }
            if (!string.IsNullOrEmpty(category))
            {
                sql += $" AND category = ${paramIdx}";
                cmd.Parameters.AddWithValue(category);
            }
            sql += " ORDER BY order_index ASC";
            cmd.CommandText = sql;

            var modules = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                modules.Add(new
                {
                    id = reader.GetGuid(0),
                    slug = reader.GetString(1),
                    title = reader.GetString(2),
                    description = reader.IsDBNull(3) ? null : reader.GetString(3),
                    ageGroup = reader.GetString(4),
                    category = reader.GetString(5),
                    difficulty = reader.GetString(6),
                    orderIndex = reader.GetInt32(7),
                    iconEmoji = reader.GetString(8),
                    requiredPlan = reader.GetString(9),
                    xpReward = reader.GetInt32(10),
                    estimatedMinutes = reader.GetInt32(11),
                });
            }

            return Ok(modules);
        }

        /// <summary>Get a single module with its lessons.</summary>
        [HttpGet("modules/{slug}")]
        public async Task<IActionResult> GetModuleBySlug(string slug, CancellationToken ct)
        {
            if (string.IsNullOrEmpty(slug) || !ValidSlug.IsMatch(slug))
                return BadRequest(new { error = "Invalid slug format." });
            await using var conn = await _db.OpenConnectionAsync(ct);

            // Get module
            await using var modCmd = conn.CreateCommand();
            modCmd.CommandText = @"
                SELECT id, slug, title, description, age_group, category, difficulty,
                       icon_emoji, required_plan, xp_reward, estimated_minutes
                FROM education_module WHERE slug = $1 AND is_published = true";
            modCmd.Parameters.AddWithValue(slug);

            await using var modReader = await modCmd.ExecuteReaderAsync(ct);
            if (!await modReader.ReadAsync(ct))
                return NotFound(new { error = "Module not found." });

            var moduleId = modReader.GetGuid(0);
            var module = new
            {
                id = moduleId,
                slug = modReader.GetString(1),
                title = modReader.GetString(2),
                description = modReader.IsDBNull(3) ? null : modReader.GetString(3),
                ageGroup = modReader.GetString(4),
                category = modReader.GetString(5),
                difficulty = modReader.GetString(6),
                iconEmoji = modReader.GetString(7),
                requiredPlan = modReader.GetString(8),
                xpReward = modReader.GetInt32(9),
                estimatedMinutes = modReader.GetInt32(10),
                lessons = new List<object>(),
            };
            await modReader.CloseAsync();

            // Get lessons
            await using var lesCmd = conn.CreateCommand();
            lesCmd.CommandText = @"
                SELECT id, slug, title, content_json, order_index, duration_minutes,
                       has_quiz, has_interactive, xp_reward
                FROM education_lesson
                WHERE module_id = $1 ORDER BY order_index ASC";
            lesCmd.Parameters.AddWithValue(moduleId);

            await using var lesReader = await lesCmd.ExecuteReaderAsync(ct);
            while (await lesReader.ReadAsync(ct))
            {
                module.lessons.Add(new
                {
                    id = lesReader.GetGuid(0),
                    slug = lesReader.GetString(1),
                    title = lesReader.GetString(2),
                    content = lesReader.GetString(3), // JSONB as string
                    orderIndex = lesReader.GetInt32(4),
                    durationMinutes = lesReader.GetInt32(5),
                    hasQuiz = lesReader.GetBoolean(6),
                    hasInteractive = lesReader.GetBoolean(7),
                    xpReward = lesReader.GetInt32(8),
                });
            }

            return Ok(module);
        }

        /// <summary>Record lesson progress.</summary>
        [HttpPost("progress")]
        [Authorize]
        public async Task<IActionResult> RecordProgress([FromBody] RecordProgressRequest request, CancellationToken ct)
        {
            if (request == null || request.LessonId == Guid.Empty)
                return BadRequest(new { error = "LessonId is required." });

            // Server-side XP cap — prevent client-side manipulation
            if (request.XpEarned.HasValue)
                request.XpEarned = Math.Clamp(request.XpEarned.Value, 0, 500);

            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                INSERT INTO user_lesson_progress (user_id, lesson_id, status, quiz_score, quiz_attempts, xp_earned, completed_at)
                VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $3 = 'completed' THEN NOW() ELSE NULL END)
                ON CONFLICT (user_id, lesson_id) DO UPDATE SET
                    status = $3,
                    quiz_score = GREATEST(user_lesson_progress.quiz_score, $4),
                    quiz_attempts = user_lesson_progress.quiz_attempts + 1,
                    xp_earned = GREATEST(user_lesson_progress.xp_earned, $6),
                    completed_at = CASE WHEN $3 = 'completed' AND user_lesson_progress.completed_at IS NULL THEN NOW() ELSE user_lesson_progress.completed_at END
                RETURNING id";
            cmd.Parameters.AddWithValue(userId);
            cmd.Parameters.AddWithValue(request.LessonId);
            cmd.Parameters.AddWithValue(request.Status ?? "in_progress");
            cmd.Parameters.AddWithValue(request.QuizScore.HasValue ? (object)request.QuizScore.Value : DBNull.Value);
            cmd.Parameters.AddWithValue(request.QuizScore.HasValue ? 1 : 0);
            cmd.Parameters.AddWithValue(request.XpEarned ?? 0);

            var id = await cmd.ExecuteScalarAsync(ct);

            // Update total XP on profile
            if (request.XpEarned.HasValue && request.XpEarned.Value > 0)
            {
                await using var xpCmd = conn.CreateCommand();
                xpCmd.CommandText = @"
                    UPDATE user_education_profile
                    SET xp_total = xp_total + $2, last_active = CURRENT_DATE,
                        level = CASE
                            WHEN xp_total + $2 >= 7000 THEN 5
                            WHEN xp_total + $2 >= 3500 THEN 4
                            WHEN xp_total + $2 >= 1500 THEN 3
                            WHEN xp_total + $2 >= 500 THEN 2
                            ELSE 1
                        END
                    WHERE user_id = $1";
                xpCmd.Parameters.AddWithValue(userId);
                xpCmd.Parameters.AddWithValue(request.XpEarned.Value);
                await xpCmd.ExecuteNonQueryAsync(ct);
            }

            return Ok(new { id, recorded = true });
        }

        /// <summary>Get user progress for all lessons in a module.</summary>
        [HttpGet("progress/{moduleSlug}")]
        [Authorize]
        public async Task<IActionResult> GetModuleProgress(string moduleSlug, CancellationToken ct)
        {
            if (string.IsNullOrEmpty(moduleSlug) || !ValidSlug.IsMatch(moduleSlug))
                return BadRequest(new { error = "Invalid moduleSlug format." });
            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT el.id, el.slug, el.title, ulp.status, ulp.quiz_score, ulp.xp_earned, ulp.completed_at
                FROM education_lesson el
                JOIN education_module em ON em.id = el.module_id
                LEFT JOIN user_lesson_progress ulp ON ulp.lesson_id = el.id AND ulp.user_id = $1
                WHERE em.slug = $2
                ORDER BY el.order_index ASC";
            cmd.Parameters.AddWithValue(userId);
            cmd.Parameters.AddWithValue(moduleSlug);

            var progress = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                progress.Add(new
                {
                    lessonId = reader.GetGuid(0),
                    lessonSlug = reader.GetString(1),
                    lessonTitle = reader.GetString(2),
                    status = reader.IsDBNull(3) ? "not_started" : reader.GetString(3),
                    quizScore = reader.IsDBNull(4) ? (int?)null : reader.GetInt32(4),
                    xpEarned = reader.IsDBNull(5) ? 0 : reader.GetInt32(5),
                    completedAt = reader.IsDBNull(6) ? (DateTime?)null : reader.GetDateTime(6),
                });
            }

            return Ok(progress);
        }

        /// <summary>Record game score (server-side).</summary>
        [HttpPost("games/score")]
        [Authorize]
        public async Task<IActionResult> RecordGameScore([FromBody] RecordGameScoreRequest request, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request?.GameId))
                return BadRequest(new { error = "GameId is required." });

            // Server-side caps — prevent client-side score/XP manipulation
            if (request.Score.HasValue)
                request.Score = Math.Clamp(request.Score.Value, 0, 100_000);
            if (request.Streak.HasValue)
                request.Streak = Math.Clamp(request.Streak.Value, 0, 1_000);
            if (request.XpEarned.HasValue)
                request.XpEarned = Math.Clamp(request.XpEarned.Value, 0, 500);

            var userId = AuthService.GetUserId(User);
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                INSERT INTO user_game_score (user_id, game_id, score, max_streak, rounds_today, last_played, total_plays, xp_earned)
                VALUES ($1, $2, $3, $4, 1, CURRENT_DATE, 1, $5)
                ON CONFLICT (user_id, game_id) DO UPDATE SET
                    score = user_game_score.score + $3,
                    max_streak = GREATEST(user_game_score.max_streak, $4),
                    rounds_today = CASE
                        WHEN user_game_score.last_played = CURRENT_DATE THEN user_game_score.rounds_today + 1
                        ELSE 1
                    END,
                    last_played = CURRENT_DATE,
                    total_plays = user_game_score.total_plays + 1,
                    xp_earned = user_game_score.xp_earned + $5
                RETURNING id, rounds_today, total_plays, xp_earned";
            cmd.Parameters.AddWithValue(userId);
            cmd.Parameters.AddWithValue(request.GameId);
            cmd.Parameters.AddWithValue(request.Score ?? 0);
            cmd.Parameters.AddWithValue(request.Streak ?? 0);
            cmd.Parameters.AddWithValue(request.XpEarned ?? 0);

            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct))
            {
                return Ok(new
                {
                    id = reader.GetGuid(0),
                    roundsToday = reader.GetInt32(1),
                    totalPlays = reader.GetInt32(2),
                    xpTotal = reader.GetInt32(3),
                });
            }

            return Ok(new { recorded = true });
        }

        /// <summary>Get leaderboard for a specific age group.</summary>
        [HttpGet("leaderboard")]
        public async Task<IActionResult> GetLeaderboard(
            [FromQuery] string ageGroup = null,
            [FromQuery][Range(1, 100)] int limit = 20,
            [FromQuery][Range(0, 10000)] int offset = 0,
            CancellationToken ct = default)
        {
            if (!string.IsNullOrEmpty(ageGroup) && !Array.Exists(ValidAgeGroups, x => x == ageGroup))
                return BadRequest(new { error = "Invalid ageGroup. Must be kids, teens, or adults." });
            await using var conn = await _db.OpenConnectionAsync(ct);
            await using var cmd = conn.CreateCommand();

            var sql = @"
                SELECT uep.display_name, uep.avatar_emoji, uep.xp_total, uep.level, uep.streak_days, uep.age_group
                FROM user_education_profile uep
                WHERE uep.xp_total > 0";

            if (!string.IsNullOrEmpty(ageGroup))
            {
                sql += " AND uep.age_group = $1";
                cmd.Parameters.AddWithValue(ageGroup);
                sql += " ORDER BY uep.xp_total DESC LIMIT $2 OFFSET $3";
                cmd.Parameters.AddWithValue(limit);
                cmd.Parameters.AddWithValue(offset);
            }
            else
            {
                sql += " ORDER BY uep.xp_total DESC LIMIT $1 OFFSET $2";
                cmd.Parameters.AddWithValue(limit);
                cmd.Parameters.AddWithValue(offset);
            }

            cmd.CommandText = sql;

            var board = new List<object>();
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            var rank = offset + 1;
            while (await reader.ReadAsync(ct))
            {
                var currentRank = rank;
                board.Add(new
                {
                    rank = currentRank,
                    displayName = reader.IsDBNull(0) ? $"Trader #{currentRank}" : reader.GetString(0),
                    avatarEmoji = reader.GetString(1),
                    xpTotal = reader.GetInt32(2),
                    level = reader.GetInt32(3),
                    streakDays = reader.GetInt32(4),
                    ageGroup = reader.GetString(5),
                });
                rank++;
            }

            return Ok(new { data = board, offset, limit, hasMore = board.Count == limit });
        }

        [AllowAnonymous]
        [HttpGet("/api/health/education")]
        public async Task<IActionResult> HealthCheck(CancellationToken ct = default)
        {
            try
            {
                await using var conn = await _db.OpenConnectionAsync(ct);

                await using var cmd1 = conn.CreateCommand();
                cmd1.CommandText = "SELECT COUNT(*) FROM education_module";
                var moduleCount = await cmd1.ExecuteScalarAsync(ct);

                await using var cmd2 = conn.CreateCommand();
                cmd2.CommandText = "SELECT COUNT(*) FROM education_lesson";
                var lessonCount = await cmd2.ExecuteScalarAsync(ct);

                return Ok(new
                {
                    status = "healthy",
                    service = "education",
                    database = true,
                    modules = moduleCount,
                    lessons = lessonCount,
                    timestamp = DateTime.UtcNow,
                });
            }
            catch (Exception ex)
            {
                return StatusCode(503, new
                {
                    status = "unhealthy",
                    service = "education",
                    database = false,
                    error = ex.Message,
                    timestamp = DateTime.UtcNow,
                });
            }
        }
    }

    public class UpdateProfileRequest
    {
        public string AgeGroup { get; set; }
        public string DisplayName { get; set; }
        public string AvatarEmoji { get; set; }
        public string PreferredLanguage { get; set; }
    }

    public class RecordProgressRequest
    {
        public Guid LessonId { get; set; }
        public string Status { get; set; }
        public int? QuizScore { get; set; }
        public int? XpEarned { get; set; }
    }

    public class RecordGameScoreRequest
    {
        public string GameId { get; set; }
        public int? Score { get; set; }
        public int? Streak { get; set; }
        public int? XpEarned { get; set; }
    }
}
