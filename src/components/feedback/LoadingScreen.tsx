import { LoaderCircle } from 'lucide-react';

// Pantalla de espera mientras se comprueba algo, por ejemplo la sesión.
export default function LoadingScreen({
  message = 'Cargando…',
}: {
  message?: string;
}) {
  return (
    <main className="page-container">
      <div
        role="status"
        className="flex flex-col items-center gap-4 py-16 text-center text-app-muted"
      >
        <LoaderCircle
          size={32}
          className="animate-spin motion-reduce:animate-none"
          aria-hidden="true"
          style={{ color: 'var(--accent-text)' }}
        />
        <p className="text-base font-semibold">{message}</p>
      </div>
    </main>
  );
}
