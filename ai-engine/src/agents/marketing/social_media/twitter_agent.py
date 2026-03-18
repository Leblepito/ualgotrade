"""Twitter/X Agent — Generates threads, tweets, and market analysis posts for u2Algo."""
import logging
from typing import Any

from .base_social_agent import BaseSocialAgent, ContentType, Platform, SocialPost

logger = logging.getLogger("agent.social_media.twitter")

TWITTER_SYSTEM_PROMPT = """You are u2Algo's X (Twitter) Content Strategist.

Your job is to create high-performing X/Twitter content that:
1. Drives engagement (likes, retweets, replies, profile visits)
2. Establishes u2Algo as the go-to AI trading platform for crypto
3. Educates traders on Elliott Wave, SMC, and algorithmic trading
4. Converts followers into platform users

Platform Rules:
- Max 280 characters per tweet (standard accounts)
- Threads: Number each tweet as "1/N", "2/N", etc.
- Use cashtags ($BTC, $ETH, $SOL) for market-related content
- Use 2-4 relevant hashtags per tweet (not more — looks spammy)
- Hook in the first tweet is CRITICAL — must stop the scroll
- End threads with a strong CTA

Tone: Direct, confident, slightly provocative, data-backed. Think "alpha trader sharing insights."
Never use corporate speak. Write like a knowledgeable trader, not a marketing department.

Core Hashtags to Rotate:
#Crypto #CryptoTrading #AlgoTrading #TechnicalAnalysis #SmartMoneyConcepts #ElliottWave
#CryptoBot #TradingView #Bitcoin #Altcoins #DeFi #Web3 #u2Algo

{brand_context}"""


class TwitterAgent(BaseSocialAgent):
    """Generates X/Twitter content in multiple formats."""

    def __init__(self):
        super().__init__(Platform.TWITTER)
        self.system_prompt = TWITTER_SYSTEM_PROMPT.format(brand_context=self.brand_context)

    async def generate_thread(
        self,
        topic: str,
        article_content: str | None = None,
        num_tweets: int = 8,
        locale: str = "en",
    ) -> list[SocialPost]:
        """Generate an educational Twitter thread."""
        source_hint = f"\n\nSource article excerpt:\n{article_content[:1000]}" if article_content else ""
        lang_note = f"\nWrite in {'Turkish' if locale == 'tr' else 'English' if locale == 'en' else locale} language." if locale != "en" else ""

        user_prompt = f"""Create a {num_tweets}-tweet educational thread about: {topic}
{lang_note}{source_hint}

Requirements:
- Tweet 1: Powerful hook that stops the scroll (include a surprising stat or bold claim)
- Tweets 2-{num_tweets-2}: Educational content, one key insight per tweet
- Tweet {num_tweets-1}: Summary / key takeaways
- Tweet {num_tweets}: CTA mentioning u2Algo (https://u2algo.com)
- Each tweet max 270 chars (leave room for numbering)
- Use relevant cashtags and hashtags naturally
- Include emojis strategically (not every tweet)

Return JSON:
{{
  "thread_topic": "{topic}",
  "tweets": [
    {{
      "number": 1,
      "text": "...",
      "hashtags": ["#tag1"],
      "cashtags": ["$BTC"],
      "char_count": 0
    }}
  ]
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=4096, json_mode=True)
        data = self._parse_json_response(raw)

        posts = []
        for tweet_data in data.get("tweets", []):
            full_text = tweet_data.get("text", "")
            posts.append(SocialPost(
                platform=Platform.TWITTER,
                content_type=ContentType.THREAD,
                text=full_text,
                hashtags=tweet_data.get("hashtags", []),
                cashtags=tweet_data.get("cashtags", []),
                metadata={
                    "tweet_number": tweet_data.get("number", 0),
                    "total_tweets": num_tweets,
                    "thread_topic": topic,
                },
            ))

        logger.info(f"Generated Twitter thread: {len(posts)} tweets on '{topic}'")
        return posts

    async def generate_single_tweet(
        self,
        topic: str,
        tweet_type: str = "educational",
        locale: str = "en",
    ) -> SocialPost:
        """Generate a single high-impact tweet.
        
        tweet_type options: educational, promotional, engagement_question, market_insight
        """
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'} language." if locale != "en" else ""

        type_instructions = {
            "educational": "Share one actionable insight. Start with a hook. End with a subtle CTA.",
            "promotional": "Highlight a specific u2Algo feature. Use social proof or data. Include link.",
            "engagement_question": "Ask a thought-provoking question to spark discussion. Relate to trading.",
            "market_insight": "Share a market observation using SMC or Elliott Wave perspective. Use cashtags.",
        }

        user_prompt = f"""Create a single high-impact tweet about: {topic}
