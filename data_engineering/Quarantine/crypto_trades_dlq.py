from deltalake import DeltaTable

dt = DeltaTable(
    "s3://crypto-lakehouse/quarantine/crypto_trades_dlq",
    storage_options={
        "AWS_ACCESS_KEY_ID": "lakehouse_admin",
        "AWS_SECRET_ACCESS_KEY": "lakehouse_secret_key",
        "AWS_ENDPOINT_URL": "http://minio:9000",
        "AWS_ALLOW_HTTP": "true",
    },
)

# Group bad records by failure reason and ingestion source
df = dt.to_pandas()
print(df.explode("failed_rules").groupby(["source", "failed_rules"]).size())