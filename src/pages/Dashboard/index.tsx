import { useMemo } from 'react'
import { useCrystalStore } from '@/stores'
import EChartsWrapper from '@/components/common/EChartsWrapper'
import * as echarts from 'echarts'
import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown, Activity, CheckCircle, AlertTriangle, Zap } from 'lucide-react'
import { TASK_STATUS_LABELS, TASK_STATUS_COLORS } from '@/types'
import type { TaskStatus, WarningSeverity } from '@/types'

const SEVERITY_LABELS: Record<WarningSeverity, string> = {
  critical: '严重',
  warning: '警告',
  info: '提示',
}

const SEVERITY_COLORS: Record<WarningSeverity, string> = {
  critical: 'var(--accent-red)',
  warning: 'var(--accent-amber)',
  info: 'var(--accent-blue)',
}

function buildAreaOption(
  xData: string[],
  yData: number[],
  label: string,
  formatter: string = '{value}%'
): echarts.EChartsOption {
  return {
    backgroundColor: 'transparent',
    grid: { top: 30, right: 16, bottom: 30, left: 48 },
    xAxis: {
      type: 'category',
      data: xData,
      axisLine: { lineStyle: { color: '#64748B' } },
      axisLabel: { color: '#94A3B8', fontSize: 11 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#64748B' } },
      axisLabel: { color: '#94A3B8', fontSize: 11, formatter },
      splitLine: { lineStyle: { color: '#1E2D4D' } },
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1E2D4D',
      borderColor: '#2D3F5F',
      textStyle: { color: '#F1F5F9', fontSize: 12 },
    },
    series: [
      {
        name: label,
        type: 'line',
        data: yData,
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { color: '#3B82F6', width: 2 },
        itemStyle: { color: '#3B82F6' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(59,130,246,0.35)' },
            { offset: 1, color: 'rgba(59,130,246,0.02)' },
          ]),
        },
      },
    ],
  }
}

function buildBarOption(
  xData: string[],
  yData: number[],
  label: string
): echarts.EChartsOption {
  return {
    backgroundColor: 'transparent',
    grid: { top: 30, right: 16, bottom: 30, left: 48 },
    xAxis: {
      type: 'category',
      data: xData,
      axisLine: { lineStyle: { color: '#64748B' } },
      axisLabel: { color: '#94A3B8', fontSize: 11 },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#64748B' } },
      axisLabel: { color: '#94A3B8', fontSize: 11 },
      splitLine: { lineStyle: { color: '#1E2D4D' } },
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1E2D4D',
      borderColor: '#2D3F5F',
      textStyle: { color: '#F1F5F9', fontSize: 12 },
    },
    series: [
      {
        name: label,
        type: 'bar',
        data: yData,
        barWidth: 20,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#3B82F6' },
            { offset: 1, color: 'rgba(59,130,246,0.4)' },
          ]),
          borderRadius: [4, 4, 0, 0],
        },
      },
    ],
  }
}

