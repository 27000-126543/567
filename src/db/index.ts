import Dexie, { type Table } from 'dexie'
import type {
  User,
  SimulationTask,
  ParameterSet,
  MonitoringDataPoint,
  SimulationResult,
  Warning,
  AdjustmentLog,
  Approval,
  Formula,
  Recommendation,
  ScaleUpPushRecord,
  ReviewSnapshot,
  ReportVersion,
} from '@/types'

class CrystallizationDB extends Dexie {
  users!: Table<User>
  tasks!: Table<SimulationTask>
  parameters!: Table<ParameterSet>
  monitoring!: Table<MonitoringDataPoint>
  results!: Table<SimulationResult>
  warnings!: Table<Warning>
  adjustments!: Table<AdjustmentLog>
  approvals!: Table<Approval>
  formulas!: Table<Formula>
  recommendations!: Table<Recommendation>
  scaleUpRecords!: Table<ScaleUpPushRecord>
  reviewSnapshots!: Table<ReviewSnapshot>
  reportVersions!: Table<ReportVersion>

  constructor() {
    super('CrystallizationDB')
    this.version(31).stores({
      users: 'id, name, role, email',
      tasks: 'id, formulaId, status, creatorId, createdAt, isPaused',
      parameters: 'id, taskId',
      monitoring: 'id, taskId, timestamp',
      results: 'id, taskId',
      warnings: 'id, taskId, type, severity, status, triggeredAt',
      adjustments: 'id, taskId, operatorId, adjustedAt',
      approvals: 'id, taskId, approverId, level, result',
      formulas: 'id, name, isPaused',
      recommendations: 'id, formulaId, score',
      scaleUpRecords: 'id, taskId, pushedAt, status',
      reviewSnapshots: 'id, taskId, warningId, createdAt',
      reportVersions: 'id, taskId, version, trigger, generatedAt',
    })
  }
}

export const db = new CrystallizationDB()

