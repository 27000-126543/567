import { useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useCrystalStore } from '@/stores'
import EChartsWrapper from '@/components/common/EChartsWrapper'
import * as echarts from 'echarts'
import { Download, FileText, BarChart3, TrendingUp, PieChart } from 'lucide-react'

export default function Results() {
  const { id } = useParams<{ id: string }>()
  const { currentTask, currentResult, loadTask } = useCrystalStore()

  useEffect(() => {
    if (id) loadTask(id)
  }, [id])

  if (!currentResult) {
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
      data: currentResult.sizeDistribution.map((d) => d.range),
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
        data: currentResult.sizeDistribution.map((d) => d.frequency),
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
      data: currentResult.crystalFormEvolution.map((d) => String(d.time)),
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
        data: currentResult.crystalFormEvolution.map((d) => d.alpha),
        lineStyle: { color: '#3B82F6' },
        itemStyle: { color: '#3B82F6' },
        areaStyle: { color: 'rgba(59,130,246,0.15)' },
      },
      {
        name: 'β型',
        type: 'line',
        smooth: true,
        data: currentResult.crystalFormEvolution.map((d) => d.beta),
        lineStyle: { color: '#F59E0B' },
        itemStyle: { color: '#F59E0B' },
        areaStyle: { color: 'rgba(245,158,11,0.15)' },
      },
      {
        name: 'γ型',
        type: 'line',
        smooth: true,
        data: currentResult.crystalFormEvolution.map((d) => d.gamma),
        lineStyle: { color: '#8B5CF6' },
        itemStyle: { color: '#8B5CF6' },
        areaStyle: { color: 'rgba(139,92,246,0.15)' },
      },
    ],
  }

  const { yieldReport } = currentResult

  const getEfficiencyColor = (val: number) => {
    if (val >= 90) return 'var(--accent-green)'
    if (val >= 75) return 'var(--accent-amber)'
    return 'var(--accent-red)'
  }

  const handleGeneratePdf = () => {
    alert('报告生成中...')
  }

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {currentTask?.name ?? '任务结果'}
          </h1>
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
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          style={{
            backgroundColor: 'var(--accent-blue)',
            color: '#fff',
          }}
        >
          <Download size={16} />
          下载PDF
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
          <EChartsWrapper option={sizeOption} height="400px" />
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
          <EChartsWrapper option={evolutionOption} height="350px" />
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
            { label: '晶型纯度', value: currentResult.crystalFormPurity.toFixed(1) + '%', color: getEfficiencyColor(currentResult.crystalFormPurity) },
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
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{
              backgroundColor: 'var(--accent-blue)',
              color: '#fff',
            }}
          >
            <FileText size={16} />
            生成PDF报告
          </button>
        </div>
      </div>
    </div>
  )
}
