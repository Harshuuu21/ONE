'use client'

import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, X } from 'lucide-react'
import { OneOrb } from '@/components/common/one-mark'
import { ChatService } from '@/features/chat/services/chat.service'
import { errorMessage } from '@/services/api'

const SUGGESTIONS = [
  'How am I doing this month?',
  'Am I on track with my goals?',
  'How much can I safely spend?',
  'What is due soon?',
]

export function AssistantBar() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [reply, setReply] = useState<string | null>(null)
  const [asked, setAsked] = useState<string | null>(null)
  const latest = useRef(0)

  async function ask(question: string) {
    const content = question.trim()
    if (!content) return
    const request = ++latest.current
    setOpen(true)
    setInput('')
    setAsked(content)
    setReply(null)
    const answer = await ChatService.send(content).then(
      (result) => result.reply.content,
      (error) => errorMessage(error)
    )
    if (request === latest.current) setReply(answer)
  }

  return (
    <motion.div layout className="w-full max-w-2xl">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: 16, height: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="mb-2 overflow-hidden rounded-3xl border border-border bg-card/95 p-4 shadow-lg backdrop-blur-xl"
          >
            <div className="flex items-start gap-3">
              <OneOrb size={32} thinking={asked !== null && reply === null} />
              <div className="min-h-[2.5rem] flex-1 pt-1">
                <AnimatePresence mode="wait">
                  {reply ? (
                    <motion.p
                      key="reply"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="max-h-48 overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-pretty"
                    >
                      {reply}
                    </motion.p>
                  ) : asked ? (
                    <motion.p
                      key="thinking"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-sm text-muted-foreground"
                    >
                      Thinking through your numbers…
                    </motion.p>
                  ) : (
                    <motion.p
                      key="hello"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-sm text-muted-foreground"
                    >
                      Ask about your balance, spending, goals, trips or loans.
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Close assistant"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => ask(s)}
                  className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          ask(input)
        }}
        className="flex w-full items-center gap-3 rounded-full border border-border bg-card/90 px-4 py-3 text-left shadow-lg backdrop-blur-xl transition-colors hover:border-primary/40"
      >
        <OneOrb size={26} />
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Ask ONE anything…"
          aria-label="Ask ONE"
          maxLength={500}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <button
          aria-label="Send"
          className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <ArrowUp className="size-4" />
        </button>
      </form>
    </motion.div>
  )
}
