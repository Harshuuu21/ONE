import { LegalPage } from '@/features/legal/components/legal-page'
import { DELETE_ACCOUNT, LEGAL_UPDATED } from '@/features/legal/content'

export default function DeleteAccountPage() {
  return <LegalPage title="Delete your account" updated={LEGAL_UPDATED} sections={DELETE_ACCOUNT} />
}
