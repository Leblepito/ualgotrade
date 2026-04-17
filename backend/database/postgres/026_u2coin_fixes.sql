-- u2Coin fixes: add token_purchase to transaction type CHECK + bot_bet trade_outcome column
-- Migration: 026_u2coin_fixes.sql

-- 1. Expand transaction type constraint to include token_purchase
ALTER TABLE u2coin_transaction DROP CONSTRAINT IF EXISTS u2coin_transaction_type_check;
ALTER TABLE u2coin_transaction ADD CONSTRAINT u2coin_transaction_type_check
    CHECK (type IN (
        'signup_bonus','daily_bonus',
        'bet_place','bet_win','bet_loss',
        'tournament_entry','tournament_prize',
        'token_purchase','refund'
    ));

-- 2. Add trade_outcome column to bot_bet for settlement tracking
ALTER TABLE u2coin_bot_bet ADD COLUMN IF NOT EXISTS trade_outcome TEXT;
