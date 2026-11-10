from fastapi import FastAPI

app = FastAPI(title="Crypto Lakehouse API", version="1.0.0")

@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "crypto-lakehouse-backend", "storage": "connected"}
