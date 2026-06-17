import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  FlaskConical,
  PlusCircle,
  FileCheck,
  AlertTriangle,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  Beaker,
} from 'lucide-react'
import { useState } from 'react'
import { useCrystalStore } from '@/stores'
import { ROLE_LABELS } from '@/types'

const navItems = [
  { path: '/', label: '总览看板', icon: LayoutDashboard },
  { path: '/tasks', label: '模拟任务', icon: FlaskConical },
  { path: '/tasks/new', label: '新建任务', icon: PlusCircle },
  { path: '/approvals', label: '审批中心', icon: FileCheck },
  { path: '/warnings', label: '预警中心', icon: AlertTriangle },
  { path: '/recommendations', label: '智能推荐', icon: Lightbulb },
]

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const currentUser = useCrystalStore((s) => s.currentUser)
  const warnings = useCrystalStore((s) => s.warnings)
  const activeWarnings = warnings.filter((w) => w.status === 'active').length

  return (
    <aside
      className={`fixed top-0 left-0 h-screen z-40 flex flex-col transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-56'
      }`}
      style={{ backgroundColor: 'var(--bg-secondary)', borderRight: '1px solid var(--border-color)' }}
    >
      <div className="flex items-center gap-3 px-4 h-16 shrink-0" style={{ borderBottom: '1px solid var(--border-color)' }}>
        <Beaker size={24} style={{ color: 'var(--accent-blue)' }} />
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="text-sm font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>结晶过程模拟</h1>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>晶型调控优化平台</p>
          </div>
        )}
      </div>

      <nav className="flex-1 py-3 overflow-y-auto scrollbar-thin">
        {navItems.map((item) => {
          const isActive = item.path === '/'
            ? location.pathname === '/'
            : location.pathname.startsWith(item.path)
          const Icon = item.icon

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 mx-2 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 relative ${
                isActive
                  ? 'text-white'
                  : ''
              }`}
              style={{
                backgroundColor: isActive ? 'var(--accent-blue)' : 'transparent',
                color: isActive ? '#fff' : 'var(--text-secondary)',
              }}
              onMouseEnter={(e) => {
                if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--bg-tertiary)'
              }}
              onMouseLeave={(e) => {
                if (!isActive) (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'
              }}
            >
              <Icon size={18} />
              {!collapsed && <span>{item.label}</span>}
              {item.path === '/warnings' && activeWarnings > 0 && (
                <span
                  className="absolute right-2 w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--accent-red)' }}
                >
                  {activeWarnings}
                </span>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div
        className="shrink-0 px-3 py-3"
        style={{ borderTop: '1px solid var(--border-color)' }}
      >
        {!collapsed && (
          <div className="px-2 py-2 rounded-lg mb-2" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
            <p className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{currentUser.name}</p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{ROLE_LABELS[currentUser.role]}</p>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center py-1.5 rounded-lg text-sm transition-colors"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--bg-tertiary)'}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
    </aside>
  )
}
