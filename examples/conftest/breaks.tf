provider "aws" {
  region = "us-east-1"
}

resource "aws_lb_listener" "api" {
  ssl_policy = "ELBSecurityPolicy-TLS-1-0-2015-04"
}

resource "datadog_monitor" "errors" {
  name = "api errors"
}
