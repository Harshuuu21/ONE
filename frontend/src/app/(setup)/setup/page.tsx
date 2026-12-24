import { ProtectedRoute } from '@/components/layout/protected-route'
import { SetupFlow } from '@/features/setup/components/setup-flow'

export default function SetupPage() {
  return (
    <ProtectedRoute>
      <SetupFlow />
    </ProtectedRoute>
  )
}
