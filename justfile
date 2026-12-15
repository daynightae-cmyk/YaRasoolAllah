# Ya Rasool Allah — task orchestrator (WP-R8).
# Requires `just` (https://github.com/casey/just). Every recipe maps to a real
# npm script so there is one obvious entry point per concern.

default:
    @just --list

# Install dependencies exactly from the lockfile.
install:
    npm ci

# Full pre-merge gate: types, lint, the P0 suite, and the production build.
gate: check lint a11y security test build

check:
    npm run check

lint:
    npm run lint

# P0 test suite (includes the security + a11y contracts).
test:
    npm run test:p0

# Accessibility contract (G-10).
a11y:
    npm run test:a11y

# Security P0 contract (G-08).
security:
    npm run audit:security

# HTTP smoke against a running deployment; set SMOKE_BASE_URL first.
smoke:
    npm run test:smoke

# Copy import-pack data into the serving tree (idempotent; no-op if absent).
sync-data:
    npm run sync:data

build:
    npm run build

# Data governance.
sources:
    npm run validate:sources