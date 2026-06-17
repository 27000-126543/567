import { create } from 'zustand'
import type {
  SimulationTask,
  ParameterSet,
  MonitoringDataPoint,
  SimulationResult,
  Warning,
  AdjustmentLog,
  Approval,
  Formula,
  Recommendation,
  User,
  TaskStatus,
  DailyStats,
  ScaleUpPushRecord,
  ReviewSnapshot,
  ReportVersion,
} from '@/types'
import { db } from '@/db'
import {
  validateParameters,
  runPopulationBalanceSimulation,
  checkMetastableZone,
  checkPurityThreshold,
  generateSizeDistribution,
} from '@/engine'
import { TASK_STATUS_LABELS } from '@/types'

interface CrystallizationState {
  currentUser: User
  tasks: SimulationTask[]
  currentTask: SimulationTask | null
  currentParams: ParameterSet | null
  currentMonitoring: MonitoringDataPoint[]
  currentResult: SimulationResult | null
  currentWarnings: Warning[]
  currentAdjustments: AdjustmentLog[]
  currentApprovals: Approval[]
  warnings: Warning[]
  formulas: Formula[]
  recommendations: Recommendation[]
  dailyStats: DailyStats[]
  pendingApprovals: Approval[]
  scaleUpRecords: ScaleUpPushRecord[]
  reviewSnapshots: ReviewSnapshot[]
  reportVersions: ReportVersion[]
  selectedVersionResult: SimulationResult | null

  setCurrentUser: (user: User) => void
  loadTasks: () => Promise<void>
  loadTask: (taskId: string) => Promise<void>
  createTask: (task: Omit<SimulationTask, 'id' | 'createdAt' | 'updatedAt' | 'consecutiveDeviationCount' | 'isPaused'>, params: Omit<ParameterSet, 'id' | 'validationPassed' | 'validationErrors'>) => Promise<string>
  advanceTaskStatus: (taskId: string) => Promise<void>
  adjustParameters: (taskId: string, parameter: string, newValue: number, reason: string) => Promise<void>
  runSimulation: (taskId: string) => Promise<void>
  submitForApproval: (taskId: string) => Promise<void>
  approveTask: (approvalId: string, result: 'approved' | 'rejected', comment: string) => Promise<void>
  loadWarnings: () => Promise<void>
  acknowledgeWarning: (warningId: string) => Promise<void>
  resolveWarning: (warningId: string) => Promise<void>
  loadRecommendations: () => Promise<void>
  loadFormulas: () => Promise<void>
  loadPendingApprovals: () => Promise<void>
  loadDailyStats: () => Promise<void>
  checkAndTriggerWarnings: (taskId: string) => Promise<void>
  loadScaleUpRecords: () => Promise<void>
  pushToScaleUp: (taskId: string, batchSize: string, targetLine: string, note: string, resultVersionId?: string) => Promise<void>
  loadReviewSnapshots: (taskId: string) => Promise<void>
  createReviewSnapshot: (taskId: string, warningId: string | null, warningType: string | null, reason: string, beforeParams: { coolingRate: number; stirSpeed: number }, afterParams: { coolingRate: number; stirSpeed: number }, beforeResult: SimulationResult | null) => Promise<void>
  loadReportVersions: (taskId: string) => Promise<void>
  createReportVersion: (taskId: string, trigger: 'initial_simulation' | 'review_simulation' | 'approval_release', resultId: string) => Promise<ReportVersion | undefined>
  loadResultById: (resultId: string) => Promise<SimulationResult | undefined>
  clearSelectedVersionResult: () => void
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
}

