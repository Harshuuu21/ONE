import React, { Suspense } from 'react';
import { AAGatewaySimulator } from '@/features/account-aggregator/components/AAGatewaySimulator';

export default function AAGatewayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground text-sm">
          Loading Account Aggregator Portal...
        </div>
      }
    >
      <AAGatewaySimulator />
    </Suspense>
  );
}

