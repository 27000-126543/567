import { useLocation, Link } from 'react-router-dom'
import { Bell, ChevronRight } from 'lucide-react'
import { useCrystalStore } from '@/stores'
import RoleSwitcher from '@/components/common/RoleSwitcher'

const routeLabels: Record<string, string> = {
  '': '总览看板',
  tasks: '模拟任务',
  new: '新建任务',
  approvals: '审批中心',
  warnings: '预警中心',
  recommendations: '智能推荐',
  results: '模拟结果',
}

export default function Header() {
  const location = useLocation()
  const warnings = useCrystalStore((s) => s.warnings)
  const activeWarnings = warnings.filter((w) => w.status === 'active').length

  const segments = location.pathname.split('/').filter(Boolean)
  const breadcrumbs = segments.map((seg, idx) => {
    const path = '/' + segments.slice(0, idx + 1).join('/')
    return { label: routeLabels[seg] || seg, path }
  })

  return (
    <header
      className="h-14 flex items-center justify-between px-6 sticky top-0 z-30"
      style={{
        backgroundColor: 'rgba(15, 23, 41, 0.85)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--border-color)',
      }}
    >
      <div className="flex items-center gap-1 text-sm">
        <Link to="/" style={{ color: 'var(--text-muted)' }} className="hover:underline">首页</Link>
        {breadcrumbs.map((crumb) => (
          <span key={crumb.path} className="flex items-center gap-1">
            <ChevronRight size={12} style={{ color: 'var(--text-muted)' }} />
            <Link
              to={crumb.path}
              style={{ color: 'var(--text-secondary)' }}
              className="hover:underline"
            >
              {crumb.label}
            </Link>
          </span>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <RoleSwitcher />
        <div className="w-px h-6" style={{ backgroundColor: 'var(--border-color)' }} />
        <Link
          to="/warnings"
          className="relative p-2 rounded-lg transition-colors"
          style={{ color: 'var(--text-secondary)' }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--bg-tertiary)'}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
        >
          <Bell size={18} />
          {activeWarnings > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 w-4 h-4 flex items-center justify-center rounded-full text-xs font-bold text-white animate-pulse-warning"
              style={{ backgroundColor: 'var(--accent-amber)', fontSize: '9px' }}
            >
              {activeWarnings}
            </span>
          )}
        </Link>
      </div>
    </header>
  )
}
