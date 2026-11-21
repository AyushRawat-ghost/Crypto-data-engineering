{{ config(
    materialized = 'view'
) }}

WITH raw_silver AS (
    SELECT *
    FROM {{ source('silver_lakehouse', 'crypto_trades') }}
)

SELECT
    trade_id,
    symbol,
    CAST(price AS DOUBLE) AS price,
    CAST(quantity AS DOUBLE) AS quantity,
    CAST(quote_volume AS DOUBLE) AS quote_volume,
    CAST(trade_time AS TIMESTAMP) AS trade_time,
    is_buyer_maker,
    taker_side,
    CAST(trade_date AS DATE) AS trade_date,
    source,
    CURRENT_TIMESTAMP AS ingested_at
FROM raw_silver
WHERE price > 0 AND quantity > 0
