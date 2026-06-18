# Smoke Tests

Delivery smoke tests for the coordination worker GitHub intake.

| Run | Date | Purpose | Expected dispatch |
| --- | --- | --- | --- |
| Tasca loop smoke test 070018Z | 2026-06-12 | Confirm GitHub delivers `issues.assigned` to `api.tasca.dev/webhooks/github` | No — assignee is not a registered agent binding |
