# Syntax, Functions, and Transformations Guide

A complete technical reference for the data transformations, PySpark idioms, and dbt/DuckDB SQL syntax used across the **Bronze**, **Silver**, and **Gold** medallion layers of the Crypto Data Engineering Lakehouse.

---

## 1. PySpark & Delta Lake (Bronze & Silver Layers)

The Silver layer batch ETL ([`bronze_to_silver.py`](file:///c:/Users/ayush/Git%20Repo/Archived/Crypto-data-engineering/data_engineering/batch/bronze_to_silver.py)) ingests raw payloads, validates them against 7 data quality contracts, and bifurcates them into clean Delta Lake tables and a Dead-Letter Queue (DLQ).

### 1.1 Dynamic Timestamp Resolution (Microseconds vs Milliseconds)
```python
ts_seconds = when(
    col("payload.T") > 100_000_000_000_000,
    col("payload.T") / 1_000_000.0
).otherwise(col("payload.T") / 1_000.0)

trade_time = to_timestamp(from_unixtime(ts_seconds))
```
* **Why it is used:** Historical data files (e.g., Binance Vision bulk archives) record timestamps in **microseconds** ($16$ digits, e.g. `1735692451243362`), whereas live WebSocket frames emit timestamps in **milliseconds** ($13$ digits, e.g. `1735692451243`).
* **How it works:** A threshold condition (`> 100_000_000_000_000`) dynamically identifies microsecond payloads and divides by $1,000,000$, preventing year $+56971$ date overflows.

---

### 1.2 Multi-Rule Validation Matrix with `array_compact`
```python
evaluated_df = staged_df.withColumn(
    "failed_rules",
    array_compact(
        array(
            when(col("payload").isNull(), lit("MALFORMED_JSON")),
            when(col("trade_id").isNull(), lit("MISSING_TRADE_ID")),
            when(col("symbol").isNull() | (col("symbol") == ""), lit("MISSING_SYMBOL")),
            when(col("price").isNull() | (col("price") <= 0), lit("INVALID_PRICE")),
            when(col("quantity").isNull() | (col("quantity") <= 0), lit("INVALID_QUANTITY")),
            when(col("is_buyer_maker").isNull(), lit("MISSING_MAKER_FLAG")),
            when(col("trade_time").isNull(), lit("INVALID_TIMESTAMP")),
        )
    )
)
```
* **`array(...)`:** Evaluates all 7 rules simultaneously for each record. Passing checks evaluate to `NULL`, while failed checks produce a descriptive string (e.g. `'INVALID_PRICE'`).
* **`array_compact(...)`:** Prunes all `NULL` elements from the array, leaving only actual rule violations.
* **Bifurcation:**
  * Clean records: `filter(size(col("failed_rules")) == 0)`
  * Quarantined records: `filter(size(col("failed_rules")) > 0)`

---

### 1.3 Deterministic Hashing (`xxhash64`)
```python
quarantine_df = quarantine_df.withColumn(
    "record_hash",
    xxhash64(coalesce(col("raw_payload"), lit("")), coalesce(col("source"), lit("")))
)
```
* **Why it is used:** Malformed records often have missing or corrupt `trade_id` values. `xxhash64` computes a deterministic 64-bit fingerprint over the raw input payload and ingestion source, ensuring primary key integrity inside the Quarantine DLQ.

---

### 1.4 Delta Lake Partitioned Merge / Upsert
```python
silver_table = DeltaTable.forPath(spark, silver_path)
merge_condition = """
    target.trade_date = source.trade_date
    AND target.symbol = source.symbol
    AND target.trade_id = source.trade_id
"""
(
    silver_table.alias("target")
    .merge(silver_df.alias("source"), merge_condition)
    .whenNotMatchedInsertAll()
    .execute()
)
```
* **Why it is used:** Guarantees idempotency. If an ETL job is re-run for a previously processed date, duplicate trades are ignored.
* **Partition Pruning:** Matching on `target.trade_date = source.trade_date` ensures Delta Lake only scans target partitions that match the incoming batch, preventing full-table scans over millions of historical records.

---

## 2. dbt & DuckDB SQL (Gold Layer)

The Gold layer transforms Silver trades into 1-minute, 5-minute, and 1-hour OHLCV candles, market metrics, and ML features.

### 2.1 Jinja Templating & dbt Macros

#### Dynamic VWAP (`macros/calculate_vmap.sql`)
```sql
{% macro calculate_vwap(quote_volume='quote_volume', quantity_col='quantity', precision=8) %}
    ROUND(
        CASE 
            WHEN SUM({{ quantity_col }}) = 0 THEN NULL
            ELSE SUM({{ quote_volume }}) / SUM({{ quantity_col }})
        END,
        {{ precision }}
    )
{% endmacro %}
```
* **Syntax Breakdown:**
  * `{% macro ... %}` defines a reusable Jinja function that generates SQL fragments at compile time.
  * `CASE WHEN SUM(...) = 0 THEN NULL` guards against division-by-zero crashes.
  * `{{ quote_volume }}` dynamically injects caller-specified column names.

#### Interval Sanitization (`macros/time_bucketing.sql`)
```sql
{% macro time_bucket(interval_str, timestamp_col='trade_time') %}
    time_bucket(INTERVAL '{{ interval_str | replace("'", "") }}', {{ timestamp_col }})
{% endmacro %}
```
* **Syntax Breakdown:**
  * DuckDB provides native `time_bucket(INTERVAL, TIMESTAMP)` for high-performance time-series truncation.
  * `replace("'", "")` removes accidental single quotes, permitting callers to pass either `"1 minute"` or `"'1 minute'"`.

---

### 2.2 Analytical Window Functions: Explicit Frame Specifications
```sql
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
```
* **Why explicit frames matter:**
  * In ANSI SQL (and DuckDB), the default window frame for an `ORDER BY` clause is `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.
  * Without `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`, `LAST_VALUE(price)` would return the current row's price rather than the true closing price of the 1-minute bucket.
  * Ordering by `(trade_time ASC, trade_id ASC)` ensures deterministic tie-breaking when two trades execute within the exact same millisecond.

---

### 2.3 Roll-up Hierarchy (Hierarchical Materialization)
* **1-Minute (`fct_crypto_ohlcv_1m`):** Computed directly from Silver tick trades (`stg_crypto_trades`).
* **5-Minute (`fct_crypto_ohlcv_5m`):** Rolled up from `fct_crypto_ohlcv_1m`, reducing compute complexity by $5\times$.
* **1-Hour (`fct_crypto_1h`):** Rolled up from `fct_crypto_ohlcv_5m`, reducing compute complexity by another $12\times$.

---

### 2.4 AI & Quantitative Feature Engineering (`fct_ml_crypto_features_5m`)
```sql
-- Log Returns
ROUND(LN(close / NULLIF(prev_close_1, 0)), 6) AS log_return_5m

-- Rolling Realized Volatility
STDDEV_SAMP(close) OVER (
    PARTITION BY symbol ORDER BY bucket_time 
    ROWS BETWEEN 12 PRECEDING AND CURRENT ROW
) AS rolling_volatility_1h

-- Order Flow Imbalance (Buyer Aggression Ratio)
ROUND((taker_buy_volume / NULLIF(taker_buy_volume + taker_sell_volume, 0)), 4) AS buy_ratio

-- VWAP Divergence Spread
ROUND(((close - vwap) / NULLIF(vwap, 0)) * 10000.0, 2) AS vwap_spread_bps
```
* **`LN(close / prev_close)`:** Continuous log returns are stationary and additive over time, making them the standard input feature for deep learning time-series models (LSTM, GRU, Temporal Transformers).
* **`STDDEV_SAMP(...)`:** Sample standard deviation over a rolling 12-bar window ($12 \times 5\text{m} = 1\text{ hour}$) measures local price volatility.
* **`buy_ratio`:** Quantifies order book taker momentum ($0.0 \to 1.0$). A ratio $> 0.5$ signals aggressive market buying.
* **`vwap_spread_bps`:** Measures price distance from volume-weighted fair value in basis points ($1\text{ bps} = 0.01\%$).

---

### 2.5 Data Quality Invariant Testing (`assert_ohlcv_invariants.sql`)
```sql
SELECT symbol, bucket_time, open, high, low, close, volume
FROM {{ ref('fct_crypto_ohlcv_1m') }}
WHERE
    high < low
    OR high < open
    OR high < close
    OR low > open
    OR low > close
    OR volume < 0
    OR open <= 0
    OR close <= 0
```
* **dbt Test Contract:** In dbt singular tests, a test **passes** if and only if **0 rows are returned**. Any row where $\text{High} < \text{Low}$ or prices are non-positive immediately fails CI/CD.

---

## 3. MinIO S3 & DuckDB Secret Management (`profiles.yml`)

```yaml
crypto_lakehouse_dbt_gold:
  target: dev
  outputs:
    dev:
      type: duckdb
      path: dev.duckdb
      threads: 4
      extensions:
        - httpfs
        - parquet
        - delta
      secrets:
        - type: s3
          key_id: "{{ env_var('AWS_ACCESS_KEY_ID', 'minioadmin') }}"
          secret: "{{ env_var('AWS_SECRET_ACCESS_KEY', 'minioadminpassword') }}"
          endpoint: "{{ env_var('S3_ENDPOINT', 'minio:9000') }}"
          use_ssl: false
          url_style: path
          region: us-east-1
```
* **`secrets` block:** DuckDB's modern `delta-kernel-rs` object store requires DuckDB native secrets rather than legacy session flags. Without the `secrets` block, DuckDB attempts to query AWS EC2 IMDS at `http://169.254.169.254/latest/api/token`.
* **Portability:** Using `env_var('S3_ENDPOINT', 'minio:9000')` allows the same profile to run seamlessly inside Docker (`minio:9000`) and on local host machines (`127.0.0.1:9000`).