export async function seedDatabase() {
  const userCount = await db.users.count()
  if (userCount > 0) {
    await seedMissingAuxData()
    return
  }

  try {
    await db.transaction(
      'rw',
      [db.users, db.formulas, db.tasks, db.parameters, db.results, db.approvals, db.warnings, db.recommendations, db.monitoring, db.adjustments],
      async () => {
        const users: User[] = [
          { id: 'u1', name: '张工', role: 'engineer', email: 'zhang@crystal.com', createdAt: '2025-01-15T08:00:00Z' },
          { id: 'u2', name: '李研', role: 'researcher', email: 'li@crystal.com', createdAt: '2025-01-10T08:00:00Z' },
          { id: 'u3', name: '王经理', role: 'manager', email: 'wang@crystal.com', createdAt: '2025-01-05T08:00:00Z' },
          { id: 'u4', name: '陈首席', role: 'scientist', email: 'chen@crystal.com', createdAt: '2025-01-01T08:00:00Z' },
          { id: 'u5', name: '管理员', role: 'admin', email: 'admin@crystal.com', createdAt: '2024-12-01T08:00:00Z' },
        ]

        const formulas: Formula[] = [
          { id: 'f1', name: '对乙酰氨基酚-α型', composition: { acetaminophen: 0.15, water: 0.85 }, consecutiveDeviationCount: 0, isPaused: false, pausedAt: null },
          { id: 'f2', name: '卡马西平-III型', composition: { carbamazepine: 0.08, ethanol: 0.72, water: 0.20 }, consecutiveDeviationCount: 1, isPaused: false, pausedAt: null },
          { id: 'f3', name: '利托那韦-Form I', composition: { ritonavir: 0.05, methanol: 0.65, water: 0.30 }, consecutiveDeviationCount: 2, isPaused: false, pausedAt: null },
          { id: 'f4', name: '布洛芬-RS型', composition: { ibuprofen: 0.12, hexane: 0.88 }, consecutiveDeviationCount: 0, isPaused: false, pausedAt: null },
        ]

        await db.users.bulkAdd(users)
        await db.formulas.bulkAdd(formulas)

        const now = new Date()
        const tasks: SimulationTask[] = []
        const params: ParameterSet[] = []
        const results: SimulationResult[] = []
        const approvals: Approval[] = []
        const warnings: Warning[] = []

        const statuses: Array<import('@/types').TaskStatus> = [
          'approved', 'approved', 'completed', 'pending_manager_approval',
          'pending_researcher_approval', 'crystal_prediction', 'population_balance',
          'error_rollback', 'parameter_parsing', 'pending_validation',
        ]

        for (let i = 0; i < 10; i++) {
          const taskId = `task-${i + 1}`
          const formula = formulas[i % formulas.length]
          const status = statuses[i]
          const daysAgo = Math.floor(i * 1.5)
          const createdDate = new Date(now.getTime() - daysAgo * 86400000)

          tasks.push({
            id: taskId,
            name: `${formula.name}-批次${String(100 + i).padStart(3, '0')}`,
            formulaId: formula.id,
            formulaName: formula.name,
            status,
            creatorId: 'u1',
            creatorName: '张工',
            createdAt: createdDate.toISOString(),
            updatedAt: createdDate.toISOString(),
            purityDeviation: Math.random() * 8 - 2,
            consecutiveDeviationCount: formula.consecutiveDeviationCount,
            isPaused: formula.isPaused,
          })

          params.push({
            id: `param-${i + 1}`,
            taskId,
            crystallizerVolume: 2 + Math.random() * 3,
            coolingRate: 0.2 + Math.random() * 0.8,
            stirSpeed: 200 + Math.random() * 300,
            seedAmount: 0.5 + Math.random() * 2,
            solutionComposition: formula.composition,
            temperatureCurve: [
              { time: 0, temp: 70 - Math.random() * 10 },
              { time: 30, temp: 55 - Math.random() * 10 },
              { time: 60, temp: 40 - Math.random() * 10 },
              { time: 90, temp: 25 - Math.random() * 5 },
              { time: 120, temp: 15 - Math.random() * 5 },
            ],
            supersaturation: 1.1 + Math.random() * 0.9,
            validationPassed: Math.random() > 0.2,
            validationErrors: [],
          })

          if (['completed', 'approved', 'pending_researcher_approval', 'pending_manager_approval'].includes(status)) {
            const sizeBuckets = ['0-10', '10-20', '20-30', '30-40', '40-50', '50-60', '60-70', '70-80', '80-90', '90-100']
            const sizeDist = sizeBuckets.map(range => ({
              range,
              frequency: Math.random() * 30 + 5,
            }))

            const evolution = []
            for (let t = 0; t <= 120; t += 10) {
              evolution.push({
                time: t,
                alpha: Math.min(95, 40 + t * 0.4 + Math.random() * 5),
                beta: Math.max(2, 35 - t * 0.25 + Math.random() * 3),
                gamma: Math.max(1, 25 - t * 0.15 + Math.random() * 2),
              })
            }

            const purity = 85 + Math.random() * 12
            const theoreticalYield = 90 + Math.random() * 8
            const actualYield = theoreticalYield * (0.85 + Math.random() * 0.12)

            results.push({
              id: `result-${i + 1}`,
              taskId,
              sizeDistribution: sizeDist,
              crystalFormEvolution: evolution,
              yieldPrediction: actualYield,
              crystalFormPurity: purity,
              yieldReport: {
                theoreticalYield,
                actualYield,
                efficiency: actualYield / theoreticalYield * 100,
                dominantForm: 'α',
                purityByForm: { alpha: purity, beta: (100 - purity) * 0.6, gamma: (100 - purity) * 0.4 },
              },
              generatedAt: createdDate.toISOString(),
            })
          }

          if (['pending_researcher_approval', 'pending_manager_approval', 'approved'].includes(status)) {
            approvals.push({
              id: `approval-r-${i + 1}`,
              taskId,
              taskName: tasks[i].name,
              approverId: 'u2',
              approverName: '李研',
              level: 'researcher',
              result: 'approved',
              comment: '晶型预测结果合理，建议通过',
              approvedAt: createdDate.toISOString(),
            })
          }

          if (status === 'approved') {
            approvals.push({
              id: `approval-m-${i + 1}`,
              taskId,
              taskName: tasks[i].name,
              approverId: 'u3',
              approverName: '王经理',
              level: 'manager',
              result: 'approved',
              comment: '工艺参数符合要求，同意放行',
              approvedAt: createdDate.toISOString(),
            })
          }

          if (i === 2 || i === 5) {
            warnings.push({
              id: `warn-${i + 1}`,
              taskId,
              taskName: tasks[i].name,
              type: 'metastable_zone',
              severity: i === 5 ? 'critical' : 'warning',
              message: `过饱和度超过介稳区上限，当前值 ${(1.8 + Math.random() * 0.5).toFixed(2)}`,
              threshold: 1.8,
              actualValue: 1.8 + Math.random() * 0.5,
              status: i === 5 ? 'active' : 'resolved',
              triggeredAt: createdDate.toISOString(),
              resolvedAt: i === 5 ? null : createdDate.toISOString(),
              resolverId: i === 5 ? null : 'u1',
            })
          }

          if (i === 7) {
            warnings.push({
              id: `warn-purity-${i + 1}`,
              taskId,
              taskName: tasks[i].name,
              type: 'purity_low',
              severity: 'critical',
              message: '晶型纯度低于85%指标阈值',
              threshold: 85,
              actualValue: 79.5,
              status: 'active',
              triggeredAt: createdDate.toISOString(),
              resolvedAt: null,
              resolverId: null,
            })
          }
        }

        await db.tasks.bulkAdd(tasks)
        await db.parameters.bulkAdd(params)
        await db.results.bulkAdd(results)
        await db.approvals.bulkAdd(approvals)
        await db.warnings.bulkAdd(warnings)

        const recs: Recommendation[] = formulas.map((f, i) => ({
          id: `rec-${i + 1}`,
          formulaId: f.id,
          formulaName: f.name,
          seedAmount: 0.8 + Math.random() * 1.5,
          temperatureProgram: [
            { time: 0, temp: 65 },
            { time: 20, temp: 55 },
            { time: 50, temp: 40 },
            { time: 80, temp: 28 },
            { time: 110, temp: 18 },
          ],
          score: 80 + Math.random() * 18,
          historicalPurity: 88 + Math.random() * 10,
          similarity: 75 + Math.random() * 23,
          generatedAt: new Date().toISOString(),
        }))

        await db.recommendations.bulkAdd(recs)
      }
    )
  } catch (e) {
    console.warn('Database seed skipped or failed:', e)
  }
  await seedMissingAuxData()
}

