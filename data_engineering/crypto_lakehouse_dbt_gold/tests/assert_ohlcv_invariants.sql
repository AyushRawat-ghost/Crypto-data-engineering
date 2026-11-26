-- In dbt, singular tests PASS when 0 rows are returned.
-- Financial invariant check for 1-minute OHLCV candles:
-- High must be >= Low, Open, and Close
-- Low must be <= Open, and Close
-- Prices and volume must be strictly positive / non-negative

SELECT
    symbol,
    bucket_time,
    open,
    high,
    low,
    close,
    volume
FROM {{ ref('fct_crypto_ohlcv_1m') }}
WHERE
    high < low
    OR high < open
    OR high < close
    OR low > open
    OR low > close
    OR volume < 0
    OR open <= 0
    OR high <= 0
    OR low <= 0
    OR close <= 0
