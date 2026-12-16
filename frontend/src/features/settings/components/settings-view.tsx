'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Shield,
  Moon,
  Bell,
  CreditCard,
  User,
  Database,
  CheckCircle2,
  ChevronRight,
  LogOut,
  Trophy,
  SlidersHorizontal,
  Briefcase,
} from 'lucide-react';
import { SceneHeader } from '@/components/common/scene-header';
import { useAuthContext } from '@/contexts/AuthProvider';
import { useRouter } from 'next/navigation';
import { ConnectedBanksSettings } from './ConnectedBanksSettings';
import { ThemeSegmentedControl } from '@/components/common/ThemeToggle';
import { DemoDataSettings } from './DemoDataSettings';
import { FinancialProfileSettings } from './FinancialProfileSettings';
import { AccountForm } from './AccountForm';
import { NotificationSettings } from './NotificationSettings';
import { SecuritySettings } from './SecuritySettings';
import { ReputationScene } from './reputation-scene';
import { SettingsService } from '../services/settings.service';
import { useResource } from '@/hooks/useResource';

export function SettingsView() {
  const [activeTab, setActiveTab] = useState('Account');
  const router = useRouter();
  const reputation = useResource('reputation', SettingsService.getReputation);
  const setup = useResource('setup-status', SettingsService.getSetupStatus);

  const { user, logout } = useAuthContext();

  const TABS = [
    { label: 'Account', icon: User, desc: 'Manage your profile and credentials' },
    { label: 'Reputation', icon: Trophy, desc: 'How your score is built and what changed it' },
    { label: 'Financial Profile', icon: Briefcase, desc: 'Professional situation, income profile, targets' },
    { label: 'Connections', icon: CreditCard, desc: 'Connected bank accounts & balances' },
    { label: 'Demo Data', icon: SlidersHorizontal, desc: 'Sample data controls and simulation reset' },
    { label: 'Permissions & Data', icon: Database, desc: 'ReBIT AA consent records and data controls' },
    { label: 'Security', icon: Shield, desc: 'Passkeys, biometrics and session security' },
    { label: 'Preferences', icon: Moon, desc: 'Appearance and interface settings' },
    { label: 'Notifications', icon: Bell, desc: 'Alerts, briefings, and reminders' },
  ];

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="pb-24">
      <SceneHeader
        eyebrow="Preferences & Privacy"
        title="Settings & Controls"
        subtitle="Full transparency and control over your ONE operating system."
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Navigation Sidebar */}
        <div className="flex flex-col gap-2 rounded-3xl border border-border bg-card p-4 h-fit">
          <div className="mb-2 px-3 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Categories</p>
          </div>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.label;
            return (
              <button
                key={tab.label}
                onClick={() => setActiveTab(tab.label)}
                className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="size-4" />
                  <span>{tab.label}</span>
                </div>
                <ChevronRight className={`size-4 transition-transform ${isActive ? 'rotate-90' : 'opacity-40'}`} />
              </button>
            );
          })}

          <div className="mt-6 border-t border-border pt-4">
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="size-4" />
              <span>Log out</span>
            </button>
          </div>
        </div>

        {/* Content Pane */}
        <div className="rounded-3xl border border-border bg-card p-6 md:p-8">
          {activeTab === 'Account' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div>
                <h3 className="font-serif text-2xl font-medium">Account Details</h3>
                <p className="text-sm text-muted-foreground mt-1">Your identity and profile on ONE</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-border p-4 bg-background">
                  <p className="text-xs text-muted-foreground">Full Name</p>
                  <p className="mt-1 font-medium">{[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Not added yet'}</p>
                </div>
                <div className="rounded-2xl border border-border p-4 bg-background">
                  <p className="text-xs text-muted-foreground">Mobile Number</p>
                  <p className="mt-1 font-medium font-mono">{user?.mobileNumber}</p>
                </div>
                <div className="rounded-2xl border border-border p-4 bg-background">
                  <p className="text-xs text-muted-foreground">Reputation Score</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-serif text-xl font-semibold text-primary">{reputation.data?.score ?? user?.reputationScore}</span>
                    <span className="text-xs text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full font-medium">
                      {reputation.data?.title ?? user?.reputationTitle}
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl border border-border p-4 bg-background">
                  <p className="text-xs text-muted-foreground">Account Status</p>
                  <div className="flex items-center gap-1.5 mt-1 text-sm font-medium text-emerald-500">
                    <CheckCircle2 className="size-4" />
                    {setup.data?.bankLinked ? 'Phone verified, bank linked' : 'Phone verified'}
                  </div>
                </div>
              </div>
              <AccountForm key={user?.id} />
            </motion.div>
          )}

          {activeTab === 'Reputation' && <ReputationScene />}

          {activeTab === 'Financial Profile' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <FinancialProfileSettings />
            </motion.div>
          )}

          {(activeTab === 'Connections' || activeTab === 'Permissions & Data') && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <ConnectedBanksSettings />
            </motion.div>
          )}

          {activeTab === 'Demo Data' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <DemoDataSettings />
            </motion.div>
          )}

          {activeTab === 'Security' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div>
                <h3 className="font-serif text-2xl font-medium">Authentication &amp; Passkeys</h3>
                <p className="text-sm text-muted-foreground mt-1">Manage biometric sign-in and active devices</p>
              </div>
              <SecuritySettings />
            </motion.div>
          )}

          {activeTab === 'Preferences' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div>
                <h3 className="font-serif text-2xl font-medium">System Preferences</h3>
                <p className="text-sm text-muted-foreground mt-1">Customize your interaction experience</p>
              </div>
              <div className="space-y-4">
                <div className="rounded-2xl border border-border p-5 bg-card space-y-3">
                  <div>
                    <p className="font-medium text-sm">Theme Appearance</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Choose between light, dark, or automatic system preferences</p>
                  </div>
                  <ThemeSegmentedControl />
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-border p-4 bg-background">
                  <div>
                    <p className="font-medium text-sm">Currency Display</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Primary currency for accounts &amp; analytics</p>
                  </div>
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-secondary">INR (₹)</span>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'Notifications' && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div>
                <h3 className="font-serif text-2xl font-medium">Notification Preferences</h3>
                <p className="text-sm text-muted-foreground mt-1">Choose what ONE tells you about</p>
              </div>
              <NotificationSettings />
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
