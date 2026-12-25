import * as fs from 'node:fs'
import * as path from 'node:path'

const DEFAULT_MEE_LEDGER = '.nomark/metrics/trust/ledger.jsonl'

type CalibrationBand = {
  n: number
  accuracy: number
  brier_score: number
}

type CalibrationMetrics = {
  n: number
  bands: Record<string, CalibrationBand>
  overall_brier: number
}

function parseMeeLedger(content: string): CalibrationMetrics | null {
  const lines = content.split('\n').filter(line => line.trim())

  for (const line of lines) {
    // Look for [sig:meta] line
    if (line.startsWith('[sig:meta]')) {
      const jsonPart = line.substring('[sig:meta]'.length).trim()
      try {
        const meta = JSON.parse(jsonPart)
        if (meta.calibration_metrics) {
          return meta.calibration_metrics
        }
      } catch (e) {
        // Skip lines that can't be parsed
      }
    }
  }

  return null
}

export function calibrationReportCommand(flags: Record<string, string | boolean>): void {
  const ledgerPath = typeof flags['ledger'] === 'string'
    ? flags['ledger']
    : path.join(process.cwd(), DEFAULT_MEE_LEDGER)

  if (!fs.existsSync(ledgerPath)) {
    console.log(`No calibration ledger found at ${ledgerPath}`)
    return
  }

  const content = fs.readFileSync(ledgerPath, 'utf8')
  const metrics = parseMeeLedger(content)

  if (!metrics || metrics.n === 0) {
    console.log('No calibration data collected yet. Calibration signals will be captured in thinking blocks.')
    return
  }

  console.log()
  console.log('  Calibration Report — Tetlock-Style Judgment Quality')
  console.log()
  console.log(`  Total Predictions: ${metrics.n}`)
  console.log(`  Overall Brier Score: ${(metrics.overall_brier * 100).toFixed(1)}% (lower is better)`)
  console.log()
  console.log('  Confidence Bands:')
  console.log()

  const bandLabels: Array<[string, string]> = [
    ['0-20%', '0-20'],
    ['20-40%', '20-40'],
    ['40-60%', '40-60'],
    ['60-80%', '60-80'],
    ['80-100%', '80-100']
  ]

  for (const [label, bandKey] of bandLabels) {
    const band = metrics.bands[bandKey]
    if (band && band.n > 0) {
      const accuracyPercent = (band.accuracy * 100).toFixed(1)
      const brierPercent = (band.brier_score * 100).toFixed(1)
      console.log(`    ${label.padEnd(9)} | n=${band.n.toString().padStart(3)} | accuracy=${accuracyPercent.padStart(5)}% | brier=${brierPercent.padStart(5)}%`)
    } else {
      console.log(`    ${label.padEnd(9)} | (no data)`)
    }
  }

  console.log()
  console.log('  Calibration Interpretation:')
  console.log()

  // Check for miscalibration patterns
  let wellCalibrated = true
  for (const [label, bandKey] of bandLabels) {
    const band = metrics.bands[bandKey]
    if (band && band.n > 0) {
      const bandMidpoint = parseInt(bandKey.split('-')[0]!, 10) / 100 + 0.1
      const expectedAccuracy = bandMidpoint
      const actualAccuracy = band.accuracy
      const gap = Math.abs(expectedAccuracy - actualAccuracy)

      if (gap > 0.2) {
        wellCalibrated = false
        if (actualAccuracy < expectedAccuracy) {
          console.log(`    ⚠ ${label}: Overconfident (predicted ${(expectedAccuracy * 100).toFixed(0)}%, got ${(actualAccuracy * 100).toFixed(0)}%)`)
        } else {
          console.log(`    ⚠ ${label}: Underconfident (predicted ${(expectedAccuracy * 100).toFixed(0)}%, got ${(actualAccuracy * 100).toFixed(0)}%)`)
        }
      }
    }
  }

  if (wellCalibrated && Object.keys(metrics.bands).length > 0) {
    console.log('    ✓ Calibration is healthy — confidence aligns with actual accuracy')
  }

  console.log()
  console.log('  Brier Score Guide:')
  console.log('    < 10%  : Excellent calibration')
  console.log('    10-20% : Good calibration')
  console.log('    20-30% : Acceptable calibration')
  console.log('    > 30%  : Needs improvement')
  console.log()
}
