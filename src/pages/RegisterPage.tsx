import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';

import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import {
  isApiConfigured,
  registerUser,
  resendVerification,
} from '../features/auth/auth.service';
import {
  countPasswordCharacters,
  PASSWORD_MAX,
  PASSWORD_MIN,
  toRegisterRequest,
  validateRegisterForm,
  type RegisterFormErrors,
  type RegisterFormValues,
} from '../features/auth/auth.validation';
import { COUNTRIES, findCountry } from '../features/auth/countries';
import { ApiError } from '../services/api-client';

const benefits = [
  {
    icon: Wallet,
    title: 'Tu billetera educativa',
    description: 'Administra monedas y balances ficticios.',
  },
  {
    icon: BookOpen,
    title: 'Aprendizaje práctico',
    description: 'Explora conceptos financieros mediante simulaciones.',
  },
  {
    icon: ShieldCheck,
    title: 'Sin dinero real',
    description: 'Practica operaciones en un entorno educativo.',
  },
];

const fieldOrder: (keyof RegisterFormValues)[] = [
  'email',
  'password',
  'countryCode',
  'phone',
  'firstName',
  'lastName',
  'nickname',
];

const emptyValues: RegisterFormValues = {
  email: '',
  password: '',
  countryCode: '',
  phone: '',
  firstName: '',
  lastName: '',
  nickname: '',
};

interface Registration {
  email: string;
  emailSent: boolean;
}

interface Failure {
  message: string;
  fields: RegisterFormErrors;
  retryAfter?: number;
}

// Orienta sobre la longitud; el backend decide si acepta la contraseña.
function getPasswordHint(length: number): string {
  if (length === 0) {
    return `Usa de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres. Una frase fácil de recordar funciona bien; se permiten espacios y símbolos.`;
  }

  if (length < PASSWORD_MIN) {
    const missing = PASSWORD_MIN - length;
    return missing === 1
      ? 'Te falta 1 carácter.'
      : `Te faltan ${missing} caracteres.`;
  }

  if (length > PASSWORD_MAX) {
    return `Superaste el máximo de ${PASSWORD_MAX} caracteres.`;
  }

  return 'Longitud correcta.';
}

// Traduce los códigos del contrato a mensajes para la persona.
function readFailure(error: unknown): Failure {
  const generic = 'No pudimos completar la solicitud. Inténtalo nuevamente.';

  if (!(error instanceof ApiError)) return { message: generic, fields: {} };

  switch (error.code) {
    case 'EMAIL_TAKEN':
      return { message: '', fields: { email: 'Este correo ya está registrado.' } };
    case 'PHONE_TAKEN':
      return { message: '', fields: { phone: 'Este teléfono ya está registrado.' } };
    case 'NICKNAME_TAKEN':
      return { message: '', fields: { nickname: 'Este nickname ya está en uso.' } };
    case 'USER_ALREADY_EXISTS':
      return { message: 'Ya existe una cuenta con esos datos.', fields: {} };
    case 'RATE_LIMIT_EXCEEDED':
      return {
        message: 'Hiciste demasiados intentos. Espera antes de continuar.',
        fields: {},
        retryAfter: error.retryAfter,
      };
    case 'VALIDATION_ERROR': {
      const fields: RegisterFormErrors = {};

      for (const detail of error.details) {
        const name = detail.field === 'phoneNumber' ? 'phone' : detail.field;
        const field = fieldOrder.find((item) => item === name);
        if (field) fields[field] = detail.message;
      }

      return { message: 'Revisa los datos ingresados.', fields };
    }
    case 'NETWORK_ERROR':
    case 'INVALID_RESPONSE':
      return {
        message:
          'No pudimos confirmar la respuesta del servidor. Si reintentas y el correo figura registrado, tu cuenta ya se creó.',
        fields: {},
      };
    case 'REGISTRATION_UNAVAILABLE':
    case 'SERVICE_UNAVAILABLE':
    case 'AUTH_UNAVAILABLE':
      return {
        message: 'El servicio no está disponible. Inténtalo más tarde.',
        fields: {},
      };
    default:
      return { message: generic, fields: {} };
  }
}

function useCountdown() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (seconds <= 0) return;

    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  return [seconds, setSeconds] as const;
}

