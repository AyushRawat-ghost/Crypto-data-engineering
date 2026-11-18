from pyspark.sql.types import (
    StructType,
    StructField,
    StringType,
    LongType,
    BooleanType,
    DecimalType,
    TimestampType,
    DateType,
    ArrayType,
)

# Schema of the raw JSON string stored inside Bronze `raw_payload`
BRONZE_RAW_PAYLOAD_SCHEMA = StructType([
    StructField("s", StringType(), True),
    StructField("t", LongType(), True),
    StructField("p", StringType(), True),
    StructField("q", StringType(), True),
    StructField("T", LongType(), True),
    StructField("m", BooleanType(), True),
])

# Target contract for Silver Delta table (`s3a://crypto-lakehouse/silver/crypto_trades`)
SILVER_TRADES_SCHEMA = StructType([
    StructField("trade_id", LongType(), False),
    StructField("symbol", StringType(), False),
    StructField("price", DecimalType(18, 8), False),
    StructField("quantity", DecimalType(18, 8), False),
    StructField("quote_volume", DecimalType(24, 8), False),
    StructField("taker_side", StringType(), False),
    StructField("is_buyer_maker", BooleanType(), False),
    StructField("trade_time", TimestampType(), False),
    StructField("trade_date", DateType(), False),
    StructField("source", StringType(), True),
])

# Target contract for Quarantine / DLQ Delta table (`s3a://crypto-lakehouse/quarantine/crypto_trades_dlq`)
QUARANTINE_TRADES_SCHEMA = StructType([
    StructField("record_hash", StringType(), False),      
    StructField("key", StringType(), True),
    StructField("raw_payload", StringType(), True),       
    StructField("source", StringType(), True),
    StructField("failed_rules", ArrayType(StringType()), False), 
    StructField("quarantined_at", TimestampType(), False),
    StructField("trade_date", StringType(), True),         
])