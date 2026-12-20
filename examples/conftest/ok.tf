provider "aws" {
  region = "eu-central-1"
}
resource "aws_lb_listener" "api" {
  ssl_policy = "ELBSecurityPolicy-TLS13-1-2-2021-06"
}
