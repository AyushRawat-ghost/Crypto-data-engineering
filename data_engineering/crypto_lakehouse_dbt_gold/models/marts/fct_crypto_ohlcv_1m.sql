{{ config(
    materialized = 'table'
) }}

WITH trades AS (
    SELECT * FROM {{ ref('stg_crypto_trades') }}
),

windowed AS (
    SELECT 
        symbol,
        {{ time_bucket('1 minute', 'trade_time') }} AS bucket_time,
        price,
        quantity,
        quote_volume,
        trade_time,
        taker_side,
        FIRST_VALUE(price) OVER (
            PARTITION BY symbol, {{ time_bucket('1 minute', 'trade_time') }}
            ORDER BY trade_time ASC, trade_id ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
        ) AS open_price,
        LAST_VALUE(price) OVER (
            PARTITION BY symbol, {{ time_bucket('1 minute', 'trade_time') }}
            ORDER BY trade_time ASC, trade_id ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
        ) AS close_price
    FROM trades
)

SELECT
    symbol,
    bucket_time,
    MAX(open_price) AS open,
    MAX(price) AS high,
    MIN(price) AS low,
    MAX(close_price) AS close,
    ROUND(SUM(quantity), 8) AS volume,
    ROUND(SUM(quote_volume), 8) AS quote_volume,
    COUNT(*) AS trade_count,
    {{ calculate_vwap('quote_volume', 'quantity') }} AS vwap,
    ROUND(SUM(CASE WHEN taker_side = 'BUY' THEN quantity ELSE 0 END), 8) AS taker_buy_volume,
    ROUND(SUM(CASE WHEN taker_side = 'SELL' THEN quantity ELSE 0 END), 8) AS taker_sell_volume
FROM windowed
GROUP BY symbol, bucket_time
