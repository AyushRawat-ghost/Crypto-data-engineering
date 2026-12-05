variable "aws_region" {
  description = "AWS deployment region for the Crypto Lakehouse."
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Deployment environment tier (e.g., dev, staging, prod)."
  type        = string
  default     = "prod"
}

variable "lakehouse_bucket_name" {
  description = "Globally unique name for the S3 Crypto Lakehouse bucket."
  type        = string
  default     = "crypto-lakehouse-prod-022999992091"
}

variable "enable_s3_versioning" {
  description = "Enable S3 object versioning for ACID Delta Lake metadata safety."
  type        = bool
  default     = true
}

variable "bronze_glacier_transition_days" {
  description = "Number of days before cold Bronze raw JSON partitions transition to Glacier Instant Retrieval."
  type        = number
  default     = 90
}

variable "databricks_account_id" {
  description = "Databricks AWS Account ID for cross-account IAM role trust (optional)."
  type        = string
  default     = "414351767826" # Standard Databricks AWS Account ID
}

variable "databricks_external_id" {
  description = "External ID provided in the Databricks Account Console for Unity Catalog storage credentials."
  type        = string
  default     = "crypto-lakehouse-databricks-ext-id"
}

variable "enable_ecs" {
  description = "Whether to provision/update the AWS ECS Fargate Web App service (requires ECR image to exist)."
  type        = bool
  default     = false
}

variable "web_image_tag" {
  description = "Docker image tag in ECR to deploy to AWS ECS Fargate."
  type        = string
  default     = "latest"
}

variable "enable_rds" {
  description = "Whether to provision an AWS RDS PostgreSQL instance for cloud observability telemetry."
  type        = bool
  default     = false
}

variable "rds_password" {
  description = "Master password for the RDS PostgreSQL observability instance."
  type        = string
  sensitive   = true
  default     = "ChangeMeInProd123!"
}

variable "google_client_id" {
  description = "Google OAuth 2.0 Client ID for Sign in with Google."
  type        = string
  default     = "166115441863-1m998i7uqdlvrgg5f314tkoo4glkqpbe.apps.googleusercontent.com"
}

variable "admin_google_emails" {
  description = "Comma-separated Google email addresses granted Admin access."
  type        = string
  default     = "ayush6342ily@gmail.com"
}
