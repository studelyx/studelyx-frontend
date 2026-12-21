import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { appRoutes } from './router';

function renderAt(path: string = '/') {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [path],
  });

  render(<RouterProvider router={memoryRouter} />);

  return memoryRouter;
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  localStorage.setItem('studelyx-theme', 'light');
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

describe('Studelyx Frontend', () => {
  it('muestra el mensaje principal de la aplicación', () => {
    renderAt('/');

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
    renderAt('/ruta-inexistente');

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
    renderAt('/');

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
    renderAt('/ruta-inexistente');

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

  it('muestra las secciones y sus enlaces de navegación', () => {
    renderAt('/');

    expect(
      screen.getByRole('heading', {
        name: /una plataforma para aprender haciendo/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('heading', {
        name: /tu aprendizaje, paso a paso/i,
      }),
    ).toBeTruthy();

    const navigation = screen.getByRole('navigation', {
      name: 'Navegación principal',
    });

    const featuresLink = within(navigation).getByRole(
      'link',
      { name: 'Funcionalidades' },
    );

    expect(
      featuresLink.getAttribute('href'),
    ).toBe('#funcionalidades');
  });

  it('permite abrir y cerrar el menú móvil', () => {
    renderAt('/');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Abrir menú',
      }),
    );

    expect(
      screen.getByRole('navigation', {
        name: 'Navegación móvil',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: 'Cerrar menú',
      }).getAttribute('aria-expanded'),
    ).toBe('true');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cerrar menú',
      }),
    );

    expect(
      screen.queryByRole('navigation', {
        name: 'Navegación móvil',
      }),
    ).toBeNull();
  });

  it('permite retroceder y avanzar por el historial de rutas', async () => {
    const memoryRouter = createMemoryRouter(appRoutes, {
      initialEntries: ['/', '/ruta-inexistente'],
      initialIndex: 1,
    });

    render(<RouterProvider router={memoryRouter} />);

    expect(
      screen.getByRole('heading', {
        name: /página no encontrada/i,
      }),
    ).toBeTruthy();

    await act(async () => {
      await memoryRouter.navigate(-1);
    });

    expect(memoryRouter.state.location.pathname).toBe('/');

    expect(
      screen.getByRole('heading', {
        name: /aprende a manejar tu dinero/i,
      }),
    ).toBeTruthy();

    await act(async () => {
      await memoryRouter.navigate(1);
    });

    expect(memoryRouter.state.location.pathname).toBe(
      '/ruta-inexistente',
    );

    expect(
      screen.getByRole('heading', {
        name: /página no encontrada/i,
      }),
    ).toBeTruthy();
  });

  it('muestra la página inicial de registro', () => {
    renderAt('/registro');

    expect(
      screen.getByRole('heading', {
        name: /comienza tu experiencia/i,
      }),
    ).toBeTruthy();

    expect(
      screen.getByText(/todavía no es posible crear cuentas/i),
    ).toBeTruthy();

    const backLink = screen.getByRole('link', {
      name: 'Volver al inicio',
    });

    expect(backLink.getAttribute('href')).toBe('/');
  });

  it('permite llegar al registro desde el Hero', async () => {
    const memoryRouter = renderAt('/');

    const startLink = screen.getByRole('link', {
      name: /comenzar ahora/i,
    });

    expect(
      startLink.getAttribute('href'),
    ).toBe('/registro');

    fireEvent.click(startLink);

    expect(
      await screen.findByRole('heading', {
        name: /comienza tu experiencia/i,
      }),
    ).toBeTruthy();

    expect(memoryRouter.state.location.pathname).toBe(
      '/registro',
    );
  });

  it('permite acceder al registro desde el menú móvil', async () => {
    const memoryRouter = renderAt('/');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Abrir menú',
      }),
    );

    const mobileNavigation = screen.getByRole('navigation', {
      name: 'Navegación móvil',
    });

    const registerLink = within(mobileNavigation).getByRole(
      'link',
      { name: 'Crear cuenta' },
    );

    expect(
      registerLink.getAttribute('href'),
    ).toBe('/registro');

    fireEvent.click(registerLink);

    expect(
      await screen.findByRole('heading', {
        name: /comienza tu experiencia/i,
      }),
    ).toBeTruthy();

    expect(memoryRouter.state.location.pathname).toBe(
      '/registro',
    );

    expect(
      screen.queryByRole('navigation', {
        name: 'Navegación móvil',
      }),
    ).toBeNull();
  });
});
