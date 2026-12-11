# Branch Protection Rules

## Overview
This document explains how to configure GitHub branch protection to require CI checks to pass before merging pull requests.

## Prerequisites
- Repository admin access
- At least one successful CI run on the `master` branch (to populate check names)
- GitHub Advanced Security **default CodeQL setup must be disabled** before enabling the advanced `codeql.yml` workflow (the two setups are mutually exclusive).

## Step-by-Step Setup

### 1. Navigate to Branch Protection Settings
Go to: **Settings → Branches → Add branch protection rule**

### 2. Configure Branch Name Pattern
Enter: `master`

### 3. Required Settings
- [x] **Require a pull request before merging**
  - [x] Require approvals: `1`
- [x] **Require status checks to pass before merging**
  - [x] Require branches to be up to date before merging
  - Search for and select this check:
    - `CI`
- [x] **Require conversation resolution before merging**

### 4. Optional (Recommended)
- [x] **Do not allow bypassing the above settings**
- [x] **Require signed commits** (if using commit signing)

### 5. Save Changes
Click "Create" or "Save changes" at the bottom.

## Verification
1. Create a test PR with a failing check
2. Confirm the "Merge" button is disabled
3. Fix the issue and confirm "Merge" becomes available

## CI Checks Reference
| Check Name | Description | Source |
|------------|-------------|--------|
| `CI` | ESLint + TypeScript typecheck + Vite build + Vitest test + dependency audit, aggregated gate | `.github/workflows/ci.yml` |
| `Lint / Code` | ESLint + TypeScript typecheck | `.github/workflows/_lint.yml` |
| `Lint / Workflows` | actionlint + zizmor workflow linting | `.github/workflows/_lint.yml` |
| `Lint / Repository` | LF-only blobs, no case collisions | `.github/workflows/_lint.yml` |
| `Test / <runner>` | Vitest on three OS matrices | `.github/workflows/_test.yml` |
| `Build / Electron` | Vite + electron-vite build | `.github/workflows/_build.yml` |
| `E2E / ubuntu-24.04` | Playwright Electron E2E (xvfb) | `.github/workflows/_e2e.yml` |
| `E2E / windows-2025` | Playwright Electron E2E | `.github/workflows/_e2e.yml` |
| `E2E / macos-15` | Playwright Electron E2E | `.github/workflows/_e2e.yml` |
| `Audit / Dependency review` | PR dependency review | `.github/workflows/_audit.yml` |
| `Audit / npm audit` | Production dependency audit | `.github/workflows/_audit.yml` |

Branch protection should require exactly these checks:

- [x] **Require status checks to pass before merging**
- [x] **Require branches to be up to date before merging**
- [x] Require all of the checks above (case-sensitive, exact match)

## Troubleshooting
- **"No status checks found"**: Run CI at least once on the master branch first
- **"Merge button still enabled"**: Verify all checkboxes in the branch protection rule are saved
- **"Required check not appearing"**: The check name must match exactly what appears in CI results (case-sensitive); workflow_call-produced check names use `Caller / Callee` form
