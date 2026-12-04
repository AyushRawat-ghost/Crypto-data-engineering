# -----------------------------------------------------------------------------
# 5. Optional Managed PostgreSQL (AWS RDS Free Tier db.t3.micro)
# -----------------------------------------------------------------------------

resource "aws_security_group" "rds_sg" {
  count       = var.enable_rds ? 1 : 0
  name        = "crypto-lakehouse-rds-sg"
  description = "Allow PostgreSQL access from ECS Fargate tasks"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.ecs_tasks_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_db_instance" "observability" {
  count                  = var.enable_rds ? 1 : 0
  identifier             = "crypto-lakehouse-observability"
  engine                 = "postgres"
  engine_version         = "16"
  instance_class         = "db.t3.micro"
  allocated_storage      = 20
  storage_type           = "gp2"
  db_name                = "lakehouse_observability"
  username               = "airflow_admin"
  password               = var.rds_password
  vpc_security_group_ids = [aws_security_group.rds_sg[0].id]
  publicly_accessible    = false
  skip_final_snapshot    = true
}
