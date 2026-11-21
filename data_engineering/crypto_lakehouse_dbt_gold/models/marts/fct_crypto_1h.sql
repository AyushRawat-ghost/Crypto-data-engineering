{{ config(
    materialized = 'table'
) }}

WITH ohlcv_5m AS (
    SELECT * FROM {{ ref('fct_crypto_ohlcv_5m') }}
),

windowed AS (
    SELECT
        symbol,
        {{ time_bucket('1 hour', 'bucket_time') }} AS bucket_time,
        open,
        high,
        low,
        close,
        volume,
        quote_volume,
        total_trades,
        taker_buy_volume,
        taker_sell_volume,
        FIRST_VALUE(open) OVER (
            PARTITION BY symbol, {{ time_bucket('1 hour', 'bucket_time') }}
            ORDER BY bucket_time ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
        ) AS candle_open,
        LAST_VALUE(close) OVER (
            PARTITION BY symbol, {{ time_bucket('1 hour', 'bucket_time') }}
            ORDER BY bucket_time ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
        ) AS candle_close
    FROM ohlcv_5m
)

SELECT
    symbol,
    bucket_time,
    MAX(candle_open) AS open,
    MAX(high) AS high,
    MIN(low) AS low,
    MAX(candle_close) AS close,
    ROUND(SUM(volume), 8) AS volume,
    ROUND(SUM(quote_volume), 8) AS quote_volume,
    SUM(total_trades) AS total_trades,
    ROUND(SUM(quote_volume) / NULLIF(SUM(volume), 0), 8) AS vwap,
    ROUND(SUM(taker_buy_volume), 8) AS taker_buy_volume,
    ROUND(SUM(taker_sell_volume), 8) AS taker_sell_volume
FROM windowed
GROUP BY symbol, bucket_time
