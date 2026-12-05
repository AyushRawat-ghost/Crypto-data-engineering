# -----------------------------------------------------------------------------
# 7. Automated Cloud Pipeline Scheduling (AWS EventBridge -> ECS de-worker)
# -----------------------------------------------------------------------------

resource "aws_iam_role" "eventbridge_ecs_role" {
  count = var.enable_ecs ? 1 : 0
  name  = "crypto-lakehouse-eventbridge-ecs-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "events.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      }
    ]
  })
}

resource "aws_iam_role_policy" "eventbridge_ecs_policy" {
  count = var.enable_ecs ? 1 : 0
  name  = "crypto-lakehouse-eventbridge-ecs-policy"
  role  = aws_iam_role.eventbridge_ecs_role[0].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "ecs:RunTask"
        Resource = aws_ecs_task_definition.de_worker[0].arn
      },
      {
        Effect = "Allow"
        Action = "iam:PassRole"
        Resource = [
          aws_iam_role.ecs_task_execution_role.arn,
          aws_iam_role.ecs_task_role.arn
        ]
      }
    ]
  })
}

resource "aws_cloudwatch_event_rule" "lakehouse_schedule" {
  count               = var.enable_ecs ? 1 : 0
  name                = "crypto-lakehouse-hourly-pipeline"
  description         = "Scheduled execution of Crypto Lakehouse Medallion pipeline on AWS ECS"
  schedule_expression = "rate(1 hour)"
  state               = "ENABLED"
}

resource "aws_cloudwatch_event_target" "de_worker_target" {
  count     = var.enable_ecs ? 1 : 0
  rule      = aws_cloudwatch_event_rule.lakehouse_schedule[0].name
  target_id = "crypto-lakehouse-de-worker-target"
  arn       = aws_ecs_cluster.main.arn
  role_arn  = aws_iam_role.eventbridge_ecs_role[0].arn

  ecs_target {
    task_count          = 1
    task_definition_arn = aws_ecs_task_definition.de_worker[0].arn
    launch_type         = "FARGATE"

    network_configuration {
      subnets          = data.aws_subnets.default.ids
      security_groups  = [aws_security_group.ecs_tasks_sg.id]
      assign_public_ip = true
    }
  }

  input = jsonencode({
    containerOverrides = [
      {
        name    = "crypto-lakehouse-de-worker"
        command = ["--task", "full_pipeline"]
      }
    ]
  })
}
