import type { InputHTMLAttributes } from 'react';

interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  label: string;
  error?: string;
}

export default function Input({
  id,
  label,
  error,
  className = '',
  'aria-describedby': ariaDescribedBy,
  ...props
}: InputProps) {
  const errorId = error ? `${id}-error` : undefined;

  const describedBy = [ariaDescribedBy, errorId]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <div className="ui-field">
      <label className="ui-field__label" htmlFor={id}>
        {label}
      </label>

      <input
        {...props}
        id={id}
        className={['ui-field__input', className]
          .filter(Boolean)
          .join(' ')}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />

      {error && (
        <p className="ui-field__error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
