import { useEffect, useState } from 'react';
import { ArrowRight, Bot, LoaderCircle, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';

import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';
import { readCommonFailure } from '../features/auth/auth.errors';
import {
  isSessionEndedError,
  SessionChangedError,
} from '../features/auth/session';
import { formatAmount } from '../features/wallet/money';
import { getWallet } from '../features/wallet/wallet.service';
import type { Wallet, WalletBalance } from '../features/wallet/wallet.types';
import { useCountdown } from '../hooks/useCountdown';
import { ApiError } from '../services/api-client';

// Las cuatro monedas de Studelyx, en el orden en que se muestran.
const CURRENCIES = [
  { code: 'USD', name: 'Dólar estadounidense' },
  { code: 'ARS', name: 'Peso argentino' },
  { code: 'COP', name: 'Peso colombiano' },
  { code: 'PEN', name: 'Sol peruano' },
] as const;

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; wallet: Wallet }
  | { kind: 'not-found' }
  | { kind: 'failed'; message: string };

function BalanceCard({
  code,
  name,
  balance,
}: {
  code: string;
  name: string;
  balance?: WalletBalance;
}) {
  const amount = balance
    ? formatAmount(balance.amount, balance.decimalPlaces)
    : null;

  return (
    <li className="min-w-0 rounded-2xl border border-app-muted/20 bg-app-surface p-4 sm:p-5">
      <p className="text-sm font-extrabold">{code}</p>
      <p className="mt-1 text-xs leading-5 text-app-muted">{name}</p>
      {amount !== null ? (
        <p className="mt-3 break-all text-lg font-extrabold sm:text-xl">
          {amount}
          <span className="sr-only"> {code}</span>
        </p>
      ) : (
        <p className="mt-3 text-sm text-app-muted">Sin saldo registrado</p>
      )}
    </li>
  );
}

function Total({ wallet }: { wallet: Wallet }) {
  const total =
    wallet.totalUsd === null ? null : formatAmount(wallet.totalUsd, 2);

  return (
    <div className="rounded-2xl bg-studelyx-primary p-5 text-black sm:p-6">
      <p className="text-sm font-bold">Total estimado en USD</p>
      {total !== null ? (
        <p className="mt-2 break-all text-3xl font-extrabold">{total} USD</p>
      ) : (
        <p className="mt-2 text-base font-semibold leading-7">
          El total todavía no está disponible: faltan las cotizaciones entre
          monedas. Tus saldos por moneda sí están al día.
        </p>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [cooldown, setCooldown] = useCountdown();

  useEffect(() => {
    let active = true;

    getWallet().then(
      (wallet) => {
        if (active) setState({ kind: 'ready', wallet });
      },
      (error: unknown) => {
        if (!active) return;
        // La sesión cambió o terminó: la sesión ya se encarga de la pantalla.
        if (error instanceof SessionChangedError || isSessionEndedError(error)) {
          return;
        }

        if (error instanceof ApiError && error.code === 'WALLET_NOT_FOUND') {
          setState({ kind: 'not-found' });
          return;
        }

        const failure = readCommonFailure(error);
        if (failure.retryAfter) setCooldown(failure.retryAfter);
        setState({ kind: 'failed', message: failure.message });
      },
    );

    return () => {
      active = false;
    };
  }, [attempt, setCooldown]);

  function retry() {
    setState({ kind: 'loading' });
    setAttempt((current) => current + 1);
  }

  const name = user?.firstName || user?.nickname;

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        {name ? `Hola, ${name}` : 'Hola'}
      </h1>
      <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-app-muted">
        <ShieldCheck
          size={18}
          className="mt-0.5 shrink-0"
          aria-hidden="true"
          style={{ color: 'var(--accent-text)' }}
        />
        Todos los saldos son simulados: no es dinero real.
      </p>

      <section aria-labelledby="balances-title" className="mt-8">
        <h2 id="balances-title" className="text-xl font-extrabold">
          Tu billetera
        </h2>

        {state.kind === 'loading' && (
          <p
            role="status"
            className="mt-6 flex items-center gap-3 text-app-muted"
          >
            <LoaderCircle
              size={20}
              className="shrink-0 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            Cargando tus saldos…
          </p>
        )}

        {state.kind === 'not-found' && (
          <div className="mt-6 max-w-xl space-y-4">
            <Alert>
              Todavía no encontramos una billetera para tu cuenta. Si acabas de
              crearla, vuelve a intentarlo en unos minutos.
            </Alert>
            <Button variant="secondary" onClick={retry}>
              Reintentar
            </Button>
          </div>
        )}

        {state.kind === 'failed' && (
          <div className="mt-6 max-w-xl space-y-4">
            <Alert tone="error">{state.message}</Alert>
            <Button onClick={retry} disabled={cooldown > 0}>
              {cooldown > 0 ? `Espera ${cooldown} s` : 'Reintentar'}
            </Button>
          </div>
        )}

        {state.kind === 'ready' && (
          <div className="mt-6 space-y-6">
            <Total wallet={state.wallet} />
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {CURRENCIES.map((currency) => (
                <BalanceCard
                  key={currency.code}
                  code={currency.code}
                  name={currency.name}
                  balance={state.wallet.balances.find(
                    (balance) => balance.currencyCode === currency.code,
                  )}
                />
              ))}
            </ul>
          </div>
        )}
      </section>

      <section
        aria-labelledby="ai-title"
        className="mt-10 rounded-2xl border border-app-muted/20 bg-app-surface p-5 sm:p-6"
      >
        <h2 id="ai-title" className="flex items-center gap-2 text-xl font-extrabold">
          <Bot size={22} aria-hidden="true" style={{ color: 'var(--accent-text)' }} />
          Studelyx AI
        </h2>
        <p className="mt-2 text-sm leading-6 text-app-muted">
          Pregunta sobre monedas, tipos de cambio o cómo usar Studelyx. Es un
          asistente educativo: no opera ni toca tus saldos.
        </p>
        <Link
          to="/chat"
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-studelyx-primary px-5 py-3 text-sm font-bold text-black transition-[filter] hover:brightness-95"
        >
          Abrir el asistente
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>
    </main>
  );
}
