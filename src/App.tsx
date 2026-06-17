import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { useEffect } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import Dashboard from '@/pages/Dashboard'
import TaskList from '@/pages/Tasks/TaskList'
import NewTask from '@/pages/Tasks/NewTask'
import TaskDetail from '@/pages/TaskDetail/TaskDetail'
import Results from '@/pages/Results/Results'
import Approvals from '@/pages/Approvals/Approvals'
import Warnings from '@/pages/Warnings/Warnings'
import Recommendations from '@/pages/Recommendations/Recommendations'
import { seedDatabase } from '@/db'
import { useCrystalStore } from '@/stores'

export default function App() {
  const loadTasks = useCrystalStore((s) => s.loadTasks)
  const loadWarnings = useCrystalStore((s) => s.loadWarnings)
  const loadFormulas = useCrystalStore((s) => s.loadFormulas)
  const loadRecommendations = useCrystalStore((s) => s.loadRecommendations)
  const loadPendingApprovals = useCrystalStore((s) => s.loadPendingApprovals)
  const loadDailyStats = useCrystalStore((s) => s.loadDailyStats)
  const loadScaleUpRecords = useCrystalStore((s) => s.loadScaleUpRecords)

  useEffect(() => {
    seedDatabase().then(() => {
      loadTasks()
      loadWarnings()
      loadFormulas()
      loadRecommendations()
      loadPendingApprovals()
      loadDailyStats()
      loadScaleUpRecords()
    })
  }, [])

  return (
    <Router>
      <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
        <Sidebar />
        <div className="flex-1 ml-56 transition-all duration-300">
          <Header />
          <main className="p-6">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/tasks" element={<TaskList />} />
              <Route path="/tasks/new" element={<NewTask />} />
              <Route path="/tasks/:id" element={<TaskDetail />} />
              <Route path="/tasks/:id/results" element={<Results />} />
              <Route path="/approvals" element={<Approvals />} />
              <Route path="/warnings" element={<Warnings />} />
              <Route path="/recommendations" element={<Recommendations />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  )
}
