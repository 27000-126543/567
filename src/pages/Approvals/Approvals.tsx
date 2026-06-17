import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useCrystalStore } from '@/stores'
import { CheckCircle, XCircle, Clock, Filter } from 'lucide-react'
import { db } from '@/db'
import type { Approval } from '@/types'

export default function Approvals() {
  const { pendingApprovals, approveTask } = useCrystalStore()
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending')
  const [history, setHistory] = useState<Approval[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory()
    }
  }, [activeTab])

  const loadHistory = async () => {
    const all = await db.approvals
      .filter((a) => a.result !== 'pending')
      .reverse()
      .sortBy('approvedAt')
    setHistory(all)
  }

  const handleSubmit = async (approvalId: string, result: 'approved' | 'rejected') => {
    setSubmitting(true)
    await approveTask(approvalId, result, comment)
    setComment('')
    setExpandedId(null)
    setSubmitting(false)
  }

  const levelLabel = (level: string) =>
    level === 'researcher' ? '一级审批-研究员' : '二级审批-工艺经理'

  const tabs = [
    { key: 'pending' as const, label: '待审批', count: pendingApprovals.length },
    { key: 'history' as const, label: '审批历史', count: history.length },
  ]

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <h1
          className="text-2xl font-bold"
          style={{ color: 'var(--text-primary)' }}
        >
          审批中心
        </h1>
        <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          <Clock className="w-4 h-4" />
          <span>{pendingApprovals.length} 项待审批</span>
        </div>
      </div>

      <div
        className="flex gap-1 p-1 rounded-xl"
        style={{ backgroundColor: 'var(--bg-secondary)' }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200"
            style={{
              backgroundColor: activeTab === tab.key ? 'var(--bg-card)' : 'transparent',
              color: activeTab === tab.key ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: activeTab === tab.key ? '0 2px 8px rgba(0,0,0,0.2)' : 'none',
            }}
          >
            {tab.label}
            <span
              className="px-1.5 py-0.5 rounded-full text-xs"
              style={{
                backgroundColor: activeTab === tab.key ? 'var(--accent-blue)' : 'var(--bg-tertiary)',
                color: activeTab === tab.key ? '#fff' : 'var(--text-secondary)',
              }}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {activeTab === 'pending' && (
        <div className="space-y-4">
          {pendingApprovals.length === 0 && (
            <div
              className="rounded-xl p-8 text-center"
              style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
            >
              <CheckCircle className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--accent-green)' }} />
              <p style={{ color: 'var(--text-secondary)' }}>暂无待审批任务</p>
            </div>
          )}
          {pendingApprovals.map((approval) => (
            <div
              key={approval.id}
              className="rounded-xl p-5 space-y-4"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <Link
                    to={`/tasks/${approval.taskId}`}
                    className="text-lg font-semibold hover:underline"
                    style={{ color: 'var(--accent-blue)' }}
                  >
                    {approval.taskName}
                  </Link>
                  <div className="flex items-center gap-3">
                    <span
                      className="px-2.5 py-1 rounded-full text-xs font-medium"
                      style={{
                        backgroundColor:
                          approval.level === 'researcher'
                            ? 'rgba(59,130,246,0.15)'
                            : 'rgba(139,92,246,0.15)',
                        color:
                          approval.level === 'researcher'
                            ? 'var(--accent-blue-light)'
                            : 'var(--accent-purple)',
                      }}
                    >
                      {levelLabel(approval.level)}
                    </span>
                    <span
                      className="text-sm"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      审批人：{approval.approverName}
                    </span>
                  </div>
                </div>
                <Clock
                  className="w-5 h-5"
                  style={{ color: 'var(--accent-amber)' }}
                />
              </div>

              {expandedId === approval.id ? (
                <div className="space-y-3">
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="输入审批意见..."
                    rows={3}
                    className="w-full rounded-lg p-3 text-sm resize-none outline-none"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-color)',
                    }}
                  />
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleSubmit(approval.id, 'approved')}
                      disabled={submitting}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent-green)' }}
                    >
                      <CheckCircle className="w-4 h-4" />
                      确认通过
                    </button>
                    <button
                      onClick={() => handleSubmit(approval.id, 'rejected')}
                      disabled={submitting}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent-red)' }}
                    >
                      <XCircle className="w-4 h-4" />
                      确认退回
                    </button>
                    <button
                      onClick={() => {
                        setExpandedId(null)
                        setComment('')
                      }}
                      className="px-4 py-2 rounded-lg text-sm transition-all hover:opacity-80"
                      style={{
                        color: 'var(--text-secondary)',
                        backgroundColor: 'var(--bg-secondary)',
                      }}
                    >
                      取消
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setExpandedId(approval.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white transition-all hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent-green)' }}
                  >
                    <CheckCircle className="w-4 h-4" />
                    通过
                  </button>
                  <button
                    onClick={() => setExpandedId(approval.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white transition-all hover:opacity-90"
                    style={{ backgroundColor: 'var(--accent-red)' }}
                  >
                    <XCircle className="w-4 h-4" />
                    退回
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === 'history' && (
        <div
          className="rounded-xl overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <table className="w-full text-sm">
            <thead>
              <tr style={{ backgroundColor: 'var(--bg-secondary)' }}>
                {['任务名称', '审批级别', '审批人', '结果', '审批意见', '审批时间'].map(
                  (h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left font-medium"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    暂无审批记录
                  </td>
                </tr>
              )}
              {history.map((a) => (
                <tr
                  key={a.id}
                  className="transition-colors"
                  style={{ borderTop: '1px solid var(--border-color)' }}
                >
                  <td className="px-4 py-3">
                    <Link
                      to={`/tasks/${a.taskId}`}
                      className="hover:underline"
                      style={{ color: 'var(--accent-blue)' }}
                    >
                      {a.taskName}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{
                        backgroundColor:
                          a.level === 'researcher'
                            ? 'rgba(59,130,246,0.15)'
                            : 'rgba(139,92,246,0.15)',
                        color:
                          a.level === 'researcher'
                            ? 'var(--accent-blue-light)'
                            : 'var(--accent-purple)',
                      }}
                    >
                      {levelLabel(a.level)}
                    </span>
                  </td>
                  <td
                    className="px-4 py-3"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {a.approverName}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                      style={{
                        backgroundColor:
                          a.result === 'approved'
                            ? 'rgba(16,185,129,0.15)'
                            : 'rgba(239,68,68,0.15)',
                        color:
                          a.result === 'approved'
                            ? 'var(--accent-green)'
                            : 'var(--accent-red)',
                      }}
                    >
                      {a.result === 'approved' ? (
                        <CheckCircle className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      {a.result === 'approved' ? '通过' : '退回'}
                    </span>
                  </td>
                  <td
                    className="px-4 py-3 max-w-[200px] truncate"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {a.comment || '-'}
                  </td>
                  <td
                    className="px-4 py-3 whitespace-nowrap"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {a.approvedAt
                      ? new Date(a.approvedAt).toLocaleString('zh-CN')
                      : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
