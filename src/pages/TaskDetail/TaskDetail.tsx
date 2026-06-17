import { useEffect, useRef, useState } from 'react'
import { useParams, Link, useSearchParams } from 'react-router-dom'
import { useCrystalStore } from '@/stores'
import EChartsWrapper from '@/components/common/EChartsWrapper'
import * as echarts from 'echarts'
import { TASK_STATUS_LABELS, TASK_STATUS_COLORS, WARNING_TYPE_LABELS } from '@/types'
import type { TaskStatus, ScaleUpPushRecord } from '@/types'
import { Clock, Settings, AlertTriangle, FileCheck, Play, ChevronRight, CheckCircle, XCircle, RotateCcw, FileText, UploadCloud } from 'lucide-react'

const STATUS_FLOW: TaskStatus[] = [
  'pending_validation',
  'parameter_parsing',
  'population_balance',
  'crystal_prediction',
  'completed',
]

const WARNING_REASON_MAP: Record<string, string> = {
  metastable_zone: '介稳区超限，调整降温速率',
  purity_low: '纯度低，调整搅拌转速',
  consecutive_deviation: '连续偏差，优化参数组合',
}

const QUICK_REASONS = [
  '介稳区超限调整',
  '纯度低优化',
  '晶型比例调整',
  '收率提升',
]

