#!/usr/bin/env node
/**
 * Fail when a tracked text file is stored with CRLF in the repository.
 *
 * A CRLF blob makes every path-, text- and hash-based check platform dependent:
 * scripts break on Linux, Gradle properties get a trailing \r, and archive
 * hashes differ between operating systems. Git normalises on checkout via
 * .gitattributes, but the *stored* blob is what CI reads, so it is checked here.
 */

import { execFileSync } from 'node:child_process'

const BATCH_SUFFIXES = ['.bat', '.cmd']

const out = execFileSync('git', ['ls-files', '--eol'], { encoding: 'utf8' })

const offenders = []
for (const line of out.split('\n')) {
  if (!line.trim()) continue
  // First field before first tab: e.g. "i/lf" or "i/crlf"
  const firstTab = line.indexOf('\t')
  if (firstTab === -1) continue
  const indexEol = line.slice(0, firstTab).trim()
  if (!/^i\/(crlf|mixed)$/.test(indexEol)) continue

  const path = line.slice(firstTab + 1).trim()
  if (BATCH_SUFFIXES.some(s => path.endsWith(s))) continue
  offenders.push(path)
}

if (!offenders.length) {
  console.log('line endings: all tracked text files are LF in the repository')
  process.exit(0)
}

console.error(`line endings: ${offenders.length} file(s) stored with CRLF:`)
for (const path of offenders) {
  console.error(`  ${path}`)
}
console.error(
  '\nFix with:\n' +
  '  git add --renormalize .\n' +
  '  git commit -m \'chore: normalise line endings\'\n' +
  'and make sure .gitattributes keeps the rule that applies to these paths.'
)
process.exit(1)