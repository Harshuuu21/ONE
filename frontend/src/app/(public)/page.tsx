import { AppEntry } from '@/components/layout/app-entry'
import { LandingPage } from '@/features/landing/components/landing-page'
import { IS_MOBILE_APP } from '@/lib/native'

export default function Page() {
  return IS_MOBILE_APP ? <AppEntry /> : <LandingPage />
}
