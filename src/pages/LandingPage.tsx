import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  History,
  MessageCircle,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router';

const currencies = ['USD', 'PEN', 'ARS', 'COP'];

const features = [
  {
    icon: Wallet,
    title: 'Billetera multimoneda',
    description:
      'Conoce cómo administrar saldos ficticios en dólares, soles y pesos latinoamericanos.',
  },
  {
    icon: ArrowLeftRight,
    title: 'Operaciones simuladas',
    description:
      'Practica la compra, venta e intercambio de monedas sin utilizar dinero real.',
  },
  {
    icon: History,
    title: 'Historial de movimientos',
    description:
      'Revisa tus operaciones educativas y comprende cómo cambian tus balances.',
  },
  {
    icon: MessageCircle,
    title: 'Studelyx AI',
    description:
      'Aprende sobre ahorro, presupuestos y conceptos financieros con un asistente educativo.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Crea tu espacio',
    description:
      'Regístrate para acceder a tu billetera educativa cuando la autenticación esté disponible.',
  },
  {
    number: '02',
    title: 'Explora tus monedas',
    description:
      'Conoce tus balances simulados y las diferencias entre las monedas disponibles.',
  },
  {
    number: '03',
    title: 'Aprende practicando',
    description:
      'Realiza operaciones ficticias, consulta tasas y observa cómo se reflejan los movimientos.',
  },
];

