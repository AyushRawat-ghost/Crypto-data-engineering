import os
import socket
import logging
from typing import List, Dict, Any
from fastapi import APIRouter, HTTPException, Path

logger = logging.getLogger("web_app.infra_reporting")
router = APIRouter(prefix="/api/infra", tags=["Infrastructure Controls"])

LOCAL_CONTAINER_DEFINITIONS = [
    {"name": "postgres-airflow", "service": "PostgreSQL 15", "role": "Observability Schema & Airflow State", "host": os.getenv("POSTGRES_HOST", "postgres-airflow"), "port": 5432, "ports": ["5432:5432"], "category": "Database & State", "image": "postgres:15-alpine"},
    {"name": "minio-s3", "service": "MinIO Object Storage", "role": "Delta Lake & S3 Lakehouse Buckets", "host": "minio-s3", "port": 9000, "ports": ["9000:9000", "9001:9001"], "category": "Storage Engine", "image": "cgr.dev/chainguard/minio:latest"},
    {"name": "kafka-broker", "service": "Apache Kafka", "role": "Real-time Crypto Trade Event Broker", "host": "kafka-broker", "port": 29092, "ports": ["9092:9092", "29092:29092"], "category": "Streaming Ingestion", "image": "confluentinc/cp-kafka:7.6.0"},
    {"name": "zookeeper", "service": "Apache Zookeeper", "role": "Kafka Cluster Quorum Coordinator", "host": "zookeeper", "port": 2181, "ports": ["2181:2181"], "category": "Consensus & Coordination", "image": "confluentinc/cp-zookeeper:7.6.0"},
    {"name": "de-workspace", "service": "Data Engineering Runner", "role": "PySpark, Delta Ingestion & dbt-DuckDB", "host": "de-workspace", "port": None, "ports": ["Internal Workspace"], "category": "Transformation Engine", "image": "crypto-lakehouse-de:latest"},
    {"name": "ai-engine", "service": "AI & Deep Learning", "role": "PyTorch BiLSTM & XGBoost Serving", "host": "ai-engine", "port": 8888, "ports": ["8888:8888"], "category": "Machine Learning", "image": "crypto-lakehouse-ai:latest"},
    {"name": "web-app", "service": "Web Platform & API", "role": "FastAPI Telemetry Hub & React UI", "host": "localhost", "port": 8000, "ports": ["8000:8000", "3000:3000"], "category": "Observability & UI", "image": "crypto-lakehouse-web:latest"},
    {"name": "airflow-webserver", "service": "Apache Airflow", "role": "End-to-End Pipeline DAG Orchestrator", "host": "airflow-webserver", "port": 8080, "ports": ["8080:8080"], "category": "Orchestration", "image": "apache/airflow:2.8.1-python3.10"},
]


def check_port(host: str, port: int, timeout: float = 0.5) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except Exception:
        if host not in ("localhost", "127.0.0.1"):
            try:
                with socket.create_connection(("localhost", port), timeout=timeout):
                    return True
            except Exception:
                pass
        return False


