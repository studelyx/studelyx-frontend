import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> {
  id: string;
  label: string;
  error?: string;
  // Texto de ayuda debajo del campo, anunciado junto con el error.
  hint?: ReactNode;
}

// Campo de contraseña con botón para mostrarla u ocultarla.
export default function PasswordInput({
  id,
  label,
  error,
  hint,
  className = '',
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="ui-field">
      <label className="ui-field__label" htmlFor={id}>
        {label}
      </label>

      <div className="relative">
        <input
          {...props}
          id={id}
          // El espacio derecho evita que el texto quede bajo el ojo.
          className={['ui-field__input pr-14!', className]
            .filter(Boolean)
            .join(' ')}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />

        <button
          type="button"
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-app-muted hover:text-app-text"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon size={20} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <p id={errorId} className="ui-field__error" role="alert">
          {error}
        </p>
      )}

      {hint && (
        <p
          id={hintId}
          className="flex items-start gap-2 text-xs leading-5 text-app-muted"
        >
          {hint}
        </p>
      )}
    </div>
  );
}