function RegisterForm({
  onRegistered,
}: {
  onRegistered: (registration: Registration) => void;
}) {
  const [values, setValues] = useState(emptyValues);
  const [errors, setErrors] = useState<RegisterFormErrors>({});
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [cooldown, setCooldown] = useCountdown();
  // El ref bloquea el doble envío antes de que React vuelva a dibujar.
  const sendingRef = useRef(false);
  const focusRef = useRef<keyof RegisterFormValues | null>(null);

  const country = findCountry(values.countryCode);
  const PasswordIcon = showPassword ? EyeOff : Eye;

  useEffect(() => {
    if (!focusRef.current) return;

    document.getElementById(`register-${focusRef.current}`)?.focus();
    focusRef.current = null;
  }, [errors]);

  function update(field: keyof RegisterFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function showErrors(found: RegisterFormErrors) {
    focusRef.current = fieldOrder.find((field) => found[field]) ?? null;

    if (found.firstName || found.lastName || found.nickname) {
      setOptionalOpen(true);
    }

    setErrors(found);
  }

  async function handleSubmit(event: { preventDefault(): void }) {
    event.preventDefault();
    if (sendingRef.current || cooldown > 0) return;

    setFormError('');
    const found = validateRegisterForm(values);

    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }

    sendingRef.current = true;
    setSending(true);

    try {
      const data = await registerUser(toRegisterRequest(values));
      onRegistered({
        email: data.user.email,
        emailSent: data.emailVerificationSent,
      });
    } catch (error) {
      const failure = readFailure(error);
      showErrors(failure.fields);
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
        <Input
          id="register-email"
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          value={values.email}
          error={errors.email}
          onChange={(event) => update('email', event.target.value)}
        />

        <div className="ui-field">
          <label className="ui-field__label" htmlFor="register-password">
            Contraseña
          </label>

          <div className="relative">
            <input
              id="register-password"
              // El espacio derecho evita que el texto quede bajo el ojo.
              className="ui-field__input pr-14!"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={values.password}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={
                errors.password
                  ? 'password-hint register-password-error'
                  : 'password-hint'
              }
              onChange={(event) => update('password', event.target.value)}
            />

            <button
              type="button"
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-app-muted hover:text-app-text"
              aria-label={
                showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
              }
              onClick={() => setShowPassword((current) => !current)}
            >
              <PasswordIcon size={20} aria-hidden="true" />
            </button>
          </div>

          {errors.password && (
            <p
              id="register-password-error"
              className="ui-field__error"
              role="alert"
            >
              {errors.password}
            </p>
          )}

          <p
            id="password-hint"
            className="flex items-start gap-2 text-xs leading-5 text-app-muted"
          >
            <ShieldCheck
              size={16}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
              style={{ color: 'var(--accent-text)' }}
            />
            <span>
              {getPasswordHint(countPasswordCharacters(values.password))}
            </span>
          </p>
        </div>

        <div className="ui-field">
          <label className="ui-field__label" htmlFor="register-countryCode">
            País
          </label>

          <select
            id="register-countryCode"
            className="ui-field__input"
            autoComplete="country"
            value={values.countryCode}
            aria-invalid={errors.countryCode ? true : undefined}
            aria-describedby={
              errors.countryCode ? 'register-countryCode-error' : undefined
            }
            onChange={(event) => update('countryCode', event.target.value)}
          >
            <option value="">Selecciona tu país</option>
            {COUNTRIES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name} ({item.dialCode})
              </option>
            ))}
          </select>

          {errors.countryCode && (
            <p
              id="register-countryCode-error"
              className="ui-field__error"
              role="alert"
            >
              {errors.countryCode}
            </p>
          )}
        </div>

        <div>
          <Input
            id="register-phone"
            label="Número de teléfono"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            aria-describedby="phone-hint"
            value={values.phone}
            error={errors.phone}
            onChange={(event) => update('phone', event.target.value)}
          />

          <p id="phone-hint" className="mt-2 text-xs text-app-muted">
            {country
              ? `Se añadirá el prefijo ${country.dialCode}.`
              : 'El prefijo se añade según tu país.'}
          </p>
        </div>

        <details
          open={optionalOpen}
          onToggle={(event) => setOptionalOpen(event.currentTarget.open)}
          className="rounded-xl border border-app-muted/20 p-4"
        >
          <summary className="min-h-11 cursor-pointer text-sm font-bold leading-10">
            Datos opcionales
          </summary>

          <div className="mt-3 space-y-5">
            <Input
              id="register-firstName"
              label="Nombre"
              autoComplete="given-name"
              value={values.firstName}
              error={errors.firstName}
              onChange={(event) => update('firstName', event.target.value)}
            />
            <Input
              id="register-lastName"
              label="Apellidos"
              autoComplete="family-name"
              value={values.lastName}
              error={errors.lastName}
              onChange={(event) => update('lastName', event.target.value)}
            />
            <Input
              id="register-nickname"
              label="Nickname"
              autoComplete="username"
              value={values.nickname}
              error={errors.nickname}
              onChange={(event) => update('nickname', event.target.value)}
            />
          </div>
        </details>

        {formError && <Alert tone="error">{formError}</Alert>}

        <Button type="submit" className="w-full" disabled={cooldown > 0}>
          {sending
            ? 'Creando cuenta…'
            : cooldown > 0
              ? `Espera ${cooldown} s`
              : 'Crear cuenta'}
        </Button>
      </fieldset>
    </form>
  );
}

