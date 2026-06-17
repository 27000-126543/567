export type UserRole = 'engineer' | 'researcher' | 'manager' | 'scientist' | 'admin'

export interface User {
  id: string
  name: string
  role: UserRole
  email: string
  createdAt: string
}

export type TaskStatus =
  | 'pending_validation'
  | 'parameter_parsing'
  | 'population_balance'
  | 'crystal_prediction'
  | 'completed'
  | 'error_rollback'
  | 'pending_researcher_approval'
  | 'pending_manager_approval'
  | 'approved'

export interface SimulationTask {
  id: string
  name: string
  formulaId: string
  formulaName: string
  status: TaskStatus
  creatorId: string
  creatorName: string
  createdAt: string
  updatedAt: string
  purityDeviation: number
  consecutiveDeviationCount: number
  isPaused: boolean
}

export interface ParameterSet {
  id: string
  taskId: string
  crystallizerVolume: number
  coolingRate: number
  stirSpeed: number
  seedAmount: number
  solutionComposition: Record<string, number>
  temperatureCurve: Array<{ time: number; temp: number }>
  supersaturation: number
  validationPassed: boolean
  validationErrors: Array<{ field: string; message: string; suggestedRange: [number, number] }>
}

export interface MonitoringDataPoint {
  id: string
  taskId: string
  timestamp: number
  supersaturation: number
  temperature: number
  crystalFormAlpha: number
  crystalFormBeta: number
  crystalFormGamma: number
}

export interface SimulationResult {
  id: string
  taskId: string
  sizeDistribution: Array<{ range: string; frequency: number }>
  crystalFormEvolution: Array<{ time: number; alpha: number; beta: number; gamma: number }>
  yieldPrediction: number
  crystalFormPurity: number
  yieldReport: {
    theoreticalYield: number
    actualYield: number
    efficiency: number
    dominantForm: string
    purityByForm: Record<string, number>
  }
  generatedAt: string
}

export type WarningType = 'metastable_zone' | 'purity_low' | 'consecutive_deviation'
export type WarningSeverity = 'critical' | 'warning' | 'info'
export type WarningStatus = 'active' | 'acknowledged' | 'resolved'

export interface Warning {
  id: string
  taskId: string
  taskName: string
  type: WarningType
  severity: WarningSeverity
  message: string
  threshold: number
  actualValue: number
  status: WarningStatus
  triggeredAt: string
  resolvedAt: string | null
  resolverId: string | null
}

export interface AdjustmentLog {
  id: string
  taskId: string
  operatorId: string
  operatorName: string
  parameter: string
  oldValue: number
  newValue: number
  reason: string
  adjustedAt: string
}

export type ApprovalLevel = 'researcher' | 'manager'
export type ApprovalResult = 'approved' | 'rejected' | 'pending'

export interface Approval {
  id: string
  taskId: string
  taskName: string
  approverId: string
  approverName: string
  level: ApprovalLevel
  result: ApprovalResult
  comment: string
  approvedAt: string | null
}

export interface Formula {
  id: string
  name: string
  composition: Record<string, number>
  consecutiveDeviationCount: number
  isPaused: boolean
  pausedAt: string | null
}

export interface Recommendation {
  id: string
  formulaId: string
  formulaName: string
  seedAmount: number
  temperatureProgram: Array<{ time: number; temp: number }>
  score: number
  historicalPurity: number
  similarity: number
  generatedAt: string
}

export interface ScaleUpPushRecord {
  id: string
  taskId: string
  taskName: string
  pushedAt: string
  pushedBy: string
  status: 'pushed' | 'accepted' | 'failed'
  batchSize: string
  targetLine: string
  note: string
  resultVersionId?: string
  parameterPackage?: ScaleUpParameterPackage
}

export interface ScaleUpParameterPackage {
  targetBatchSize: string
  coolingProgram: Array<{ time: number; temp: number }>
  stirringStrategy: string
  riskSummary: string
  crystallizerVolume: number
  seedAmount: number
  supersaturation: number
}

export interface ReviewSnapshot {
  id: string
  taskId: string
  warningId: string | null
  warningType: string | null
  operatorId: string
  operatorName: string
  reason: string
  beforeParams: { coolingRate: number; stirSpeed: number }
  afterParams: { coolingRate: number; stirSpeed: number }
  beforeResult: SimulationResult | null
  afterResult: SimulationResult | null
  createdAt: string
}

export type ReportVersionTrigger = 'initial_simulation' | 'review_simulation' | 'approval_release'

export interface ReportVersion {
  id: string
  taskId: string
  version: number
  trigger: ReportVersionTrigger
  resultId: string
  generatedAt: string
  generatedBy: string
  fileName: string
}

export interface DailyStats {
  date: string
  completionRate: number
  avgPurity: number
  convergenceCount: number
  taskCount: number
  warningCount: number
}

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending_validation: '待校验',
  parameter_parsing: '参数解析',
  population_balance: '群平衡计算',
  crystal_prediction: '晶型预测',
  completed: '完成',
  error_rollback: '异常回退',
  pending_researcher_approval: '待研究员审批',
  pending_manager_approval: '待工艺经理审批',
  approved: '审批通过',
}

export const TASK_STATUS_COLORS: Record<TaskStatus, string> = {
  pending_validation: 'bg-slate-400',
  parameter_parsing: 'bg-blue-400',
  population_balance: 'bg-indigo-400',
  crystal_prediction: 'bg-purple-400',
  completed: 'bg-emerald-400',
  error_rollback: 'bg-red-400',
  pending_researcher_approval: 'bg-amber-400',
  pending_manager_approval: 'bg-orange-400',
  approved: 'bg-green-500',
}

export const ROLE_LABELS: Record<UserRole, string> = {
  engineer: '结晶工程师',
  researcher: '结晶研究员',
  manager: '工艺经理',
  scientist: '首席科学家',
  admin: '系统管理员',
}

export const WARNING_TYPE_LABELS: Record<WarningType, string> = {
  metastable_zone: '介稳区超限',
  purity_low: '晶型纯度低',
  consecutive_deviation: '连续偏差',
}

export const WARNING_SEVERITY_COLORS: Record<WarningSeverity, string> = {
  critical: 'bg-red-500',
  warning: 'bg-amber-500',
  info: 'bg-blue-400',
}
