'use client';

import { useState } from 'react';
import { LendingService } from '../services/community.service';
import type { CreateBorrowRequestPayload, LendingRequestItem } from '../types';
import type { CommunityState } from './useCommunity';

type Filter = 'ALL' | 'OPEN' | 'FUNDED' | 'MINE';

const isFunded = (r: LendingRequestItem) => r.status === 'FUNDED' || r.funded >= r.amount;
const FILTERS: Record<Filter, (r: LendingRequestItem) => boolean> = {
  ALL: () => true,
  OPEN: (r) => !isFunded(r),
  FUNDED: isFunded,
  MINE: (r) => Boolean(r.isOwnRequest),
};

/** Sandbox lending. Only used while the lending feature flag is on. */
export function useLending(requests: LendingRequestItem[], { run, save }: Pick<CommunityState, 'run' | 'save'>) {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [backing, setBacking] = useState<{ request: LendingRequestItem; key: string } | null>(null);
  const [isBorrowOpen, setIsBorrowOpen] = useState(false);

  return {
    filter,
    setFilter,
    requests: requests.filter(FILTERS[filter]),
    backingTarget: backing?.request ?? null,
    setBackingTarget: (request: LendingRequestItem | null) =>
      setBacking(request && { request, key: `back:${request.id}:${Date.now()}` }),
    isBorrowOpen,
    setIsBorrowOpen,
    createRequest: async (payload: CreateBorrowRequestPayload) => {
      await save('create_borrow', () => LendingService.create(payload));
      setIsBorrowOpen(false);
    },
    back: (id: string, amount: number) => save(`back_${id}`, () => LendingService.contribute(id, amount, backing!.key)),
    cancel: (id: string) => run(`cancel_${id}`, () => LendingService.cancel(id)),
    accept: (id: string) => run(`accept_${id}`, () => LendingService.accept(id)),
    repay: (id: string, installment: number) => run(`repay_${id}`, () => LendingService.repay(id, installment)),
  };
}
