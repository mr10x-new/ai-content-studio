'use client'

import { useState } from 'react'
import Sidebar from '@/components/Sidebar'
import DashboardOverview from '@/components/DashboardOverview'
import ChannelsPage from '@/components/ChannelsPage'
import JobsPage from '@/components/JobsPage'
import SettingsPage from '@/components/SettingsPage'

export type Page = 'dashboard' | 'channels' | 'jobs' | 'settings'

export default function Home() {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard')

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <DashboardOverview onNavigate={setCurrentPage} />
      case 'channels': return <ChannelsPage />
      case 'jobs': return <JobsPage />
      case 'settings': return <SettingsPage />
      default: return <DashboardOverview onNavigate={setCurrentPage} />
    }
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg-primary)' }}>
      <Sidebar currentPage={currentPage} onNavigate={setCurrentPage} />
      <main className="flex-1 overflow-y-auto">
        {renderPage()}
      </main>
    </div>
  )
}
