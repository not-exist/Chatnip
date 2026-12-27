import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Resolve an output path for smoke-test artifacts.
 *
 * When the caller sets an explicit path via env, it is used as-is.
 * Otherwise a fresh, private (0700) directory is created with mkdtemp so the
 * file name is unpredictable and cannot be pre-planted as a symlink in the
 * shared OS temp directory.
 */
export function resolveSmokePath(explicit: string | undefined, fileName: string): string {
  if (explicit) return explicit
  const dir = mkdtempSync(join(tmpdir(), 'chatnip-smoke-'))
  return join(dir, fileName)
}

/** Write a smoke artifact readable only by the current user. */
export function writeSmokeFile(path: string, data: string | Buffer): void {
  writeFileSync(path, data, { mode: 0o600 })
}
