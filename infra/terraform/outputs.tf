output "alb_dns" {
  value       = aws_lb.main.dns_name
  description = "Raw ALB DNS name (no scheme)"
}

output "base_url" {
  value       = var.domain_name != "" ? "https://${var.domain_name}" : (var.acm_certificate_arn != "" ? "https://${aws_lb.main.dns_name}" : "http://${aws_lb.main.dns_name}")
  description = "Base URL for the deployment — https when ACM cert is configured, http otherwise"
}

output "ecr_backend_uri" {
  value = aws_ecr_repository.backend.repository_url
}

output "ecr_frontend_uri" {
  value = aws_ecr_repository.frontend.repository_url
}

output "ecr_mcp_uri" {
  value = aws_ecr_repository.mcp.repository_url
}

output "rds_endpoint" {
  value     = aws_db_instance.main.address
  sensitive = true
}

output "s3_bucket" {
  value = aws_s3_bucket.content.bucket
}
