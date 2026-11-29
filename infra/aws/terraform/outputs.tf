output "lakehouse_bucket_name" {
  description = "The name of the S3 bucket hosting the Crypto Lakehouse."
  value       = aws_s3_bucket.lakehouse.id
}

output "lakehouse_bucket_arn" {
  description = "The ARN of the S3 bucket hosting the Crypto Lakehouse."
  value       = aws_s3_bucket.lakehouse.arn
}

output "autoloader_sqs_queue_url" {
  description = "The URL of the SQS queue used by Databricks Auto Loader for event-driven file notifications."
  value       = aws_sqs_queue.autoloader_queue.id
}

output "autoloader_sqs_queue_arn" {
  description = "The ARN of the SQS queue used by Databricks Auto Loader."
  value       = aws_sqs_queue.autoloader_queue.arn
}

output "lakehouse_access_role_arn" {
  description = "The ARN of the IAM role to configure in Databricks Unity Catalog or AWS MWAA / EMR Serverless."
  value       = aws_iam_role.lakehouse_access_role.arn
}
