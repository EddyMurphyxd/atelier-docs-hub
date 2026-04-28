resource "aws_secretsmanager_secret" "jwt_private" {
  name                    = "${local.prefix}/jwt-private-key"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "jwt_private" {
  secret_id     = aws_secretsmanager_secret.jwt_private.id
  secret_string = var.jwt_private_key
}

resource "aws_secretsmanager_secret" "jwt_public" {
  name                    = "${local.prefix}/jwt-public-key"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "jwt_public" {
  secret_id     = aws_secretsmanager_secret.jwt_public.id
  secret_string = var.jwt_public_key
}
