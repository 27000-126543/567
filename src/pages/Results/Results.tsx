import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link, useSearchParams } from 'react-router-dom'
import { useCrystalStore } from '@/stores'
import EChartsWrapper from '@/components/common/EChartsWrapper'
import * as echarts from 'echarts'
import { Download, FileText, BarChart3, TrendingUp, PieChart, Loader2, Layers } from 'lucide-react'
import { generateReportPDF, downloadPDF } from '@/utils/pdfReport'
import type { ReportData } from '@/utils/pdfReport'
import type { ReportVersion, ReportVersionTrigger } from '@/types'

const REPORT_TRIGGER_LABELS: Record<ReportVersionTrigger, string> = {
  initial_simulation: '初始模拟',
  review_simulation: '复核模拟',
  approval_release: '审批放行',
}

const REPORT_TRIGGER_COLORS: Record<ReportVersionTrigger, string> = {
  initial_simulation: 'var(--accent-blue)',
  review_simulation: 'var(--accent-amber)',
  approval_release: 'var(--accent-green)',
}

export default function Results() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const { currentTask, currentResult, currentWarnings, currentParams, loadTask, reportVersions, loadReportVersions, selectedVersionResult, loadResultById, clearSelectedVersionResult } = useCrystalStore()
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const sizeChartRef = useRef<HTMLDivElement>(null)
  const evolutionChartRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (id) {
      loadTask(id)
      loadReportVersions(id)
    }
  }, [id])

  useEffect(() => {
    if (activeReportVersion?.resultId) {
      loadResultById(activeReportVersion.resultId)
    } else {
      clearSelectedVersionResult()
    }
  }, [activeReportVersion?.resultId])

  useEffect(() => {
    return () => {
      clearSelectedVersionResult()
    }
  }, [])

  const selectedVersionId = searchParams.get('version')
  const activeReportVersion: ReportVersion | undefined = useMemo(() => {
    if (!selectedVersionId) return undefined
    return reportVersions.find((rv) => rv.id === selectedVersionId)
  }, [reportVersions, selectedVersionId])

  const displayResult = selectedVersionResult ?? currentResult

  const reportBadge: { version: number; trigger: ReportVersionTrigger; fileName: string } | null = useMemo(() => {
    if (activeReportVersion) {
      return {
        version: activeReportVersion.version,
        trigger: activeReportVersion.trigger,
        fileName: activeReportVersion.fileName,
      }
    }
    if (reportVersions.length > 0) {
      const latest = reportVersions[reportVersions.length - 1]
      return { version: latest.version, trigger: latest.trigger, fileName: latest.fileName }
    }
    return null
  }, [activeReportVersion, reportVersions])

  if (!displayResult) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <p style={{ color: 'var(--text-secondary)' }}>暂无结果数据</p>
      </div>
    )
  }

  const sizeOption: echarts.EChartsOption = {
    backgroundColor: 'transparent',
    textStyle: { color: '#94A3B8' },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1E293B',
      borderColor: '#2D3F5F',
      textStyle: { color: '#E2E8F0' },
    },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      data: displayResult.sizeDistribution.map((d) => d.range),
      axisLine: { lineStyle: { color: '#2D3F5F' } },
      axisLabel: { color: '#94A3B8' },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#2D3F5F' } },
      splitLine: { lineStyle: { color: '#1E2D4D' } },
      axisLabel: { color: '#94A3B8' },
    },
    series: [
      {
        type: 'bar',
        data: displayResult.sizeDistribution.map((d) => d.frequency),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#3B82F6' },
            { offset: 1, color: '#60A5FA' },
          ]),
          borderRadius: [4, 4, 0, 0],
        },
        barWidth: '60%',
      },
    ],
  }

  const evolutionOption: echarts.EChartsOption = {
    backgroundColor: 'transparent',
    textStyle: { color: '#94A3B8' },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#1E293B',
      borderColor: '#2D3F5F',
      textStyle: { color: '#E2E8F0' },
    },
    legend: {
      data: ['α型', 'β型', 'γ型'],
      textStyle: { color: '#94A3B8' },
      top: 0,
    },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      data: displayResult.crystalFormEvolution.map((d) => String(d.time)),
      axisLine: { lineStyle: { color: '#2D3F5F' } },
      axisLabel: { color: '#94A3B8' },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#2D3F5F' } },
      splitLine: { lineStyle: { color: '#1E2D4D' } },
      axisLabel: { color: '#94A3B8' },
    },
    series: [
      {
        name: 'α型',
        type: 'line',
        smooth: true,
        data: displayResult.crystalFormEvolution.map((d) => d.alpha),
        lineStyle: { color: '#3B82F6' },
        itemStyle: { color: '#3B82F6' },
        areaStyle: { color: 'rgba(59,130,246,0.15)' },
      },
      {
        name: 'β型',
        type: 'line',
        smooth: true,
        data: displayResult.crystalFormEvolution.map((d) => d.beta),
        lineStyle: { color: '#F59E0B' },
        itemStyle: { color: '#F59E0B' },
        areaStyle: { color: 'rgba(245,158,11,0.15)' },
      },
      {
        name: 'γ型',
        type: 'line',
        smooth: true,
        data: displayResult.crystalFormEvolution.map((d) => d.gamma),
        lineStyle: { color: '#8B5CF6' },
        itemStyle: { color: '#8B5CF6' },
        areaStyle: { color: 'rgba(139,92,246,0.15)' },
      },
    ],
  }

  const { yieldReport } = displayResult

  const getEfficiencyColor = (val: number) => {
    if (val >= 90) return 'var(--accent-green)'
    if (val >= 75) return 'var(--accent-amber)'
    return 'var(--accent-red)'
  }

  const getDominantForm = (purityByForm: Record<string, number>): string => {
    const forms = [
      { key: 'alpha', label: 'α型' },
      { key: 'beta', label: 'β型' },
      { key: 'gamma', label: 'γ型' },
    ]
    let dominant = forms[0]
    let maxPurity = purityByForm[forms[0].key] ?? 0
    for (const form of forms) {
      const val = purityByForm[form.key] ?? 0
      if (val > maxPurity) {
        maxPurity = val
        dominant = form
      }
    }
    return dominant.label
  }

  const formatDate = (dateStr: string): string => {
    try {
      const date = new Date(dateStr)
      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dateStr
    }
  }

  const handleGeneratePdf = async () => {
    if (!currentTask || !displayResult) return

    setGeneratingPdf(true)
    try {
      const parameters = currentParams
        ? {
            crystallizerVolume: currentParams.crystallizerVolume,
            coolingRate: currentParams.coolingRate,
            stirSpeed: currentParams.stirSpeed,
            seedAmount: currentParams.seedAmount,
          }
        : {
            crystallizerVolume: 100,
            coolingRate: 0.5,
            stirSpeed: 300,
            seedAmount: 2,
          }

      const warnings = currentWarnings.map((w) => ({
        type: w.type,
        severity: w.severity,
        message: w.message,
      }))

      const purityByForm = {
        alpha: yieldReport.purityByForm.alpha ?? 0,
        beta: yieldReport.purityByForm.beta ?? 0,
        gamma: yieldReport.purityByForm.gamma ?? 0,
      }

      const reportData: ReportData = {
        taskName: currentTask.name,
        formulaName: currentTask.formulaName,
        creatorName: currentTask.creatorName,
        createdAt: formatDate(currentTask.createdAt),
        parameters,
        results: {
          crystalFormPurity: displayResult.crystalFormPurity,
          yieldPrediction: yieldReport.actualYield,
          theoreticalYield: yieldReport.theoreticalYield,
          efficiency: yieldReport.efficiency,
          dominantForm: getDominantForm(yieldReport.purityByForm),
          purityByForm,
          sizeDistribution: displayResult.sizeDistribution,
          crystalFormEvolution: displayResult.crystalFormEvolution,
        },
        warnings,
        reportVersion: reportBadge || undefined,
      }

      const sizeChartElement = sizeChartRef.current?.querySelector('canvas')
        ? sizeChartRef.current
        : null
      const evolutionChartElement = evolutionChartRef.current?.querySelector('canvas')
        ? evolutionChartRef.current
        : null

      const blob = await generateReportPDF(
        reportData,
        sizeChartElement,
        evolutionChartElement
      )

      const taskName = currentTask.name.replace(/\s+/g, '_')
      const versionSuffix = reportBadge ? `_V${reportBadge.version}_${reportBadge.fileName}` : ''
      downloadPDF(blob, `${taskName}${versionSuffix}.pdf`)
    } catch (error) {
      console.error('PDF generation failed:', error)
      alert('PDF生成失败，请重试')
    } finally {
      setGeneratingPdf(false)
    }
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {currentTask?.name ?? '任务结果'}
            </h1>
            {reportBadge && (
              <span
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold"
                style={{
                  background: `color-mix(in srgb, ${REPORT_TRIGGER_COLORS[reportBadge.trigger]} 18%, transparent)`,
                  color: REPORT_TRIGGER_COLORS[reportBadge.trigger],
                  border: `1px solid color-mix(in srgb, ${REPORT_TRIGGER_COLORS[reportBadge.trigger]} 40%, transparent)`,
                }}
              >
                <Layers className="w-3.5 h-3.5" />
                V{reportBadge.version} · {REPORT_TRIGGER_LABELS[reportBadge.trigger]}
              </span>
            )}
          </div>
          <Link
            to={`/tasks/${id}`}
            className="text-sm mt-1 inline-block"
            style={{ color: 'var(--accent-blue)' }}
          >
            ← 返回任务
          </Link>
        </div>
        <button
          onClick={handleGeneratePdf}
          disabled={generatingPdf}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--accent-blue)',
            color: '#fff',
          }}
        >
          {generatingPdf ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              生成中...
            </>
          ) : (
            <>
              <Download size={16} />
              {reportBadge ? `下载V${reportBadge.version}PDF` : '下载PDF'}
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="rounded-xl p-5"
          style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
        >
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={18} style={{ color: 'var(--accent-blue)' }} />
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              粒度分布直方图
            </h2>
          </div>
          <div ref={sizeChartRef}>
            <EChartsWrapper option={sizeOption} height="400px" />
          </div>
        </div>

        <div
          className="rounded-xl p-5"
          style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
        >
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={18} style={{ color: 'var(--accent-blue)' }} />
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
              晶型演化曲线
            </h2>
          </div>
          <div ref={evolutionChartRef}>
            <EChartsWrapper option={evolutionOption} height="350px" />
          </div>
        </div>
      </div>

      <div
        className="rounded-xl p-5"
        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
      >
        <div className="flex items-center gap-2 mb-4">
          <PieChart size={18} style={{ color: 'var(--accent-blue)' }} />
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
            收率预测报告
          </h2>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            { label: '理论收率', value: yieldReport.theoreticalYield.toFixed(1) + '%', color: 'var(--accent-blue)' },
            { label: '实际收率', value: yieldReport.actualYield.toFixed(1) + '%', color: 'var(--accent-blue)' },
            { label: '收率效率', value: yieldReport.efficiency.toFixed(1) + '%', color: getEfficiencyColor(yieldReport.efficiency) },
            { label: '晶型纯度', value: displayResult.crystalFormPurity.toFixed(1) + '%', color: getEfficiencyColor(displayResult.crystalFormPurity) },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-xl p-4 text-center"
              style={{ backgroundColor: 'rgba(30,45,77,0.5)', border: '1px solid var(--border-color)' }}
            >
              <p className="text-2xl font-mono font-bold" style={{ color: card.color }}>
                {card.value}
              </p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {card.label}
              </p>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <th className="text-left py-2 font-medium" style={{ color: 'var(--text-secondary)' }}>
                  晶型
                </th>
                <th className="text-right py-2 font-medium" style={{ color: 'var(--text-secondary)' }}>
                  纯度占比
                </th>
              </tr>
            </thead>
            <tbody>
              {[
                { key: 'alpha', label: 'α型', color: '#3B82F6' },
                { key: 'beta', label: 'β型', color: '#F59E0B' },
                { key: 'gamma', label: 'γ型', color: '#8B5CF6' },
              ].map((row) => (
                <tr key={row.key} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td className="py-2" style={{ color: 'var(--text-primary)' }}>
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-2"
                      style={{ backgroundColor: row.color }}
                    />
                    {row.label}
                  </td>
                  <td className="text-right py-2 font-mono" style={{ color: row.color }}>
                    {(yieldReport.purityByForm[row.key] ?? 0).toFixed(2)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={handleGeneratePdf}
            disabled={generatingPdf}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--accent-blue)',
              color: '#fff',
            }}
          >
            {generatingPdf ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                生成中...
              </>
            ) : (
              <>
                <FileText size={16} />
                生成PDF报告
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
