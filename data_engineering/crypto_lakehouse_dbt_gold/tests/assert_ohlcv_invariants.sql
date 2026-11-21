-- In dbt, singular tests PASS when 0 rows are returned.
-- Any returned rows indicate a financial invariant violation!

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
    OR close <= 0