export default function LandingPage() {
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setShowBackToTop(window.scrollY > 600);
    }

    handleScroll();

    window.addEventListener('scroll', handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  return (
    <main>
      {/* Hero */}
      <section
        id="inicio"
        className="relative scroll-mt-24 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 top-20 h-80 w-80 rounded-full bg-studelyx-mint/15 blur-3xl"
        />

        <div className="relative mx-auto grid min-h-[calc(100svh-84px)] max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:gap-16">
          <div>
            <div className="flex flex-col items-start gap-8 sm:gap-10">
              <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-app-muted/20 bg-app-surface px-4 py-2 text-xs font-bold leading-5 tracking-wide">
                <GraduationCap
                  size={17}
                  className="shrink-0"
                  aria-hidden="true"
                />
                EDUCACIÓN FINANCIERA PARA ESTUDIANTES
              </span>

              <h1 className="text-4xl font-extrabold leading-[1.3] tracking-tight sm:text-5xl sm:leading-tight lg:text-6xl">
                Aprende a manejar tu dinero.
                <span
                  className="block"
                  style={{ color: 'var(--accent-text)' }}
                >
                  A tu manera.
                </span>
              </h1>
            </div>

            <p className="mt-6 max-w-xl text-base leading-8 text-app-muted sm:text-lg">
              Descubre una nueva forma de aprender sobre monedas,
              ahorro y decisiones financieras mediante una
              billetera educativa diseñada para estudiantes
              de Latinoamérica.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/registro"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-studelyx-primary px-5 py-3 font-bold text-black transition-colors hover:bg-studelyx-mint"
              >
                Comenzar ahora
                <ArrowRight size={18} aria-hidden="true" />
              </Link>

              <a
                href="#funcionalidades"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-app-muted/30 bg-app-surface px-5 py-3 font-semibold transition-colors hover:border-studelyx-primary"
              >
                Explorar funcionalidades
              </a>
            </div>

            <p className="mt-7 text-sm leading-6 text-app-muted">
              El registro está en preparación. Studelyx es un entorno
              educativo y no utiliza dinero real.
            </p>
          </div>

          {/* Vista previa de la billetera */}
          <div className="mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-app-muted/20 bg-app-surface p-5 shadow-xl shadow-black/5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-app-muted">
                    Vista previa conceptual
                  </p>

                  <h2 className="mt-2 text-xl font-bold">
                    Mi billetera
                  </h2>
                </div>

                <img
                  src="/brand/studelyx-icon.webp"
                  alt=""
                  aria-hidden="true"
                  width={52}
                  height={52}
                  className="h-13 w-13 rounded-2xl"
                />
              </div>

              <div className="mt-6 rounded-2xl bg-studelyx-primary p-6 text-black">
                <p className="text-sm font-semibold">
                  Balance total ilustrativo
                </p>

                <p className="mt-3 text-3xl font-extrabold">
                  — USD
                </p>

                <p className="mt-2 text-xs">
                  Se mostrará al conectar la billetera.
                </p>
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-bold">
                  Monedas disponibles
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  {currencies.map((currency) => (
                    <div
                      key={currency}
                      className="rounded-xl border border-app-muted/20 bg-app-background p-4"
                    >
                      <span className="text-sm font-bold">
                        {currency}
                      </span>

                      <p className="mt-2 text-xs text-app-muted">
                        Saldo simulado
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-app-muted">
                Representación ilustrativa. No muestra información
                financiera real ni una cuenta activa.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Funcionalidades */}
      <section
        id="funcionalidades"
        className="scroll-mt-24 border-t border-app-muted/15 bg-app-surface py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-5">
          <p
            className="text-sm font-extrabold uppercase tracking-widest"
            style={{ color: 'var(--accent-text)' }}
          >
            Funcionalidades
          </p>

          <h2 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
            Una plataforma para aprender haciendo
          </h2>

          <p className="mt-4 max-w-2xl leading-8 text-app-muted">
            Studelyx reunirá herramientas prácticas para explorar
            el funcionamiento de una billetera multimoneda
            en un entorno de simulación.
          </p>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <article
                  key={feature.title}
                  className="rounded-2xl border border-app-muted/20 bg-app-background p-6"
                >
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-studelyx-mint text-black">
                    <Icon size={23} aria-hidden="true" />
                  </div>

                  <h3 className="mt-5 text-lg font-bold">
                    {feature.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-app-muted">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section
        id="como-funciona"
        className="scroll-mt-24 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-5">
          <p
            className="text-sm font-extrabold uppercase tracking-widest"
            style={{ color: 'var(--accent-text)' }}
          >
            Cómo funciona
          </p>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Tu aprendizaje, paso a paso
          </h2>

          <p className="mt-4 max-w-2xl leading-8 text-app-muted">
            Este será el recorrido principal de Studelyx
            cuando estén disponibles sus funcionalidades.
          </p>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((step) => (
              <article
                key={step.number}
                className="rounded-2xl border border-app-muted/20 bg-app-surface p-6"
              >
                <span
                  className="text-3xl font-extrabold"
                  style={{ color: 'var(--accent-text)' }}
                >
                  {step.number}
                </span>

                <h3 className="mt-5 text-lg font-bold">
                  {step.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-app-muted">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Studelyx AI */}
      <section
        id="asistente"
        className="scroll-mt-24 border-y border-app-muted/15 bg-app-surface py-20 sm:py-24"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-2">
          <div>
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-studelyx-mint text-black">
              <MessageCircle size={28} aria-hidden="true" />
            </div>

            <p
              className="mt-6 text-sm font-extrabold uppercase tracking-widest"
              style={{ color: 'var(--accent-text)' }}
            >
              Studelyx AI
            </p>

            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Pregunta, comprende y aprende
            </h2>

            <p className="mt-5 leading-8 text-app-muted">
              Studelyx AI será un asistente de educación financiera
              para consultar conceptos sobre monedas, ahorro y
              presupuestos estudiantiles.
            </p>

            <p className="mt-4 text-sm leading-7 text-app-muted">
              El asistente está previsto para una etapa posterior.
              Actualmente no se encuentra conectado a Gemini.
            </p>
          </div>

          <div className="rounded-3xl border border-app-muted/20 bg-app-background p-6">
            <div className="flex items-center gap-3">
              <MessageCircle
                size={21}
                aria-hidden="true"
                style={{ color: 'var(--accent-text)' }}
              />

              <h3 className="font-bold">
                Preguntas que podrás explorar
              </h3>
            </div>

            <div className="mt-6 space-y-3">
              {[
                '¿Cómo puedo organizar mi presupuesto universitario?',
                '¿Qué significa una tasa de cambio?',
                '¿Cómo puedo desarrollar hábitos de ahorro?',
              ].map((question) => (
                <div
                  key={question}
                  className="rounded-xl border border-app-muted/20 bg-app-surface p-4 text-sm leading-6"
                >
                  {question}
                </div>
              ))}
            </div>

            <p className="mt-5 text-xs text-app-muted">
              Ejemplos ilustrativos, no una conversación activa.
            </p>
          </div>
        </div>
      </section>

      {/* Seguridad y simulación */}
      <section
        id="seguridad"
        className="scroll-mt-24 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-5">
          <div className="grid gap-10 rounded-3xl border border-app-muted/20 bg-app-surface p-7 md:grid-cols-2 md:p-10">
            <div>
              <ShieldCheck
                size={42}
                aria-hidden="true"
                style={{ color: 'var(--accent-text)' }}
              />

              <h2 className="mt-6 text-3xl font-extrabold tracking-tight">
                Un espacio para practicar con tranquilidad
              </h2>

              <p className="mt-5 leading-8 text-app-muted">
                Studelyx es una simulación educativa. Las operaciones
                previstas utilizan saldos ficticios y no implican
                transferencias bancarias ni movimientos de fondos reales.
              </p>
            </div>

            <div className="flex flex-col justify-center gap-5">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-1 shrink-0"
                  size={20}
                  aria-hidden="true"
                  style={{ color: 'var(--accent-text)' }}
                />

                <p className="leading-7">
                  <strong>Saldos de demostración.</strong>{' '}
                  Una experiencia pensada para practicar sin comprometer dinero.
                </p>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-1 shrink-0"
                  size={20}
                  aria-hidden="true"
                  style={{ color: 'var(--accent-text)' }}
                />

                <p className="leading-7">
                  <strong>Aprendizaje progresivo.</strong>{' '}
                  Herramientas orientadas a comprender operaciones y monedas.
                </p>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-1 shrink-0"
                  size={20}
                  aria-hidden="true"
                  style={{ color: 'var(--accent-text)' }}
                />

                <p className="leading-7">
                  <strong>Desarrollo responsable.</strong>{' '}
                  Las funciones protegidas se conectarán únicamente
                  cuando el backend y sus contratos estén validados.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Llamada final a la acción */}
      <section className="bg-app-surface py-16 text-center sm:py-20">
        <div className="mx-auto max-w-3xl px-5">
          <BookOpen
            size={36}
            className="mx-auto"
            aria-hidden="true"
            style={{ color: 'var(--accent-text)' }}
          />

          <h2 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Tu educación financiera comienza aquí
          </h2>

          <p className="mt-5 leading-8 text-app-muted">
            Estamos construyendo un espacio para aprender sobre
            decisiones financieras mediante experiencias simuladas.
          </p>

          <Link
            to="/registro"
            className="mt-7 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-studelyx-primary px-5 py-3 font-bold text-black transition-colors hover:bg-studelyx-mint"
          >
            Quiero empezar
            <ArrowRight size={18} aria-hidden="true" />
          </Link>

          <p className="mt-4 text-xs text-app-muted">
            La apertura de cuentas estará disponible en una etapa posterior.
          </p>
        </div>
      </section>

      <footer className="border-t border-app-muted/20 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-center sm:flex-row sm:text-left">
          <p className="text-sm font-bold">
            Studelyx Wallet
          </p>

          <p className="text-xs leading-6 text-app-muted">
            © 2026 Studelyx. Proyecto educativo con dinero ficticio.
          </p>
        </div>
      </footer>

      {/* Regreso rápido al inicio */}
      {showBackToTop && (
        <a
          href="#inicio"
          aria-label="Volver arriba"
          className="fixed bottom-5 right-5 z-40 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-studelyx-primary px-4 py-3 font-bold text-black shadow-lg transition-colors hover:bg-studelyx-mint sm:bottom-7 sm:right-7"
        >
          <ArrowUp size={20} aria-hidden="true" />
          <span className="hidden sm:inline">
            Volver arriba
          </span>
        </a>
      )}
    </main>
  );
}
