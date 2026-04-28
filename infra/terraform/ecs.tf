resource "aws_ecs_cluster" "main" {
  name = "${local.prefix}-cluster"
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_cloudwatch_log_group" "backend" {
  name              = "/ecs/${local.prefix}/backend"
  retention_in_days = 14
}

resource "aws_cloudwatch_log_group" "frontend" {
  name              = "/ecs/${local.prefix}/frontend"
  retention_in_days = 14
}

resource "aws_cloudwatch_log_group" "mcp" {
  name              = "/ecs/${local.prefix}/mcp-server"
  retention_in_days = 14
}

locals {
  db_url       = "postgresql://aicontent:${var.db_password}@${aws_db_instance.main.address}:5432/aicontent?schema=public"
  public_url   = "http://${aws_lb.main.dns_name}"
  frontend_url = var.frontend_public_url != "" ? var.frontend_public_url : "http://${aws_lb.main.dns_name}"
}

# ── Backend ──────────────────────────────────────────────────────────────────

resource "aws_ecs_task_definition" "backend" {
  family                   = "${local.prefix}-backend"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.ecs_exec.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([{
    name         = "backend"
    image        = var.backend_image
    essential    = true
    portMappings = [{ containerPort = 3000, protocol = "tcp" }]
    environment = [
      { name = "NODE_ENV", value = "production" },
      { name = "PORT", value = "3000" },
      { name = "DATABASE_URL", value = local.db_url },
      { name = "S3_BUCKET", value = aws_s3_bucket.content.bucket },
      { name = "AWS_REGION", value = var.aws_region },
      { name = "BEDROCK_MOCK", value = var.bedrock_mock },
      { name = "JWT_ISSUER", value = "ai-content-platform" },
      { name = "JWT_AUDIENCE", value = "ai-content-platform" },
      { name = "PUBLIC_BASE_URL", value = local.public_url },
      { name = "FRONTEND_BASE_URL", value = local.frontend_url },
    ]
    secrets = [
      { name = "JWT_PRIVATE_KEY", valueFrom = aws_secretsmanager_secret.jwt_private.arn },
      { name = "JWT_PUBLIC_KEY", valueFrom = aws_secretsmanager_secret.jwt_public.arn },
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.backend.name
        "awslogs-region"        = var.aws_region
        "awslogs-stream-prefix" = "backend"
      }
    }
  }])
}

resource "aws_ecs_service" "backend" {
  name            = "${local.prefix}-backend"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.backend.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets         = aws_subnet.private[*].id
    security_groups = [aws_security_group.ecs.id]
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.backend.arn
    container_name   = "backend"
    container_port   = 3000
  }

  depends_on = [aws_lb_listener_rule.backend_api]
}

# ── Frontend ─────────────────────────────────────────────────────────────────

resource "aws_ecs_task_definition" "frontend" {
  family                   = "${local.prefix}-frontend"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.ecs_exec.arn

  container_definitions = jsonencode([{
    name         = "frontend"
    image        = var.frontend_image
    essential    = true
    portMappings = [{ containerPort = 80, protocol = "tcp" }]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.frontend.name
        "awslogs-region"        = var.aws_region
        "awslogs-stream-prefix" = "frontend"
      }
    }
  }])
}

resource "aws_ecs_service" "frontend" {
  name            = "${local.prefix}-frontend"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.frontend.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets         = aws_subnet.private[*].id
    security_groups = [aws_security_group.ecs.id]
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.frontend.arn
    container_name   = "frontend"
    container_port   = 80
  }

  depends_on = [aws_lb_listener.http]
}

# ── MCP Server ───────────────────────────────────────────────────────────────

resource "aws_ecs_task_definition" "mcp" {
  family                   = "${local.prefix}-mcp"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.ecs_exec.arn

  # HTTPS for the MCP endpoint is provided by a Cloudflare Worker
  # (arthub-mcp.vladislav-fang.workers.dev) that reverse-proxies to the public
  # ALB at /mcp*. The Worker URL is stable across container restarts, so we no
  # longer need the cloudflared sidecar that previously provided ephemeral
  # quick-tunnel HTTPS.
  container_definitions = jsonencode([
    {
      name         = "mcp-server"
      image        = var.mcp_image
      essential    = true
      portMappings = [{ containerPort = 4000, protocol = "tcp" }]
      environment = [
        { name = "MCP_TRANSPORT", value = "http" },
        { name = "MCP_PORT", value = "4000" },
        { name = "API_BASE_URL", value = local.public_url },
        { name = "FRONTEND_BASE_URL", value = local.frontend_url },
      ]
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.mcp.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "mcp"
        }
      }
    }
  ])
}

resource "aws_ecs_service" "mcp" {
  name            = "${local.prefix}-mcp"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.mcp.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets         = aws_subnet.private[*].id
    security_groups = [aws_security_group.ecs.id]
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.mcp.arn
    container_name   = "mcp-server"
    container_port   = 4000
  }

  depends_on = [aws_lb_listener_rule.mcp]
}