export async function seedMissingAuxData() {
  try {
    const allTasks = await db.tasks.toArray()
    if (allTasks.length === 0) return

    const allReportVersions = await db.reportVersions.toArray()
    const hasOldData = (() => {
      if (allReportVersions.length === 0) return false
      const taskVersionMap = new Map<string, Set<string>>()
      allReportVersions.forEach((rv) => {
        if (!taskVersionMap.has(rv.taskId)) taskVersionMap.set(rv.taskId, new Set())
        taskVersionMap.get(rv.taskId)!.add(rv.resultId)
      })
      for (const [taskId, resultIds] of taskVersionMap) {
        const versionsForTask = allReportVersions.filter(rv => rv.taskId === taskId)
        if (versionsForTask.length > 1 && resultIds.size === 1) {
          return true
        }
      }
      return false
    })()

    const hasOldScaleUpData = async () => {
      const scaleUps = await db.scaleUpRecords.toArray()
      return scaleUps.some((su) => {
        if (!su.resultVersionId) return false
        return su.resultVersionId.startsWith('result-') || (su.resultVersionId.length > 20 && !su.resultVersionId.startsWith('rv-'))
      })
    }

    const existingScaleUpsHaveOldIds = await hasOldScaleUpData()

    if (hasOldData || existingScaleUpsHaveOldIds) {
      console.log('[seed] 检测到旧版本数据，正在清理并重新生成...')
      await db.reportVersions.clear()
      await db.reviewSnapshots.clear()
      await db.scaleUpRecords.clear()
      console.log('[seed] 旧数据清理完成，将重新生成完整数据链路')
    }

    const sizeBuckets = ['0-10', '10-20', '20-30', '30-40', '40-50', '50-60', '60-70', '70-80', '80-90', '90-100']
    const makeDist = (seed: number) => sizeBuckets.map((range) => ({
      range,
      frequency: 8 + Math.abs(Math.sin(seed + range.charCodeAt(0))) * 30,
    }))
    const makeEvolution = (alphaBase: number, betaBase: number, gammaBase: number, seed: number) => {
      const arr = []
      for (let t = 0; t <= 120; t += 10) {
        arr.push({
          time: t,
          alpha: Math.min(98, Math.max(20, alphaBase + t * 0.35 + Math.sin(seed + t) * 5)),
          beta: Math.max(2, Math.min(60, betaBase - t * 0.2 + Math.cos(seed + t) * 3)),
          gamma: Math.max(1, Math.min(40, gammaBase - t * 0.12 + Math.sin(seed * 2 + t) * 2)),
        })
      }
      return arr
    }

    const makeVariedResult = (baseResult: SimulationResult, version: number, taskSeed: number): SimulationResult => {
      const factors: Record<number, { yield: number; purity: number; seedOffset: number; alphaBase: number; betaBase: number; gammaBase: number }> = {
        1: { yield: 0.82, purity: 0.85, seedOffset: 100, alphaBase: 35, betaBase: 42, gammaBase: 23 },
        2: { yield: 0.91, purity: 0.93, seedOffset: 200, alphaBase: 50, betaBase: 32, gammaBase: 18 },
        3: { yield: 0.97, purity: 0.98, seedOffset: 300, alphaBase: 62, betaBase: 22, gammaBase: 16 },
      }
      const f = factors[version] || factors[1]
      const baseYield = baseResult.yieldReport?.actualYield ?? baseResult.yieldPrediction ?? 85
      const basePurity = baseResult.crystalFormPurity ?? 90
      const baseTheo = baseResult.yieldReport?.theoreticalYield ?? 95
      const baseEff = baseResult.yieldReport?.efficiency ?? 90

      const actualYield = Math.round(baseYield * f.yield * 10) / 10
      const theoreticalYield = Math.round(baseTheo * f.yield * 10) / 10
      const crystalFormPurity = Math.round(basePurity * f.purity * 10) / 10
      const efficiency = Math.round(baseEff * Math.min(1, f.yield + 0.1) * 10) / 10

      return {
        ...baseResult,
        id: `result-${baseResult.taskId}-v${version}`,
        taskId: baseResult.taskId,
        yieldPrediction: actualYield,
        crystalFormPurity,
        sizeDistribution: makeDist(taskSeed + f.seedOffset),
        crystalFormEvolution: makeEvolution(f.alphaBase, f.betaBase, f.gammaBase, taskSeed + f.seedOffset),
        yieldReport: {
          theoreticalYield,
          actualYield,
          efficiency,
          dominantForm: 'α',
          purityByForm: {
            alpha: crystalFormPurity,
            beta: Math.round((100 - crystalFormPurity) * 0.6 * 10) / 10,
            gamma: Math.round((100 - crystalFormPurity) * 0.4 * 10) / 10,
          },
        },
        generatedAt: version === 1
          ? baseResult.generatedAt
          : new Date(new Date(baseResult.generatedAt).getTime() + (version - 1) * 2 * 3600 * 1000).toISOString(),
      }
    }

    const existingVersions = await db.reportVersions.count()
    if (existingVersions === 0) {
      const versionsToAdd: ReportVersion[] = []
      const resultsToAdd: SimulationResult[] = []
      const triggerLabels: Record<string, string> = {
        initial_simulation: '初始模拟',
        review_simulation: '复核模拟',
        approval_release: '审批放行',
      }
      const resultIdCache = new Map<string, string>()
      const allResults = await db.results.toArray()
      allResults.forEach((r) => resultIdCache.set(r.taskId, r.id))

      for (const task of allTasks) {
        const originalResultId = resultIdCache.get(task.id)
        if (!originalResultId) continue

        const originalResult = await db.results.get(originalResultId)
        if (!originalResult) continue

        const taskSeed = task.id.charCodeAt(task.id.length - 1)

        if (task.status === 'approved') {
          const resultV1 = makeVariedResult(originalResult, 1, taskSeed)
          const resultV2 = makeVariedResult(originalResult, 2, taskSeed)
          const resultV3 = makeVariedResult(originalResult, 3, taskSeed)
          resultsToAdd.push(resultV1, resultV2, resultV3)

          versionsToAdd.push({
            id: `rv-${task.id}-1`,
            taskId: task.id,
            version: 1,
            trigger: 'initial_simulation',
            resultId: resultV1.id,
            generatedAt: resultV1.generatedAt,
            generatedBy: task.creatorName,
            fileName: `V1_${triggerLabels.initial_simulation}`,
          })
          versionsToAdd.push({
            id: `rv-${task.id}-2`,
            taskId: task.id,
            version: 2,
            trigger: 'review_simulation',
            resultId: resultV2.id,
            generatedAt: resultV2.generatedAt,
            generatedBy: '李研',
            fileName: `V2_${triggerLabels.review_simulation}`,
          })
          versionsToAdd.push({
            id: `rv-${task.id}-3`,
            taskId: task.id,
            version: 3,
            trigger: 'approval_release',
            resultId: resultV3.id,
            generatedAt: resultV3.generatedAt,
            generatedBy: '王经理',
            fileName: `V3_${triggerLabels.approval_release}`,
          })
        } else if (task.status === 'completed') {
          const resultV1 = makeVariedResult(originalResult, 1, taskSeed)
          resultsToAdd.push(resultV1)

          versionsToAdd.push({
            id: `rv-${task.id}-1`,
            taskId: task.id,
            version: 1,
            trigger: 'initial_simulation',
            resultId: resultV1.id,
            generatedAt: resultV1.generatedAt,
            generatedBy: task.creatorName,
            fileName: `V1_${triggerLabels.initial_simulation}`,
          })
        } else if (task.status === 'pending_researcher_approval' || task.status === 'pending_manager_approval') {
          const resultV1 = makeVariedResult(originalResult, 1, taskSeed)
          const resultV2 = makeVariedResult(originalResult, 2, taskSeed)
          resultsToAdd.push(resultV1, resultV2)

          versionsToAdd.push({
            id: `rv-${task.id}-1`,
            taskId: task.id,
            version: 1,
            trigger: 'initial_simulation',
            resultId: resultV1.id,
            generatedAt: resultV1.generatedAt,
            generatedBy: task.creatorName,
            fileName: `V1_${triggerLabels.initial_simulation}`,
          })
          versionsToAdd.push({
            id: `rv-${task.id}-2`,
            taskId: task.id,
            version: 2,
            trigger: 'review_simulation',
            resultId: resultV2.id,
            generatedAt: resultV2.generatedAt,
            generatedBy: '李研',
            fileName: `V2_${triggerLabels.review_simulation}`,
          })
        }
      }

      if (resultsToAdd.length > 0) {
        await db.results.bulkAdd(resultsToAdd)
      }
      if (versionsToAdd.length > 0) {
        await db.reportVersions.bulkAdd(versionsToAdd)
      }
    }

    const existingSnapshots = await db.reviewSnapshots.count()
    if (existingSnapshots === 0) {
      const approvedOrReviewTasks = allTasks.filter((t) =>
        ['approved', 'pending_researcher_approval', 'pending_manager_approval', 'completed'].includes(t.status),
      )
      const paramCache = new Map<string, ParameterSet>()
      const resultCache = new Map<string, SimulationResult>()
      const allParams = await db.parameters.toArray()
      const allResults = await db.results.toArray()
      allParams.forEach((p) => paramCache.set(p.taskId, p))
      allResults.forEach((r) => resultCache.set(r.taskId, r))

      const snapshotsToAdd: ReviewSnapshot[] = []
      approvedOrReviewTasks.forEach((task, idx) => {
        if (idx % 2 !== 0) return
        const param = paramCache.get(task.id)
        const result = resultCache.get(task.id)
        if (!param || !result) return

        const beforeCooling = Math.max(0.05, param.coolingRate * 0.8)
        const beforeStir = Math.max(50, param.stirSpeed * 0.85)
        const afterCooling = param.coolingRate
        const afterStir = param.stirSpeed
        const beforeYield = Math.max(50, result.yieldPrediction * 0.88)
        const afterYield = result.yieldPrediction
        const beforePurity = Math.max(70, result.crystalFormPurity * 0.9)
        const afterPurity = result.crystalFormPurity

        const sizeBuckets = ['0-10', '10-20', '20-30', '30-40', '40-50', '50-60', '60-70', '70-80', '80-90', '90-100']
        const makeDist = (seed: number) => sizeBuckets.map((range) => ({
          range,
          frequency: 8 + Math.abs(Math.sin(seed + range.charCodeAt(0))) * 30,
        }))

        const makeEvolution = (alphaBase: number, betaBase: number, gammaBase: number, seed: number) => {
          const arr = []
          for (let t = 0; t <= 120; t += 10) {
            arr.push({
              time: t,
              alpha: Math.min(98, Math.max(20, alphaBase + t * 0.35 + Math.sin(seed + t) * 5)),
              beta: Math.max(2, Math.min(60, betaBase - t * 0.2 + Math.cos(seed + t) * 3)),
              gamma: Math.max(1, Math.min(40, gammaBase - t * 0.12 + Math.sin(seed * 2 + t) * 2)),
            })
          }
          return arr
        }

        snapshotsToAdd.push({
          id: `snap-${task.id}`,
          taskId: task.id,
          warningId: `warn-aux-${task.id}`,
          warningType: idx % 4 === 0 ? 'metastable_zone' : idx % 4 === 2 ? 'purity_low' : 'form_ratio',
          operatorId: 'u2',
          operatorName: '李研',
          reason: idx % 4 === 0 ? '介稳区超限调整' : idx % 4 === 2 ? '纯度低优化' : '晶型比例调整',
          beforeParams: {
            coolingRate: beforeCooling,
            stirSpeed: beforeStir,
          },
          afterParams: {
            coolingRate: afterCooling,
            stirSpeed: afterStir,
          },
          beforeResult: {
            ...result,
            id: `result-before-${task.id}`,
            sizeDistribution: makeDist(11 + idx),
            crystalFormEvolution: makeEvolution(35, 40, 25, 21 + idx),
            yieldPrediction: beforeYield,
            crystalFormPurity: beforePurity,
            yieldReport: {
              theoreticalYield: beforeYield / 0.9,
              actualYield: beforeYield,
              efficiency: 90,
              dominantForm: 'α',
              purityByForm: { alpha: beforePurity, beta: (100 - beforePurity) * 0.6, gamma: (100 - beforePurity) * 0.4 },
            },
          },
          afterResult: {
            ...result,
            id: `result-after-${task.id}`,
            sizeDistribution: makeDist(33 + idx),
            crystalFormEvolution: makeEvolution(55, 28, 17, 44 + idx),
            yieldPrediction: afterYield,
            crystalFormPurity: afterPurity,
            yieldReport: {
              theoreticalYield: afterYield / 0.92,
              actualYield: afterYield,
              efficiency: 92,
              dominantForm: 'α',
              purityByForm: { alpha: afterPurity, beta: (100 - afterPurity) * 0.55, gamma: (100 - afterPurity) * 0.45 },
            },
          },
          createdAt: new Date(new Date(task.createdAt).getTime() + 1.2 * 3600 * 1000).toISOString(),
        })
      })
      if (snapshotsToAdd.length > 0) {
        await db.reviewSnapshots.bulkAdd(snapshotsToAdd)
      }
    }

    const existingScaleUps = await db.scaleUpRecords.count()
    if (existingScaleUps === 0) {
      const approvedTasks = allTasks.filter((t) => t.status === 'approved')
      const scaleUpsToAdd: ScaleUpPushRecord[] = approvedTasks.map((task, idx) => {
        const batchSizes = ['100 L', '500 L', '1000 L', '5000 L']
        const lines = ['A-结晶车间-1线', 'A-结晶车间-2线', 'B-原料药产线', 'C-固体制剂产线']
        const batchSize = batchSizes[idx % batchSizes.length]
        const volFactor = parseInt(batchSize) / 100
        return {
          id: `scaleup-${task.id}`,
          taskId: task.id,
          taskName: task.name,
          pushedBy: '王经理',
          pushedAt: new Date(new Date(task.createdAt).getTime() + 5 * 3600 * 1000).toISOString(),
          status: 'pushed',
          batchSize,
          targetLine: lines[idx % lines.length],
          resultVersionId: `rv-${task.id}-3`,
          parameterPackage: {
            targetBatchSize: batchSize,
            crystallizerVolume: (5 + idx) * volFactor,
            seedAmount: 1 + idx * 0.2,
            supersaturation: 1.2 + idx * 0.1,
            stirringStrategy: idx % 2 === 0 ? '恒速搅拌300rpm' : '梯度搅拌200→400rpm',
            coolingProgram: [
              { time: 0, temp: 65 },
              { time: 30, temp: 50 },
              { time: 60, temp: 35 },
              { time: 90, temp: 22 },
              { time: 120, temp: 15 },
            ],
            riskSummary: idx % 3 === 0 ? '无活跃预警' : '关注介稳区上限',
          },
          note: '审批通过后自动推送至放大系统',
        }
      })
      if (scaleUpsToAdd.length > 0) {
        await db.scaleUpRecords.bulkAdd(scaleUpsToAdd)
      }
    }
  } catch (e) {
    console.warn('Aux data seed skipped:', e)
  }
}
