import { LegalPage } from '@/features/legal/components/legal-page'
import { LEGAL_UPDATED, TERMS } from '@/features/legal/content'

export default function TermsPage() {
  return <LegalPage title="Terms" updated={LEGAL_UPDATED} sections={TERMS} />
}
