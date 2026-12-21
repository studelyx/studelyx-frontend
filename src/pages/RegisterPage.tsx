import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';

const benefits = [
  {
    icon: Wallet,
    title: 'Tu billetera educativa',
    description:
      'Administra monedas y balances ficticios.',
  },
  {
    icon: BookOpen,
    title: 'Aprendizaje práctico',
    description:
      'Explora conceptos financieros mediante simulaciones.',
  },
  {
    icon: ShieldCheck,
    title: 'Sin dinero real',
    description:
      'Practica operaciones en un entorno educativo.',
  },
];

export default function RegisterPage() {
  return (
    <main
      id="registro-inicio"
      className="min-h-[calc(100svh-84px)] bg-app-background px-5 py-14 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <section>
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
              <span
                className="block"
                style={{ color: 'var(--accent-text)' }}
              >
                con Studelyx.
              </span>
            </h1>
          </div>

          <p className="mt-6 max-w-xl text-base leading-8 text-app-muted">
            Aquí comenzará la creación de tu cuenta educativa
            para explorar una billetera multimoneda, realizar
            simulaciones y aprender a administrar tus finanzas.
          </p>

          <div
            role="status"
            className="mt-7 max-w-xl rounded-2xl border border-app-muted/20 bg-app-surface p-5"
          >
            <p className="font-bold">
              Registro en preparación
            </p>

            <p className="mt-2 text-sm leading-7 text-app-muted">
              Todavía no es posible crear cuentas.
              Los formularios y la verificación de usuarios se
              habilitarán cuando integremos Auth & Users
              con el backend aprobado.
            </p>
          </div>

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
              <span className="text-sm font-bold">
                TU FUTURA BILLETERA
              </span>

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
              Todo comienza con una cuenta educativa.
              No se utilizan fondos reales.
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {benefits.map((benefit) => {
              const Icon = benefit.icon;

              return (
                <div
                  key={benefit.title}
                  className="flex items-start gap-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-studelyx-mint text-black">
                    <Icon size={21} aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="font-bold">
                      {benefit.title}
                    </h3>

                    <p className="mt-1 text-sm leading-6 text-app-muted">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-7 border-t border-app-muted/20 pt-5 text-xs leading-6 text-app-muted">
            Esta pantalla presenta el inicio del recorrido de
            registro. No crea usuarios ni guarda credenciales.
          </p>
        </aside>
      </div>
    </main>
  );
}
