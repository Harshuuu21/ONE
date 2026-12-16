import { api } from '@/services/api';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

/** Answers are written from figures the engines calculated. The assistant never calculates or approves anything. */
export const ChatService = {
  history: () => api.get<ChatMessage[]>('/assistant/messages'),
  send: (content: string) => api.post<{ question: ChatMessage; reply: ChatMessage }>('/assistant/messages', { content }),
  clear: () => api.delete('/assistant/messages'),
};
