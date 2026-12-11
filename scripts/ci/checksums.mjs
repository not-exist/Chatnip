#!/usr/bin/env node
/**
 * Generate SHA256SUMS.txt for release artifacts.
 * Usage: node scripts/ci/checksums.mjs <dir>
 * Output written to <dir>/SHA256SUMS.txt
 */

import { createHash } from 'node:crypto'
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const targetDir = process.argv[2] ?? 'dist'
if (!targetDir) {
  console.error('Usage: node scripts/ci/checksums.mjs <dir>')
  process.exit(1)
}

const files = []
const walk = (dir, prefix) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'SHA256SUMS.txt') continue
    const full = join(dir, entry)
    const stat = statSync(full)
    if (stat.isDirectory()) {
      walk(full, prefix ? join(prefix, entry) : entry)
    } else if (stat.isFile()) {
      files.push(prefix ? join(prefix, entry) : entry)
    }
  }
}

walk(targetDir, '')
files.sort()

const lines = []
for (const file of files) {
  const full = join(targetDir, file)
  const hash = createHash('sha256').update(readFileSync(full)).digest('hex')
  lines.push(`${hash}  ${file}`)
}

const out = join(targetDir, 'SHA256SUMS.txt')
writeFileSync(out, lines.join('\n') + '\n', 'utf8')
console.log(`wrote ${out} (${lines.length} files)`)