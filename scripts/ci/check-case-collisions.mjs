#!/usr/bin/env node
/**
 * Fail when two tracked paths differ only by case.
 *
 * The repository is developed on Linux, where `Foo.java` and `foo.java` are two
 * files. Windows and macOS check out onto case-insensitive filesystems, where one
 * silently overwrites the other and the build differs from CI. Such a path pair
 * is legal in git and invisible until a Windows run breaks, so it is gated here.
 */

import { execFileSync } from 'node:child_process'

const out = execFileSync('git', ['ls-files'], { encoding: 'utf8' })

const byLower = new Map()
for (const line of out.split('\n')) {
  if (!line.trim()) continue
  const lower = line.toLowerCase()
  const paths = byLower.get(lower) ?? []
  paths.push(line)
  byLower.set(lower, paths)
}

const collisions = []
for (const [key, paths] of byLower) {
  if (paths.length > 1) {
    collisions.push({ key, paths })
  }
}

if (!collisions.length) {
  console.log('case collisions: none')
  process.exit(0)
}

console.error(`case collisions: ${collisions.length} group(s)`)
for (const { key, paths } of collisions) {
  console.error(`  ${key}`)
  for (const path of paths.sort()) {
    console.error(`    ${path}`)
  }
}
console.error(
  '\nRename one path in each group so that the repository is checkout-safe on\n' +
  'case-insensitive filesystems (Windows, default macOS volumes).'
)
process.exit(1)