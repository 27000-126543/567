import type { ParameterSet, MonitoringDataPoint } from '@/types'

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

export function validateParameters(params: Omit<ParameterSet, 'id' | 'validationPassed' | 'validationErrors'>): {
  passed: boolean
  errors: ParameterSet['validationErrors']
} {
  const errors: ParameterSet['validationErrors'] = []

  if (params.supersaturation < 1.0 || params.supersaturation > 2.5) {
    errors.push({
      field: 'supersaturation',
      message: `过饱和度 ${params.supersaturation.toFixed(3)} 超出合理范围 [1.0, 2.5]`,
      suggestedRange: [1.0, 2.5],
    })
  }

  if (params.coolingRate < 0.05 || params.coolingRate > 2.0) {
    errors.push({
      field: 'coolingRate',
      message: `降温速率 ${params.coolingRate.toFixed(2)} °C/min 超出合理范围 [0.05, 2.0]`,
      suggestedRange: [0.05, 2.0],
    })
  }

  if (params.stirSpeed < 50 || params.stirSpeed > 800) {
    errors.push({
      field: 'stirSpeed',
      message: `搅拌转速 ${params.stirSpeed.toFixed(0)} rpm 超出合理范围 [50, 800]`,
      suggestedRange: [50, 800],
    })
  }

  if (params.crystallizerVolume < 0.5 || params.crystallizerVolume > 50) {
    errors.push({
      field: 'crystallizerVolume',
      message: `结晶器体积 ${params.crystallizerVolume.toFixed(1)} L 超出合理范围 [0.5, 50]`,
      suggestedRange: [0.5, 50],
    })
  }

  if (params.seedAmount < 0.1 || params.seedAmount > 5.0) {
    errors.push({
      field: 'seedAmount',
      message: `晶种添加量 ${params.seedAmount.toFixed(2)} % 超出合理范围 [0.1, 5.0]`,
      suggestedRange: [0.1, 5.0],
    })
  }

  return { passed: errors.length === 0, errors }
}

export function calculateSupersaturation(
  concentration: number,
  temperature: number,
  solute: string
): number {
  const solubilityParams: Record<string, { a: number; b: number; c: number }> = {
    acetaminophen: { a: -2.5, b: 0.035, c: 0.0001 },
    carbamazepine: { a: -3.2, b: 0.042, c: 0.00012 },
    ritonavir: { a: -4.0, b: 0.055, c: 0.00015 },
    ibuprofen: { a: -2.0, b: 0.028, c: 0.00008 },
    default: { a: -2.8, b: 0.038, c: 0.00011 },
  }

  const p = solubilityParams[solute] || solubilityParams.default
  const solubility = Math.exp(p.a + p.b * temperature + p.c * temperature * temperature)

  return concentration / solubility
}

export function simulateNucleationRate(supersaturation: number): number {
  if (supersaturation <= 1) return 0
  const kb = 1e8
  const b = 2
  const Kb = 0.5
  const lnS = Math.log(supersaturation)
  return kb * Math.pow(supersaturation, b) * Math.exp(-Kb / (lnS * lnS))
}

export function simulateGrowthRate(supersaturation: number): number {
  if (supersaturation <= 1) return 0
  const kg = 1e-6
  const g = 1.5
  return kg * Math.pow(supersaturation - 1, g)
}

export function simulateAgglomerationRate(epsilon: number, numberDensity: number): number {
  const kAgg = 1e-12
  return kAgg * Math.sqrt(epsilon) * numberDensity * numberDensity
}

