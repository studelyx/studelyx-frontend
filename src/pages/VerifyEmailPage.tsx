import { useEffect, useRef, useState } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { readCommonFailure } from '../features/auth/auth.errors';
import { isApiConfigured, verifyEmail } from '../features/auth/auth.service';
import {
  isEmailLinkToken,
  validateEmail,
} from '../features/auth/auth.validation';
import { useResendVerification } from '../features/auth/useResendVerification';
import { useCountdown } from '../hooks/useCountdown';
import { ApiError } from '../services/api-client';

type Status =
  | { kind: 'verifying' }
  | { kind: 'verified'; message: string }
  | { kind: 'invalid' }
  | { kind: 'failed'; message: string };

const headings: Record<Status['kind'], string> = {
  verifying: 'Verificando tu correo',
  verified: 'Correo verificado',
  invalid: 'El enlace no es válido',
  failed: 'No pudimos verificar tu correo',
};

// El servidor rechazó el enlace: no tiene sentido reintentar con el mismo.
// Los errores de red, de servicio o de límite de intentos no entran aquí.
function isInvalidLink(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'INVALID_VERIFICATION_TOKEN' ||
      error.code === 'VALIDATION_ERROR')
  );
}

function HomeLink() {
  return (
    <Link className="home-link" to="/">
      Volver al inicio
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}

function LoginLink() {
  return (
    <Link className="home-link" to="/login">
      Iniciar sesión
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}

// Pide un enlace nuevo. El backend responde lo mismo exista o no la cuenta,
// y tampoco envía correo si ya está verificada: por eso el aviso queda fijo.
function ResendLinkForm() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const resend = useResendVerification();
  const emailError =
    fieldError || (resend.invalidEmail ? 'Escribe un correo válido.' : '');

  async function handleSubmit(event: { preventDefault(): void }) {
    event.preventDefault();
    if (resend.sending || resend.cooldown > 0) return;

    resend.clearMessages();

    const found = validateEmail(email);
    if (found) {
      setFieldError(found);
      document.getElementById('resend-email')?.focus();
      return;
    }

    await resend.send(email);
  }

  return (
    <section
      aria-labelledby="resend-title"
      className="mx-auto mt-10 max-w-md rounded-2xl border border-app-muted/20 bg-app-surface p-5 text-left sm:p-6"
    >
      <h2 id="resend-title" className="text-xl font-extrabold">
        Pedir otro enlace
      </h2>

      <p id="resend-hint" className="mt-2 text-sm leading-6 text-app-muted">
        Si tu cuenta todavía no está verificada, te enviaremos un enlace nuevo.
        Si no te llega, es posible que tu cuenta ya esté verificada: en ese caso
        no enviamos otro correo.
      </p>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
        <Input
          id="resend-email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          aria-describedby="resend-hint"
          value={email}
          error={emailError || undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldError('');
            resend.clearInvalidEmail();
          }}
        />

        {resend.notice && <Alert tone="success">{resend.notice}</Alert>}
        {resend.failure && <Alert tone="error">{resend.failure}</Alert>}

        <Button
          type="submit"
          className="w-full"
          disabled={resend.sending || resend.cooldown > 0}
        >
          {resend.sending
            ? 'Enviando…'
            : resend.cooldown > 0
              ? `Espera ${resend.cooldown} s`
              : 'Enviar otro enlace'}
        </Button>
      </form>
    </section>
  );
}

