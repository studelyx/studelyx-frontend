import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

import App from './App';

afterEach(() => {
  cleanup();
});

describe('Studelyx Frontend', () => {
  it('muestra el mensaje principal de la aplicación', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        name: /aprende a manejar tu dinero/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByText(/no utiliza dinero real/i),
    ).toBeTruthy();
  });

  it('muestra la página 404 para rutas inexistentes', () => {
    render(
      <MemoryRouter initialEntries={['/ruta-inexistente']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        name: /página no encontrada/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('link', {
        name: /volver al inicio/i,
      }),
    ).toBeTruthy();
  });
});
