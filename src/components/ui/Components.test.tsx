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

  it('aplica la variante primaria y el tamaño predeterminados', () => {
    render(
      <Button>
        Continuar
      </Button>,
    );

    const button = screen.getByRole('button', {
      name: 'Continuar',
    }) as HTMLButtonElement;

    expect(button.classList.contains('ui-button')).toBe(true);

    expect(
      button.classList.contains('ui-button--primary'),
    ).toBe(true);

    expect(
      button.classList.contains('ui-button--md'),
    ).toBe(true);

    expect(button.type).toBe('button');
  });

  it('permite utilizar las variantes secundaria y ghost', () => {
    render(
      <>
        <Button variant="secondary" size="sm">
          Volver
        </Button>

        <Button variant="ghost" size="md">
          Cerrar
        </Button>
      </>,
    );

    const secondaryButton = screen.getByRole('button', {
      name: 'Volver',
    });

    const ghostButton = screen.getByRole('button', {
      name: 'Cerrar',
    });

    expect(
      secondaryButton.classList.contains(
        'ui-button--secondary',
      ),
    ).toBe(true);

    expect(
      secondaryButton.classList.contains(
        'ui-button--sm',
      ),
    ).toBe(true);

    expect(
      ghostButton.classList.contains('ui-button--ghost'),
    ).toBe(true);

    expect(
      ghostButton.classList.contains('ui-button--md'),
    ).toBe(true);
  });

  it('permite utilizar el botón para enviar formularios', () => {
    render(
      <Button type="submit">
        Crear cuenta
      </Button>,
    );

    const button = screen.getByRole('button', {
      name: 'Crear cuenta',
    }) as HTMLButtonElement;

    expect(button.type).toBe('submit');
  });

  it('conserva los atributos accesibles y clases adicionales', () => {
    render(
      <Button
        aria-label="Mostrar opciones"
        className="boton-personalizado"
      >
        Opciones
      </Button>,
    );

    const button = screen.getByRole('button', {
      name: 'Mostrar opciones',
    });

    expect(
      button.getAttribute('aria-label'),
    ).toBe('Mostrar opciones');

    expect(
      button.classList.contains('boton-personalizado'),
    ).toBe(true);

    expect(
      button.classList.contains('ui-button'),
    ).toBe(true);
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
