# -----------------------------------------------------------------------------
# 4. Amazon ECR Repository & AWS App Runner Web Hosting
# -----------------------------------------------------------------------------

resource "aws_ecr_repository" "web_app" {
  name                 = "crypto-lakehouse-web"
  image_tag_mutability = "MUTABLE"
  force_destroy        = true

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

# IAM Role allowing App Runner to pull images from Amazon ECR
resource "aws_iam_role" "apprunner_ecr_role" {
  name = "crypto-lakehouse-apprunner-ecr-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "build.apprunner.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "apprunner_ecr_policy" {
  role       = aws_iam_role.apprunner_ecr_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSAppRunnerServicePolicyForECRAccess"
}

# IAM Instance Role allowing the running Web App container to access S3
resource "aws_iam_role" "apprunner_instance_role" {
  name = "crypto-lakehouse-apprunner-instance-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "tasks.apprunner.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "apprunner_instance_s3_policy" {
  role       = aws_iam_role.apprunner_instance_role.name
  policy_arn = aws_iam_policy.lakehouse_s3_policy.arn
}

# AWS App Runner Service hosting FastAPI + React Lakehouse Dashboard
resource "aws_apprunner_service" "web_app" {
  count        = var.enable_apprunner ? 1 : 0
  service_name = "crypto-lakehouse-web"

  source_configuration {
    authentication_configuration {
      access_role_arn = aws_iam_role.apprunner_ecr_role.arn
    }

    auto_deployments_enabled = true

    image_repository {
      image_identifier      = "${aws_ecr_repository.web_app.repository_url}:${var.web_image_tag}"
      image_repository_type = "ECR"

      image_configuration {
        port = "8000"
        runtime_environment_variables = {
          STORAGE_BACKEND = "aws"
          S3_BUCKET_NAME  = aws_s3_bucket.lakehouse.id
          AWS_REGION      = var.aws_region
        }
      }
    }
  }

  instance_configuration {
    cpu               = "1024"
    memory            = "2048"
    instance_role_arn = aws_iam_role.apprunner_instance_role.arn
  }

  health_check_configuration {
    protocol            = "HTTP"
    path                = "/health"
    interval            = 10
    timeout             = 5
    healthy_threshold   = 1
    unhealthy_threshold = 5
  }
}
