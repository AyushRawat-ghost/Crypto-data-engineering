{{ config(
    materialized='table'
) }}

WITH trades AS (
    SELECT * FROM {{ ref('stg_crypto_trades') }}
),

daily_windowed AS (
    SELECT
        symbol,
        trade_date,
        price,
        quantity,
        quote_volume,
        FIRST_VALUE(price) OVER (
            PARTITION BY symbol, trade_date
            ORDER BY trade_time ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
        ) AS day_open,
        LAST_VALUE(price) OVER (
            PARTITION BY symbol, trade_date
            ORDER BY trade_time ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
        ) AS day_close
    FROM trades
)

SELECT
    symbol,
    trade_date,
    MAX(day_open) AS open_price,
    MAX(price) AS high_price,
    MIN(price) AS low_price,
    MAX(day_close) AS close_price,
    ROUND(((MAX(day_close) - MAX(day_open)) / NULLIF(MAX(day_open), 0)) * 100.0, 4) AS price_change_pct,
    ROUND(SUM(quantity), 8) AS total_volume,
    ROUND(SUM(quote_volume), 8) AS total_turnover_usd,
    COUNT(*) AS total_trades,
    {{ calculate_vwap('quote_volume', 'quantity') }} AS daily_vwap
FROM daily_windowed
GROUP BY symbol, trade_date