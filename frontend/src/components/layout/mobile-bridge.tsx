'use client'

import { useEffect } from 'react'
import { App } from '@capacitor/app'
import { useTheme } from '@/contexts/ThemeContext'
import { OneNative } from '@/lib/native'
import { DATA_CHANGED } from '@/services/api'

/** Pages the Android back button leaves the app from. */
const TOP_PAGES = ['/dashboard', '/login', '/setup']

/** Connects the phone's back button, bars and background work to the screens. Only mounted in the Android app. */
export function MobileBridge() {
  const { resolvedTheme } = useTheme()
  useEffect(() => void OneNative.setTheme({ isDark: resolvedTheme === 'dark' }), [resolvedTheme])

  useEffect(() => {
    const refresh = () => window.dispatchEvent(new Event(DATA_CHANGED))
    const listeners = [
      App.addListener('backButton', () => {
        if (document.querySelector('[data-sheet]')) {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
          return
        }
        const path = window.location.pathname.replace(/\/$/, '')
        if (TOP_PAGES.includes(path) || window.history.length <= 1) void App.minimizeApp()
        else window.history.back()
      }),
      App.addListener('resume', refresh),
      OneNative.addListener('synced', refresh),
    ]
    return () => listeners.forEach((listener) => void listener.then((l) => l.remove()))
  }, [])
  return null
}
