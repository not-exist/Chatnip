# Branch Protection Rules

## Overview
This document explains how to configure GitHub branch protection to require CI checks to pass before merging pull requests.

## Live Configuration (repository ruleset)

Enforcement is a repository **ruleset** named `main` on the default branch (created 2026-12-17), not classic branch protection. It requires:

| Required check | App | Source |
|---|---|---|
| `CI` | GitHub Actions | `.github/workflows/ci.yml` (fan-in gate) |
| `CodeQL` | GitHub Advanced Security | `.github/workflows/codeql.yml` |
| `Audit / Dependency review` | GitHub Actions | `.github/workflows/_audit.yml` |
| `zizmor` | GitHub Advanced Security | `.github/workflows/_lint.yml` (zizmor-action) |

- "Require branches to be up to date before merging" is on (`strict_required_status_checks_policy`).
- Branch deletion and force pushes are blocked.
- Repository admins may bypass, matching Inf's ruleset.
- No human review is required, so all eligible Dependabot PRs (including major updates) can complete auto-merge once the checks are green. If a review requirement is added later, a human must approve first.

The repository Actions policy `Allow pull_request_target for Dependabot auto-merge workflow` (ID `35028`) allows only `.github/workflows/enable-automerge.yml` to use `pull_request_target`. This narrow exception is required because GitHub blocks that event by default for public repositories. The workflow does not checkout or execute pull-request code.

Inspect it with:

```bash
gh api repos/not-exist/Chatnip/rulesets
gh api repos/not-exist/Chatnip/rulesets/29802653
gh api repos/not-exist/Chatnip/actions/policies/35028
```

The classic branch-protection steps below are the equivalent UI recipe; keep them only as a fallback if the ruleset is ever replaced.

## Prerequisites
- Repository admin access
- At least one successful CI run on the `master` branch (to populate check names)
- GitHub Advanced Security **default CodeQL setup must be disabled** before enabling the advanced `codeql.yml` workflow (the two setups are mutually exclusive).

These classic branch-protection settings are a fallback reference only; the live enforcement is the repository ruleset described above.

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

## Dependabot Auto-merge

`.github/workflows/enable-automerge.yml` enables GitHub's native squash auto-merge for every eligible Dependabot update, including major-version updates. It does not bypass this protection: it only calls `gh pr merge --auto`, so the rules above decide when the merge happens.

- Keep the `CI`, `CodeQL`, `Audit / Dependency review`, and `zizmor` checks listed in the live ruleset.
- Keep strict up-to-date enabled so auto-merge cannot land a stale branch.
- **Do not** add `Enable auto-merge` to required checks: the job is skipped for non-Dependabot PRs, so that check would stay pending forever.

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
