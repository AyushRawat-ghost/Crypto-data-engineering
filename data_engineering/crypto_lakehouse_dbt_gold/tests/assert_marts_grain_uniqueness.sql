-- Marts Primary Key / Grain Uniqueness Invariant:
-- A table must never have duplicate records for the same (symbol, bucket_time) or (symbol, trade_date) grain.

WITH dupes_5m AS (
    SELECT
        symbol,
        bucket_time,
        COUNT(*) AS cnt,
        'Duplicate in fct_crypto_ohlcv_5m' AS model_violation
    FROM {{ ref('fct_crypto_ohlcv_5m') }}
    GROUP BY symbol, bucket_time
    HAVING COUNT(*) > 1
),

dupes_1h AS (
    SELECT
        symbol,
        bucket_time,
        COUNT(*) AS cnt,
        'Duplicate in fct_crypto_1h' AS model_violation
    FROM {{ ref('fct_crypto_1h') }}
    GROUP BY symbol, bucket_time
    HAVING COUNT(*) > 1
),

dupes_daily AS (
    SELECT
        symbol,
        CAST(trade_date AS VARCHAR) AS bucket_time,
        COUNT(*) AS cnt,
        'Duplicate in fct_daily_market_summary' AS model_violation
    FROM {{ ref('fct_daily_market_summary') }}
    GROUP BY symbol, trade_date
    HAVING COUNT(*) > 1
)

SELECT * FROM dupes_5m
UNION ALL
SELECT * FROM dupes_1h
UNION ALL
SELECT * FROM dupes_daily
