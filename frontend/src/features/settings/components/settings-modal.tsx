'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Settings, X, Shield, Moon, Bell, CreditCard, User, Database, SlidersHorizontal } from 'lucide-react'
import { useAuthContext } from '@/contexts/AuthProvider'
import { AccountForm } from './AccountForm'
import { ConnectedBanksSettings } from './ConnectedBanksSettings'
import { DemoDataSettings } from './DemoDataSettings'
import { NotificationSettings } from './NotificationSettings'
import { SecuritySettings } from './SecuritySettings'
import { ThemeSegmentedControl } from '@/components/common/ThemeToggle'

export function SettingsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState('Account')
  const { user } = useAuthContext()
  
  const TABS = [
    { label: 'Account', icon: User },
    { label: 'Demo Data', icon: SlidersHorizontal },
    { label: 'Preferences', icon: Moon },
    { label: 'Notifications', icon: Bell },
    { label: 'Security', icon: Shield },
    { label: 'Connections', icon: CreditCard },
    { label: 'Permissions & Data', icon: Database },
  ]

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-3xl border border-border bg-card shadow-2xl flex h-[600px] max-h-[80vh]"
          >
            {/* Sidebar */}
            <div className="w-1/3 border-r border-border bg-background p-4 flex flex-col">
              <div className="flex items-center gap-2 font-medium mb-6 px-2 pt-2">
                <Settings className="size-5" />
                <span>Settings</span>
              </div>
              <nav className="flex flex-col gap-1">
                {TABS.map((item, i) => {
                  const Icon = item.icon
                  const isActive = activeTab === item.label
                  return (
                    <button 
                      key={i} 
                      onClick={() => setActiveTab(item.label)}
                      className={`flex items-center gap-3 rounded-xl p-3 text-sm font-medium transition-colors ${isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
                    >
                      <Icon className="size-4" />
                      {item.label}
                    </button>
                  )
                })}
              </nav>
            </div>

            {/* Content area */}
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between border-b border-border p-4">
                <h3 className="font-medium">{activeTab} Overview</h3>
                <button onClick={onClose} className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <X className="size-4" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6">
                {activeTab === 'Account' && <AccountForm key={user?.id} />}
                {(activeTab === 'Connections' || activeTab === 'Permissions & Data') && <ConnectedBanksSettings />}
                {activeTab === 'Security' && <SecuritySettings />}
                {activeTab === 'Notifications' && <NotificationSettings />}

                {activeTab === 'Demo Data' && (
                  <DemoDataSettings />
                )}

                {activeTab === 'Preferences' && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-sm font-semibold">Theme & Appearance</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">Switch between light mode, dark mode, or follow your operating system</p>
                    </div>
                    <div className="rounded-2xl border border-border bg-background p-4 space-y-3">
                      <p className="text-xs font-medium text-foreground">Theme Mode</p>
                      <ThemeSegmentedControl />
                    </div>
                  </div>
                )}

              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