export default function Dashboard() {
  const { tasks, warnings, dailyStats } = useCrystalStore()

  const latestStat = dailyStats[dailyStats.length - 1]
  const completionRate = latestStat?.completionRate ?? 0
  const avgPurity = latestStat?.avgPurity ?? 0
  const convergenceCount = latestStat?.convergenceCount ?? 0
  const activeWarnings = warnings.filter((w) => w.status === 'active').length

  const prevStat = dailyStats.length >= 2 ? dailyStats[dailyStats.length - 2] : null
  const completionTrend = prevStat ? completionRate - prevStat.completionRate : 0
  const purityTrend = prevStat ? avgPurity - prevStat.avgPurity : 0
  const convergenceTrend = prevStat ? convergenceCount - prevStat.convergenceCount : 0

  const xDates = useMemo(() => dailyStats.map((s) => s.date.slice(5)), [dailyStats])
  const completionData = useMemo(() => dailyStats.map((s) => +s.completionRate.toFixed(1)), [dailyStats])
  const purityData = useMemo(() => dailyStats.map((s) => +s.avgPurity.toFixed(1)), [dailyStats])
  const convergenceData = useMemo(() => dailyStats.map((s) => s.convergenceCount), [dailyStats])

  const recentTasks = tasks.slice(0, 10)

  const warningSummary = useMemo(() => {
    const active = warnings.filter((w) => w.status === 'active')
    const map: Partial<Record<WarningSeverity, number>> = {}
    for (const w of active) {
      map[w.severity] = (map[w.severity] ?? 0) + 1
    }
    return map
  }, [warnings])

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-5">
        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>模拟完成率</span>
            <Activity size={18} style={{ color: 'var(--accent-blue)' }} />
          </div>
          <div className="mt-3 flex items-end gap-2">
            <span className="font-mono text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {completionRate.toFixed(1)}%
            </span>
            {completionTrend !== 0 && (
              <span
                className="flex items-center gap-0.5 text-sm font-medium"
                style={{ color: completionTrend > 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}
              >
                {completionTrend > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {Math.abs(completionTrend).toFixed(1)}%
              </span>
            )}
          </div>
        </div>

        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>平均晶型纯度</span>
            <CheckCircle size={18} style={{ color: 'var(--accent-green)' }} />
          </div>
          <div className="mt-3 flex items-end gap-2">
            <span className="font-mono text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {avgPurity.toFixed(1)}%
            </span>
            {purityTrend !== 0 && (
              <span
                className="flex items-center gap-0.5 text-sm font-medium"
                style={{ color: purityTrend > 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}
              >
                {purityTrend > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {Math.abs(purityTrend).toFixed(1)}%
              </span>
            )}
          </div>
        </div>

        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>优化收敛次数</span>
            <Zap size={18} style={{ color: 'var(--accent-amber)' }} />
          </div>
          <div className="mt-3 flex items-end gap-2">
            <span className="font-mono text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {convergenceCount}
            </span>
            {convergenceTrend !== 0 && (
              <span
                className="flex items-center gap-0.5 text-sm font-medium"
                style={{ color: convergenceTrend > 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}
              >
                {convergenceTrend > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {Math.abs(convergenceTrend)}
              </span>
            )}
          </div>
        </div>

        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>活跃预警数</span>
            <AlertTriangle size={18} style={{ color: 'var(--accent-red)' }} />
          </div>
          <div className="mt-3">
            <span className="font-mono text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {activeWarnings}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <h3 className="mb-3 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            模拟完成率趋势
          </h3>
          <EChartsWrapper
            option={buildAreaOption(xDates, completionData, '完成率')}
            height="280px"
          />
        </div>

        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <h3 className="mb-3 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            晶型纯度趋势
          </h3>
          <EChartsWrapper
            option={buildAreaOption(xDates, purityData, '纯度')}
            height="280px"
          />
        </div>

        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <h3 className="mb-3 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            收敛次数趋势
          </h3>
          <EChartsWrapper
            option={buildBarOption(xDates, convergenceData, '收敛次数')}
            height="280px"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-5">
        <div
          className="animate-fade-in col-span-2 rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <h3 className="mb-4 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            最近任务
          </h3>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <th className="pb-3 pr-4 font-medium" style={{ color: 'var(--text-muted)' }}>任务编号</th>
                  <th className="pb-3 pr-4 font-medium" style={{ color: 'var(--text-muted)' }}>配方名称</th>
                  <th className="pb-3 pr-4 font-medium" style={{ color: 'var(--text-muted)' }}>状态</th>
                  <th className="pb-3 pr-4 font-medium" style={{ color: 'var(--text-muted)' }}>创建时间</th>
                  <th className="pb-3 font-medium" style={{ color: 'var(--text-muted)' }}>晶型纯度</th>
                </tr>
              </thead>
              <tbody>
                {recentTasks.map((task) => (
                  <tr
                    key={task.id}
                    className="transition-colors"
                    style={{ borderBottom: '1px solid var(--border-color)' }}
                  >
                    <td className="py-3 pr-4">
                      <Link
                        to={`/tasks/${task.id}`}
                        className="hover:underline"
                        style={{ color: 'var(--accent-blue)' }}
                      >
                        {task.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="py-3 pr-4" style={{ color: 'var(--text-primary)' }}>
                      {task.formulaName}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium text-white ${TASK_STATUS_COLORS[task.status as TaskStatus]}`}
                      >
                        {TASK_STATUS_LABELS[task.status as TaskStatus]}
                      </span>
                    </td>
                    <td className="py-3 pr-4" style={{ color: 'var(--text-secondary)' }}>
                      {new Date(task.createdAt).toLocaleString('zh-CN', {
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 font-mono" style={{ color: 'var(--text-primary)' }}>
                      {(100 - Math.abs(task.purityDeviation)).toFixed(1)}%
                    </td>
                  </tr>
                ))}
                {recentTasks.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      暂无任务数据
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div
          className="animate-fade-in rounded-xl p-5 shadow-lg"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
              预警摘要
            </h3>
            <Link
              to="/warnings"
              className="text-xs hover:underline"
              style={{ color: 'var(--accent-blue)' }}
            >
              查看全部
            </Link>
          </div>
          <div className="space-y-3">
            {(['critical', 'warning', 'info'] as WarningSeverity[]).map((severity) => (
              <div
                key={severity}
                className="flex items-center justify-between rounded-lg p-3"
                style={{ backgroundColor: 'var(--bg-secondary)' }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: SEVERITY_COLORS[severity] }}
                  />
                  <span className="text-sm" style={{ color: 'var(--text-primary)' }}>
                    {SEVERITY_LABELS[severity]}
                  </span>
                </div>
                <span className="font-mono text-lg font-bold" style={{ color: SEVERITY_COLORS[severity] }}>
                  {warningSummary[severity] ?? 0}
                </span>
              </div>
            ))}
          </div>
          <Link
            to="/warnings"
            className="mt-4 flex items-center justify-center rounded-lg py-2 text-sm transition-colors"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--accent-blue)',
            }}
          >
            进入预警中心
          </Link>
        </div>
      </div>
    </div>
  )
}
