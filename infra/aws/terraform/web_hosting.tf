# -----------------------------------------------------------------------------
# 4. Amazon ECR Repository & AWS ECS Fargate + Application Load Balancer Hosting
# -----------------------------------------------------------------------------

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

resource "aws_ecr_repository" "web_app" {
  name                 = "crypto-lakehouse-web"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "web_app_lifecycle" {
  repository = aws_ecr_repository.web_app.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep last 5 container images"
        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = 5
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}

# Security Groups for ALB and ECS Fargate Tasks
resource "aws_security_group" "alb_sg" {
  name        = "crypto-lakehouse-alb-sg"
  description = "Allow public HTTP inbound traffic to Crypto Lakehouse ALB"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_security_group" "ecs_tasks_sg" {
  name        = "crypto-lakehouse-ecs-tasks-sg"
  description = "Allow inbound traffic from ALB on port 8000"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    from_port       = 8000
    to_port         = 8000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# Application Load Balancer
resource "aws_lb" "web_app" {
  name               = "crypto-lakehouse-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_sg.id]
  subnets            = data.aws_subnets.default.ids
}

resource "aws_lb_target_group" "web_app" {
  name        = "crypto-lakehouse-tg"
  port        = 8000
  protocol    = "HTTP"
  vpc_id      = data.aws_vpc.default.id
  target_type = "ip"

  health_check {
    path                = "/health"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
    matcher             = "200"
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.web_app.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web_app.arn
  }
}

# ECS Cluster & IAM Roles
resource "aws_ecs_cluster" "main" {
  name = "crypto-lakehouse-cluster"
}

resource "aws_iam_role" "ecs_task_execution_role" {
  name = "crypto-lakehouse-ecs-exec-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "ecs_task_execution_policy" {
  role       = aws_iam_role.ecs_task_execution_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role" "ecs_task_role" {
  name = "crypto-lakehouse-ecs-task-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "ecs-tasks.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "ecs_task_s3_policy" {
  role       = aws_iam_role.ecs_task_role.name
  policy_arn = aws_iam_policy.lakehouse_s3_policy.arn
}

# ECS Task Definition & Fargate Service
resource "aws_ecs_task_definition" "web_app" {
  count                    = var.enable_ecs ? 1 : 0
  family                   = "crypto-lakehouse-web"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = aws_iam_role.ecs_task_execution_role.arn
  task_role_arn            = aws_iam_role.ecs_task_role.arn

  container_definitions = jsonencode([
    {
      name      = "crypto-lakehouse-web"
      image     = "${aws_ecr_repository.web_app.repository_url}:${var.web_image_tag}"
      essential = true
      portMappings = [
        {
          containerPort = 8000
          hostPort      = 8000
          protocol      = "tcp"
        }
      ]
      environment = concat(
        [
          { name = "STORAGE_BACKEND", value = "aws" },
          { name = "S3_BUCKET_NAME", value = aws_s3_bucket.lakehouse.id },
          { name = "AWS_REGION", value = var.aws_region },
          { name = "GOOGLE_CLIENT_ID", value = var.google_client_id },
          { name = "ADMIN_GOOGLE_EMAILS", value = var.admin_google_emails },
          { name = "ECS_CLUSTER", value = aws_ecs_cluster.main.name },
          { name = "DE_WORKER_TASK_DEF", value = "crypto-lakehouse-de-worker" },
          { name = "ECS_SUBNETS", value = join(",", data.aws_subnets.default.ids) },
          { name = "ECS_SECURITY_GROUPS", value = aws_security_group.ecs_tasks_sg.id },
          { name = "DE_WORKER_LOG_GROUP", value = aws_cloudwatch_log_group.de_worker.name },
          { name = "ALB_NAME", value = aws_lb.web_app.name },
          { name = "RDS_INSTANCE_ID", value = var.enable_rds ? aws_db_instance.observability[0].id : "" }
        ],
        var.enable_rds ? [
          { name = "POSTGRES_HOST", value = aws_db_instance.observability[0].address },
          { name = "POSTGRES_PORT", value = "5432" },
          { name = "POSTGRES_DB", value = aws_db_instance.observability[0].db_name },
          { name = "POSTGRES_USER", value = aws_db_instance.observability[0].username },
          { name = "POSTGRES_PASSWORD", value = var.rds_password }
        ] : []
      )
    }
  ])
}

resource "aws_ecs_service" "web_app" {
  count           = var.enable_ecs ? 1 : 0
  name            = "crypto-lakehouse-web"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.web_app[0].arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = data.aws_subnets.default.ids
    security_groups  = [aws_security_group.ecs_tasks_sg.id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.web_app.arn
    container_name   = "crypto-lakehouse-web"
    container_port   = 8000
  }

  depends_on = [aws_lb_listener.http]
}