def _list_aws_services() -> Dict[str, Any]:
    import boto3
    region = os.getenv("AWS_REGION", "us-east-1")
    cluster = os.getenv("ECS_CLUSTER", "crypto-lakehouse-cluster")
    bucket = os.getenv("S3_BUCKET_NAME", "crypto-lakehouse-prod-022999992091")
    alb_name = os.getenv("ALB_NAME", "crypto-lakehouse-alb")
    rds_id = os.getenv("RDS_INSTANCE_ID", "crypto-lakehouse-observability")

    services_out: List[Dict[str, Any]] = []

    # 1. ECS Web App Service
    ecs = boto3.client("ecs", region_name=region)
    try:
        web_svc = ecs.describe_services(cluster=cluster, services=["crypto-lakehouse-web"]).get("services", [])
        if web_svc:
            s = web_svc[0]
            running = s.get("runningCount", 0)
            desired = s.get("desiredCount", 0)
            td_arn = s.get("taskDefinition", "")
            cpu_str, mem_str = "—", "—"
            try:
                td = ecs.describe_task_definition(taskDefinition=td_arn).get("taskDefinition", {})
                if td.get("cpu"):
                    cpu_str = f"{int(td['cpu']) / 1024:.2f} vCPU"
                if td.get("memory"):
                    mem_str = f"{td['memory']} MB"
            except Exception:
                pass
            services_out.append({
                "name": "crypto-lakehouse-web",
                "service": "AWS ECS Fargate (Web App)",
                "role": "FastAPI Backend & React Observability Hub",
                "status": "RUNNING" if running > 0 else "STOPPED",
                "ports": [f"Tasks: {running}/{desired}", "Port 8000"],
                "category": "Compute (ECS)",
                "image": td_arn.split("/")[-1],
                "health": "HEALTHY" if running > 0 else "STOPPED",
                "cpu_percent": cpu_str,
                "memory_usage": mem_str,
                "uptime": s.get("status", "ACTIVE"),
                "allowed_actions": ["restart"],
            })
    except Exception as e:
        logger.debug(f"ECS web describe failed: {e}")

    # 2. ECS Serverless DE Worker Tasks
    try:
        worker_tasks = ecs.list_tasks(cluster=cluster, family="crypto-lakehouse-de-worker", desiredStatus="RUNNING").get("taskArns", [])
        is_worker_running = len(worker_tasks) > 0
        w_cpu, w_mem = "0 vCPU", "0 MB"
        if is_worker_running:
            try:
                td = ecs.describe_task_definition(taskDefinition="crypto-lakehouse-de-worker").get("taskDefinition", {})
                if td.get("cpu"):
                    w_cpu = f"{int(td['cpu']) / 1024:.1f} vCPU"
                if td.get("memory"):
                    w_mem = f"{td['memory']} MB"
            except Exception:
                pass
        services_out.append({
            "name": "crypto-lakehouse-de-worker",
            "service": "AWS ECS Fargate (Spark/dbt Worker)",
            "role": "On-Demand PySpark, Cold Path, dbt & AI Tasks",
            "status": "RUNNING" if is_worker_running else "DORMANT",
            "ports": [f"Active Tasks: {len(worker_tasks)}"],
            "category": "Serverless ETL",
            "image": "crypto-lakehouse-de-worker:latest",
            "health": "HEALTHY" if is_worker_running else "IDLE",
            "cpu_percent": w_cpu,
            "memory_usage": w_mem,
            "uptime": "On-Demand Fargate",
            "allowed_actions": ["stop"] if is_worker_running else ["start"],
        })
    except Exception as e:
        logger.debug(f"ECS worker list failed: {e}")

    # 3. AWS RDS PostgreSQL
    try:
        rds = boto3.client("rds", region_name=region)
        dbs = rds.describe_db_instances(DBInstanceIdentifier=rds_id).get("DBInstances", []) if rds_id else []
        if dbs:
            db = dbs[0]
            db_status = db.get("DBInstanceStatus", "unknown")
            is_up = db_status == "available"
            services_out.append({
                "name": rds_id,
                "service": "AWS RDS PostgreSQL 16",
                "role": "Observability Runs, Error Logs & Partitions",
                "status": "RUNNING" if is_up else db_status.upper(),
                "ports": [f"Port {db.get('Endpoint', {}).get('Port', 5432)}"],
                "category": "Managed Database",
                "image": db.get("DBInstanceClass", "db.t3.micro"),
                "health": "HEALTHY" if is_up else "PROVISIONING",
                "cpu_percent": "db.t3.micro",
                "memory_usage": f"{db.get('AllocatedStorage', 20)} GB",
                "uptime": db_status,
                "allowed_actions": [],
            })
    except Exception:
        services_out.append({
            "name": "crypto-lakehouse-observability",
            "service": "AWS RDS PostgreSQL",
            "role": "Observability Runs & Error Logs",
            "status": "NOT_PROVISIONED",
            "ports": ["Port 5432"],
            "category": "Managed Database",
            "image": "db.t3.micro",
            "health": "OFFLINE",
            "cpu_percent": "—",
            "memory_usage": "—",
            "uptime": "Disabled",
            "allowed_actions": [],
        })

    # 4. Application Load Balancer
    try:
        elbv2 = boto3.client("elbv2", region_name=region)
        lbs = elbv2.describe_load_balancers(Names=[alb_name]).get("LoadBalancers", [])
        if lbs:
            lb = lbs[0]
            lb_state = lb.get("State", {}).get("Code", "unknown")
            services_out.append({
                "name": alb_name,
                "service": "AWS Application Load Balancer",
                "role": lb.get("DNSName", "Public HTTP Ingress"),
                "status": "RUNNING" if lb_state == "active" else lb_state.upper(),
                "ports": ["HTTP :80 -> :8000"],
                "category": "Networking & Ingress",
                "image": "application-lb",
                "health": "HEALTHY" if lb_state == "active" else "DEGRADED",
                "cpu_percent": "Managed",
                "memory_usage": "Managed",
                "uptime": lb_state,
                "allowed_actions": [],
            })
    except Exception as e:
        logger.debug(f"ALB describe failed: {e}")

    # 5. AWS S3 Bucket
    try:
        s3 = boto3.client("s3", region_name=region)
        resp = s3.list_objects_v2(Bucket=bucket, MaxKeys=100)
        obj_count = resp.get("KeyCount", 0)
        total_mb = sum(o.get("Size", 0) for o in resp.get("Contents", [])) / (1024 * 1024)
        services_out.append({
            "name": bucket,
            "service": "Amazon S3 Lakehouse",
            "role": "Bronze, Silver, Gold & State Storage",
            "status": "RUNNING",
            "ports": [f"{obj_count} objects"],
            "category": "Object Storage",
            "image": "AES256 + Versioned",
            "health": "HEALTHY",
            "cpu_percent": "Serverless",
            "memory_usage": f"{total_mb:.1f} MB",
            "uptime": f"s3://{bucket}",
            "allowed_actions": [],
        })
    except Exception as e:
        logger.debug(f"S3 check failed: {e}")

    running_count = sum(1 for s in services_out if s["status"] == "RUNNING")
    return {
        "mode": "aws",
        "total_containers": len(services_out),
        "running_containers": running_count,
        "stopped_containers": len(services_out) - running_count,
        "health_status": "OPTIMAL" if running_count >= 3 else "DEGRADED",
        "containers": services_out,
    }


