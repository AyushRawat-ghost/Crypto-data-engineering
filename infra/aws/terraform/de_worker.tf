# -----------------------------------------------------------------------------
# 6. Serverless Data Engineering & AI Worker (Amazon ECR + ECS Fargate + CloudWatch)
# -----------------------------------------------------------------------------

resource "aws_ecr_repository" "de_worker" {
  name                 = "crypto-lakehouse-de-worker"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "de_worker_lifecycle" {
  repository = aws_ecr_repository.de_worker.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep last 5 worker images"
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

resource "aws_cloudwatch_log_group" "de_worker" {
  name              = "/ecs/crypto-lakehouse-de-worker"
  retention_in_days = 14
}

# Grant Web App ECS Task Role permissions to launch/stop de-worker tasks & inspect AWS services
resource "aws_iam_policy" "ecs_web_control_policy" {
  name        = "crypto-lakehouse-web-ecs-control-policy"
  description = "Allows Web App to trigger/stop ECS de-worker tasks and query real AWS service health"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "ECSControlActions"
        Effect = "Allow"
        Action = [
          "ecs:RunTask",
          "ecs:StopTask",
          "ecs:DescribeTasks",
          "ecs:ListTasks",
          "ecs:DescribeServices",
          "ecs:UpdateService"
        ]
        Resource = "*"
      },
      {
        Sid    = "PassTaskRoles"
        Effect = "Allow"
        Action = "iam:PassRole"
        Resource = [
          aws_iam_role.ecs_task_execution_role.arn,
          aws_iam_role.ecs_task_role.arn
        ]
      },
      {
        Sid    = "ObserveAWSInfra"
        Effect = "Allow"
        Action = [
          "rds:DescribeDBInstances",
          "elbv2:DescribeLoadBalancers",
          "logs:GetLogEvents",
          "logs:DescribeLogStreams",
          "events:DescribeRule",
          "events:PutRule",
          "events:EnableRule",
          "events:DisableRule"
        ]
        Resource = "*"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "ecs_task_control_attach" {
  role       = aws_iam_role.ecs_task_role.name
  policy_arn = aws_iam_policy.ecs_web_control_policy.arn
}

resource "aws_ecs_task_definition" "de_worker" {
  count                    = var.enable_ecs ? 1 : 0
  family                   = "crypto-lakehouse-de-worker"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "2048"
  memory                   = "4096"
  execution_role_arn       = aws_iam_role.ecs_task_execution_role.arn
  task_role_arn            = aws_iam_role.ecs_task_role.arn

  ephemeral_storage {
    size_in_gib = 40
  }

  container_definitions = jsonencode([
    {
      name      = "crypto-lakehouse-de-worker"
      image     = "${aws_ecr_repository.de_worker.repository_url}:${var.web_image_tag}"
      essential = true
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.de_worker.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "ecs"
        }
      }
      environment = concat(
        [
          { name = "STORAGE_BACKEND", value = "aws" },
          { name = "S3_BUCKET_NAME", value = aws_s3_bucket.lakehouse.id },
          { name = "AWS_REGION", value = var.aws_region }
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
