import { useEffect, useRef, useState } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import { readCommonFailure } from '../features/auth/auth.errors';
import { isApiConfigured, verifyEmail } from '../features/auth/auth.service';
import { isEmailLinkToken } from '../features/auth/auth.validation';
import { useCountdown } from '../hooks/useCountdown';
import { ApiError } from '../services/api-client';

type Status =
  | { kind: 'verifying' }
  | { kind: 'verified'; message: string }
  // afterUncertain: un intento anterior pudo haber llegado al servidor.
  | { kind: 'invalid'; afterUncertain: boolean }
  | { kind: 'failed'; message: string };

const headings: Record<Status['kind'], string> = {
  verifying: 'Verificando tu correo',
  verified: 'Correo verificado',
  invalid: 'El enlace no es válido',
  failed: 'No pudimos verificar tu correo',
};

// El servidor rechazó el enlace: no tiene sentido reintentar con el mismo.
function isInvalidLink(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === 'INVALID_VERIFICATION_TOKEN' ||
      error.code === 'VALIDATION_ERROR')
  );
}

// Sin respuesta clara no sabemos si el servidor ya consumió el token.
function isUncertain(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;

  return (
    error.kind === 'network' ||
    error.kind === 'invalid-response' ||
    (error.status ?? 0) >= 500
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

function Verification({ token }: { token: string }) {
  const [status, setStatus] = useState<Status>({ kind: 'verifying' });
  const [attempt, setAttempt] = useState(0);
  const [cooldown, setCooldown] = useCountdown();
  const uncertainRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // En StrictMode el efecto corre dos veces, pero verifyEmail comparte la
    // misma petición: solo la última ejecución actualiza la pantalla.
    let active = true;

    verifyEmail(token).then(
      (data) => {
        if (active) setStatus({ kind: 'verified', message: data.message });
      },
      (error: unknown) => {
        if (!active) return;

        if (isInvalidLink(error)) {
          setStatus({
            kind: 'invalid',
            afterUncertain: uncertainRef.current,
          });
          return;
        }

        if (isUncertain(error)) uncertainRef.current = true;

        const failure = readCommonFailure(error);
        if (failure.retryAfter) setCooldown(failure.retryAfter);
        setStatus({ kind: 'failed', message: failure.message });
      },
    );

    return () => {
      active = false;
    };
  }, [token, attempt, setCooldown]);

  // Lleva el foco al resultado para quien usa teclado o lector de pantalla.
  useEffect(() => {
    headingRef.current?.focus();
  }, [status.kind]);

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
          <HomeLink />
        </>
      )}

      {status.kind === 'invalid' && (
        <>
          <p className="welcome-description">
            {status.afterUncertain
              ? 'Es posible que tu correo ya se haya verificado en el intento anterior, porque cada enlace sirve una sola vez.'
              : 'El enlace ya se usó o venció. Los enlaces de verificación duran 30 minutos y sirven una sola vez.'}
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
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const apiReady = isApiConfigured();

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
            <HomeLink />
          </>
        )}

        {/* La key reinicia el estado si llega otro token. */}
        {apiReady && isEmailLinkToken(token) && (
          <Verification key={token} token={token} />
        )}
      </section>
    </main>
  );
}
