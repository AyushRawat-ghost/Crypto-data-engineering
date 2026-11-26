{{ config(
    materialized = 'table'
) }}

SELECT
    symbol,
    {{ time_bucket('1 minute', 'trade_time') }} AS bucket_time,
    arg_min(price, trade_time) AS open,
    MAX(price) AS high,
    MIN(price) AS low,
    arg_max(price, trade_time) AS close,
    ROUND(SUM(quantity), 8) AS volume,
    ROUND(SUM(quote_volume), 8) AS quote_volume,
    COUNT(*) AS trade_count,
    {{ calculate_vwap('quote_volume', 'quantity') }} AS vwap,
    ROUND(SUM(CASE WHEN taker_side = 'BUY' THEN quantity ELSE 0 END), 8) AS taker_buy_volume,
    ROUND(SUM(CASE WHEN taker_side = 'SELL' THEN quantity ELSE 0 END), 8) AS taker_sell_volume
FROM {{ ref('stg_crypto_trades') }}
GROUP BY symbol, {{ time_bucket('1 minute', 'trade_time') }}
