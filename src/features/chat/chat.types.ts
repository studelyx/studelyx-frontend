// Copiado a mano del contrato docs/api/chat.yaml del backend.

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  message: string;
  history: ChatHistoryItem[];
}

export interface ChatReply {
  // Texto plano: se muestra como texto, nunca como HTML.
  reply: string;
  provider: 'gemini';
  model: string;
}
