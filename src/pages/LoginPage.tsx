import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router';

import { readRedirect } from '../app/paths';
import LoadingScreen from '../components/feedback/LoadingScreen';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import PasswordInput from '../components/ui/PasswordInput';
import { useAuth, type SessionNotice } from '../contexts/AuthContext';
import { readCommonFailure } from '../features/auth/auth.errors';
import { isApiConfigured } from '../features/auth/auth.service';
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  validateEmail,
  validatePassword,
} from '../features/auth/auth.validation';
import { useResendVerification } from '../features/auth/useResendVerification';
import { useCountdown } from '../hooks/useCountdown';
import { ApiError } from '../services/api-client';

type Field = 'email' | 'password';
type FieldErrors = Partial<Record<Field, string>>;

interface Failure {
  message: string;
  fields: FieldErrors;
  retryAfter?: number;
  unverified?: boolean;
}

const notices: Record<SessionNotice, { tone: 'info' | 'success'; text: string }> =
  {
    expired: {
      tone: 'info',
      text: 'Tu sesión terminó. Vuelve a iniciar sesión.',
    },
    'signed-out': { tone: 'success', text: 'Cerraste sesión.' },
    'password-reset': {
      tone: 'success',
      text: 'Cambiaste tu contraseña. Inicia sesión con la nueva.',
    },
    'logout-unconfirmed': {
      tone: 'info',
      text: 'No pudimos confirmar el cierre en el servidor. En este navegador ya no hay una sesión activa.',
    },
  };

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;

  if (password.length === 0) {
    errors.password = 'Escribe tu contraseña.';
  } else if (validatePassword(password)) {
    // No se dice cuántos caracteres faltan: puede ser una contraseña ajena.
    errors.password = `La contraseña tiene de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.`;
  }

  return errors;
}

// Traduce los códigos propios del login; el resto es común a la API.
function readFailure(error: unknown): Failure {
  if (!(error instanceof ApiError)) {
    return { ...readCommonFailure(error), fields: {} };
  }

  switch (error.code) {
    case 'INVALID_CREDENTIALS':
      // No se dice cuál de los dos falló.
      return { message: 'Correo o contraseña incorrectos.', fields: {} };
    case 'EMAIL_NOT_VERIFIED':
      return {
        message:
          'Tu correo todavía no está verificado. Revisa tu bandeja de entrada o pide otro enlace.',
        fields: {},
        unverified: true,
      };
    case 'ACCOUNT_DISABLED':
      return {
        message: 'Esta cuenta no está habilitada para iniciar sesión.',
        fields: {},
      };
    case 'ORIGIN_NOT_ALLOWED':
      return {
        message:
          'No es posible iniciar sesión desde esta dirección de la aplicación.',
        fields: {},
      };
    case 'VALIDATION_ERROR': {
      const fields: FieldErrors = {};
      for (const detail of error.details) {
        if (detail.field === 'email' || detail.field === 'password') {
          fields[detail.field] = detail.message;
        }
      }
      return { message: 'Revisa los datos ingresados.', fields };
    }
    default:
      return { ...readCommonFailure(error), fields: {} };
  }
}

// El backend responde lo mismo exista o no la cuenta.
function ResendForUnverified({ email }: { email: string }) {
  const resend = useResendVerification();

  return (
    <div className="space-y-3">
      {resend.notice && <Alert tone="success">{resend.notice}</Alert>}
      {(resend.failure || resend.invalidEmail) && (
        <Alert tone="error">
          {resend.failure || 'Revisa el correo ingresado.'}
        </Alert>
      )}

      <Button
        variant="secondary"
        className="w-full"
        disabled={resend.sending || resend.cooldown > 0}
        onClick={() => void resend.send(email)}
      >
        {resend.sending
          ? 'Enviando…'
          : resend.cooldown > 0
            ? `Espera ${resend.cooldown} s`
            : 'Enviarme otro enlace'}
      </Button>
    </div>
  );
}

