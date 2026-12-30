import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Outlet } from 'react-router';

import { readCommonFailure } from '../features/auth/auth.errors';
import {
  isSessionEndedError,
  SessionChangedError,
} from '../features/auth/session';
import {
  buildChatRequest,
  countCharacters,
  MESSAGE_MAX,
  normalizeMessage,
  type ChatTurn,
} from '../features/chat/chat.limits';
import { sendChatMessage } from '../features/chat/chat.service';
import { useCountdown } from '../hooks/useCountdown';
import { ApiError } from '../services/api-client';

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  text: string;
}

interface ChatContextValue {
  messages: ChatMessage[];
  // Texto del campo: se conserva al ir y volver entre páginas y tras un error.
  draft: string;
  setDraft: (text: string) => void;
  sending: boolean;
  error: string;
  cooldown: number;
  send: (text?: string) => Promise<void>;
  reset: () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

function readChatFailure(error: unknown): { message: string; retryAfter?: number } {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'CHAT_UNAVAILABLE':
        return {
          message:
            'Studelyx AI no está disponible por ahora. Inténtalo más tarde.',
        };
      case 'CHAT_RESPONSE_BLOCKED':
        return {
          message:
            'No pudimos responder a ese mensaje. Prueba reformularlo con otras palabras.',
        };
      case 'VALIDATION_ERROR':
        return {
          message: `Revisa tu mensaje: debe tener entre 1 y ${MESSAGE_MAX} caracteres.`,
        };
      case 'NETWORK_ERROR':
        return {
          message:
            'No pudimos conectar con el servidor. Revisa tu conexión y vuelve a enviarlo.',
        };
    }
  }

  return readCommonFailure(error);
}

// Pares completos, en orden: los mensajes que fallaron no se guardan.
function toTurns(messages: ChatMessage[]): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (let i = 0; i + 1 < messages.length; i += 2) {
    const user = messages[i];
    const assistant = messages[i + 1];
    if (user.role === 'user' && assistant.role === 'assistant') {
      turns.push({ user: user.text, assistant: assistant.text });
    }
  }
  return turns;
}

// La conversación vive solo en memoria, dentro de las rutas con sesión: al
// cerrar sesión o cambiar de cuenta este componente se desmonta y se borra.
export function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useCountdown();
  // El ref bloquea el doble envío antes de que React vuelva a dibujar.
  const sendingRef = useRef(false);
  // Cambia con "Nueva conversación": una respuesta vieja se descarta.
  const generationRef = useRef(0);
  const nextIdRef = useRef(1);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const send = useCallback(
    async (text?: string) => {
      const raw = text ?? draft;
      const message = normalizeMessage(raw);
      if (sendingRef.current || cooldown > 0 || !message) return;

      if (countCharacters(message) > MESSAGE_MAX) {
        setError(
          `Tu mensaje tiene ${countCharacters(message)} caracteres: el máximo es ${MESSAGE_MAX}.`,
        );
        return;
      }

      const generation = generationRef.current;
      const previous = messagesRef.current;
      const userMessage: ChatMessage = {
        id: nextIdRef.current++,
        role: 'user',
        text: message,
      };

      sendingRef.current = true;
      setSending(true);
      setError('');
      setMessages([...previous, userMessage]);
      if (text === undefined) setDraft('');

      try {
        const data = await sendChatMessage(
          buildChatRequest(message, toTurns(previous)),
        );
        if (generationRef.current !== generation) return;

        setMessages((current) => [
          ...current,
          { id: nextIdRef.current++, role: 'assistant', text: data.reply },
        ]);
      } catch (failure) {
        if (generationRef.current !== generation) return;

        // El mensaje que falló sale de la conversación. Si se había escrito,
        // vuelve al campo; si era una pregunta sugerida, el borrador no se toca.
        setMessages(previous);
        if (text === undefined) setDraft(raw);

        // La sesión cambió o terminó: la sesión ya se encarga de la pantalla.
        if (failure instanceof SessionChangedError || isSessionEndedError(failure)) {
          return;
        }

        const result = readChatFailure(failure);
        setError(result.message);
        if (result.retryAfter) setCooldown(result.retryAfter);
      } finally {
        if (generationRef.current === generation) {
          sendingRef.current = false;
          setSending(false);
        }
      }
    },
    [draft, cooldown, setCooldown],
  );

  const reset = useCallback(() => {
    generationRef.current += 1;
    sendingRef.current = false;
    setSending(false);
    setMessages([]);
    setError('');
  }, []);

  const value = useMemo<ChatContextValue>(
    () => ({ messages, draft, setDraft, sending, error, cooldown, send, reset }),
    [messages, draft, sending, error, cooldown, send, reset],
  );

  return <ChatContext value={value}>{children}</ChatContext>;
}

// Envuelve las páginas con sesión que comparten la conversación.
export function ChatScope() {
  return (
    <ChatProvider>
      <Outlet />
    </ChatProvider>
  );
}

export function useChat(): ChatContextValue {
  const value = useContext(ChatContext);
  if (!value) throw new Error('useChat necesita estar dentro de ChatProvider.');
  return value;
}
