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
  pushToScaleUp: (taskId: string, batchSize: string, targetLine: string, note: string) => Promise<void>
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
    const result = await db.results.where('taskId').equals(taskId).first()
    const warnings = await db.warnings.where('taskId').equals(taskId).toArray()
    const adjustments = await db.adjustments.where('taskId').equals(taskId).toArray()
    const approvals = await db.approvals.where('taskId').equals(taskId).toArray()
    set({
      currentTask: task,
      currentParams: params || null,
      currentMonitoring: monitoring,
      currentResult: result || null,
      currentWarnings: warnings,
      currentAdjustments: adjustments,
      currentApprovals: approvals,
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

    await db.results.where('taskId').equals(taskId).delete()
    await db.results.add(result)

    const now = new Date().toISOString()
    await db.tasks.update(taskId, {
      status: 'crystal_prediction',
      updatedAt: now,
      purityDeviation: Math.abs(purity - 90),
    })

    await get().checkAndTriggerWarnings(taskId)

    await get().advanceTaskStatus(taskId)

    set((state) => ({
      currentMonitoring: monitoringData,
      currentResult: result,
      currentTask: state.currentTask ? { ...state.currentTask, status: 'completed', purityDeviation: Math.abs(purity - 90), updatedAt: now } : null,
      tasks: state.tasks.map((t) => (t.id === taskId ? { ...t, status: 'completed', purityDeviation: Math.abs(purity - 90), updatedAt: now } : t)),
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
        const pushRecord: ScaleUpPushRecord = {
          id: generateId(),
          taskId: approval.taskId,
          taskName: task.name,
          pushedAt: now,
          pushedBy: user.name,
          status: 'pushed',
          batchSize: '标准批次',
          targetLine: '生产一线',
          note: comment || '经理审批通过，自动推送至放大生产',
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

  pushToScaleUp: async (taskId, batchSize, targetLine, note) => {
    const task = await db.tasks.get(taskId)
    if (!task) return

    const user = get().currentUser
    const now = new Date().toISOString()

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
}))
