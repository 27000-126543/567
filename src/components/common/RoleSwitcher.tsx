import { useState, useRef, useEffect } from 'react'
import { useCrystalStore } from '@/stores'
import { ROLE_LABELS, type UserRole, type User } from '@/types'
import { ChevronDown, User as UserIcon, Users } from 'lucide-react'

const userPresets: Record<UserRole, Omit<User, 'email' | 'createdAt'>> = {
  engineer: { id: 'u1', name: '张工', role: 'engineer' },
  researcher: { id: 'u2', name: '李研', role: 'researcher' },
  manager: { id: 'u3', name: '王经理', role: 'manager' },
  scientist: { id: 'u4', name: '陈首席', role: 'scientist' },
  admin: { id: 'u5', name: '管理员', role: 'admin' },
}

export default function RoleSwitcher() {
  const [isOpen, setIsOpen] = useState(false)
  const currentUser = useCrystalStore((s) => s.currentUser)
  const setCurrentUser = useCrystalStore((s) => s.setCurrentUser)
  const loadTasks = useCrystalStore((s) => s.loadTasks)
  const loadPendingApprovals = useCrystalStore((s) => s.loadPendingApprovals)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleRoleChange = async (role: UserRole) => {
    const preset = userPresets[role]
    const user: User = {
      ...preset,
      email: `${preset.id}@crystal.com`,
      createdAt: '2025-01-01T00:00:00Z',
    }
    setCurrentUser(user)
    await loadTasks()
    await loadPendingApprovals()
    setIsOpen(false)
  }

  const roles: UserRole[] = ['engineer', 'researcher', 'manager', 'scientist', 'admin']

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors text-sm"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          color: 'var(--text-primary)',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = 'var(--accent-blue)'
        }}
        onMouseLeave={(e) => {
          if (!isOpen) {
            e.currentTarget.style.borderColor = 'var(--border-color)'
          }
        }}
      >
        <UserIcon size={16} style={{ color: 'var(--accent-blue)' }} />
        <div className="flex flex-col items-start text-left">
          <span className="font-medium leading-tight">{currentUser.name}</span>
          <span className="text-xs leading-tight" style={{ color: 'var(--text-muted)' }}>
            {ROLE_LABELS[currentUser.role]}
          </span>
        </div>
        <ChevronDown
          size={16}
          style={{
            color: 'var(--text-muted)',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}
        />
      </button>

      {isOpen && (
        <div
          className="absolute right-0 mt-1 w-56 rounded-lg shadow-xl z-50 overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            className="px-3 py-2 text-xs font-medium border-b"
            style={{
              color: 'var(--text-muted)',
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-tertiary)',
            }}
          >
            <div className="flex items-center gap-2">
              <Users size={12} />
              <span>切换角色（演示用）</span>
            </div>
          </div>
          <div className="py-1">
            {roles.map((role) => {
              const preset = userPresets[role]
              const isActive = currentUser.role === role
              return (
                <button
                  key={role}
                  onClick={() => handleRoleChange(role)}
                  className="w-full px-3 py-2 text-left flex items-center gap-3 text-sm transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-blue-alpha)' : 'transparent',
                    color: isActive ? 'var(--accent-blue)' : 'var(--text-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'
                      e.currentTarget.style.color = 'var(--text-primary)'
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      e.currentTarget.style.backgroundColor = 'transparent'
                      e.currentTarget.style.color = 'var(--text-secondary)'
                    }
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-blue)' : 'var(--bg-tertiary)',
                      color: isActive ? 'white' : 'var(--text-muted)',
                    }}
                  >
                    {preset.name.charAt(0)}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{preset.name}</div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {ROLE_LABELS[role]}
                    </div>
                  </div>
                  {isActive && (
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: 'var(--accent-blue)' }}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
