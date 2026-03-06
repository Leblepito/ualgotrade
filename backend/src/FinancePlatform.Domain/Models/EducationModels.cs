namespace FinancePlatform.Domain.Models
{
    public class EducationProfile
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public string AgeGroup { get; set; } = "adults"; // kids, teens, adults
        public string DisplayName { get; set; }
        public string AvatarEmoji { get; set; } = "🦉";
        public int XpTotal { get; set; }
        public int Level { get; set; } = 1;
        public int StreakDays { get; set; }
        public DateTime? LastActive { get; set; }
        public string PreferredLanguage { get; set; } = "en";
        public DateTime CreatedAt { get; set; }
    }

    public class EducationModule
    {
        public Guid Id { get; set; }
        public string Slug { get; set; }
        public string Title { get; set; }
        public string Description { get; set; }
        public string AgeGroup { get; set; }
        public string Category { get; set; } // smc, elliott, basics, risk_management
        public string Difficulty { get; set; } = "beginner";
        public int OrderIndex { get; set; }
        public string IconEmoji { get; set; } = "📚";
        public string RequiredPlan { get; set; } = "free";
        public int XpReward { get; set; } = 100;
        public int EstimatedMinutes { get; set; } = 30;
        public bool IsPublished { get; set; } = true;
        public List<EducationLesson> Lessons { get; set; } = new();
    }

    public class EducationLesson
    {
        public Guid Id { get; set; }
        public Guid ModuleId { get; set; }
        public string Slug { get; set; }
        public string Title { get; set; }
        public object ContentJson { get; set; }
        public int OrderIndex { get; set; }
        public int DurationMinutes { get; set; } = 10;
        public bool HasQuiz { get; set; }
        public bool HasInteractive { get; set; }
        public int XpReward { get; set; } = 20;
    }

    public class LessonProgress
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public Guid LessonId { get; set; }
        public string Status { get; set; } = "not_started";
        public int? QuizScore { get; set; }
        public int QuizAttempts { get; set; }
        public int XpEarned { get; set; }
        public DateTime? CompletedAt { get; set; }
    }

    public class GameScore
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public string GameId { get; set; }
        public int Score { get; set; }
        public int MaxStreak { get; set; }
        public int RoundsToday { get; set; }
        public DateTime? LastPlayed { get; set; }
        public int TotalPlays { get; set; }
        public int XpEarned { get; set; }
    }
}
