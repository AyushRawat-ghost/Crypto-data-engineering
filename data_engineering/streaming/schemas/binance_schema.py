from pyspark.sql.types import (
    StructType,
    StructField,
    StringType,
    LongType,
    BooleanType,
    ArrayType,
)

# Raw Trade JSON Schema from Binance WebSocket (@trade)
BINANCE_TRADE_JSON_SCHEMA = StructType([
    StructField("e", StringType(), True),      # Event type ("trade")
    StructField("E", LongType(), True),        # Event time
    StructField("s", StringType(), True),      # Symbol
    StructField("t", LongType(), True),        # Trade ID
    StructField("p", StringType(), True),      # Price
    StructField("q", StringType(), True),      # Quantity
    StructField("b", LongType(), True),        # Buyer order ID
    StructField("a", LongType(), True),        # Seller order ID
    StructField("T", LongType(), True),        # Trade time (ms)
    StructField("m", BooleanType(), True),     # Is buyer maker
    StructField("M", BooleanType(), True),     # Ignore
    StructField("_ingest_time_ms", LongType(), True),
])

# Raw Order Book Depth Schema (@depth10@100ms)
BINANCE_DEPTH_JSON_SCHEMA = StructType([
    StructField("lastUpdateId", LongType(), True),
    StructField("s", StringType(), True),      # Symbol
    StructField("bids", ArrayType(ArrayType(StringType())), True), # [[price, qty], ...]
    StructField("asks", ArrayType(ArrayType(StringType())), True), # [[price, qty], ...]
    StructField("_ingest_time_ms", LongType(), True),
])
