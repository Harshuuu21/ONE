import { LegalPage } from '@/features/legal/components/legal-page'
import { LEGAL_UPDATED, PRIVACY } from '@/features/legal/content'

export default function PrivacyPage() {
  return <LegalPage title="Privacy" updated={LEGAL_UPDATED} sections={PRIVACY} />
}
