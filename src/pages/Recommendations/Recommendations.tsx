import { useMemo } from 'react'
import { useCrystalStore } from '@/stores'
import EChartsWrapper from '@/components/common/EChartsWrapper'
import * as echarts from 'echarts'
import { Lightbulb, Star, TrendingUp, Beaker, Thermometer, BarChart3 } from 'lucide-react'

function getScoreColor(score: number): string {
  if (score >= 90) return 'var(--accent-green)'
  if (score >= 80) return 'var(--accent-amber)'
  return '#ef4444'
}

function buildTempChartOption(temperatureProgram: Array<{ time: number; temp: number }>): echarts.EChartsOption {
  return {
    grid: { top: 20, right: 12, bottom: 28, left: 40 },
    xAxis: {
      type: 'category',
      data: temperatureProgram.map((p) => p.time),
      axisLabel: { fontSize: 10, color: '#888', formatter: '{value}' },
      axisLine: { lineStyle: { color: '#333' } },
      name: '时间(min)',
      nameTextStyle: { fontSize: 10, color: '#888' },
    },
    yAxis: {
      type: 'value',
      axisLabel: { fontSize: 10, color: '#888' },
      axisLine: { lineStyle: { color: '#333' } },
      splitLine: { lineStyle: { color: '#222' } },
      name: '温度(°C)',
      nameTextStyle: { fontSize: 10, color: '#888' },
    },
    series: [
      {
        type: 'line',
        data: temperatureProgram.map((p) => p.temp),
        smooth: true,
        symbol: 'none',
        lineStyle: { color: '#3b82f6', width: 2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(59,130,246,0.35)' },
            { offset: 1, color: 'rgba(59,130,246,0.02)' },
          ]),
        },
      },
    ],
    tooltip: { trigger: 'axis', backgroundColor: '#1e293b', borderColor: '#334155', textStyle: { color: '#e2e8f0', fontSize: 12 } },
  }
}

export default function Recommendations() {
  const { recommendations } = useCrystalStore()

  const bestScoreId = useMemo(() => {
    if (recommendations.length === 0) return null
    return recommendations.reduce((best, r) => (r.score > best.score ? r : best), recommendations[0]).id
  }, [recommendations])

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <Lightbulb className="w-7 h-7" style={{ color: 'var(--accent-blue)' }} />
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>智能推荐</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>基于历史数据推荐最优晶种添加量与温度程序</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            className="rounded-xl p-5 transition-all duration-300 hover:scale-[1.02] hover:border-blue-500/60 cursor-default"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--accent-blue)',
            }}
            onMouseEnter={(e) => {
              ;(e.currentTarget as HTMLElement).style.background = 'var(--bg-card-hover)'
            }}
            onMouseLeave={(e) => {
              ;(e.currentTarget as HTMLElement).style.background = 'var(--bg-card)'
            }}
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {rec.formulaName}
                </h3>
                <div className="flex items-center gap-1 mt-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="w-4 h-4"
                      fill={i < Math.round(rec.score / 20) ? '#facc15' : 'none'}
                      stroke={i < Math.round(rec.score / 20) ? '#facc15' : '#555'}
                    />
                  ))}
                </div>
              </div>
              <div className="text-right">
                <span className="text-3xl font-bold" style={{ color: getScoreColor(rec.score) }}>
                  {rec.score}
                </span>
                <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>/100</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="rounded-lg p-2.5" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.15)' }}>
                <div className="flex items-center gap-1.5 mb-1">
                  <Beaker className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>晶种添加量</span>
                </div>
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {rec.seedAmount}% (wt)
                </span>
              </div>
              <div className="rounded-lg p-2.5" style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.15)' }}>
                <div className="flex items-center gap-1.5 mb-1">
                  <TrendingUp className="w-3.5 h-3.5 text-green-400" />
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>历史纯度</span>
                </div>
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {rec.historicalPurity}%
                </span>
              </div>
              <div className="rounded-lg p-2.5" style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.15)' }}>
                <div className="flex items-center gap-1.5 mb-1">
                  <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>相似度</span>
                </div>
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {rec.similarity}%
                </span>
              </div>
            </div>

            <div className="rounded-lg p-3" style={{ background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div className="flex items-center gap-1.5 mb-2">
                <Thermometer className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>温度程序</span>
              </div>
              <EChartsWrapper
                option={buildTempChartOption(rec.temperatureProgram)}
                height="150px"
              />
            </div>
          </div>
        ))}
      </div>

      {recommendations.length > 0 && (
        <div className="rounded-xl overflow-hidden" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)' }}>
          <div className="px-5 py-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
            <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>推荐对比</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                  <th className="px-5 py-3 text-left font-medium" style={{ color: 'var(--text-secondary)' }}>配方名称</th>
                  <th className="px-5 py-3 text-left font-medium" style={{ color: 'var(--text-secondary)' }}>推荐评分</th>
                  <th className="px-5 py-3 text-left font-medium" style={{ color: 'var(--text-secondary)' }}>晶种添加量(%)</th>
                  <th className="px-5 py-3 text-left font-medium" style={{ color: 'var(--text-secondary)' }}>历史纯度(%)</th>
                  <th className="px-5 py-3 text-left font-medium" style={{ color: 'var(--text-secondary)' }}>相似度(%)</th>
                </tr>
              </thead>
              <tbody>
                {recommendations.map((rec, idx) => (
                  <tr
                    key={rec.id}
                    className="transition-colors"
                    style={{
                      background:
                        rec.id === bestScoreId
                          ? 'rgba(59,130,246,0.12)'
                          : idx % 2 === 1
                          ? 'rgba(255,255,255,0.02)'
                          : 'transparent',
                      borderBottom: '1px solid var(--border-color)',
                    }}
                  >
                    <td className="px-5 py-3 font-medium" style={{ color: 'var(--text-primary)' }}>
                      {rec.formulaName}
                      {rec.id === bestScoreId && (
                        <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400">最佳</span>
                      )}
                    </td>
                    <td className="px-5 py-3" style={{ color: getScoreColor(rec.score) }}>
                      {rec.score}
                    </td>
                    <td className="px-5 py-3" style={{ color: 'var(--text-primary)' }}>{rec.seedAmount}</td>
                    <td className="px-5 py-3" style={{ color: 'var(--text-primary)' }}>{rec.historicalPurity}</td>
                    <td className="px-5 py-3" style={{ color: 'var(--text-primary)' }}>{rec.similarity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
