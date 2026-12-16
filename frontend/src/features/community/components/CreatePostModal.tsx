'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import type { CommunityTopic, CreatePostPayload } from '../types';

const POST_TOPICS: Array<Exclude<CommunityTopic, 'All'>> = [
  'Mindset',
  'Goals',
  'Community',
  'Trips',
  'Debt',
];

interface CreatePostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreatePostPayload) => Promise<void>;
  submitting: boolean;
}

export function CreatePostModal({ isOpen, onClose, onSubmit, submitting }: CreatePostModalProps) {
  const [topic, setTopic] = useState<Exclude<CommunityTopic, 'All'>>('Goals');
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 4) {
      setError('Please enter a title of at least 4 characters.');
      return;
    }
    if (excerpt.trim().length < 10) {
      setError('Please share at least a short paragraph (10+ characters).');
      return;
    }
    try {
      await onSubmit({
        topic,
        title: title.trim(),
        excerpt: excerpt.trim(),
      });
      setTitle('');
      setExcerpt('');
      setTopic('Goals');
    } catch (err: any) {
      setError(err?.message || 'Unable to publish story.');
    }
  };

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
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h3 className="font-serif text-xl font-medium">Share with the Community</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Share a lesson, milestone, or practical approach that helped you.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Topic</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {POST_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        topic === t
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Headline *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. How I built a 6-month buffer in a year"
                  className="mt-1.5 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground">Your Story *</label>
                <textarea
                  rows={4}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="What changed your habit, what worked, and what would you tell someone starting today?"
                  className="mt-1.5 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary resize-none"
                  required
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-destructive">{error}</p>
              )}

              <div className="flex justify-end gap-3 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full px-5 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
                >
                  {submitting ? 'Publishing...' : 'Publish Story'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
