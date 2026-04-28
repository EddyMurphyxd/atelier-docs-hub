terraform {
  required_version = ">= 1.9"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  backend "s3" {
    bucket = "ai-content-tfstate-346299179881"
    key    = "ai-content-platform/terraform.tfstate"
    region = "us-east-1"
  }
}

provider "aws" {
  region = var.aws_region
}

locals {
  name   = "ai-content"
  env    = var.environment
  prefix = "${local.name}-${local.env}"
}
