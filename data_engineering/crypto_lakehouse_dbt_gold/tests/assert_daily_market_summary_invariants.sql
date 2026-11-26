-- Financial invariant check for Daily Market Summary:
-- High price must be >= Low, Open, and Close prices
-- Prices must be strictly positive
-- Total volume and total trades must be non-negative

SELECT
    symbol,
    trade_date,
    open_price,
    high_price,
    low_price,
    close_price,
    total_volume,
    total_trades
FROM {{ ref('fct_daily_market_summary') }}
WHERE
    high_price < low_price
    OR high_price < open_price
    OR high_price < close_price
    OR low_price > open_price
    OR low_price > close_price
    OR total_volume < 0
    OR total_trades < 0
    OR open_price <= 0
    OR high_price <= 0
    OR low_price <= 0
    OR close_price <= 0
