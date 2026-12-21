import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import Button from './Button';
import Card from './Card';
import Input from './Input';

afterEach(() => {
  cleanup();
});

describe('Componentes UI de Studelyx', () => {
  it('ejecuta la acción de un botón habilitado', () => {
    const handleClick = vi.fn();

    render(
      <Button onClick={handleClick}>
        Continuar
      </Button>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Continuar' }),
    );

    expect(handleClick).toHaveBeenCalledOnce();
  });

  it('respeta el estado deshabilitado del botón', () => {
    const handleClick = vi.fn();

    render(
      <Button disabled onClick={handleClick}>
        Guardar
      </Button>,
    );

    const button = screen.getByRole('button', {
      name: 'Guardar',
    }) as HTMLButtonElement;

    expect(button.disabled).toBe(true);

    fireEvent.click(button);

    expect(handleClick).not.toHaveBeenCalled();
  });

  it('asocia correctamente un input con su etiqueta', () => {
    render(
      <Input
        id="email"
        label="Correo electrónico"
        type="email"
      />,
    );

    const input = screen.getByRole('textbox', {
      name: 'Correo electrónico',
    }) as HTMLInputElement;

    expect(input.id).toBe('email');
    expect(input.type).toBe('email');
  });

  it('muestra un error accesible en el input', () => {
    render(
      <Input
        id="email"
        label="Correo electrónico"
        error="Ingresa un correo válido."
      />,
    );

    const input = screen.getByRole('textbox', {
      name: 'Correo electrónico',
    });

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(
      'email-error',
    );

    expect(
      screen.getByRole('alert').textContent,
    ).toBe('Ingresa un correo válido.');
  });

  it('renderiza correctamente el contenido de una tarjeta', () => {
    render(
      <Card>
        <p>Saldo educativo</p>
      </Card>,
    );

    const content = screen.getByText('Saldo educativo');

    expect(
      content.closest('.ui-card'),
    ).not.toBeNull();
  });
});
