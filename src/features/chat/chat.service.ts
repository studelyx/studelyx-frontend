import type { ApiData } from '../auth/auth.types';
import { authorizedRequest } from '../auth/session';
import type { ChatReply, ChatRequest } from './chat.types';

// El servidor no guarda mensajes: la conversación la manda el frontend.
export async function sendChatMessage(body: ChatRequest): Promise<ChatReply> {
  const response = await authorizedRequest<ApiData<ChatReply>>(
    '/chat/messages',
    { method: 'POST', body },
  );

  return response.data;
}
