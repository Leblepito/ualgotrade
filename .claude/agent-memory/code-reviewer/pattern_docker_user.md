---
name: docker_user_directive
description: USER 1001 directive placement and missing COPY for scripts/ in ai-engine Dockerfile
type: project
---

Both Dockerfiles now have `USER 1001` placed BEFORE the CMD directive — correct non-root container pattern.
Issue: ai-engine Dockerfile copies only `src/` but the `scripts/` directory (run_marketing.py) is not copied.
Running `python scripts/run_marketing.py` inside the container will fail with FileNotFoundError.
Also, USER 1001 is set before any `RUN mkdir` or file permission commands — if any future RUN commands
need write access (e.g., log dirs), they must be moved before the USER directive.

**Why:** Container security requires non-root user, but COPY sequencing must match runtime needs.
**How to apply:** When reviewing Dockerfile changes, verify all COPY directives precede USER directive and all needed paths are present.
