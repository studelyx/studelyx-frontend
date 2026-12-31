import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { LOGIN_PATH } from '../app/paths';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import PasswordInput from '../components/ui/PasswordInput';
import { useAuth } from '../contexts/AuthContext';
import { readCommonFailure } from '../features/auth/auth.errors';
import { isApiConfigured, resetPassword } from '../features/auth/auth.service';
import {
  countPasswordCharacters,
  getPasswordHint,
  isEmailLinkToken,
  validatePassword,
} from '../features/auth/auth.validation';
import { useCountdown } from '../hooks/useCountdown';
import { ApiError } from '../services/api-client';

function ForgotLink({ children }: { children: string }) {
  return (
    <Link
      to="/forgot-password"
      className="font-bold underline underline-offset-4"
      style={{ color: 'var(--accent-text)' }}
    >
      {children}
    </Link>
  );
}

function InvalidLink() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="mt-7 space-y-4">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl font-extrabold outline-none!"
      >
        El enlace no es válido
      </h2>
      <p className="text-base leading-7 text-app-muted">
        El enlace ya se usó, venció o está incompleto. Los enlaces duran 30
        minutos y sirven una sola vez. Si ya cambiaste tu contraseña, inicia
        sesión con la nueva.
      </p>
      <p className="text-sm">
        <ForgotLink>Pedir un enlace nuevo</ForgotLink>
      </p>
    </div>
  );
}

function ResetForm({
  token,
  onInvalid,
}: {
  token: string;
  onInvalid: () => void;
}) {
  const { discardAfterPasswordReset } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useCountdown();
  // El ref bloquea el doble envío: el enlace sirve una sola vez.
  const sendingRef = useRef(false);

  async function handleSubmit(event: { preventDefault(): void }) {
    event.preventDefault();
    if (sendingRef.current || cooldown > 0) return;

    setFormError('');
    const found = validatePassword(password);
    if (found) {
      setFieldError(found);
      document.getElementById('reset-password')?.focus();
      return;
    }

    sendingRef.current = true;
    setSending(true);

    try {
      await resetPassword(token, password);
      // No inicia sesión: se descarta la de este navegador y se avisa a las
      // otras pestañas. "replace" saca el enlace con el token del historial.
      discardAfterPasswordReset();
      void navigate(LOGIN_PATH, { replace: true });
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'INVALID_PASSWORD_RESET_TOKEN'
      ) {
        onInvalid();
        return;
      }

      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
        // Los problemas del enlace llegan como INVALID_PASSWORD_RESET_TOKEN.
        // Aquí se rechazó lo enviado: el enlace se conserva para reintentar,
        // venga o no el detalle del campo.
        const detail = error.details.find((item) => item.field === 'newPassword');
        setFieldError(
          detail?.message ??
            'El servidor no aceptó esta contraseña. Prueba con otra.',
        );
        document.getElementById('reset-password')?.focus();
        return;
      }

      // Red, 503 o demasiados intentos: el enlace se conserva para reintentar.
      const failure = readCommonFailure(error);
      setFormError(failure.message);
      if (failure.retryAfter) setCooldown(failure.retryAfter);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-7 max-w-xl">
      <fieldset disabled={sending} className="min-w-0 space-y-5">
        <PasswordInput
          id="reset-password"
          label="Contraseña nueva"
          autoComplete="new-password"
          value={password}
          error={fieldError || undefined}
          onChange={(event) => {
            setPassword(event.target.value);
            setFieldError('');
          }}
          hint={
            <>
              <ShieldCheck
                size={16}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
                style={{ color: 'var(--accent-text)' }}
              />
              <span>{getPasswordHint(countPasswordCharacters(password))}</span>
            </>
          }
        />

        {formError && <Alert tone="error">{formError}</Alert>}

        <Button type="submit" className="w-full" disabled={cooldown > 0}>
          {sending
            ? 'Guardando…'
            : cooldown > 0
              ? `Espera ${cooldown} s`
              : 'Guardar contraseña nueva'}
        </Button>
      </fieldset>

      <p className="mt-6 text-sm text-app-muted">
        Al guardarla se cierran las sesiones abiertas en todos tus dispositivos.
      </p>
    </form>
  );
}

export default function ResetPasswordPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlToken = searchParams.get('token');
  // Se conserva en el estado para poder quitarlo de la URL.
  const [token] = useState(urlToken ?? '');
  const [invalid, setInvalid] = useState(!isEmailLinkToken(token));

  function markInvalid() {
    setInvalid(true);
    // "replace" evita dejar el token en el historial del navegador.
    setSearchParams({}, { replace: true, preventScrollReset: true });
  }

  // Un enlace con formato incorrecto tampoco se deja en la URL.
  useEffect(() => {
    if (urlToken !== null && !isEmailLinkToken(urlToken)) {
      setSearchParams({}, { replace: true, preventScrollReset: true });
    }
  }, [urlToken, setSearchParams]);

  return (
    <main className="min-h-[calc(100svh-84px)] bg-app-background px-5 py-14 sm:py-20">
      <section className="mx-auto min-w-0 max-w-xl">
        <div className="flex flex-col items-start gap-8 sm:gap-10">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-muted/20 bg-app-surface px-4 py-2 text-xs font-bold leading-5">
            <KeyRound size={17} className="shrink-0" aria-hidden="true" />
            RECUPERAR CONTRASEÑA
          </span>

          <h1 className="text-4xl font-extrabold leading-[1.3] tracking-tight sm:text-5xl sm:leading-tight">
            Elige una contraseña nueva
          </h1>
        </div>

        {!isApiConfigured() ? (
          <div
            role="status"
            className="mt-7 rounded-2xl border border-app-muted/20 bg-app-surface p-5"
          >
            <p className="font-bold">Recuperación en preparación</p>
            <p className="mt-2 text-sm leading-7 text-app-muted">
              Todavía no es posible cambiar la contraseña en esta versión de la
              aplicación.
            </p>
          </div>
        ) : invalid ? (
          <InvalidLink />
        ) : (
          <ResetForm token={token} onInvalid={markInvalid} />
        )}

        <Link
          to="/login"
          className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-studelyx-primary px-5 py-3 font-semibold text-black transition-[filter] hover:brightness-95 active:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-studelyx-primary"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Volver a iniciar sesión
        </Link>
      </section>
    </main>
  );
}
