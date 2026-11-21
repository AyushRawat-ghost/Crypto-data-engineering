{{ config(
    materialized='table'
) }}

WITH quarantine AS (
    SELECT * FROM {{ ref('stg_crypto_quarantine') }}
)

SELECT
    trade_date,
    symbol,
    COUNT(*) AS total_quarantined_records,
    COUNT(CASE WHEN list_contains(failed_rules, 'INVALID_TRADE_ID') THEN 1 END) AS invalid_trade_id_count,
    COUNT(CASE WHEN list_contains(failed_rules, 'INVALID_PRICE') THEN 1 END) AS invalid_price_count,
    COUNT(CASE WHEN list_contains(failed_rules, 'INVALID_QUANTITY') THEN 1 END) AS invalid_quantity_count,
    COUNT(CASE WHEN list_contains(failed_rules, 'FUTURE_TIMESTAMP') THEN 1 END) AS future_timestamp_count,
    COUNT(CASE WHEN list_contains(failed_rules, 'STALE_TIMESTAMP') THEN 1 END) AS stale_timestamp_count,
    MAX(quarantined_at) AS latest_quarantine_event
FROM quarantine
GROUP BY trade_date, symbol