function getStatusIndex(status: TaskStatus): number {
  const idx = STATUS_FLOW.indexOf(status)
  if (idx !== -1) return idx
  if (status === 'error_rollback') return -1
  if (status === 'pending_researcher_approval' || status === 'pending_manager_approval' || status === 'approved') {
    return STATUS_FLOW.length - 1
  }
  return -1
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function paramLabel(key: string): string {
  const map: Record<string, string> = { coolingRate: '降温速率', stirSpeed: '搅拌转速', seedAmount: '晶种量', supersaturation: '过饱和度' }
  return map[key] || key
}

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const {
    currentTask, currentParams, currentMonitoring, currentResult, currentWarnings,
    currentAdjustments, currentApprovals, loadTask, adjustParameters, runSimulation,
    submitForApproval, approveTask, currentUser, scaleUpRecords, loadScaleUpRecords,
  } = useCrystalStore()

  const [coolingRate, setCoolingRate] = useState(currentParams?.coolingRate ?? 0)
  const [stirSpeed, setStirSpeed] = useState(currentParams?.stirSpeed ?? 0)
  const [adjustReason, setAdjustReason] = useState('')
  const [approvalComment, setApprovalComment] = useState('')
  const [isSimulating, setIsSimulating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isHighlighted, setIsHighlighted] = useState(false)
  const adjustSectionRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (id) {
      loadTask(id)
      loadScaleUpRecords()
    }
  }, [id])

  useEffect(() => {
    if (currentParams) {
      setCoolingRate(currentParams.coolingRate)
      setStirSpeed(currentParams.stirSpeed)
    }
  }, [currentParams])

  useEffect(() => {
    const focus = searchParams.get('focus')
    if (focus === 'adjust' && adjustSectionRef.current) {
      setTimeout(() => {
        adjustSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        setIsHighlighted(true)
        setTimeout(() => setIsHighlighted(false), 3000)
      }, 300)

      const latestWarning = currentWarnings
        .filter((w) => w.status === 'active' || w.status === 'acknowledged')
        .sort((a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime())[0]
      if (latestWarning) {
        const presetReason = WARNING_REASON_MAP[latestWarning.type]
        if (presetReason) {
          setAdjustReason(presetReason)
        }
      }
    }
  }, [searchParams, currentWarnings])

  if (!currentTask) {
    return (
      <div className="flex items-center justify-center h-full" style={{ color: 'var(--text-secondary)' }}>
        <RotateCcw className="w-5 h-5 mr-2 animate-spin" />
        加载中...
      </div>
    )
  }

  const statusIdx = getStatusIndex(currentTask.status)
  const isApprovalState = ['pending_researcher_approval', 'pending_manager_approval', 'approved'].includes(currentTask.status)

  const handleResimulate = async () => {
    if (!id) return
    if (coolingRate !== currentParams!.coolingRate) {
      await adjustParameters(id, 'coolingRate', coolingRate, adjustReason || '参数调整')
    }
    if (stirSpeed !== currentParams!.stirSpeed) {
      await adjustParameters(id, 'stirSpeed', stirSpeed, adjustReason || '参数调整')
    }
    setIsSimulating(true)
    await runSimulation(id)
    setIsSimulating(false)
    setAdjustReason('')
  }

  const handleRunSimulation = async () => {
    if (!id) return
    setIsSimulating(true)
    await runSimulation(id)
    setIsSimulating(false)
  }

  const handleSubmitApproval = async () => {
    if (!id) return
    setIsSubmitting(true)
    await submitForApproval(id)
    setIsSubmitting(false)
  }

  const handleApprove = async (approvalId: string, result: 'approved' | 'rejected') => {
    await approveTask(approvalId, result, approvalComment)
    setApprovalComment('')
  }

  const monitoringChartOption: echarts.EChartsOption = currentMonitoring.length > 0 ? {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: { data: ['过饱和度', '温度'], textStyle: { color: 'var(--text-secondary)' } },
    grid: { left: 60, right: 60, top: 40, bottom: 30 },
    xAxis: {
      type: 'category',
      data: currentMonitoring.map((p) => p.timestamp),
      axisLabel: { color: 'var(--text-secondary)', fontSize: 11 },
      axisLine: { lineStyle: { color: 'var(--border-color)' } },
    },
    yAxis: [
      {
        type: 'value',
        name: '过饱和度',
        nameTextStyle: { color: 'var(--text-secondary)' },
        axisLabel: { color: 'var(--text-secondary)', fontSize: 11 },
        splitLine: { lineStyle: { color: 'var(--border-color)', type: 'dashed' } },
      },
      {
        type: 'value',
        name: '温度 (°C)',
        nameTextStyle: { color: 'var(--text-secondary)' },
        axisLabel: { color: 'var(--text-secondary)', fontSize: 11 },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: '过饱和度',
        type: 'line',
        data: currentMonitoring.map((p) => p.supersaturation),
        smooth: true,
        lineStyle: { color: '#3B82F6', width: 2 },
        itemStyle: { color: '#3B82F6' },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(59,130,246,0.3)' },
          { offset: 1, color: 'rgba(59,130,246,0.02)' },
        ]) },
      },
      {
        name: '温度',
        type: 'line',
        yAxisIndex: 1,
        data: currentMonitoring.map((p) => p.temperature),
        smooth: true,
        lineStyle: { color: '#F59E0B', width: 2 },
        itemStyle: { color: '#F59E0B' },
      },
    ],
  } : { backgroundColor: 'transparent' }

  const lastMonitor = currentMonitoring.length > 0 ? currentMonitoring[currentMonitoring.length - 1] : null
  const donutOption: echarts.EChartsOption = lastMonitor ? {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie',
      radius: ['50%', '75%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: false,
      label: {
        show: true,
        position: 'outside',
        color: 'var(--text-secondary)',
        fontSize: 11,
        formatter: '{b}: {d}%',
      },
      labelLine: { lineStyle: { color: 'var(--border-color)' } },
      data: [
        { value: Number((lastMonitor.crystalFormAlpha * 100).toFixed(1)), name: 'α', itemStyle: { color: '#3B82F6' } },
        { value: Number((lastMonitor.crystalFormBeta * 100).toFixed(1)), name: 'β', itemStyle: { color: '#8B5CF6' } },
        { value: Number((lastMonitor.crystalFormGamma * 100).toFixed(1)), name: 'γ', itemStyle: { color: '#10B981' } },
      ],
    }],
  } : { backgroundColor: 'transparent' }

  const canApprove = (level: 'researcher' | 'manager') => {
    if (currentUser.role === 'admin' || currentUser.role === 'scientist') return true
    if (level === 'researcher' && currentUser.role === 'researcher') return true
    if (level === 'manager' && currentUser.role === 'manager') return true
    return false
  }

  const researcherApproval = currentApprovals.find((a) => a.level === 'researcher')
  const managerApproval = currentApprovals.find((a) => a.level === 'manager')
  const taskScaleUpRecords = scaleUpRecords.filter((r) => r.taskId === id)
  const hasScaleUpRecord = taskScaleUpRecords.length > 0

  const getPushStatusLabel = (status: string) => {
    const map: Record<string, string> = { pushed: '已推送', accepted: '已接收', failed: '推送失败' }
    return map[status] || status
  }

  const getPushStatusColor = (status: string) => {
    const map: Record<string, string> = { pushed: 'var(--accent-green)', accepted: 'var(--accent-blue)', failed: 'var(--accent-red)' }
    return map[status] || 'var(--text-secondary)'
  }

  const getWarningForAdjustment = (adjustment: typeof currentAdjustments[0]) => {
    return currentWarnings.find((w) => w.triggeredAt < adjustment.adjustedAt)
  }

  return (
    <div className="animate-fade-in p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{currentTask.name}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            {currentTask.formulaName} · {currentTask.creatorName} · <Clock className="inline w-3.5 h-3.5 mr-1" />{formatTime(currentTask.createdAt)}
          </p>
        </div>
        <div className="flex gap-3">
          {currentTask.status === 'parameter_parsing' && (
            <button
              onClick={handleRunSimulation}
              disabled={isSimulating}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
              style={{ background: 'var(--accent-blue)' }}
            >
              <Play className="w-4 h-4" />
              {isSimulating ? '模拟中...' : '运行模拟'}
            </button>
          )}
          {currentTask.status === 'completed' && (
            <button
              onClick={handleSubmitApproval}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
              style={{ background: 'var(--accent-green)' }}
            >
              <FileCheck className="w-4 h-4" />
              {isSubmitting ? '提交中...' : '提交审批'}
            </button>
          )}
          {currentResult && (
            <Link
              to={`/tasks/${id}/results`}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors border"
              style={{ borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
            >
              查看结果 <ChevronRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>

      {currentWarnings.length > 0 && (
        <div className="rounded-xl p-4 border" style={{ background: 'var(--bg-card)', borderColor: 'var(--accent-amber)' }}>
          <div className="flex items-center gap-2 mb-2" style={{ color: 'var(--accent-amber)' }}>
            <AlertTriangle className="w-4 h-4" />
            <span className="text-sm font-medium">活跃告警</span>
          </div>
          <div className="space-y-1">
            {currentWarnings.filter((w) => w.status === 'active').map((w) => (
              <p key={w.id} className="text-xs" style={{ color: 'var(--text-secondary)' }}>{w.message}</p>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-[256px_1fr] gap-6">
        <div className="space-y-6">
          <div className="rounded-xl p-4 border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
            <h3 className="text-sm font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>状态时间线</h3>
            <div className="relative pl-6">
              {STATUS_FLOW.map((status, i) => {
                const isCompleted = i < statusIdx
                const isCurrent = i === statusIdx
                const isFuture = i > statusIdx
                return (
                  <div key={status} className="relative pb-6 last:pb-0">
                    {i < STATUS_FLOW.length - 1 && (
                      <div
                        className="absolute left-[-18px] top-[14px] w-0.5"
                        style={{
                          height: 'calc(100% - 14px)',
                          background: isCompleted ? 'var(--accent-blue)' : 'var(--border-color)',
                        }}
                      />
                    )}
                    <div
                      className="absolute left-[-22px] top-0 w-4 h-4 rounded-full border-2 flex items-center justify-center"
                      style={{
                        borderColor: isCompleted || isCurrent ? 'var(--accent-blue)' : 'var(--border-color)',
                        background: isCompleted ? 'var(--accent-blue)' : isCurrent ? 'var(--bg-card)' : 'transparent',
                      }}
                    >
                      {isCurrent && (
                        <div className="w-2 h-2 rounded-full animate-pulse-glow" style={{ background: 'var(--accent-blue)' }} />
                      )}
                    </div>
                    <div>
                      <span
                        className="text-sm font-medium"
                        style={{ color: isFuture ? 'var(--text-muted)' : 'var(--text-primary)' }}
                      >
                        {TASK_STATUS_LABELS[status]}
                      </span>
                    </div>
                  </div>
                )
              })}
              {currentTask.status === 'error_rollback' && (
                <div className="relative pb-0">
                  <div
                    className="absolute left-[-22px] top-0 w-4 h-4 rounded-full border-2 flex items-center justify-center"
                    style={{ borderColor: 'var(--accent-red)', background: 'var(--accent-red)' }}
                  />
                  <span className="text-sm font-medium" style={{ color: 'var(--accent-red)' }}>
                    {TASK_STATUS_LABELS.error_rollback}
                  </span>
                </div>
              )}
              {isApprovalState && (
                <div className="relative pt-4">
                  <div
                    className="absolute left-[-18px] top-4 w-0.5 h-4"
                    style={{ background: 'var(--accent-blue)' }}
                  />
                  <div
                    className="absolute left-[-22px] top-4 w-4 h-4 rounded-full border-2 flex items-center justify-center"
                    style={{
                      borderColor: 'var(--accent-green)',
                      background: currentTask.status === 'approved' ? 'var(--accent-green)' : 'transparent',
                    }}
                  >
                    {currentTask.status === 'approved' && <CheckCircle className="w-3 h-3 text-white" />}
                  </div>
                  <span className="text-sm font-medium" style={{ color: 'var(--accent-green)' }}>
                    {TASK_STATUS_LABELS[currentTask.status]}
                  </span>
                </div>
              )}
              {hasScaleUpRecord && (
                <div className="relative pt-4">
                  <div
                    className="absolute left-[-18px] top-4 w-0.5 h-4"
                    style={{ background: 'var(--accent-green)' }}
                  />
                  <div
                    className="absolute left-[-22px] top-4 w-4 h-4 rounded-full border-2 flex items-center justify-center"
                    style={{
                      borderColor: 'var(--accent-blue)',
                      background: 'var(--accent-blue)',
                    }}
                  >
                    <UploadCloud className="w-2.5 h-2.5 text-white" />
                  </div>
                  <span className="text-sm font-medium" style={{ color: 'var(--accent-blue)' }}>
                    已推送至放大系统
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-[1fr_220px] gap-4">
            <div className="rounded-xl p-4 border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>过程监控</h3>
              <EChartsWrapper option={monitoringChartOption} height="260px" />
            </div>
            <div className="rounded-xl p-4 border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
              <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>晶型分布</h3>
              <EChartsWrapper option={donutOption} height="220px" />
            </div>
          </div>

          <div
            ref={adjustSectionRef}
            className="rounded-xl p-4 border transition-all duration-500"
            style={{
              background: 'var(--bg-card)',
              borderColor: isHighlighted ? 'var(--accent-blue)' : 'var(--border-color)',
              boxShadow: isHighlighted ? '0 0 20px rgba(59, 130, 246, 0.3)' : 'none',
            }}
          >
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Settings className="w-4 h-4" />
              参数调整
            </h3>
            {currentParams && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>降温速率 (°C/h)</label>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0.1} max={5} step={0.1}
                        value={coolingRate}
                        onChange={(e) => setCoolingRate(Number(e.target.value))}
                        className="flex-1 accent-blue-500"
                      />
                      <input
                        type="number"
                        min={0.1} max={5} step={0.1}
                        value={coolingRate}
                        onChange={(e) => setCoolingRate(Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded text-sm text-right border"
                        style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>搅拌转速 (rpm)</label>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={50} max={500} step={10}
                        value={stirSpeed}
                        onChange={(e) => setStirSpeed(Number(e.target.value))}
                        className="flex-1 accent-blue-500"
                      />
                      <input
                        type="number"
                        min={50} max={500} step={10}
                        value={stirSpeed}
                        onChange={(e) => setStirSpeed(Number(e.target.value))}
                        className="w-20 px-2 py-1 rounded text-sm text-right border"
                        style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                      />
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-end gap-3">
                    <div className="flex-1">
                      <label className="text-xs mb-1 block" style={{ color: 'var(--text-secondary)' }}>调整原因</label>
                      <input
                        type="text"
                        value={adjustReason}
                        onChange={(e) => setAdjustReason(e.target.value)}
                        placeholder="输入调整原因..."
                        className="w-full px-3 py-1.5 rounded text-sm border"
                        style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                      />
                    </div>
                    <button
                      onClick={handleResimulate}
                      disabled={isSimulating || (!adjustReason && (coolingRate !== currentParams.coolingRate || stirSpeed !== currentParams.stirSpeed))}
                      className="px-4 py-1.5 rounded-lg text-sm font-medium text-white transition-colors disabled:opacity-50"
                      style={{ background: 'var(--accent-blue)' }}
                    >
                      <RotateCcw className="w-4 h-4 inline mr-1" />
                      重新模拟
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_REASONS.map((reason) => (
                      <button
                        key={reason}
                        onClick={() => setAdjustReason(reason)}
                        className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors"
                        style={{
                          background: 'var(--bg-secondary)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border-color)',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'rgba(59, 130, 246, 0.1)'
                          e.currentTarget.style.color = 'var(--accent-blue)'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'var(--bg-secondary)'
                          e.currentTarget.style.color = 'var(--text-secondary)'
                        }}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {currentAdjustments.length > 0 && (
              <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <h4 className="text-xs font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>调整记录</h4>
                <div className="relative pl-5 space-y-0">
                  {currentAdjustments.map((adj, i) => (
                    <div key={adj.id} className="relative pb-4 last:pb-0">
                      {i < currentAdjustments.length - 1 && (
                        <div
                          className="absolute left-[-14px] top-[12px] w-0.5"
                          style={{ height: 'calc(100% - 4px)', background: 'var(--border-color)' }}
                        />
                      )}
                      <div
                        className="absolute left-[-18px] top-[4px] w-2.5 h-2.5 rounded-full"
                        style={{ background: 'var(--accent-blue)' }}
                      />
                      <div>
                        <p className="text-xs" style={{ color: 'var(--text-primary)' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>{adj.operatorName}</span>
                          {' · '}
                          {paramLabel(adj.parameter)}
                          {' '}
                          <span style={{ color: 'var(--accent-red)' }}>{adj.oldValue}</span>
                          {' → '}
                          <span style={{ color: 'var(--accent-green)' }}>{adj.newValue}</span>
                        </p>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          {adj.reason} · {formatTime(adj.adjustedAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentAdjustments.length > 0 && (
              <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border-color)' }}>
                <h4 className="text-xs font-medium mb-3 flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                  <FileText className="w-3.5 h-3.5" />
                  复核日志
                </h4>
                <div className="space-y-3">
                  {currentAdjustments.slice().reverse().map((adj) => {
                    const relatedWarning = getWarningForAdjustment(adj)
                    return (
                      <div
                        key={adj.id}
                        className="p-3 rounded-lg border"
                        style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)' }}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <Settings className="w-3.5 h-3.5" style={{ color: 'var(--accent-blue)' }} />
                            <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>
                              {paramLabel(adj.parameter)} 调整
                            </span>
                          </div>
                          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {formatTime(adj.adjustedAt)}
                          </span>
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center gap-2">
                            <span style={{ color: 'var(--text-secondary)' }}>操作人:</span>
                            <span style={{ color: 'var(--text-primary)' }}>{adj.operatorName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span style={{ color: 'var(--text-secondary)' }}>参数变化:</span>
                            <span style={{ color: 'var(--accent-red)' }}>{adj.oldValue}</span>
                            <span style={{ color: 'var(--text-muted)' }}>→</span>
                            <span style={{ color: 'var(--accent-green)' }}>{adj.newValue}</span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span style={{ color: 'var(--text-secondary)' }}>调整原因:</span>
                            <span style={{ color: 'var(--text-primary)' }}>{adj.reason}</span>
                          </div>
                          {relatedWarning && (
                            <div className="flex items-start gap-2 pt-1.5 mt-1.5 border-t" style={{ borderColor: 'var(--border-color)' }}>
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" style={{ color: 'var(--accent-amber)' }} />
                              <div>
                                <span className="block" style={{ color: 'var(--text-primary)' }}>
                                  触发预警: {WARNING_TYPE_LABELS[relatedWarning.type as keyof typeof WARNING_TYPE_LABELS] || relatedWarning.type}
                                </span>
                                <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>
                                  {relatedWarning.message}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {isApprovalState && currentApprovals.length > 0 && (
            <div className="rounded-xl p-4 border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
              <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <FileCheck className="w-4 h-4" />
                审批流程
              </h3>
              <div className="space-y-3">
                {[
                  { label: '研究员审批', approval: researcherApproval, level: 'researcher' as const },
                  { label: '工艺经理审批', approval: managerApproval, level: 'manager' as const },
                ].map(({ label, approval, level }) => (
                  <div
                    key={level}
                    className="flex items-center justify-between p-3 rounded-lg border"
                    style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)' }}
                  >
                    <div className="flex items-center gap-3">
                      {!approval ? (
                        <div className="w-6 h-6 rounded-full border-2" style={{ borderColor: 'var(--border-color)' }} />
                      ) : approval.result === 'approved' ? (
                        <CheckCircle className="w-6 h-6" style={{ color: 'var(--accent-green)' }} />
                      ) : approval.result === 'rejected' ? (
                        <XCircle className="w-6 h-6" style={{ color: 'var(--accent-red)' }} />
                      ) : (
                        <div className="w-6 h-6 rounded-full border-2 animate-pulse-glow" style={{ borderColor: 'var(--accent-blue)' }} />
                      )}
                      <div>
                        <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{label}</p>
                        {approval && (
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {approval.approverName}
                            {approval.approvedAt && ` · ${formatTime(approval.approvedAt)}`}
                            {approval.comment && ` · "${approval.comment}"`}
                          </p>
                        )}
                      </div>
                    </div>
                    {approval?.result === 'pending' && canApprove(level) && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleApprove(approval.id, 'approved')}
                          className="px-3 py-1 rounded text-xs font-medium text-white"
                          style={{ background: 'var(--accent-green)' }}
                        >
                          通过
                        </button>
                        <button
                          onClick={() => handleApprove(approval.id, 'rejected')}
                          className="px-3 py-1 rounded text-xs font-medium text-white"
                          style={{ background: 'var(--accent-red)' }}
                        >
                          退回
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {(researcherApproval?.result === 'pending' && canApprove('researcher')) ||
                 (managerApproval?.result === 'pending' && canApprove('manager')) ? (
                  <div className="mt-2">
                    <textarea
                      value={approvalComment}
                      onChange={(e) => setApprovalComment(e.target.value)}
                      placeholder="审批意见..."
                      rows={2}
                      className="w-full px-3 py-2 rounded-lg text-sm border resize-none"
                      style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {currentTask.status === 'approved' && (
            <div className="rounded-xl p-4 border" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
              <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <UploadCloud className="w-4 h-4" style={{ color: 'var(--accent-blue)' }} />
                批量放大系统推送记录
              </h3>
              {taskScaleUpRecords.length === 0 ? (
                <div className="text-center py-6">
                  <UploadCloud className="w-10 h-10 mx-auto mb-2 opacity-30" style={{ color: 'var(--text-secondary)' }} />
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    审批完成后将自动推送至批量放大参数生成系统
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {taskScaleUpRecords.map((record) => (
                    <div
                      key={record.id}
                      className="p-4 rounded-lg border"
                      style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)' }}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <UploadCloud className="w-4 h-4" style={{ color: getPushStatusColor(record.status) }} />
                          <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                            {record.taskName}
                          </span>
                        </div>
                        <span
                          className="px-2.5 py-1 rounded-full text-xs font-medium"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${getPushStatusColor(record.status)} 15%, transparent)`,
                            color: getPushStatusColor(record.status),
                          }}
                        >
                          {getPushStatusLabel(record.status)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>推送人：</span>
                          <span style={{ color: 'var(--text-primary)' }}>{record.pushedBy}</span>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>推送时间：</span>
                          <span style={{ color: 'var(--text-primary)' }}>{formatTime(record.pushedAt)}</span>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>批次规模：</span>
                          <span style={{ color: 'var(--text-primary)' }}>{record.batchSize}</span>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-secondary)' }}>目标产线：</span>
                          <span style={{ color: 'var(--text-primary)' }}>{record.targetLine}</span>
                        </div>
                      </div>
                      {record.note && (
                        <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            备注：<span style={{ color: 'var(--text-primary)' }}>{record.note}</span>
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
