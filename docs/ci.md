# CI

Every gate below blocks a merge. The names in this file are the check names that
branch protection should require; keep them stable.

## Pipeline

```
lint ──┬── test[3 OS] ──┐
       └── build ── e2e[3 OS] ─┴── CI (gate, required)
audit ────────────────────────┘ (PR dependency review + production dependency audit)
package[3 OS]  (仅 release / 手动触发，PR 跳过安装包构建)
codeql         (js-ts + actions，PR/push/每周)
```

`lint` 先跑并作为 `test`/`build` 的前置（对齐 SuperUp366 的 quality → test 结构）：lint 失败时不再消耗 Windows/macOS runner。`audit` 同样排在 gate 之前，由 gate 的 `needs` 覆盖；`CI` 仍是唯一必过检查（保持 `docs/BRANCH_PROTECTION.md` 契约）。E2E 在 Ubuntu、Windows、macOS 三个平台运行并由 `CI` gate 汇总；PR 不运行独立的 Desktop 安装包构建，package 只通过手动触发或 release workflow 执行。

### Pipeline Diagram

```text
graph LR
    A[lint] -->|must pass| B[test (3 OS)]
    B -->|must pass| C[build]
    C -->|must pass| D[e2e]
    D -->|must pass| E[CI gate]
    F[audit] -.->|needs check| E
    G[package] -.->|separate| H[release]
    I[codeql] -.->|separate| J[code scanning]
```

### Check 名称契约

GitHub 对可复用工作流的检查名格式是 `<调用方 job 名> / <被调用 job 名>`（已在 Inf/SuperUp366 的实际 run 中确认）。因此：

| Check | 来源 | 作用 |
|---|---|---|
| `CI` | `ci.yml` 内联 gate | 单一必过检查（名字严格稳定） |
| `Lint / Code` | `_lint.yml` | ESLint + 两个 tsc |
| `Lint / Workflows` | `_lint.yml` | actionlint + zizmor |
| `Lint / Repository` | `_lint.yml` | LF-only + 大小写冲突 |
| `Test / ubuntu-24.04` 等 | `_test.yml` | Vitest，3 OS |
| `Build / Electron` | `_build.yml` | Vite + electron-vite 构建，产出 `out/` |
| `E2E / ubuntu-24.04` | `_e2e.yml` | xvfb + Playwright Electron |
| `E2E / windows-2025` | `_e2e.yml` | Playwright Electron |
| `E2E / macos-15` | `_e2e.yml` | Playwright Electron |
| `Package / ubuntu-24.04` 等 | `desktop-build.yml` → `_package.yml` | 手动或 release 安装包构建 |
| `Audit / Dependency review` | `_audit.yml` | PR 依赖审查 |
| `Audit / npm audit` | `_audit.yml` | 生产依赖审计 |
| `Analyze (javascript-typescript)` / `Analyze (actions)` | `codeql.yml`（独立 workflow） | 高级 CodeQL |

> **重要**：不要用 `_gate.yml` 可复用文件，否则 gate 的检查名会变成 `Gate / Summary`，破坏现有 `CI` 契约。

### 矩阵/打包/CodeQL 取舍

- **3-OS E2E**：`_e2e.yml` 在 Ubuntu、Windows、macOS 上运行；Linux 通过 xvfb 提供虚拟显示，Windows/macOS 直接运行 Playwright。
- **3-OS packaging**：`desktop-build.yml` 仅支持手动触发，PR 跳过独立安装包构建；release 复用同一 `_package.yml` 做全平台发布。
- **CodeQL**：高级 setup 与默认 setup 互斥，实施时先关闭默认 setup（Settings → Code security → Disable 官方 setup）；否则 CodeQL workflow 会失败/冲突。这是唯一需要仓库设置变更的步骤。
- **Gate contract**：`CI` 检查名必须严格出现在分支保护的 required check 名单里。若 CI run 成功但 check 名不匹配，手动在 Settings → Branches 中搜索 `CI` 并选中。

### Fork PR 安全说明

- `pull_request`（非 `pull_request_target`），GITHUB_TOKEN 只读；Desktop Build 不在 PR 事件上运行；
- `audit.yml` 中的 `dependency-review-action` 仅在 `if: github.event_name == 'pull_request'` 时运行；
- `ELECTRON_SKIP_BINARY_DOWNLOAD` 环境变量确保普通 lint/test/build 不下载 Electron 二进制文件；E2E 仅使用其所需的 Electron binary，不接触 secrets。

### 本地复现命令

```bash
# 基础检查
npm ci
npm run lint
npm run typecheck
npm run typecheck:node
npm test
npm run build
npm run build:electron
xvfb-run -a npx playwright test          # 需先 build:electron
node scripts/ci/check-line-endings.mjs
node scripts/ci/check-case-collisions.mjs

# 工作流静态检查
# 下载固定版本 actionlint 后
./actionlint -color
# 如有 uvx/pipx:
uvx zizmor --pedantic --config .github/zizmor.yml .github

# 推送后验证（只能在 CI 中验证）
- `gh workflow run CI`（full 与 quick 两种 scope）并检查所有 check 名称、artifact `electron-build`、Playwright 失败上传逻辑。
- 触发一次 `desktop-build.yml`（workflow_dispatch）确认三平台安装包。
- 在测试分支打 `v0.1.0-rc.1` 形式的 tag 前，先确认 `package.json` 版本匹配逻辑；正式发布前用 `gh attestation verify` 验证 provenance。
- 关闭 CodeQL 默认 setup 后，确认 advanced CodeQL 在 PR/push/schedule 三种触发下都上传 SARIF。
```