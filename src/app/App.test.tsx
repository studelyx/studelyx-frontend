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

const originalScrollIntoView = Object.getOwnPropertyDescriptor(
  Element.prototype,
  'scrollIntoView',
);

function renderAt(path: string = '/') {
  const memoryRouter = createMemoryRouter(appRoutes, {
    initialEntries: [path],
  });

  render(<RouterProvider router={memoryRouter} />);

  return memoryRouter;
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());

  // JSDOM no implementa el desplazamiento visual.
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });

  localStorage.setItem('studelyx-theme', 'light');
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;

  if (originalScrollIntoView) {
    Object.defineProperty(
      Element.prototype,
      'scrollIntoView',
      originalScrollIntoView,
    );
  } else {
    Reflect.deleteProperty(
      Element.prototype,
      'scrollIntoView',
    );
  }

  vi.restoreAllMocks();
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

  it('tiene la ruta de verificación que usan los correos', () => {
    renderAt('/verify-email');

    expect(
      screen.getByRole('heading', {
        name: /verificación en preparación/i,
      }),
    ).toBeTruthy();

    expect(
      screen.queryByRole('heading', {
        name: /página no encontrada/i,
      }),
    ).toBeNull();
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

  it('cambia el logo al cambiar de tema y conserva su texto y tamaño', () => {
    renderAt('/');

    const logo = () =>
      screen.getByRole('img', {
        name: 'Studelyx, billetera para estudiantes',
      });

    function expectLogo(src: string) {
      expect(logo().getAttribute('src')).toBe(src);
      expect(logo().getAttribute('width')).toBe('168');
      expect(logo().getAttribute('height')).toBe('38');
    }

    expectLogo('/brand/studelyx-logo.webp');

    fireEvent.click(
      screen.getByRole('button', { name: /cambiar a modo oscuro/i }),
    );
    expectLogo('/brand/studelyx-logo-dark.webp');

    fireEvent.click(
      screen.getByRole('button', { name: /cambiar a modo claro/i }),
    );
    expectLogo('/brand/studelyx-logo.webp');
  });

  it('muestra el logo oscuro si el tema guardado es oscuro', () => {
    localStorage.setItem('studelyx-theme', 'dark');
    renderAt('/');

    expect(
      screen
        .getByRole('img', { name: 'Studelyx, billetera para estudiantes' })
        .getAttribute('src'),
    ).toBe('/brand/studelyx-logo-dark.webp');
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
    ).toBe('/#funcionalidades');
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

  it('identifica la sección activa durante el desplazamiento', () => {
    renderAt('/');

    const navigation = screen.getByRole('navigation', {
      name: 'Navegación principal',
    });

    const homeLink = within(navigation).getByRole(
      'link',
      { name: 'Inicio' },
    );

    expect(
      homeLink.getAttribute('aria-current'),
    ).toBe('location');

    const positions: Record<string, number> = {
      inicio: -1200,
      funcionalidades: -600,
      'como-funciona': 100,
      asistente: 800,
      seguridad: 1400,
    };

    for (const [id, top] of Object.entries(positions)) {
      const section = document.getElementById(id);

      expect(section).not.toBeNull();

      if (section) {
        vi.spyOn(section, 'getBoundingClientRect')
          .mockReturnValue({ top } as DOMRect);
      }
    }

    vi.stubGlobal('scrollY', 1200);

    fireEvent.scroll(window);

    const activeLink = within(navigation).getByRole(
      'link',
      { name: 'Cómo funciona' },
    );

    expect(
      activeLink.getAttribute('aria-current'),
    ).toBe('location');

    expect(
      homeLink.getAttribute('aria-current'),
    ).toBeNull();
  });

  it('no marca secciones de la landing en registro', () => {
    renderAt('/registro');

    const navigation = screen.getByRole('navigation', {
      name: 'Navegación principal',
    });

    const links = within(navigation).getAllByRole('link');

    expect(
      links.every(
        (link) => !link.hasAttribute('aria-current'),
      ),
    ).toBe(true);
  });

  it('navega desde registro a una sección y conserva el historial', async () => {
    const memoryRouter = renderAt('/registro');

    const navigation = screen.getByRole('navigation', {
      name: 'Navegación principal',
    });

    const featuresLink = within(navigation).getByRole(
      'link',
      { name: 'Funcionalidades' },
    );

    fireEvent.click(featuresLink);

    expect(
      await screen.findByRole('heading', {
        name: /una plataforma para aprender haciendo/i,
      }),
    ).toBeTruthy();

    expect(memoryRouter.state.location.pathname).toBe('/');
    expect(memoryRouter.state.location.hash).toBe(
      '#funcionalidades',
    );

    await act(async () => {
      await memoryRouter.navigate(-1);
    });

    expect(memoryRouter.state.location.pathname).toBe(
      '/registro',
    );

    expect(
      screen.getByRole('heading', {
        name: /comienza tu experiencia/i,
      }),
    ).toBeTruthy();

    await act(async () => {
      await memoryRouter.navigate(1);
    });

    expect(memoryRouter.state.location.pathname).toBe('/');
    expect(memoryRouter.state.location.hash).toBe(
      '#funcionalidades',
    );
  });

  it('cierra el menú móvil al navegar a una sección desde registro', async () => {
    const memoryRouter = renderAt('/registro');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Abrir menú',
      }),
    );

    const mobileNavigation = screen.getByRole('navigation', {
      name: 'Navegación móvil',
    });

    const featuresLink = within(mobileNavigation).getByRole(
      'link',
      { name: 'Funcionalidades' },
    );

    expect(featuresLink.getAttribute('href')).toBe(
      '/#funcionalidades',
    );

    fireEvent.click(featuresLink);

    expect(
      await screen.findByRole('heading', {
        name: /una plataforma para aprender haciendo/i,
      }),
    ).toBeTruthy();

    expect(memoryRouter.state.location.pathname).toBe('/');
    expect(memoryRouter.state.location.hash).toBe(
      '#funcionalidades',
    );

    expect(
      screen.queryByRole('navigation', {
        name: 'Navegación móvil',
      }),
    ).toBeNull();
  });
});
