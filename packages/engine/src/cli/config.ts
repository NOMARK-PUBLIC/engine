import * as fs from 'node:fs'
import * as path from 'node:path'
import * as os from 'node:os'

export type NomarkConfig = {
  model?: string
  apiKey?: string
  ledgerPath?: string
}

function configDir(): string {
  return process.env['NOMARK_CONFIG_DIR'] ?? path.join(os.homedir(), '.nomark')
}

function configPath(): string {
  return path.join(configDir(), 'config.json')
}

export function loadConfig(): NomarkConfig {
  const config: NomarkConfig = {}

  // File config
  if (fs.existsSync(configPath())) {
    try {
      const raw = JSON.parse(fs.readFileSync(configPath(), 'utf8')) as Record<string, unknown>
      if (typeof raw['model'] === 'string') config.model = raw['model']
      if (typeof raw['apiKey'] === 'string') config.apiKey = raw['apiKey']
      if (typeof raw['ledgerPath'] === 'string') config.ledgerPath = raw['ledgerPath']
    } catch {
      // ignore malformed config
    }
  }

  // Env overrides
  if (process.env['NOMARK_MODEL']) config.model = process.env['NOMARK_MODEL']
  if (process.env['NOMARK_API_KEY']) config.apiKey = process.env['NOMARK_API_KEY']

  return config
}

export function saveConfig(config: NomarkConfig): void {
  fs.mkdirSync(configDir(), { recursive: true })
  const existing = loadConfig()
  const merged = { ...existing, ...config }
  fs.writeFileSync(configPath(), JSON.stringify(merged, null, 2) + '\n')
}

export function configCommand(flags: Record<string, string | boolean>): void {
  const updates: NomarkConfig = {}

  if (typeof flags['model'] === 'string') updates.model = flags['model']
  if (typeof flags['api-key'] === 'string') updates.apiKey = flags['api-key']
  if (typeof flags['ledger'] === 'string') updates.ledgerPath = flags['ledger']

  if (Object.keys(updates).length === 0) {
    // Show current config
    const config = loadConfig()
    console.log(JSON.stringify({ ...config, ...(config.apiKey !== undefined ? { apiKey: '***' } : {}) }, null, 2))
    return
  }

  saveConfig(updates)
  console.log(`Configuration saved to ${configPath()}`)
  if (updates.model) console.log(`  model: ${updates.model}`)
  if (updates.apiKey) console.log('  apiKey: ***')
  if (updates.ledgerPath) console.log(`  ledgerPath: ${updates.ledgerPath}`)
}
