import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Runs the built CLI, which turbo builds before this package's tests, so it checks
// the bin a consumer installs rather than the source.
const root = fileURLToPath(new URL('../..', import.meta.url))
const { version } = JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as { version: string }

describe('nomark --version', () => {
  for (const file of ['cli.js', 'cli.cjs']) {
    it(`dist/${file} prints the package version`, (): void => {
      const out = execFileSync(process.execPath, [`${root}dist/${file}`, '--version'], { encoding: 'utf8' })
      expect(out.trim()).toBe(version)
    })
  }
})