function LoginForm() {
  const { signIn, status, retry } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  // Correo con el que se intentó entrar sin verificar.
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useCountdown();
  // El ref bloquea el doble envío antes de que React vuelva a dibujar.
  const sendingRef = useRef(false);
  const focusRef = useRef<Field | 'form' | null>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);

  // Lleva el foco al primer error para quien usa teclado o lector de pantalla.
  useEffect(() => {
    const target = focusRef.current;
    if (!target) return;
    focusRef.current = null;

    if (target === 'form') formErrorRef.current?.focus();
    else document.getElementById(`login-${target}`)?.focus();
  }, [errors, formError]);

  function showFailure(found: FieldErrors, message = '') {
    focusRef.current = found.email
      ? 'email'
      : found.password
        ? 'password'
        : message
          ? 'form'
          : null;
    setErrors(found);
    setFormError(message);
  }

  async function handleSubmit(event: { preventDefault(): void }) {
    event.preventDefault();
    if (sendingRef.current || cooldown > 0) return;

    setUnverifiedEmail('');
    const found = validate(email, password);

    if (Object.keys(found).length > 0) {
      showFailure(found);
      return;
    }

    sendingRef.current = true;
    setSending(true);
    showFailure({});

    try {
      // Al quedar con sesión, LoginPage lleva al destino.
      await signIn(email.trim(), password);
    } catch (error) {
      const failure = readFailure(error);
      showFailure(failure.fields, failure.message);
      if (failure.unverified) setUnverifiedEmail(email.trim());
      if (failure.retryAfter) setCooldown(failure.retryAfter);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-7 max-w-xl">
      {status === 'unavailable' && (
        <div className="mb-5 space-y-3">
          <Alert>
            No pudimos comprobar si ya tenías una sesión abierta. Puedes iniciar
            sesión igual o volver a intentarlo.
          </Alert>
          <Button variant="secondary" size="sm" onClick={retry}>
            Reintentar
          </Button>
        </div>
      )}

      <fieldset disabled={sending} className="min-w-0 space-y-5">
        <Input
          id="login-email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          value={email}
          error={errors.email}
          onChange={(event) => {
            setEmail(event.target.value);
            setErrors((current) => ({ ...current, email: undefined }));
          }}
        />

        <PasswordInput
          id="login-password"
          label="Contraseña"
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrors((current) => ({ ...current, password: undefined }));
          }}
        />

        <p className="-mt-2 text-sm">
          <Link
            to="/forgot-password"
            className="font-bold underline underline-offset-4"
            style={{ color: 'var(--accent-text)' }}
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </p>

        {formError && (
          <div ref={formErrorRef} tabIndex={-1} className="outline-none">
            <Alert tone={unverifiedEmail ? 'info' : 'error'}>{formError}</Alert>
          </div>
        )}

        <Button type="submit" className="w-full" disabled={cooldown > 0}>
          {sending
            ? 'Iniciando sesión…'
            : cooldown > 0
              ? `Espera ${cooldown} s`
              : 'Iniciar sesión'}
        </Button>
      </fieldset>

      {unverifiedEmail && (
        <div className="mt-5">
          <ResendForUnverified email={unverifiedEmail} />
        </div>
      )}

      <p className="mt-6 text-sm text-app-muted">
        ¿No tienes cuenta?{' '}
        <Link
          to="/registro"
          className="font-bold underline underline-offset-4"
          style={{ color: 'var(--accent-text)' }}
        >
          Crear cuenta
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  const { status, notice, clearNotice } = useAuth();
  const location = useLocation();
  // El aviso se muestra una sola vez: se guarda acá y se borra del contexto.
  const [shownNotice] = useState(notice);
  const apiReady = isApiConfigured();

  useEffect(() => {
    clearNotice();
  }, [clearNotice]);

  if (status === 'authenticated') {
    return <Navigate to={readRedirect(location.state)} replace />;
  }

  if (status === 'loading') {
    return <LoadingScreen message="Comprobando tu sesión…" />;
  }

  return (
    <main
      id="login-inicio"
      className="min-h-[calc(100svh-84px)] bg-app-background px-5 py-14 sm:py-20"
    >
      <section className="mx-auto min-w-0 max-w-xl">
        <div className="flex flex-col items-start gap-8 sm:gap-10">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-muted/20 bg-app-surface px-4 py-2 text-xs font-bold leading-5">
            <GraduationCap size={17} className="shrink-0" aria-hidden="true" />
            TU CUENTA EN STUDELYX
          </span>

          <h1 className="text-4xl font-extrabold leading-[1.3] tracking-tight sm:text-5xl sm:leading-tight">
            Inicia sesión
            <span className="block" style={{ color: 'var(--accent-text)' }}>
              en Studelyx.
            </span>
          </h1>
        </div>

        <p className="mt-6 max-w-xl text-base leading-8 text-app-muted">
          Entra a tu billetera educativa. No se utiliza dinero real.
        </p>

        {shownNotice && (
          <div className="mt-7 max-w-xl">
            <Alert tone={notices[shownNotice].tone}>
              {notices[shownNotice].text}
            </Alert>
          </div>
        )}

        {apiReady ? (
          <LoginForm />
        ) : (
          <div
            role="status"
            className="mt-7 max-w-xl rounded-2xl border border-app-muted/20 bg-app-surface p-5"
          >
            <p className="font-bold">Inicio de sesión en preparación</p>
            <p className="mt-2 text-sm leading-7 text-app-muted">
              Todavía no es posible iniciar sesión en esta versión de la
              aplicación.
            </p>
          </div>
        )}

        <Link
          to="/"
          className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-studelyx-primary px-5 py-3 font-semibold text-black transition-[filter] hover:brightness-95 active:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-studelyx-primary"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Volver al inicio
        </Link>
      </section>
    </main>
  );
}
