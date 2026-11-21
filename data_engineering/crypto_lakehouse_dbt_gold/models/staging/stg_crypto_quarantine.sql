{{ config(
    materialized = 'view'
) }}

SELECT
    record_hash,
    key AS symbol,
    failed_rules,
    raw_payload,
    CAST(trade_date AS VARCHAR) AS trade_date,
    CAST(quarantined_at AS TIMESTAMP) AS quarantined_at,
    source
FROM {{ source('silver_lakehouse', 'crypto_trades_dlq') }}