function Verification({
  token,
  onSettled,
}: {
  token: string;
  onSettled: () => void;
}) {
  const [status, setStatus] = useState<Status>({ kind: 'verifying' });
  const [attempt, setAttempt] = useState(0);
  const [cooldown, setCooldown] = useCountdown();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // En StrictMode el efecto corre dos veces, pero verifyEmail comparte la
    // misma petición: solo la última ejecución actualiza la pantalla.
    let active = true;

    verifyEmail(token).then(
      (data) => {
        if (!active) return;

        setStatus({ kind: 'verified', message: data.message });
        onSettled();
      },
      (error: unknown) => {
        if (!active) return;

        if (isInvalidLink(error)) {
          setStatus({ kind: 'invalid' });
          onSettled();
          return;
        }

        const failure = readCommonFailure(error);
        if (failure.retryAfter) setCooldown(failure.retryAfter);
        setStatus({ kind: 'failed', message: failure.message });
      },
    );

    return () => {
      active = false;
    };
    // onSettled no es dependencia: cambia con la URL y repetiría el envío.
  }, [token, attempt, setCooldown]);

  // Lleva el foco al resultado para quien usa teclado o lector de pantalla.
  useEffect(() => {
    headingRef.current?.focus();
  }, [status.kind]);

  // verifyEmail descarta la petición fallida: el reintento hace una nueva.
  function retry() {
    setStatus({ kind: 'verifying' });
    setAttempt((current) => current + 1);
  }

  return (
    <>
      {/* Recibe el foco para anunciarse, pero no es un control: sin marco. */}
      <h1 ref={headingRef} tabIndex={-1} className="outline-none!">
        {headings[status.kind]}
      </h1>

      {status.kind === 'verifying' && (
        <p
          role="status"
          className="welcome-description flex items-center justify-center gap-3"
        >
          <LoaderCircle
            size={20}
            className="shrink-0 animate-spin"
            aria-hidden="true"
          />
          Estamos confirmando tu correo. Esto toma unos segundos.
        </p>
      )}

      {status.kind === 'verified' && (
        <>
          <div className="mx-auto mt-8 max-w-xl text-left">
            <Alert tone="success">{status.message}</Alert>
          </div>
          <p className="welcome-description">
            Tu cuenta ya está activa. Verificar el correo no inicia sesión.
          </p>
          <LoginLink />
          <p className="mt-6">
            <Link
              to="/"
              className="font-semibold underline underline-offset-4 text-app-muted hover:text-app-text"
            >
              Volver al inicio
            </Link>
          </p>
        </>
      )}

      {status.kind === 'invalid' && (
        <>
          <p className="welcome-description">
            El enlace ya se usó o venció. Los enlaces duran 30 minutos y sirven
            una sola vez. Si ya lo abriste antes, es posible que tu cuenta ya
            esté verificada.
          </p>
          <ResendLinkForm />
          <p className="mt-8 text-sm text-app-muted">
            ¿Tu cuenta ya está verificada?{' '}
            <Link
              to="/login"
              className="font-bold underline underline-offset-4"
              style={{ color: 'var(--accent-text)' }}
            >
              Inicia sesión
            </Link>
          </p>
          <HomeLink />
        </>
      )}

      {status.kind === 'failed' && (
        <>
          <div className="mx-auto mt-8 max-w-xl text-left">
            <Alert tone="error">{status.message}</Alert>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button onClick={retry} disabled={cooldown > 0}>
              {cooldown > 0 ? `Espera ${cooldown} s` : 'Reintentar'}
            </Button>
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-app-muted/30 bg-app-surface px-5 py-3 font-semibold transition-colors hover:border-studelyx-primary"
              to="/"
            >
              Volver al inicio
            </Link>
          </div>
        </>
      )}
    </>
  );
}

export default function VerifyEmailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlToken = searchParams.get('token');
  // Se conserva en el estado para poder quitarlo de la URL.
  const [token, setToken] = useState(urlToken ?? '');
  const apiReady = isApiConfigured();

  // Si llega otro enlace, se adopta el nuevo token.
  if (urlToken !== null && urlToken !== token) {
    setToken(urlToken);
  }

  function removeToken() {
    // "replace" evita dejar el token en el historial del navegador.
    setSearchParams({}, { replace: true, preventScrollReset: true });
  }

  return (
    <main className="page-container">
      <section className="welcome-panel">
        <span className="eyebrow">Verificación de correo</span>

        {!apiReady && (
          <>
            <h1>Verificación en preparación</h1>
            <p className="welcome-description">
              Todavía no es posible verificar cuentas desde aquí. Se habilitará
              cuando la aplicación esté conectada con el servidor.
            </p>
            <HomeLink />
          </>
        )}

        {apiReady && !isEmailLinkToken(token) && (
          <>
            <h1>Enlace incompleto</h1>
            <p className="welcome-description">
              Abre el enlace directamente desde el correo de verificación. Si
              lo copiaste, revisa que esté completo.
            </p>
            <ResendLinkForm />
            <HomeLink />
          </>
        )}

        {/* La key reinicia el estado si llega otro token. */}
        {apiReady && isEmailLinkToken(token) && (
          <Verification key={token} token={token} onSettled={removeToken} />
        )}
      </section>
    </main>
  );
}
