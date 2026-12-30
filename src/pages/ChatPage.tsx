import { useEffect, useRef } from 'react';
import { Bot, Info, LoaderCircle, RotateCcw, Send } from 'lucide-react';

import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import { useChat } from '../contexts/ChatContext';
import {
  countCharacters,
  MESSAGE_MAX,
  normalizeMessage,
} from '../features/chat/chat.limits';

const SUGGESTIONS = [
  '¿Qué es un tipo de cambio?',
  '¿En qué se diferencian el USD, el ARS, el COP y el PEN?',
  '¿Qué significa comprar o vender una moneda?',
  '¿Cómo funciona Studelyx?',
];

export default function ChatPage() {
  const { messages, draft, setDraft, sending, error, cooldown, send, reset } =
    useChat();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const length = countCharacters(normalizeMessage(draft));
  const tooLong = length > MESSAGE_MAX;
  const blocked = sending || cooldown > 0;
  const lastReply = [...messages].reverse().find((item) => item.role === 'assistant');

  // Lleva a la vista el último mensaje.
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [messages.length, sending]);

  function submit() {
    if (blocked || length === 0) return;
    void send();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex items-center gap-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          <Bot size={32} aria-hidden="true" style={{ color: 'var(--accent-text)' }} />
          Studelyx AI
        </h1>

        {(messages.length > 0 || sending) && (
          <Button
            variant="secondary"
            size="sm"
            className="gap-2"
            onClick={() => {
              reset();
              inputRef.current?.focus();
            }}
          >
            <RotateCcw size={18} aria-hidden="true" />
            Nueva conversación
          </Button>
        )}
      </div>

      <div
        id="chat-notice"
        className="mt-6 flex items-start gap-3 rounded-2xl border border-app-muted/20 bg-app-surface p-4 text-sm leading-6"
      >
        <Info size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          Tus mensajes se envían a Google Gemini para generar la respuesta. No
          incluyas datos personales ni contraseñas. Las respuestas son
          educativas y pueden tener errores.
        </p>
      </div>

      {messages.length === 0 && !sending && (
        <section aria-labelledby="suggestions-title" className="mt-8">
          <h2 id="suggestions-title" className="text-base font-bold">
            Puedes empezar con una de estas preguntas
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((suggestion) => (
              <li key={suggestion}>
                <button
                  type="button"
                  className="min-h-11 w-full rounded-xl border border-app-muted/30 bg-app-surface px-4 py-3 text-left text-sm font-semibold transition-colors hover:border-studelyx-primary disabled:cursor-not-allowed disabled:opacity-55"
                  disabled={blocked}
                  onClick={() => void send(suggestion)}
                >
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(messages.length > 0 || sending) && (
        <ol aria-label="Conversación" className="mt-8 space-y-4">
          {messages.map((item) => (
            <li
              key={item.id}
              className={
                item.role === 'user'
                  ? 'ml-auto max-w-[85%] rounded-2xl bg-studelyx-mint px-4 py-3 text-black'
                  : 'mr-auto max-w-[85%] rounded-2xl border border-app-muted/20 bg-app-surface px-4 py-3'
              }
            >
              <p className="text-xs font-bold">
                {item.role === 'user' ? 'Tú' : 'Studelyx AI'}
              </p>
              {/* Texto plano: React lo escapa, nunca se interpreta como HTML. */}
              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">
                {item.text}
              </p>
            </li>
          ))}
        </ol>
      )}

      {sending && (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm text-app-muted">
          <LoaderCircle
            size={18}
            className="shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          Escribiendo respuesta…
        </p>
      )}

      {/* Anuncia cada respuesta nueva al lector de pantalla. */}
      <div aria-live="polite" className="sr-only">
        {lastReply && !sending ? `Studelyx AI respondió: ${lastReply.text}` : ''}
      </div>

      <div ref={endRef} />

      <form
        noValidate
        className="mt-6 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {error && <Alert tone="error">{error}</Alert>}

        <div className="ui-field">
          <label className="ui-field__label" htmlFor="chat-message">
            Tu mensaje
          </label>
          <textarea
            ref={inputRef}
            id="chat-message"
            rows={3}
            className="ui-field__input resize-y"
            // readOnly y no disabled: mientras se envía no se pierde el foco.
            readOnly={sending}
            value={draft}
            aria-describedby="chat-notice chat-hint"
            aria-invalid={tooLong ? true : undefined}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter envía; Shift+Enter hace un salto de línea.
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <p
            id="chat-hint"
            className={`text-xs ${tooLong ? 'text-[var(--danger)]' : 'text-app-muted'}`}
          >
            {length} de {MESSAGE_MAX} caracteres. Enter envía y Shift+Enter
            hace un salto de línea.
          </p>
        </div>

        <Button
          type="submit"
          className="w-full gap-2 sm:w-auto"
          disabled={blocked || length === 0 || tooLong}
        >
          <Send size={18} aria-hidden="true" />
          {sending
            ? 'Enviando…'
            : cooldown > 0
              ? `Espera ${cooldown} s`
              : 'Enviar'}
        </Button>
      </form>
    </main>
  );
}
