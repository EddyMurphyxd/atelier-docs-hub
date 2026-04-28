variable "aws_region" {
  default = "us-east-1"
}

variable "environment" {
  default = "prod"
}

variable "db_instance_class" {
  default = "db.t4g.micro"
}

variable "db_password" {
  sensitive = true
}

variable "jwt_private_key" {
  sensitive = true
  description = "PEM-encoded RS256 private key (base64-encoded for env var transport)"
}

variable "jwt_public_key" {
  sensitive   = true
  description = "PEM-encoded RS256 public key (base64-encoded for env var transport)"
}

variable "backend_image" {
  description = "ECR image URI for backend, e.g. 346299179881.dkr.ecr.us-east-1.amazonaws.com/ai-content-backend:latest"
}

variable "frontend_image" {
  description = "ECR image URI for frontend"
}

variable "mcp_image" {
  description = "ECR image URI for mcp-server"
}

variable "bedrock_mock" {
  default     = "false"
  description = "Set to true to disable real AWS Bedrock calls (local dev / cost control)"
}

variable "acm_certificate_arn" {
  default     = ""
  description = "ARN of an ACM certificate for HTTPS. When set, the ALB serves HTTPS on 443 and redirects HTTP to HTTPS. Required for claude.ai custom connectors."
}

variable "domain_name" {
  default     = ""
  description = "Custom domain name (e.g. mcp.example.com). When set alongside acm_certificate_arn, used as the base URL instead of the raw ALB DNS."
}

variable "frontend_public_url" {
  default     = ""
  description = "Public URL of the frontend (e.g. Cloudflare Worker URL). When set, used as FRONTEND_BASE_URL so shareable links point to the correct host instead of the raw ALB DNS."
}
