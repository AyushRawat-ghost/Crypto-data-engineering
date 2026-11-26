{{ config(
    materialized = 'table'
) }}

SELECT
    symbol,
    {{ time_bucket('1 hour', 'bucket_time') }} AS bucket_time,
    arg_min(open, bucket_time) AS open,
    MAX(high) AS high,
    MIN(low) AS low,
    arg_max(close, bucket_time) AS close,
    ROUND(SUM(volume), 8) AS volume,
    ROUND(SUM(quote_volume), 8) AS quote_volume,
    SUM(total_trades) AS total_trades,
    ROUND(SUM(quote_volume) / NULLIF(SUM(volume), 0), 8) AS vwap,
    ROUND(SUM(taker_buy_volume), 8) AS taker_buy_volume,
    ROUND(SUM(taker_sell_volume), 8) AS taker_sell_volume
FROM {{ ref('fct_crypto_ohlcv_5m') }}
GROUP BY symbol, {{ time_bucket('1 hour', 'bucket_time') }}
