-- Invariant check for AI Feature Store (fct_ml_crypto_features_5m):
-- Volatility must never be negative
-- Buy ratio (when both buy and sell exist) must be bounded between 0.0 and 1.0
-- High-Low spread in bps must be >= 0

SELECT
    symbol,
    bucket_time,
    close,
    volume,
    buy_ratio,
    high_low_spread_bps,
    rolling_volatility_1h
FROM {{ ref('fct_ml_crypto_features_5m') }}
WHERE
    rolling_volatility_1h < 0
    OR (buy_ratio IS NOT NULL AND (buy_ratio < 0.0 OR buy_ratio > 1.0))
    OR high_low_spread_bps < 0
    OR close <= 0
    OR volume < 0
