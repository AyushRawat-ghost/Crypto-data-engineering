terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.40"
    }
  }

  backend "s3" {
    bucket  = "crypto-lakehouse-prod-022999992091"
    key     = "terraform/state/lakehouse.tfstate"
    region  = "us-east-1"
    encrypt = true
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "CryptoLakehouse"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# -----------------------------------------------------------------------------
# 1. Primary Lakehouse S3 Bucket (Bronze, Silver, Gold, ML Models, Checkpoints)
# -----------------------------------------------------------------------------

resource "aws_s3_bucket" "lakehouse" {
  bucket        = var.lakehouse_bucket_name
  force_destroy = false
}

# Block all public access by default (Security Best Practice)
resource "aws_s3_bucket_public_access_block" "lakehouse_pab" {
  bucket = aws_s3_bucket.lakehouse.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Server-Side Encryption (KMS or AES256)
resource "aws_s3_bucket_server_side_encryption_configuration" "lakehouse_encryption" {
  bucket = aws_s3_bucket.lakehouse.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Bucket Versioning for Delta Lake transaction log resilience
resource "aws_s3_bucket_versioning" "lakehouse_versioning" {
  bucket = aws_s3_bucket.lakehouse.id

  versioning_configuration {
    status = var.enable_s3_versioning ? "Enabled" : "Suspended"
  }
}

# S3 Lifecycle Rules: Transition cold Bronze partitions to Glacier Instant Retrieval
resource "aws_s3_bucket_lifecycle_configuration" "lakehouse_lifecycle" {
  bucket = aws_s3_bucket.lakehouse.id

  rule {
    id     = "archive-bronze-partitions"
    status = "Enabled"

    filter {
      prefix = "bronze/"
    }

    transition {
      days          = var.bronze_glacier_transition_days
      storage_class = "GLACIER_IR"
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  rule {
    id     = "clean-checkpoints"
    status = "Enabled"

    filter {
      prefix = "checkpoints/"
    }

    expiration {
      days = 30
    }
  }
}

# -----------------------------------------------------------------------------
# 2. SQS Queue for S3 Event Notifications (Auto Loader File Notification Mode)
# -----------------------------------------------------------------------------

resource "aws_sqs_queue" "autoloader_queue" {
  name                       = "${var.lakehouse_bucket_name}-autoloader-queue"
  message_retention_seconds  = 1209600 # 14 days
  visibility_timeout_seconds = 300
}

resource "aws_sqs_queue_policy" "autoloader_queue_policy" {
  queue_url = aws_sqs_queue.autoloader_queue.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AllowS3Events"
        Effect    = "Allow"
        Principal = { Service = "s3.amazonaws.com" }
        Action    = "sqs:SendMessage"
        Resource  = aws_sqs_queue.autoloader_queue.arn
        Condition = {
          ArnEquals = {
            "aws:SourceArn" = aws_s3_bucket.lakehouse.arn
          }
        }
      }
    ]
  })
}

resource "aws_s3_bucket_notification" "bucket_notification" {
  bucket = aws_s3_bucket.lakehouse.id

  queue {
    queue_arn     = aws_sqs_queue.autoloader_queue.arn
    events        = ["s3:ObjectCreated:*"]
    filter_prefix = "bronze/"
  }

  depends_on = [aws_sqs_queue_policy.autoloader_queue_policy]
}

# -----------------------------------------------------------------------------
# 3. IAM Role for Databricks Unity Catalog / EMR Serverless Storage Access
# -----------------------------------------------------------------------------

resource "aws_iam_role" "lakehouse_access_role" {
  name = "crypto-lakehouse-cloud-access-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          AWS = "arn:aws:iam::${var.databricks_account_id}:root"
        }
        Action = "sts:AssumeRole"
        Condition = {
          StringEquals = {
            "sts:ExternalId" = var.databricks_external_id
          }
        }
      },
      {
        Effect = "Allow"
        Principal = {
          Service = [
            "emr-serverless.amazonaws.com",
            "airflow.amazonaws.com",
            "ecs-tasks.amazonaws.com"
          ]
        }
        Action = "sts:AssumeRole"
      }
    ]
  })
}

resource "aws_iam_policy" "lakehouse_s3_policy" {
  name        = "crypto-lakehouse-s3-access-policy"
  description = "Policy granting read/write access to Crypto Lakehouse S3 storage and SQS notifications"

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "S3BucketActions"
        Effect = "Allow"
        Action = [
          "s3:ListBucket",
          "s3:GetBucketLocation",
          "s3:GetBucketNotification"
        ]
        Resource = aws_s3_bucket.lakehouse.arn
      },
      {
        Sid    = "S3ObjectActions"
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:DeleteObject",
          "s3:PutObjectAcl"
        ]
        Resource = "${aws_s3_bucket.lakehouse.arn}/*"
      },
      {
        Sid    = "SQSAutoLoaderActions"
        Effect = "Allow"
        Action = [
          "sqs:ReceiveMessage",
          "sqs:DeleteMessage",
          "sqs:GetQueueAttributes"
        ]
        Resource = aws_sqs_queue.autoloader_queue.arn
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "attach_lakehouse_policy" {
  role       = aws_iam_role.lakehouse_access_role.name
  policy_arn = aws_iam_policy.lakehouse_s3_policy.arn
}
