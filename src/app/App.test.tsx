import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';

import App from './App';

beforeEach(() => {
  localStorage.setItem('studelyx-theme', 'light');
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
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

  it('permite cambiar de tema y guardar la preferencia', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      document.documentElement.dataset.theme,
    ).toBe('light');

    fireEvent.click(
      screen.getByRole('button', {
        name: /cambiar a modo oscuro/i,
      }),
    );

    expect(
      document.documentElement.dataset.theme,
    ).toBe('dark');

    expect(
      localStorage.getItem('studelyx-theme'),
    ).toBe('dark');

    expect(
      screen.getByRole('button', {
        name: /cambiar a modo claro/i,
      }),
    ).toBeTruthy();
  });

  it('mantiene el encabezado en la página 404', () => {
    render(
      <MemoryRouter initialEntries={['/ruta-inexistente']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('link', {
        name: 'Studelyx - Inicio',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: /cambiar a modo oscuro/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('heading', {
        name: /página no encontrada/i,
      }),
    ).toBeTruthy();
  });
});