export const useCrystalStore = create<CrystallizationState>((set, get) => ({
  currentUser: { id: 'u1', name: '张工', role: 'engineer', email: 'zhang@crystal.com', createdAt: '2025-01-15T08:00:00Z' },
  tasks: [],
  currentTask: null,
  currentParams: null,
  currentMonitoring: [],
  currentResult: null,
  currentWarnings: [],
  currentAdjustments: [],
  currentApprovals: [],
  warnings: [],
  formulas: [],
  recommendations: [],
  dailyStats: [],
  pendingApprovals: [],
  scaleUpRecords: [],
  reviewSnapshots: [],
  reportVersions: [],
  selectedVersionResult: null,

  setCurrentUser: (user) => {
    set({ currentUser: user })
    get().loadPendingApprovals()
  },

  loadTasks: async () => {
    const tasks = await db.tasks.orderBy('createdAt').reverse().toArray()
    set({ tasks })
  },

  loadTask: async (taskId) => {
    const task = await db.tasks.get(taskId)
    if (!task) return
    const params = await db.parameters.where('taskId').equals(taskId).first()
    const monitoring = await db.monitoring.where('taskId').equals(taskId).toArray()
    const results = await db.results.where('taskId').equals(taskId).reverse().sortBy('generatedAt')
    const result = results[0] || null
    const warnings = await db.warnings.where('taskId').equals(taskId).toArray()
    const adjustments = await db.adjustments.where('taskId').equals(taskId).toArray()
    const approvals = await db.approvals.where('taskId').equals(taskId).toArray()
    const snapshots = await db.reviewSnapshots.where('taskId').equals(taskId).toArray()
    const versions = await db.reportVersions.where('taskId').equals(taskId).reverse().sortBy('version')
    set({
      currentTask: task,
      currentParams: params || null,
      currentMonitoring: monitoring,
      currentResult: result,
      currentWarnings: warnings,
      currentAdjustments: adjustments,
      currentApprovals: approvals,
      reviewSnapshots: snapshots,
      reportVersions: versions,
    })
  },

  createTask: async (taskData, paramsData) => {
    const taskId = generateId()
    const now = new Date().toISOString()

    const validation = validateParameters(paramsData)

    const task: SimulationTask = {
      ...taskData,
      id: taskId,
      status: validation.passed ? 'parameter_parsing' : 'pending_validation',
      createdAt: now,
      updatedAt: now,
      consecutiveDeviationCount: 0,
      isPaused: false,
    }

    const params: ParameterSet = {
      ...paramsData,
      id: generateId(),
      taskId,
      validationPassed: validation.passed,
      validationErrors: validation.errors,
    }

    await db.tasks.add(task)
    await db.parameters.add(params)
    set((state) => ({ tasks: [task, ...state.tasks] }))

    return taskId
  },

  advanceTaskStatus: async (taskId) => {
    const task = await db.tasks.get(taskId)
    if (!task) return

    const statusFlow: Record<TaskStatus, TaskStatus | null> = {
      pending_validation: null,
      parameter_parsing: 'population_balance',
      population_balance: 'crystal_prediction',
      crystal_prediction: 'completed',
      completed: null,
      error_rollback: 'pending_validation',
      pending_researcher_approval: null,
      pending_manager_approval: null,
      approved: null,
    }

    const nextStatus = statusFlow[task.status]
    if (!nextStatus) return

    const now = new Date().toISOString()
    await db.tasks.update(taskId, { status: nextStatus, updatedAt: now })
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus, updatedAt: now } : t)),
      currentTask: state.currentTask?.id === taskId ? { ...state.currentTask, status: nextStatus, updatedAt: now } : state.currentTask,
    }))
  },

  adjustParameters: async (taskId, parameter, newValue, reason) => {
    const params = await db.parameters.where('taskId').equals(taskId).first()
    if (!params) return

    const user = get().currentUser
    const oldValue = (params as any)[parameter] ?? 0

    const adjustment: AdjustmentLog = {
      id: generateId(),
      taskId,
      operatorId: user.id,
      operatorName: user.name,
      parameter,
      oldValue,
      newValue,
      reason,
      adjustedAt: new Date().toISOString(),
    }

    await db.adjustments.add(adjustment)
    const updateData: Record<string, number> = { [parameter]: newValue }
    await db.parameters.update(params.id, updateData as any)

    set((state) => ({
      currentAdjustments: [...state.currentAdjustments, adjustment],
      currentParams: state.currentParams ? { ...state.currentParams, [parameter]: newValue } : null,
    }))
  },

  runSimulation: async (taskId) => {
    const params = await db.parameters.where('taskId').equals(taskId).first()
    const task = await db.tasks.get(taskId)
    if (!params || !task) return

    const existingResult = await db.results.where('taskId').equals(taskId).first()
    const existingAdjustments = await db.adjustments.where('taskId').equals(taskId).toArray()
    const isReview = existingAdjustments.length > 0 && existingResult !== undefined

    let reviewWarningId: string | null = null
    let reviewWarningType: string | null = null
    let reviewReason = ''
    const latestAdj = existingAdjustments[existingAdjustments.length - 1]
    if (isReview && latestAdj) {
      reviewReason = latestAdj.reason
      const taskWarnings = await db.warnings.where('taskId').equals(taskId).toArray()
      const matchingWarning = taskWarnings
        .filter(w => w.status === 'active' || w.status === 'acknowledged')
        .sort((a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime())[0]
      if (matchingWarning) {
        reviewWarningId = matchingWarning.id
        reviewWarningType = matchingWarning.type
      }
    }

    const beforeResult = existingResult || null
    const beforeParams = { coolingRate: params.coolingRate, stirSpeed: params.stirSpeed }

    await get().advanceTaskStatus(taskId)
    task.status = 'population_balance'

    const monitoringData = runPopulationBalanceSimulation(params)

    await db.monitoring.where('taskId').equals(taskId).delete()
    await db.monitoring.bulkAdd(monitoringData)

    const lastPoint = monitoringData[monitoringData.length - 1]
    const purity = lastPoint.crystalFormAlpha

    const sizeDistribution = generateSizeDistribution(
      30 + Math.random() * 30,
      10 + Math.random() * 10
    )

    const evolution = monitoringData.map((p) => ({
      time: p.timestamp,
      alpha: p.crystalFormAlpha,
      beta: p.crystalFormBeta,
      gamma: p.crystalFormGamma,
    }))

    const theoreticalYield = 90 + Math.random() * 8
    const actualYield = theoreticalYield * (0.82 + Math.random() * 0.15)

    const result: SimulationResult = {
      id: generateId(),
      taskId,
      sizeDistribution,
      crystalFormEvolution: evolution,
      yieldPrediction: actualYield,
      crystalFormPurity: purity,
      yieldReport: {
        theoreticalYield,
        actualYield,
        efficiency: (actualYield / theoreticalYield) * 100,
        dominantForm: 'α',
        purityByForm: {
          alpha: lastPoint.crystalFormAlpha,
          beta: lastPoint.crystalFormBeta,
          gamma: lastPoint.crystalFormGamma,
        },
      },
      generatedAt: new Date().toISOString(),
    }

    if (!isReview) {
      await db.results.where('taskId').equals(taskId).delete()
    }
    await db.results.add(result)

    const now = new Date().toISOString()
    await db.tasks.update(taskId, {
      status: 'crystal_prediction',
      updatedAt: now,
      purityDeviation: Math.abs(purity - 90),
    })

    await get().checkAndTriggerWarnings(taskId)

    await get().advanceTaskStatus(taskId)

    if (isReview) {
      const afterParams = { coolingRate: params.coolingRate, stirSpeed: params.stirSpeed }
      const snapshot: ReviewSnapshot = {
        id: generateId(),
        taskId,
        warningId: reviewWarningId,
        warningType: reviewWarningType,
        operatorId: get().currentUser.id,
        operatorName: get().currentUser.name,
        reason: reviewReason || '参数调整后重新模拟',
        beforeParams,
        afterParams,
        beforeResult,
        afterResult: result,
        createdAt: now,
      }
      await db.reviewSnapshots.add(snapshot)
      await get().createReportVersion(taskId, 'review_simulation', result.id)
      const snapshots = await db.reviewSnapshots.where('taskId').equals(taskId).toArray()
      set({ reviewSnapshots: snapshots })
    } else {
      await get().createReportVersion(taskId, 'initial_simulation', result.id)
    }

    const versions = await db.reportVersions.where('taskId').equals(taskId).reverse().sortBy('version')
    set((state) => ({
      currentMonitoring: monitoringData,
      currentResult: result,
      currentTask: state.currentTask ? { ...state.currentTask, status: 'completed', purityDeviation: Math.abs(purity - 90), updatedAt: now } : null,
      tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status: 'completed', purityDeviation: Math.abs(purity - 90), updatedAt: now } : t)),
      reportVersions: versions,
    }))
  },

  submitForApproval: async (taskId) => {
    const task = await db.tasks.get(taskId)
    if (!task || task.status !== 'completed') return

    const researcherApproval: Approval = {
      id: generateId(),
      taskId,
      taskName: task.name,
      approverId: 'u2',
      approverName: '李研',
      level: 'researcher',
      result: 'pending',
      comment: '',
      approvedAt: null,
    }

    await db.approvals.add(researcherApproval)

    const now = new Date().toISOString()
    await db.tasks.update(taskId, { status: 'pending_researcher_approval', updatedAt: now })

    set((state) => ({
      currentApprovals: [...state.currentApprovals, researcherApproval],
      currentTask: state.currentTask ? { ...state.currentTask, status: 'pending_researcher_approval', updatedAt: now } : null,
      tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status: 'pending_researcher_approval', updatedAt: now } : t)),
    }))
  },

  approveTask: async (approvalId, result, comment) => {
    const approval = await db.approvals.get(approvalId)
    if (!approval) return

    const now = new Date().toISOString()
    await db.approvals.update(approvalId, { result, comment, approvedAt: now })

    const task = await db.tasks.get(approval.taskId)
    if (!task) return

    if (result === 'rejected') {
      await db.tasks.update(approval.taskId, { status: 'error_rollback', updatedAt: now })
      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === approval.taskId ? { ...t, status: 'error_rollback', updatedAt: now } : t)),
        currentTask: state.currentTask?.id === approval.taskId ? { ...state.currentTask, status: 'error_rollback', updatedAt: now } : state.currentTask,
      }))
    } else if (approval.level === 'researcher') {
      const managerApproval: Approval = {
        id: generateId(),
        taskId: approval.taskId,
        taskName: task.name,
        approverId: 'u3',
        approverName: '王经理',
        level: 'manager',
        result: 'pending',
        comment: '',
        approvedAt: null,
      }
      await db.approvals.add(managerApproval)
      await db.tasks.update(approval.taskId, { status: 'pending_manager_approval', updatedAt: now })
      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === approval.taskId ? { ...t, status: 'pending_manager_approval', updatedAt: now } : t)),
        currentTask: state.currentTask?.id === approval.taskId ? { ...state.currentTask, status: 'pending_manager_approval', updatedAt: now } : state.currentTask,
        currentApprovals: state.currentApprovals.map((a) => (a.id === approvalId ? { ...a, result, comment, approvedAt: now } : a)).concat(managerApproval),
      }))
    } else if (approval.level === 'manager') {
      await db.tasks.update(approval.taskId, { status: 'approved', updatedAt: now })
      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === approval.taskId ? { ...t, status: 'approved', updatedAt: now } : t)),
        currentTask: state.currentTask?.id === approval.taskId ? { ...state.currentTask, status: 'approved', updatedAt: now } : state.currentTask,
        currentApprovals: state.currentApprovals.map((a) => (a.id === approvalId ? { ...a, result, comment, approvedAt: now } : a)),
      }))

      if (result === 'approved') {
        const user = get().currentUser
        const taskParams = await db.parameters.where('taskId').equals(approval.taskId).first()
        const taskResults = await db.results.where('taskId').equals(approval.taskId).reverse().sortBy('generatedAt')
        const taskResult = taskResults[0]
        const taskWarnings = await db.warnings.where('taskId').equals(approval.taskId).toArray()
        const activeWarnings = taskWarnings.filter(w => w.status === 'active' || w.status === 'acknowledged')

        const riskSummary = activeWarnings.length > 0
          ? activeWarnings.map(w => `${w.type}: ${w.message}`).join('; ')
          : '无活跃预警，工艺参数安全'

        const stirringStrategy = taskParams
          ? taskParams.stirSpeed < 250
            ? `低速搅拌 (${taskParams.stirSpeed}rpm) - 适用于大晶体生长`
            : taskParams.stirSpeed < 400
              ? `中速搅拌 (${taskParams.stirSpeed}rpm) - 平衡生长与悬浮`
              : `高速搅拌 (${taskParams.stirSpeed}rpm) - 适用于细晶控制`
          : '标准搅拌策略'

        const parameterPackage = taskParams ? {
          targetBatchSize: '100L 工业放大',
          coolingProgram: taskParams.temperatureCurve,
          stirringStrategy,
          riskSummary,
          crystallizerVolume: taskParams.crystallizerVolume,
          seedAmount: taskParams.seedAmount,
          supersaturation: taskParams.supersaturation,
        } : undefined

        const reportVersion = await get().createReportVersion(approval.taskId, 'approval_release', taskResult?.id ?? '')

        const pushRecord: ScaleUpPushRecord = {
          id: generateId(),
          taskId: approval.taskId,
          taskName: task.name,
          pushedAt: now,
          pushedBy: user.name,
          status: 'pushed',
          batchSize: parameterPackage?.targetBatchSize ?? '标准批次',
          targetLine: '生产一线',
          note: comment || '经理审批通过，自动推送至放大生产',
          resultVersionId: reportVersion?.id,
          parameterPackage,
        }
        await db.scaleUpRecords.add(pushRecord)
        await get().loadScaleUpRecords()
      }
    }

    await get().loadPendingApprovals()
  },

  loadWarnings: async () => {
    const warnings = await db.warnings.orderBy('triggeredAt').reverse().toArray()
    set({ warnings })
  },

  acknowledgeWarning: async (warningId) => {
    await db.warnings.update(warningId, { status: 'acknowledged' })
    set((state) => ({
      warnings: state.warnings.map((w) => (w.id === warningId ? { ...w, status: 'acknowledged' } : w)),
    }))
  },

  resolveWarning: async (warningId) => {
    const user = get().currentUser
    const now = new Date().toISOString()
    await db.warnings.update(warningId, { status: 'resolved', resolvedAt: now, resolverId: user.id })
    set((state) => ({
      warnings: state.warnings.map((w) => (w.id === warningId ? { ...w, status: 'resolved', resolvedAt: now, resolverId: user.id } : w)),
    }))
  },

  loadRecommendations: async () => {
    const recommendations = await db.recommendations.orderBy('score').reverse().toArray()
    set({ recommendations })
  },

  loadFormulas: async () => {
    const formulas = await db.formulas.toArray()
    set({ formulas })
  },

  loadPendingApprovals: async () => {
    const allApprovals = await db.approvals.toArray()
    const user = get().currentUser

    let pending: Approval[] = []
    if (user.role === 'researcher') {
      pending = allApprovals.filter((a) => a.level === 'researcher' && a.result === 'pending')
    } else if (user.role === 'manager') {
      pending = allApprovals.filter((a) => a.level === 'manager' && a.result === 'pending')
    } else if (user.role === 'admin' || user.role === 'scientist') {
      pending = allApprovals.filter((a) => a.result === 'pending')
    }

    set({ pendingApprovals: pending })
  },

  loadScaleUpRecords: async () => {
    const records = await db.scaleUpRecords.orderBy('pushedAt').reverse().toArray()
    set({ scaleUpRecords: records })
  },

  pushToScaleUp: async (taskId, batchSize, targetLine, note, resultVersionId) => {
    const task = await db.tasks.get(taskId)
    if (!task) return

    const user = get().currentUser
    const now = new Date().toISOString()
    const taskParams = await db.parameters.where('taskId').equals(taskId).first()
    const taskWarnings = await db.warnings.where('taskId').equals(taskId).toArray()
    const activeWarnings = taskWarnings.filter(w => w.status === 'active' || w.status === 'acknowledged')

    const riskSummary = activeWarnings.length > 0
      ? activeWarnings.map(w => `${w.type}: ${w.message}`).join('; ')
      : '无活跃预警，工艺参数安全'

    const stirringStrategy = taskParams
      ? taskParams.stirSpeed < 250
        ? `低速搅拌 (${taskParams.stirSpeed}rpm) - 适用于大晶体生长`
        : taskParams.stirSpeed < 400
          ? `中速搅拌 (${taskParams.stirSpeed}rpm) - 平衡生长与悬浮`
          : `高速搅拌 (${taskParams.stirSpeed}rpm) - 适用于细晶控制`
      : '标准搅拌策略'

    const parameterPackage = taskParams ? {
      targetBatchSize: batchSize,
      coolingProgram: taskParams.temperatureCurve,
      stirringStrategy,
      riskSummary,
      crystallizerVolume: taskParams.crystallizerVolume,
      seedAmount: taskParams.seedAmount,
      supersaturation: taskParams.supersaturation,
    } : undefined

    const pushRecord: ScaleUpPushRecord = {
      id: generateId(),
      taskId,
      taskName: task.name,
      pushedAt: now,
      pushedBy: user.name,
      status: 'pushed',
      batchSize,
      targetLine,
      note,
      resultVersionId,
      parameterPackage,
    }

    await db.scaleUpRecords.add(pushRecord)
    await get().loadScaleUpRecords()
  },

  loadDailyStats: async () => {
    const tasks = await db.tasks.toArray()
    const warnings = await db.warnings.toArray()
    const stats: DailyStats[] = []

    for (let i = 6; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = date.toISOString().split('T')[0]

      const dayStart = new Date(dateStr + 'T00:00:00Z').getTime()
      const dayEnd = new Date(dateStr + 'T23:59:59Z').getTime()

      const dayTasks = tasks.filter((t) => {
        const created = new Date(t.createdAt).getTime()
        return created >= dayStart && created <= dayEnd
      })

      const completedCount = dayTasks.filter((t) => ['completed', 'approved'].includes(t.status)).length
      const totalCount = dayTasks.length
      const avgPurity = dayTasks.length > 0
        ? dayTasks.reduce((sum, t) => sum + (100 - Math.abs(t.purityDeviation)), 0) / dayTasks.length
        : 92
      const dayWarnings = warnings.filter((w) => {
        const triggered = new Date(w.triggeredAt).getTime()
        return triggered >= dayStart && triggered <= dayEnd
      })

      stats.push({
        date: dateStr,
        completionRate: totalCount > 0 ? (completedCount / totalCount) * 100 : 75 + Math.random() * 20,
        avgPurity,
        convergenceCount: completedCount + Math.floor(Math.random() * 3),
        taskCount: totalCount,
        warningCount: dayWarnings.length,
      })
    }

    set({ dailyStats: stats })
  },

  checkAndTriggerWarnings: async (taskId) => {
    const task = await db.tasks.get(taskId)
    const result = await db.results.where('taskId').equals(taskId).first()
    const monitoring = await db.monitoring.where('taskId').equals(taskId).toArray()
    if (!task || !result) return

    const lastMonitoring = monitoring[monitoring.length - 1]

    if (lastMonitoring && checkMetastableZone(lastMonitoring.supersaturation)) {
      const warning: Warning = {
        id: generateId(),
        taskId,
        taskName: task.name,
        type: 'metastable_zone',
        severity: 'critical',
        message: `过饱和度 ${lastMonitoring.supersaturation.toFixed(2)} 超过介稳区上限 1.80`,
        threshold: 1.8,
        actualValue: lastMonitoring.supersaturation,
        status: 'active',
        triggeredAt: new Date().toISOString(),
        resolvedAt: null,
        resolverId: null,
      }
      await db.warnings.add(warning)
      set((state) => ({ warnings: [warning, ...state.warnings] }))
    }

    if (checkPurityThreshold(result.crystalFormPurity)) {
      const warning: Warning = {
        id: generateId(),
        taskId,
        taskName: task.name,
        type: 'purity_low',
        severity: 'warning',
        message: `晶型纯度 ${result.crystalFormPurity.toFixed(1)}% 低于指标阈值 85%`,
        threshold: 85,
        actualValue: result.crystalFormPurity,
        status: 'active',
        triggeredAt: new Date().toISOString(),
        resolvedAt: null,
        resolverId: null,
      }
      await db.warnings.add(warning)
      set((state) => ({ warnings: [warning, ...state.warnings] }))
    }

    if (Math.abs(task.purityDeviation) > 5) {
      const formula = await db.formulas.get(task.formulaId)
      if (formula) {
        const newCount = formula.consecutiveDeviationCount + 1
        await db.formulas.update(task.formulaId, { consecutiveDeviationCount: newCount })

        if (newCount >= 3 && !formula.isPaused) {
          await db.formulas.update(task.formulaId, { isPaused: true, pausedAt: new Date().toISOString() })
          set((state) => ({
            formulas: state.formulas.map((f) => (f.id === task.formulaId ? { ...f, isPaused: true, consecutiveDeviationCount: newCount } : f)),
          }))

          const deviationWarning: Warning = {
            id: generateId(),
            taskId,
            taskName: task.name,
            type: 'consecutive_deviation',
            severity: 'critical',
            message: `配方 ${formula.name} 连续 ${newCount} 次晶型纯度偏差超过5%，已自动暂停新任务`,
            threshold: 5,
            actualValue: Math.abs(task.purityDeviation),
            status: 'active',
            triggeredAt: new Date().toISOString(),
            resolvedAt: null,
            resolverId: null,
          }
          await db.warnings.add(deviationWarning)
          set((state) => ({ warnings: [deviationWarning, ...state.warnings] }))
        } else {
          set((state) => ({
            formulas: state.formulas.map((f) => (f.id === task.formulaId ? { ...f, consecutiveDeviationCount: newCount } : f)),
          }))
        }
      }
    }
  },

  loadReviewSnapshots: async (taskId) => {
    const snapshots = await db.reviewSnapshots.where('taskId').equals(taskId).toArray()
    set({ reviewSnapshots: snapshots })
  },

  createReviewSnapshot: async (taskId, warningId, warningType, reason, beforeParams, afterParams, beforeResult) => {
    const user = get().currentUser
    const now = new Date().toISOString()
    const afterResult = await db.results.where('taskId').equals(taskId).first()

    const snapshot: ReviewSnapshot = {
      id: generateId(),
      taskId,
      warningId,
      warningType,
      operatorId: user.id,
      operatorName: user.name,
      reason,
      beforeParams,
      afterParams,
      beforeResult,
      afterResult: afterResult || null,
      createdAt: now,
    }

    await db.reviewSnapshots.add(snapshot)
    const snapshots = await db.reviewSnapshots.where('taskId').equals(taskId).toArray()
    set({ reviewSnapshots: snapshots })
  },

  loadReportVersions: async (taskId) => {
    const versions = await db.reportVersions.where('taskId').equals(taskId).reverse().sortBy('version')
    set({ reportVersions: versions })
  },

  createReportVersion: async (taskId, trigger, resultId) => {
    const existingVersions = await db.reportVersions.where('taskId').equals(taskId).toArray()
    const maxVersion = existingVersions.length > 0 ? Math.max(...existingVersions.map(v => v.version)) : 0

    const triggerLabels: Record<string, string> = {
      initial_simulation: '初始模拟',
      review_simulation: '复核模拟',
      approval_release: '审批放行',
    }

    const user = get().currentUser
    const now = new Date().toISOString()

    const version: ReportVersion = {
      id: generateId(),
      taskId,
      version: maxVersion + 1,
      trigger,
      resultId,
      generatedAt: now,
      generatedBy: user.name,
      fileName: `V${maxVersion + 1}_${triggerLabels[trigger] || trigger}`,
    }

    await db.reportVersions.add(version)
    const versions = await db.reportVersions.where('taskId').equals(taskId).reverse().sortBy('version')
    set({ reportVersions: versions })
    return version
  },

  loadResultById: async (resultId) => {
    const result = await db.results.get(resultId)
    set({ selectedVersionResult: result || null })
    return result
  },

  clearSelectedVersionResult: () => {
    set({ selectedVersionResult: null })
  },
}))
