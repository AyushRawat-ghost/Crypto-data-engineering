-- Volume Conservation Invariant:
-- Taker buy volume and taker sell volume must never exceed total candle volume
-- The sum of taker buy and sell volumes must balance total volume within floating point tolerance (0.001)

SELECT
    symbol,
    bucket_time,
    volume,
    taker_buy_volume,
    taker_sell_volume,
    ABS(volume - (taker_buy_volume + taker_sell_volume)) AS diff
FROM {{ ref('fct_crypto_ohlcv_5m') }}
WHERE
    taker_buy_volume > (volume + 0.0001)
    OR taker_sell_volume > (volume + 0.0001)
    OR ABS(volume - (taker_buy_volume + taker_sell_volume)) > 0.001
