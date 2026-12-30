import type { ChatHistoryItem, ChatRequest } from './chat.types';

// Límites del contrato de POST /chat/messages.
export const MESSAGE_MAX = 1000;
const HISTORY_MAX_PAIRS = 3;
const BODY_MAX_BYTES = 10 * 1024;

// Un intercambio completo: los mensajes que fallaron nunca llegan acá.
export interface ChatTurn {
  user: string;
  assistant: string;
}

// El servidor normaliza a NFC y quita los espacios exteriores antes de contar.
export function normalizeMessage(text: string): string {
  return text.normalize('NFC').trim();
}

// Caracteres Unicode, no unidades de JavaScript: un emoji cuenta como uno.
export function countCharacters(text: string): number {
  return Array.from(text).length;
}

// Recorta solo lo que se envía: en pantalla la respuesta queda completa.
function toHistoryContent(text: string): string {
  return normalizeMessage(
    Array.from(normalizeMessage(text)).slice(0, MESSAGE_MAX).join(''),
  );
}

function bodyBytes(body: ChatRequest): number {
  return new TextEncoder().encode(JSON.stringify(body)).length;
}

// Arma el cuerpo con hasta 3 pares user/assistant, empezando por user. Si el
// JSON supera 10 KiB en bytes UTF-8, quita los pares más viejos.
export function buildChatRequest(message: string, turns: ChatTurn[]): ChatRequest {
  let pairs = turns
    .slice(-HISTORY_MAX_PAIRS)
    .map((turn) => ({
      user: toHistoryContent(turn.user),
      assistant: toHistoryContent(turn.assistant),
    }))
    .filter((pair) => pair.user && pair.assistant);

  const toBody = (): ChatRequest => ({
    message: normalizeMessage(message),
    history: pairs.flatMap<ChatHistoryItem>((pair) => [
      { role: 'user', content: pair.user },
      { role: 'assistant', content: pair.assistant },
    ]),
  });

  let body = toBody();
  while (pairs.length > 0 && bodyBytes(body) > BODY_MAX_BYTES) {
    pairs = pairs.slice(1);
    body = toBody();
  }

  return body;
}
