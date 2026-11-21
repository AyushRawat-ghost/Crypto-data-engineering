{{ config(
    materialized='table'
) }}

WITH base_bars AS (
    SELECT * FROM {{ ref('fct_crypto_ohlcv_5m') }}
),

lagged_features AS (
    SELECT
        symbol,
        bucket_time,
        open,
        high,
        low,
        close,
        volume,
        vwap,
        taker_buy_volume,
        taker_sell_volume,
        LAG(close, 1) OVER (PARTITION BY symbol ORDER BY bucket_time) AS prev_close_1,
        LAG(close, 3) OVER (PARTITION BY symbol ORDER BY bucket_time) AS prev_close_3,
        LAG(volume, 1) OVER (PARTITION BY symbol ORDER BY bucket_time) AS prev_volume_1,
        AVG(close) OVER (
            PARTITION BY symbol ORDER BY bucket_time 
            ROWS BETWEEN 12 PRECEDING AND CURRENT ROW
        ) AS sma_1h,
        STDDEV_SAMP(close) OVER (
            PARTITION BY symbol ORDER BY bucket_time 
            ROWS BETWEEN 12 PRECEDING AND CURRENT ROW
        ) AS rolling_volatility_1h
    FROM base_bars
)

SELECT
    symbol,
    bucket_time,
    open,
    high,
    low,
    close,
    volume,
    ROUND(LN(close / NULLIF(prev_close_1, 0)), 6) AS log_return_5m,
    ROUND(LN(close / NULLIF(prev_close_3, 0)), 6) AS log_return_15m,
    ROUND(((close - vwap) / NULLIF(vwap, 0)) * 10000.0, 2) AS vwap_spread_bps,
    ROUND((taker_buy_volume / NULLIF(taker_buy_volume + taker_sell_volume, 0)), 4) AS buy_ratio,
    ROUND(((high - low) / NULLIF(low, 0)) * 10000.0, 2) AS high_low_spread_bps,
    ROUND(sma_1h, 8) AS sma_1h,
    ROUND(rolling_volatility_1h, 8) AS rolling_volatility_1h
FROM lagged_features