function RegisterSuccess({ email, emailSent }: Registration) {
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useCountdown();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Lleva el foco al resultado para quien usa teclado o lector de pantalla.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  async function handleResend() {
    setNotice('');
    setFailure('');
    setSending(true);

    try {
      const data = await resendVerification(email);
      setNotice(data.message);
    } catch (error) {
      const result = readFailure(error);
      setFailure(
        result.message ||
          'No pudimos solicitar el reenvío. Inténtalo más tarde.',
      );
      if (result.retryAfter) setCooldown(result.retryAfter);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-7 max-w-xl space-y-4">
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold">
        Cuenta creada
      </h2>

      <Alert tone={emailSent ? 'success' : 'info'}>
        {emailSent
          ? 'Revisa tu correo para verificar la cuenta antes de iniciar sesión.'
          : 'No pudimos confirmar el envío del correo de verificación. Puedes pedir que se reenvíe.'}
        <span className="mt-2 block break-all font-bold">{email}</span>
      </Alert>

      {notice && <Alert>{notice}</Alert>}
      {failure && <Alert tone="error">{failure}</Alert>}

      <Button
        variant="secondary"
        onClick={handleResend}
        disabled={sending || cooldown > 0}
      >
        {sending
          ? 'Solicitando…'
          : cooldown > 0
            ? `Espera ${cooldown} s`
            : 'Reenviar correo'}
      </Button>
    </div>
  );
}

export default function RegisterPage() {
  const [registration, setRegistration] = useState<Registration | null>(null);
  const apiReady = isApiConfigured();

  return (
    <main
      id="registro-inicio"
      className="min-h-[calc(100svh-84px)] bg-app-background px-5 py-14 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-2 lg:gap-16">
        <section className="min-w-0">
          <div className="flex flex-col items-start gap-8 sm:gap-10">
            <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-muted/20 bg-app-surface px-4 py-2 text-xs font-bold leading-5">
              <GraduationCap
                size={17}
                className="shrink-0"
                aria-hidden="true"
              />
              TU CAMINO EN STUDELYX
            </span>

            <h1 className="text-4xl font-extrabold leading-[1.3] tracking-tight sm:text-5xl sm:leading-tight">
              Comienza tu experiencia
              <span className="block" style={{ color: 'var(--accent-text)' }}>
                con Studelyx.
              </span>
            </h1>
          </div>

          <p className="mt-6 max-w-xl text-base leading-8 text-app-muted">
            {apiReady
              ? 'Crea tu cuenta educativa. No se utiliza dinero real.'
              : 'Aquí comenzará la creación de tu cuenta educativa para explorar una billetera multimoneda, realizar simulaciones y aprender a administrar tus finanzas.'}
          </p>

          {!apiReady && (
            <div
              role="status"
              className="mt-7 max-w-xl rounded-2xl border border-app-muted/20 bg-app-surface p-5"
            >
              <p className="font-bold">Registro en preparación</p>
              <p className="mt-2 text-sm leading-7 text-app-muted">
                Todavía no es posible crear cuentas. Los formularios y la
                verificación de usuarios se habilitarán cuando integremos Auth
                & Users con el backend aprobado.
              </p>
            </div>
          )}

          {apiReady &&
            (registration ? (
              <RegisterSuccess {...registration} />
            ) : (
              <RegisterForm onRegistered={setRegistration} />
            ))}

          <Link
            to="/"
            className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-studelyx-primary px-5 py-3 font-semibold text-black transition-[filter] hover:brightness-95 active:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-studelyx-primary"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Volver al inicio
          </Link>
        </section>

        <aside
          aria-label="Beneficios previstos de Studelyx"
          className="rounded-3xl border border-app-muted/20 bg-app-surface p-5 sm:p-7"
        >
          <div className="rounded-2xl bg-studelyx-primary p-6 text-black">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold">TU FUTURA BILLETERA</span>
              <img
                src="/brand/studelyx-icon.webp"
                alt=""
                width={50}
                height={50}
                className="h-12.5 w-12.5 rounded-xl"
              />
            </div>

            <h2 className="mt-5 text-2xl font-extrabold">
              Un lugar para aprender haciendo
            </h2>

            <p className="mt-3 text-sm leading-6">
              Todo comienza con una cuenta educativa. No se utilizan fondos
              reales.
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {benefits.map((benefit) => {
              const Icon = benefit.icon;

              return (
                <div key={benefit.title} className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-studelyx-mint text-black">
                    <Icon size={21} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-bold">{benefit.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-app-muted">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-7 border-t border-app-muted/20 pt-5 text-xs leading-6 text-app-muted">
            {apiReady
              ? 'Tu contraseña no se guarda en este navegador.'
              : 'Esta pantalla presenta el inicio del recorrido de registro. No crea usuarios ni guarda credenciales.'}
          </p>
        </aside>
      </div>
    </main>
  );
}
