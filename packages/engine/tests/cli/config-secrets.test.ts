import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { configCommand, loadConfig, saveConfig } from '../../src/cli/config.js'

let directory: string

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'nomark-config-output-'))
  vi.stubEnv('NOMARK_CONFIG_DIR', directory)
  vi.stubEnv('NOMARK_API_KEY', '')
  vi.stubEnv('NOMARK_MODEL', '')
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  fs.rmSync(directory, { recursive: true, force: true })
})

function output(): string {
  return vi.mocked(console.log).mock.calls.flat().join('\n')
}

describe('credential-safe config output', () => {
  it('redacts a stored key while keeping nonsecret fields and runtime credentials intact', () => {
    const key = 'MOCK-local-secret-for-display'
    saveConfig({ apiKey: key, model: 'claude', ledgerPath: '/MOCK/ledger.jsonl' })
    configCommand({})
    expect(output()).not.toContain(key)
    expect(JSON.parse(output())).toEqual({ apiKey: '***', model: 'claude', ledgerPath: '/MOCK/ledger.jsonl' })
    expect(loadConfig().apiKey).toBe(key)
  })

  it('redacts an environment override without changing its value', () => {
    const key = 'MOCK-environment-secret'
    vi.stubEnv('NOMARK_API_KEY', key)
    configCommand({})
    expect(output()).not.toContain(key)
    expect(JSON.parse(output()).apiKey).toBe('***')
    expect(loadConfig().apiKey).toBe(key)
  })

  it('does not disclose even a short key in the save acknowledgement or later display', () => {
    configCommand({ 'api-key': 'abcd' })
    configCommand({})
    expect(output()).not.toContain('abcd')
    expect(loadConfig().apiKey).toBe('abcd')
  })
})
