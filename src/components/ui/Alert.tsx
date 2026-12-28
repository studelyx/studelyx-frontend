import type { ReactNode } from 'react';

interface AlertProps {
  tone?: 'info' | 'success' | 'error';
  children: ReactNode;
}

const borderColors = {
  info: 'var(--border-color)',
  success: 'var(--brand-primary)',
  error: 'var(--danger)',
};

export default function Alert({ tone = 'info', children }: AlertProps) {
  return (
    <div
      // "alert" interrumpe al lector de pantalla; "status" espera su turno.
      role={tone === 'error' ? 'alert' : 'status'}
      className="rounded-xl border-2 bg-app-surface p-4 text-sm leading-6"
      style={{ borderColor: borderColors[tone] }}
    >
      {children}
    </div>
  );
}
