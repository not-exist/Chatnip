import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveSmokePath, writeSmokeFile } from '../smoke'

describe('resolveSmokePath', () => {
  it('uses the explicit path when provided', () => {
    expect(resolveSmokePath('/custom/out.png', 'x.png')).toBe('/custom/out.png')
  })

  it('does not fall back to a fixed file in the OS temp dir', () => {
    const p = resolveSmokePath(undefined, 'chatnip-electron.png')
    expect(p).not.toBe(join(tmpdir(), 'chatnip-electron.png'))
    expect(dirname(p)).not.toBe(tmpdir())
    expect(p.endsWith('chatnip-electron.png')).toBe(true)
    rmSync(dirname(p), { recursive: true, force: true })
  })

  it('creates a unique private directory for each default path', () => {
    const a = resolveSmokePath(undefined, 'f.json')
    const b = resolveSmokePath(undefined, 'f.json')
    expect(dirname(a)).not.toBe(dirname(b))
    rmSync(dirname(a), { recursive: true, force: true })
    rmSync(dirname(b), { recursive: true, force: true })
  })
})

describe('writeSmokeFile', () => {
  it('writes content with owner-only permissions', () => {
    const dir = mkdtempSync(join(tmpdir(), 'smoke-test-'))
    const file = join(dir, 'out.json')
    writeSmokeFile(file, '{"ok":true}')
    expect(readFileSync(file, 'utf-8')).toBe('{"ok":true}')
    if (process.platform !== 'win32') {
      expect(statSync(file).mode & 0o777).toBe(0o600)
    }
    rmSync(dir, { recursive: true, force: true })
  })
})
