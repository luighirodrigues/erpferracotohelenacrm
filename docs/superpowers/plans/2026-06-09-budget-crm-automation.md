# Budget CRM Automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Node.js/TypeScript automation that sends eligible open budgets from `raw.ferraco_budgets` to the CRM pipeline and marks them as sent.

**Architecture:** The automation is split into small modules for configuration, date-window calculation, SQL access, CRM API access, payload mapping, and orchestration. The scheduled entrypoint runs continuously with `node-cron`; a manual entrypoint runs the same job once for tests and operational checks.

**Tech Stack:** Node.js, TypeScript, `pg`, `node-cron`, `dotenv`, `tsx`, Vitest.

---

### Task 1: Project Skeleton And Tests

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.env.example`
- Create: `src/types.ts`
- Create: `src/config.ts`
- Create: `src/date-window.ts`
- Create: `src/budget-query.ts`
- Create: `src/card-payload.ts`
- Create: `src/job.ts`
- Create: `src/index.ts`
- Create: `test/*.test.ts`

- [ ] Add npm scripts for `start`, `run:once`, `test`, and `typecheck`.
- [ ] Write failing tests for the month window and 24h cutoff.
- [ ] Write failing tests for the SQL parameters and `sent_dkw_at IS NULL` behavior.
- [ ] Write failing tests for CRM card payload metadata.
- [ ] Write failing tests for the orchestration sequence: create card first, then mark `sent_dkw_at`.

### Task 2: Minimal Implementation

- [ ] Implement environment parsing without hardcoded credentials.
- [ ] Implement current-month window in the configured timezone.
- [ ] Implement the query for open budgets in `raw.ferraco_budgets`, older than 24 hours, current month, and not yet sent.
- [ ] Implement panel and step lookup via `GET /v2/panel?IncludeDetails=Steps`.
- [ ] Implement card creation via `POST /v2/panel/card`.
- [ ] Implement `sent_dkw_at` update only after successful card creation.
- [ ] Implement manual and scheduled entrypoints.

### Task 3: Verification

- [ ] Run `npm test`.
- [ ] Run `npm run typecheck`.
- [ ] Confirm `npm run run:once` exists for manual testing.
