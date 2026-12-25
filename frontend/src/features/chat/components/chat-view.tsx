'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Send, ArrowRight } from 'lucide-react'
import { OneOrb } from '@/components/common/one-mark'
import { SceneHeader } from '@/components/common/scene-header'
import { useAuth } from '@/hooks/useAuth'
import { useResource } from '@/hooks/useResource'
import { errorMessage } from '@/services/api'
import { ChatService, type ChatMessage } from '../services/chat.service'

const WELCOME: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: 'Hello. Ask what you spent at a shop, how much cash you have, what is due soon, or whether a plan is on track.',
  createdAt: '',
}

const formatTime = (value: string) =>
  new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

const QUICK_PROMPTS = [
  'How much can I safely spend this month?',
  'Am I on track for my trips?',
  'What did I spend on food last month?',
  'Where does my money go?',
]

export function ChatView() {
  const { user } = useAuth()
  const { data: history, setData: setHistory, error: loadError } = useResource('chat', ChatService.history)
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  const messages = [
    WELCOME,
    ...(history ?? []),
    ...(pending ? [{ id: 'pending', role: 'user' as const, content: pending, createdAt: '' }] : []),
  ]
  const isTyping = pending !== null

  useEffect(() => {
    if (messages.length > 1) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages.length])

  // The keyboard makes the page shorter, so the latest answer is brought back into view
  useEffect(() => {
    const showLatest = () => endRef.current?.scrollIntoView({ block: 'nearest' })
    window.addEventListener('resize', showLatest)
    return () => window.removeEventListener('resize', showLatest)
  }, [])

  const handleSend = async (text: string) => {
    const content = text.trim()
    if (!content || isTyping) return
    setPending(content)
    setError(null)
    setInput('')
    try {
      const { question, reply } = await ChatService.send(content)
      setHistory([...(history ?? []), question, reply])
    } catch (err) {
      setError(errorMessage(err))
      setInput(content)
    } finally {
      setPending(null)
    }
  }

  const handleClear = async () => {
    setError(null)
    try {
      await ChatService.clear()
      setHistory([])
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="flex flex-col mx-auto h-[calc(100dvh-13rem)] max-w-3xl typing:h-[calc(100dvh-5.5rem)] lg:h-[calc(100dvh-8rem)]">
      <div className="typing:hidden">
        <SceneHeader title="Ask ONE" subtitle="Questions about your own money. The answers come from your records, not guesses." />
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-2 pt-4">
        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex items-start gap-3.5 ${
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            {msg.role === 'assistant' && (
              <div className="mt-1">
                <OneOrb size={30} />
              </div>
            )}
            <div
              className={`max-w-[85%] rounded-3xl p-5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground font-medium rounded-br-sm'
                  : 'border border-border bg-card text-card-foreground shadow-sm rounded-tl-sm'
              }`}
            >
              <p className="whitespace-pre-line">{msg.content}</p>
              {msg.createdAt && (
                <span className={`block mt-2 text-[10px] ${msg.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                  {formatTime(msg.createdAt)}
                </span>
              )}
            </div>
            {msg.role === 'user' && (
              <div className="flex size-8 items-center justify-center rounded-full bg-secondary text-xs font-semibold mt-1">
                {user?.firstName?.[0]?.toUpperCase() || 'O'}
              </div>
            )}
          </motion.div>
        ))}

        {isTyping && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3">
            <OneOrb size={26} />
            <div className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground">
              <span className="animate-pulse">Thinking...</span>
            </div>
          </motion.div>
        )}
        <div ref={endRef} />
      </div>

      {(error ?? loadError) && <p className="py-2 text-sm text-destructive">{error ?? loadError}</p>}
      {history && history.length > 0 && (
        <button onClick={handleClear} className="self-end py-2 text-xs text-muted-foreground hover:text-foreground">
          Clear conversation
        </button>
      )}

      {/* Prompt Suggestions */}
      {messages.length <= 2 && (
        <div className="py-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSend(prompt)}
              className="text-sm bg-card hover:bg-secondary/80 border border-border rounded-full min-h-10 px-3.5 text-muted-foreground hover:text-foreground transition-all flex items-center gap-1.5"
            >
              <span>{prompt}</span>
              <ArrowRight className="size-3 text-muted-foreground" />
            </button>
          ))}
        </div>
      )}

      {/* Input box */}
      <div className="pt-2">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSend(input)
          }}
          className="relative flex items-center"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your money"
            aria-label="Ask about your money"
            maxLength={500}
            className="w-full rounded-2xl border border-border bg-card pl-5 pr-14 py-4 text-base outline-none focus:border-primary shadow-sm transition-colors"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={!input.trim() || isTyping}
            className="absolute right-1.5 flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-all hover:scale-105 disabled:opacity-40 disabled:pointer-events-none"
          >
            <Send className="size-4" />
          </button>
        </form>
      </div>
    </div>
  )
}