@router.get("/containers")
def list_containers():
    """Lists live AWS cloud services (in cloud mode) or local Docker service port checks."""
    if os.getenv("STORAGE_BACKEND", "").lower() in ("aws", "cloud", "s3"):
        return _list_aws_services()

    results = []
    running_count = 0
    for c in LOCAL_CONTAINER_DEFINITIONS:
        is_running = check_port(c["host"], c["port"]) if c["port"] else False
        if is_running:
            running_count += 1
        results.append({
            "name": c["name"],
            "service": c["service"],
            "role": c["role"],
            "status": "RUNNING" if is_running else "STOPPED",
            "ports": c["ports"],
            "category": c["category"],
            "image": c["image"],
            "health": "HEALTHY" if is_running else "OFFLINE",
            "cpu_percent": "Local" if is_running else "0%",
            "memory_usage": "Local" if is_running else "0 MB",
            "uptime": "Active" if is_running else "—",
        })

    return {
        "mode": "local",
        "total_containers": len(LOCAL_CONTAINER_DEFINITIONS),
        "running_containers": running_count,
        "stopped_containers": len(LOCAL_CONTAINER_DEFINITIONS) - running_count,
        "health_status": "OPTIMAL" if running_count >= 5 else "DEGRADED",
        "containers": results,
    }


@router.post("/containers/{name}/{action}")
def control_container(
    name: str = Path(..., description="Target service or container name"),
    action: str = Path(..., description="Action: start, stop, restart"),
):
    """Executes real AWS ECS service/task actions in cloud mode."""
    action = action.lower()
    if action not in ("start", "stop", "restart"):
        raise HTTPException(status_code=400, detail="Action must be 'start', 'stop', or 'restart'")

    if os.getenv("STORAGE_BACKEND", "").lower() not in ("aws", "cloud", "s3"):
        raise HTTPException(status_code=400, detail="Use Docker Compose locally to start/stop local containers.")

    import boto3
    region = os.getenv("AWS_REGION", "us-east-1")
    cluster = os.getenv("ECS_CLUSTER", "crypto-lakehouse-cluster")
    ecs = boto3.client("ecs", region_name=region)

    if name == "crypto-lakehouse-web" and action == "restart":
        ecs.update_service(cluster=cluster, service="crypto-lakehouse-web", forceNewDeployment=True)
        return {"status": "success", "container": name, "action": action, "message": "Triggered rolling ECS deployment for crypto-lakehouse-web."}

    if name == "crypto-lakehouse-de-worker":
        if action == "start":
            subnets = [s.strip() for s in os.getenv("ECS_SUBNETS", "").split(",") if s.strip()]
            sgs = [s.strip() for s in os.getenv("ECS_SECURITY_GROUPS", "").split(",") if s.strip()]
            resp = ecs.run_task(
                cluster=cluster,
                taskDefinition=os.getenv("DE_WORKER_TASK_DEF", "crypto-lakehouse-de-worker"),
                launchType="FARGATE",
                networkConfiguration={"awsvpcConfiguration": {"subnets": subnets, "securityGroups": sgs, "assignPublicIp": "ENABLED"}},
                overrides={"containerOverrides": [{"name": "crypto-lakehouse-de-worker", "command": ["--task", "full_pipeline"]}]},
            )
            task_arn = resp["tasks"][0]["taskArn"] if resp.get("tasks") else "unknown"
            return {"status": "success", "container": name, "action": action, "message": f"Launched AWS ECS Fargate de-worker task: {task_arn}"}
        if action == "stop":
            tasks = ecs.list_tasks(cluster=cluster, family="crypto-lakehouse-de-worker", desiredStatus="RUNNING").get("taskArns", [])
            for t in tasks:
                ecs.stop_task(cluster=cluster, task=t, reason="Stopped from Admin Infrastructure Console")
            return {"status": "success", "container": name, "action": action, "message": f"Stopped {len(tasks)} active de-worker task(s)."}

    raise HTTPException(status_code=400, detail=f"Action '{action}' is not supported on managed AWS service '{name}'.")
