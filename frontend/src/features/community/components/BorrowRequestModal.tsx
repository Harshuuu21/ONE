'use client';

import { motion, AnimatePresence } from 'motion/react';
import { X, HandHeart } from 'lucide-react';
import { BorrowingRequest } from '../borrowing/borrowing-request';
import type { CreateBorrowRequestPayload } from '../types';

interface BorrowRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateBorrowRequestPayload) => Promise<void>;
}

export function BorrowRequestModal({ isOpen, onClose, onSubmit }: BorrowRequestModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 12, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border pb-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <HandHeart className="size-5" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-medium">Request Community Lending</h3>
                  <p className="text-xs text-muted-foreground">
                    Backed by peer trust and your financial reputation score.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <BorrowingRequest onSubmitPayload={onSubmit} onCancel={onClose} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
