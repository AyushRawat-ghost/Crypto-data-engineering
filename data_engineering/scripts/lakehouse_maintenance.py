from config.spark_session import get_spark_session
from delta.tables import DeltaTable

def main():
    spark = get_spark_session("LakehouseMaintenance")
    print("Connecting to Delta Lake at s3a://crypto-lakehouse/bronze/crypto_trades ...")
    dt = DeltaTable.forPath(spark, "s3a://crypto-lakehouse/bronze/crypto_trades")
    
    print("Pruning corrupt 1970-01-21 partition...")
    dt.delete("trade_date = '1970-01-21'")
    
    print("=== UPDATED DELTA HISTORY ===")
    dt.history().select("version", "timestamp", "operation", "operationMetrics").show(5, truncate=False)
    
    print("=== READING VERIFIED PARTITIONS ===")
    df = spark.read.format("delta").load("s3a://crypto-lakehouse/bronze/crypto_trades")
    df.groupBy("source", "trade_date").count().orderBy("trade_date", "source").show(40, truncate=False)
    print(f"Total Bronze Records: {df.count()}")
    
    spark.stop()

if __name__ == "__main__":
    main()

