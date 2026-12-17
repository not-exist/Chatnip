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
- **CodeQL**：高级 setup 与默认 setup 互斥，实施时先关闭默认 setup（Settings → Code security → Disable 官方 setup）；否则 CodeQL workflow 会失败/冲突。仓库级 Actions policy `Allow pull_request_target for Dependabot auto-merge workflow`（ID `35028`）仅允许 `enable-automerge.yml` 使用该事件；公开仓库默认会阻止 `pull_request_target`，详见 [GitHub 文档](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)。
- **Gate contract**：`CI` 检查名必须严格出现在分支保护的 required check 名单里。若 CI run 成功但 check 名不匹配，手动在 Settings → Branches 中搜索 `CI` 并选中。

### Dependabot 自动合并

`enable-automerge.yml` 只负责**开启** GitHub 原生 auto-merge（`gh pr merge --auto --squash`），不轮询、不直接合并；真正的合并仍由默认分支的 required check 把关，与 Inf 用单一 `Gate` + ruleset 的契约同构。

- 触发：`pull_request_target`。Dependabot PR 在普通 `pull_request` 下只拿到只读 token，无法开启 auto-merge。
- 范围：仅 `dependabot[bot]` 创建、分支位于本仓库、带 `dependencies` 标签、非 draft 的 PR；patch、minor、major 更新全部开启 auto-merge。版本升级的风险由 required checks、strict up-to-date ruleset 和代码审查流程共同把关。
- 前置：仓库已开启 **Allow auto-merge**；默认分支必须要求 `CI` 检查与 “Require branches to be up to date”。没有 required check 时 `--auto` 会立即合并，等于跳过 CI。当前 `main` ruleset 已要求 `CI`、`CodeQL`、`Audit / Dependency review`、`zizmor`，并开启 strict up-to-date（见 `docs/BRANCH_PROTECTION.md`）。
- 若分支保护要求人工批准，仍需有人批准后 auto-merge 才会完成；本 workflow 不会替 Dependabot PR 批准。
- 不要把 `Enable auto-merge` 加进 required checks：普通 PR 上该 job 会被跳过，检查会永远停在 pending。

### Fork PR 安全说明

- 普通 PR 使用 `pull_request`，GITHUB_TOKEN 只读；唯一例外是 `enable-automerge.yml` 的 `pull_request_target`：它不 checkout、不执行 PR 代码，只读取 Dependabot PR 元数据并调用 auto-merge API，并在触发行就地说明并豁免 zizmor 的 `dangerous-triggers`；Desktop Build 不在 PR 事件上运行；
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