export function runPopulationBalanceSimulation(
  params: ParameterSet,
  durationMinutes: number = 120,
  steps: number = 60
): MonitoringDataPoint[] {
  const dt = durationMinutes / steps
  const points: MonitoringDataPoint[] = []
  let S = params.supersaturation
  let temperature = params.temperatureCurve[0]?.temp ?? 50
  let alphaFraction = 0.4 + Math.random() * 0.2
  let betaFraction = 0.35 + Math.random() * 0.1
  let gammaFraction = 1 - alphaFraction - betaFraction

  for (let i = 0; i <= steps; i++) {
    const t = i * dt

    const curvePoint = getTemperatureAtTime(params.temperatureCurve, t)
    if (curvePoint !== null) {
      temperature = curvePoint
    } else {
      temperature -= params.coolingRate * dt / 60
    }

    S = Math.max(1.0, S - 0.005 * dt * Math.random())
    const perturbation = (Math.random() - 0.5) * 0.02
    S = Math.max(1.0, S + perturbation)

    const growthRate = simulateGrowthRate(S)
    const nucleationRate = simulateNucleationRate(S)
    const epsilon = Math.pow(params.stirSpeed / 60, 2) * 0.1
    const agglomerationRate = simulateAgglomerationRate(epsilon, nucleationRate * dt)

    const alphaGrowthAdvantage = 1.0 + 0.02 * (temperature - 30)
    const betaGrowthAdvantage = 1.0 - 0.01 * (temperature - 30)
    const gammaGrowthAdvantage = 0.5

    const totalGrowth = alphaGrowthAdvantage + betaGrowthAdvantage + gammaGrowthAdvantage

    if (growthRate > 0 && nucleationRate > 0) {
      const dAlpha = (alphaGrowthAdvantage / totalGrowth) * growthRate * 100 * dt / durationMinutes
      alphaFraction = Math.min(98, alphaFraction + dAlpha)
      betaFraction = Math.max(1, betaFraction - dAlpha * 0.6)
      gammaFraction = Math.max(0.5, gammaFraction - dAlpha * 0.4)
    }

    const total = alphaFraction + betaFraction + gammaFraction
    alphaFraction = alphaFraction / total * 100
    betaFraction = betaFraction / total * 100
    gammaFraction = gammaFraction / total * 100

    if (agglomerationRate > 0.001) {
      alphaFraction = Math.max(alphaFraction - 0.1, 1)
      betaFraction = betaFraction + 0.05
      gammaFraction = gammaFraction + 0.05
    }

    points.push({
      id: generateId(),
      taskId: params.taskId,
      timestamp: t,
      supersaturation: parseFloat(S.toFixed(4)),
      temperature: parseFloat(temperature.toFixed(2)),
      crystalFormAlpha: parseFloat(alphaFraction.toFixed(2)),
      crystalFormBeta: parseFloat(betaFraction.toFixed(2)),
      crystalFormGamma: parseFloat(gammaFraction.toFixed(2)),
    })
  }

  return points
}

function getTemperatureAtTime(curve: Array<{ time: number; temp: number }>, time: number): number | null {
  if (curve.length === 0) return null
  if (time <= curve[0].time) return curve[0].temp
  if (time >= curve[curve.length - 1].time) return curve[curve.length - 1].temp

  for (let i = 0; i < curve.length - 1; i++) {
    if (time >= curve[i].time && time <= curve[i + 1].time) {
      const fraction = (time - curve[i].time) / (curve[i + 1].time - curve[i].time)
      return curve[i].temp + fraction * (curve[i + 1].temp - curve[i].temp)
    }
  }
  return null
}

export function checkMetastableZone(supersaturation: number): boolean {
  return supersaturation > 1.8
}

export function checkPurityThreshold(purity: number, threshold: number = 85): boolean {
  return purity < threshold
}

export function generateSizeDistribution(
  meanSize: number = 45,
  stdDev: number = 15,
  bins: number = 10
): Array<{ range: string; frequency: number }> {
  const result: Array<{ range: string; frequency: number }> = []
  const binWidth = (3 * stdDev) / (bins / 2)

  for (let i = 0; i < bins; i++) {
    const low = Math.max(0, meanSize - 1.5 * stdDev + i * binWidth)
    const high = low + binWidth
    const x = (low + high) / 2
    const freq = Math.exp(-0.5 * Math.pow((x - meanSize) / stdDev, 2))
    result.push({
      range: `${Math.round(low)}-${Math.round(high)}`,
      frequency: parseFloat((freq * 100).toFixed(1)),
    })
  }

  return result
}
