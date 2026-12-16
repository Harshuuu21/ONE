import { Suspense } from 'react';
import { AuthenticationFlow } from '@/features/authentication/components/AuthenticationFlow';

export default function LoginPage() {
  return (
    <Suspense>
      <AuthenticationFlow />
    </Suspense>
  );
}
