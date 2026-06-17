import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCrystalStore } from '@/stores'
import { AlertTriangle, AlertCircle, Info, CheckCircle, Eye, Check, Filter, Settings } from 'lucide-react'
import { WARNING_TYPE_LABELS, WARNING_SEVERITY_COLORS } from '@/types'
import type { WarningSeverity, WarningType } from '@/types'

const SEVERITY_ICONS: Record<WarningSeverity, typeof AlertTriangle> = {
  critical: AlertTriangle,
  warning: AlertCircle,
  info: Info,
}

const SEVERITY_BORDER: Record<WarningSeverity, string> = {
  critical: 'border-l-red-500',
  warning: 'border-l-amber-500',
  info: 'border-l-blue-400',
}

const SEVERITY_BG: Record<WarningSeverity, string> = {
  critical: 'rgba(239,68,68,0.08)',
  warning: 'rgba(245,158,11,0.08)',
  info: 'rgba(59,130,246,0.08)',
}

export default function Warnings() {
  const { warnings, formulas, acknowledgeWarning, resolveWarning } = useCrystalStore()
  const [filterSeverity, setFilterSeverity] = useState<WarningSeverity | ''>('')
  const [filterType, setFilterType] = useState<WarningType | ''>('')
  const [filterStatus, setFilterStatus] = useState<'active' | 'acknowledged' | 'resolved' | ''>('')
  const navigate = useNavigate()

  const activeCount = warnings.filter((w) => w.status === 'active').length

  const handleAdjustFromWarning = async (warningId: string, taskId: string) => {
    await acknowledgeWarning(warningId)
    navigate(`/tasks/${taskId}?focus=adjust`)
  }

  const filtered = warnings.filter((w) => {
    if (filterSeverity && w.severity !== filterSeverity) return false
    if (filterType && w.type !== filterType) return false
    if (filterStatus && w.status !== filterStatus) return false
    return true
  })

  const deviationFormulas = formulas.filter(
    (f) => f.isPaused || f.consecutiveDeviationCount > 0
  )

  const statusBadge = (status: string) => {
    if (status === 'active') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/15 text-red-400">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          活跃
        </span>
      )
    }
    if (status === 'acknowledged') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-400">
          <Eye className="w-3 h-3" />
          已确认
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-400">
        <CheckCircle className="w-3 h-3" />
        已解决
      </span>
    )
  }

  const selectStyle = {
    backgroundColor: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    border: '1px solid var(--border-color)',
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1
            className="text-2xl font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            预警中心
          </h1>
          {activeCount > 0 && (
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/20 text-red-400">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              {activeCount} 条活跃预警
            </span>
          )}
        </div>
      </div>

      <div
        className="flex items-center gap-3 p-4 rounded-xl"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
        }}
      >
        <Filter className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
        <select
          value={filterSeverity}
          onChange={(e) => setFilterSeverity(e.target.value as WarningSeverity | '')}
          className="px-3 py-1.5 rounded-lg text-sm outline-none cursor-pointer"
          style={selectStyle}
        >
          <option value="">全部级别</option>
          <option value="critical">严重</option>
          <option value="warning">警告</option>
          <option value="info">提示</option>
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as WarningType | '')}
          className="px-3 py-1.5 rounded-lg text-sm outline-none cursor-pointer"
          style={selectStyle}
        >
          <option value="">全部类型</option>
          <option value="metastable_zone">介稳区超限</option>
          <option value="purity_low">晶型纯度低</option>
          <option value="consecutive_deviation">连续偏差</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'active' | 'acknowledged' | 'resolved' | '')}
          className="px-3 py-1.5 rounded-lg text-sm outline-none cursor-pointer"
          style={selectStyle}
        >
          <option value="">全部状态</option>
          <option value="active">活跃</option>
          <option value="acknowledged">已确认</option>
          <option value="resolved">已解决</option>
        </select>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && (
          <div
            className="rounded-xl p-8 text-center"
            style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
          >
            <CheckCircle className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--accent-green)' }} />
            <p style={{ color: 'var(--text-secondary)' }}>暂无预警</p>
          </div>
        )}
        {filtered.map((warning) => {
          const SeverityIcon = SEVERITY_ICONS[warning.severity]
          return (
            <div
              key={warning.id}
              className={`rounded-xl p-5 border-l-4 ${SEVERITY_BORDER[warning.severity]}`}
              style={{
                backgroundColor: 'var(--bg-card)',
                borderRight: '1px solid var(--border-color)',
                borderTop: '1px solid var(--border-color)',
                borderBottom: '1px solid var(--border-color)',
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <SeverityIcon
                      className="w-5 h-5"
                      style={{
                        color:
                          warning.severity === 'critical'
                            ? 'var(--accent-red)'
                            : warning.severity === 'warning'
                              ? 'var(--accent-amber)'
                              : 'var(--accent-blue)',
                      }}
                    />
                    <span
                      className="font-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {warning.message}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 flex-wrap text-sm">
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{
                        backgroundColor: SEVERITY_BG[warning.severity],
                        color:
                          warning.severity === 'critical'
                            ? 'var(--accent-red)'
                            : warning.severity === 'warning'
                              ? 'var(--accent-amber)'
                              : 'var(--accent-blue)',
                      }}
                    >
                      {WARNING_TYPE_LABELS[warning.type]}
                    </span>
                    {statusBadge(warning.status)}
                    <span style={{ color: 'var(--text-secondary)' }}>
                      阈值: {warning.threshold} | 实际: {typeof warning.actualValue === 'number' ? warning.actualValue.toFixed(2) : warning.actualValue}
                    </span>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {new Date(warning.triggeredAt).toLocaleString('zh-CN')}
                    </span>
                  </div>

                  {warning.status === 'resolved' && warning.resolverId && warning.resolvedAt && (
                    <div className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                      解决人: {warning.resolverId} · {new Date(warning.resolvedAt).toLocaleString('zh-CN')}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/tasks/${warning.taskId}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--accent-blue)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    查看任务
                  </Link>
                  {warning.status === 'active' && (
                    <>
                      <button
                        onClick={() => acknowledgeWarning(warning.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-all hover:opacity-80"
                        style={{ backgroundColor: 'var(--accent-amber)' }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        确认
                      </button>
                      <button
                        onClick={() => handleAdjustFromWarning(warning.id, warning.taskId)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-all hover:opacity-80"
                        style={{ backgroundColor: 'var(--accent-blue)' }}
                      >
                        <Settings className="w-3.5 h-3.5" />
                        去调整
                      </button>
                      <button
                        onClick={() => resolveWarning(warning.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-all hover:opacity-80"
                        style={{ backgroundColor: 'var(--accent-green)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        已解决
                      </button>
                    </>
                  )}
                  {warning.status === 'acknowledged' && (
                    <>
                      <Link
                        to={`/tasks/${warning.taskId}?focus=adjust`}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-all hover:opacity-80"
                        style={{ backgroundColor: 'var(--accent-blue)' }}
                      >
                        <Settings className="w-3.5 h-3.5" />
                        参数调整
                      </Link>
                      <button
                        onClick={() => resolveWarning(warning.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-all hover:opacity-80"
                        style={{ backgroundColor: 'var(--accent-green)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        已解决
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {deviationFormulas.length > 0 && (
        <div className="space-y-4">
          <h2
            className="text-lg font-semibold"
            style={{ color: 'var(--text-primary)' }}
          >
            连续偏差监控
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {deviationFormulas.map((formula) => (
              <div
                key={formula.id}
                className="rounded-xl p-5 space-y-3"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="font-medium"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {formula.name}
                  </span>
                  {formula.isPaused && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-400">
                      暂停中
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span style={{ color: 'var(--text-secondary)' }}>
                      连续偏差次数
                    </span>
                    <span
                      className="font-mono font-semibold"
                      style={{
                        color:
                          formula.consecutiveDeviationCount >= 3
                            ? 'var(--accent-red)'
                            : formula.consecutiveDeviationCount >= 2
                              ? 'var(--accent-amber)'
                              : 'var(--text-primary)',
                      }}
                    >
                      {formula.consecutiveDeviationCount} / 3
                    </span>
                  </div>
                  <div
                    className="h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-secondary)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min((formula.consecutiveDeviationCount / 3) * 100, 100)}%`,
                        backgroundColor:
                          formula.consecutiveDeviationCount >= 3
                            ? 'var(--accent-red)'
                            : formula.consecutiveDeviationCount >= 2
                              ? 'var(--accent-amber)'
                              : 'var(--accent-blue)',
                      }}
                    />
                  </div>
                </div>

                {formula.isPaused && formula.pausedAt && (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    暂停时间: {new Date(formula.pausedAt).toLocaleString('zh-CN')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