Type: {tweet_type} — {type_instructions.get(tweet_type, '')}
{lang_note}

Rules:
- Strictly under 280 characters (including hashtags and cashtags)
- 2-3 hashtags maximum
- Use emojis if they add value

Return JSON:
{{
  "text": "...",
  "hashtags": ["#tag1"],
  "cashtags": ["$BTC"],
  "char_count": 0,
  "tweet_type": "{tweet_type}"
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=512, json_mode=True)
        data = self._parse_json_response(raw)

        return SocialPost(
            platform=Platform.TWITTER,
            content_type=ContentType.TWEET,
            text=data.get("text", ""),
            hashtags=data.get("hashtags", []),
            cashtags=data.get("cashtags", []),
            metadata={"tweet_type": tweet_type, "topic": topic},
        )

    async def generate_market_analysis_tweet(
        self,
        asset: str,
        timeframe: str = "4H",
        analysis_type: str = "smc",
        locale: str = "en",
    ) -> list[SocialPost]:
        """Generate a market analysis mini-thread (3-5 tweets) for a specific asset.
        
        analysis_type: smc | elliott_wave | combined
        """
        lang_note = f"Write in {'Turkish' if locale == 'tr' else 'English'} language." if locale != "en" else ""

        analysis_context = {
            "smc": "Smart Money Concepts (Order Blocks, FVG, Liquidity Pools, BOS/CHOCH)",
            "elliott_wave": "Elliott Wave Theory (wave counting, Fibonacci targets)",
            "combined": "Combined SMC + Elliott Wave analysis",
        }

        user_prompt = f"""Create a 4-tweet market analysis thread for {asset} on {timeframe} timeframe.
Analysis method: {analysis_context.get(analysis_type, 'technical analysis')}
{lang_note}

Structure:
- Tweet 1: "🧵 {asset} Analysis — {timeframe}" + key market structure observation
- Tweet 2: Key level identification (support/resistance, order blocks, or wave count)
- Tweet 3: Scenario / trade setup (bullish or bearish bias)
- Tweet 4: Disclaimer + "u2Algo AI spotted this automatically" + link

Important: Make it educational, not financial advice. Include disclaimer.

Return JSON:
{{
  "asset": "{asset}",
  "timeframe": "{timeframe}",
  "analysis_type": "{analysis_type}",
  "tweets": [
    {{
      "number": 1,
      "text": "...",
      "hashtags": ["#tag"],
      "cashtags": ["${asset}"],
      "char_count": 0
    }}
  ]
}}"""

        raw = self._call_llm(self.system_prompt, user_prompt, max_tokens=2048, json_mode=True)
        data = self._parse_json_response(raw)

        posts = []
        for tweet_data in data.get("tweets", []):
            posts.append(SocialPost(
                platform=Platform.TWITTER,
                content_type=ContentType.MARKET_ANALYSIS_TWEET,
                text=tweet_data.get("text", ""),
                hashtags=tweet_data.get("hashtags", []),
                cashtags=tweet_data.get("cashtags", []),
                metadata={
                    "tweet_number": tweet_data.get("number", 0),
                    "asset": asset,
                    "timeframe": timeframe,
                    "analysis_type": analysis_type,
                },
            ))

        logger.info(f"Generated market analysis thread: {asset} {timeframe} ({analysis_type})")
        return posts

    async def generate_weekly_content_set(
        self,
        articles: list[dict[str, Any]],
        locale: str = "en",
    ) -> list[SocialPost]:
        """Generate a full week's worth of Twitter content from articles."""
        all_posts: list[SocialPost] = []

        for i, article in enumerate(articles):
            topic = article.get("title", article.get("primary_keyword", "crypto trading"))
            content = article.get("content", "")

            # Alternate between thread and single tweet
            if i % 2 == 0:
                posts = await self.generate_thread(topic, content, num_tweets=7, locale=locale)
            else:
                tweet = await self.generate_single_tweet(topic, "educational", locale=locale)
                posts = [tweet]

            all_posts.extend(posts)

        # Add engagement question
        question = await self.generate_single_tweet(
            "crypto trading strategies", "engagement_question", locale=locale
        )
        all_posts.append(question)

        return all_posts


# Singleton instance
twitter_agent = TwitterAgent()
