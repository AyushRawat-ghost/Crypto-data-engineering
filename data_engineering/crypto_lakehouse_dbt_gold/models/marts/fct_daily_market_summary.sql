{{ config(
    materialized='table'
) }}

SELECT
    symbol,
    trade_date,
    arg_min(price, trade_time) AS open_price,
    MAX(price) AS high_price,
    MIN(price) AS low_price,
    arg_max(price, trade_time) AS close_price,
    ROUND(((arg_max(price, trade_time) - arg_min(price, trade_time)) / NULLIF(arg_min(price, trade_time), 0)) * 100.0, 4) AS price_change_pct,
    ROUND(SUM(quantity), 8) AS total_volume,
    ROUND(SUM(quote_volume), 8) AS total_turnover_usd,
    COUNT(*) AS total_trades,
    {{ calculate_vwap('quote_volume', 'quantity') }} AS daily_vwap
FROM {{ ref('stg_crypto_trades') }}
GROUP BY symbol, trade_date