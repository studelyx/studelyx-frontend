import { useState } from 'react';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { Link } from 'react-router';

import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { isApiConfigured } from '../features/auth/auth.service';
import { validateEmail } from '../features/auth/auth.validation';
import { usePasswordResetRequest } from '../features/auth/useResendVerification';

function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const request = usePasswordResetRequest();
  const emailError =
    fieldError || (request.invalidEmail ? 'Escribe un correo válido.' : '');

  async function handleSubmit(event: { preventDefault(): void }) {
    event.preventDefault();
    if (request.sending || request.cooldown > 0) return;

    request.clearMessages();
    const found = validateEmail(email);
    if (found) {
      setFieldError(found);
      document.getElementById('forgot-email')?.focus();
      return;
    }

    await request.send(email);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-7 max-w-xl space-y-5">
      <Input
        id="forgot-email"
        label="Correo electrónico"
        type="email"
        autoComplete="email"
        value={email}
        error={emailError || undefined}
        onChange={(event) => {
          setEmail(event.target.value);
          setFieldError('');
          request.clearInvalidEmail();
        }}
      />

      {/* Es la respuesta genérica del backend: no dice si el correo existe. */}
      {request.notice && <Alert tone="success">{request.notice}</Alert>}
      {request.failure && <Alert tone="error">{request.failure}</Alert>}

      <Button
        type="submit"
        className="w-full"
        disabled={request.sending || request.cooldown > 0}
      >
        {request.sending
          ? 'Enviando…'
          : request.cooldown > 0
            ? `Espera ${request.cooldown} s`
            : 'Enviarme el enlace'}
      </Button>

      <p className="text-sm text-app-muted">
        El enlace dura 30 minutos y sirve una sola vez.
      </p>
    </form>
  );
}

export default function ForgotPasswordPage() {
  return (
    <main className="min-h-[calc(100svh-84px)] bg-app-background px-5 py-14 sm:py-20">
      <section className="mx-auto min-w-0 max-w-xl">
        <div className="flex flex-col items-start gap-8 sm:gap-10">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-muted/20 bg-app-surface px-4 py-2 text-xs font-bold leading-5">
            <KeyRound size={17} className="shrink-0" aria-hidden="true" />
            RECUPERAR CONTRASEÑA
          </span>

          <h1 className="text-4xl font-extrabold leading-[1.3] tracking-tight sm:text-5xl sm:leading-tight">
            ¿Olvidaste tu contraseña?
          </h1>
        </div>

        <p className="mt-6 text-base leading-8 text-app-muted">
          Escribe el correo de tu cuenta. Si corresponde, te enviaremos un
          enlace para elegir una contraseña nueva.
        </p>

        {isApiConfigured() ? (
          <ForgotPasswordForm />
        ) : (
          <div
            role="status"
            className="mt-7 rounded-2xl border border-app-muted/20 bg-app-surface p-5"
          >
            <p className="font-bold">Recuperación en preparación</p>
            <p className="mt-2 text-sm leading-7 text-app-muted">
              Todavía no es posible recuperar la contraseña en esta versión de
              la aplicación.
            </p>
          </div>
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
