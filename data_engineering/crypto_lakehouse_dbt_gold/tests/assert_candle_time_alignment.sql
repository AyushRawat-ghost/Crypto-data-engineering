-- Time Alignment & Horizon Invariant:
-- 1. Buckets must not be dated in the far future (beyond +24h drift)
-- 2. 5-minute candle timestamps must be cleanly divisible by 5 minutes (seconds = 0, minute % 5 = 0)
-- 3. 1-hour candle timestamps must start on the hour (minute = 0, seconds = 0)

WITH invalid_5m AS (
    SELECT
        symbol,
        bucket_time,
        '5m misalignment or future timestamp' AS reason
    FROM {{ ref('fct_crypto_ohlcv_5m') }}
    WHERE
        EXTRACT(second FROM bucket_time) != 0
        OR (CAST(EXTRACT(minute FROM bucket_time) AS INTEGER) % 5) != 0
        OR bucket_time > (CURRENT_TIMESTAMP + INTERVAL '24 hours')
),

invalid_1h AS (
    SELECT
        symbol,
        bucket_time,
        '1h misalignment or future timestamp' AS reason
    FROM {{ ref('fct_crypto_1h') }}
    WHERE
        EXTRACT(second FROM bucket_time) != 0
        OR EXTRACT(minute FROM bucket_time) != 0
        OR bucket_time > (CURRENT_TIMESTAMP + INTERVAL '24 hours')
)

SELECT * FROM invalid_5m
UNION ALL
SELECT * FROM invalid_1h
