import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const API = 'http://localhost:3000/api';
const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status: number, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}

function user(id: string, firstName: string) {
  return {
    id,
    publicId: `p-${id}`,
    email: `${id}@example.com`,
    firstName,
    lastName: null,
    nickname: null,
    phoneNumber: '+51999888777',
    countryCode: 'PE',
    emailVerifiedAt: '2026-12-28T00:00:00.000Z',
    createdAt: '2026-12-28T00:00:00.000Z',
  };
}

const session = (token: string) =>
  json({ data: { accessToken: token, expiresIn: 900, tokenType: 'Bearer' } }, 200);
const me = (id: string, firstName = 'Ana') => json({ data: user(id, firstName) }, 200);
const reply = (text: string) =>
  json({ data: { reply: text, provider: 'gemini', model: 'gemini-2.5-flash' } }, 200);
const failure = (code: string, status: number, headers?: Record<string, string>) =>
  json({ error: { code, message: 'x' } }, status, headers);
const wallet = () =>
  json(
    { data: { id: 'w1', balances: [], totalUsd: null, totalUsdReason: 'RATES_UNAVAILABLE' } },
    200,
  );

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 0));
  });

// Cuerpos enviados a /chat/messages, en orden.
function chatBodies() {
  return fetchMock.mock.calls
    .filter(([url]) => String(url).endsWith('/chat/messages'))
    .map(([, init]) => JSON.parse(String(init?.body)));
}

class FakeChannel {
  static open = new Set<FakeChannel>();
  onmessage: ((message: { data: unknown }) => void) | null = null;

  constructor(readonly name: string) {
    FakeChannel.open.add(this);
  }

  postMessage(data: unknown) {
    for (const other of FakeChannel.open) {
      if (other !== this && other.name === this.name) {
        queueMicrotask(() => other.onmessage?.({ data }));
      }
    }
  }

  close() {
    FakeChannel.open.delete(this);
  }
}

async function renderChat() {
  vi.resetModules();
  const { appRoutes } = await import('../app/router');
  fetchMock.mockResolvedValueOnce(session('R1')).mockResolvedValueOnce(me('ana'));
  const router = createMemoryRouter(appRoutes, { initialEntries: ['/chat'] });

  render(<RouterProvider router={router} />);
  await settle();
  return router;
}

function textarea() {
  return screen.getByLabelText('Tu mensaje') as HTMLTextAreaElement;
}

function type(text: string) {
  fireEvent.change(textarea(), { target: { value: text } });
}

async function sendWithEnter(text: string) {
  type(text);
  fireEvent.keyDown(textarea(), { key: 'Enter' });
  await settle();
}

function conversation() {
  const list = screen.queryByRole('list', { name: 'Conversación' });
  return list ? within(list).getAllByRole('listitem').map((item) => item.textContent) : [];
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', API);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('BroadcastChannel', FakeChannel);
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  FakeChannel.open.clear();
  localStorage.clear();
  sessionStorage.clear();
});

describe('Studelyx AI', () => {
  it('avisa antes de escribir a quién se envían los mensajes', async () => {
    await renderChat();

    const notice = screen.getByText(/Google Gemini/);
    expect(notice.textContent).toMatch(/No incluyas datos personales ni contraseñas/);
    expect(notice.textContent).toMatch(/pueden tener errores/);
    // El aviso está antes del campo y el campo lo anuncia.
    expect(
      notice.compareDocumentPosition(textarea()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(textarea().getAttribute('aria-describedby')).toContain('chat-notice');
  });

  it('envía el mensaje normalizado con Bearer y muestra la respuesta con sus saltos de línea', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(reply('Primera línea\nSegunda línea'));

    await sendWithEnter('  ¿Qué es el USD?  ');

    const [url, init] = fetchMock.mock.calls[2];
    expect(String(url)).toBe(`${API}/chat/messages`);
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer R1');
    expect(chatBodies()).toEqual([{ message: '¿Qué es el USD?', history: [] }]);

    const answer = within(screen.getByRole('list', { name: 'Conversación' })).getByText(
      /Primera línea/,
    );
    expect(answer.textContent).toBe('Primera línea\nSegunda línea');
    expect(answer.className).toContain('whitespace-pre-wrap');
    expect(textarea().value).toBe('');
  });

  it('muestra la respuesta como texto, nunca como HTML', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(reply('<b>hola</b><img src=x onerror="alert(1)">'));

    await sendWithEnter('hola');

    const list = screen.getByRole('list', { name: 'Conversación' });
    expect(list.querySelector('b, img')).toBeNull();
    expect(screen.getByText('<b>hola</b><img src=x onerror="alert(1)">')).toBeTruthy();
  });

  it('manda el historial en pares user/assistant', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(reply('Es el dólar.'));
    await sendWithEnter('¿Qué es el USD?');
    fetchMock.mockResolvedValueOnce(reply('Es el peso argentino.'));
    await sendWithEnter('¿Y el ARS?');

    expect(chatBodies()[1]).toEqual({
      message: '¿Y el ARS?',
      history: [
        { role: 'user', content: '¿Qué es el USD?' },
        { role: 'assistant', content: 'Es el dólar.' },
      ],
    });
  });

  it('recorta en el historial una respuesta larga, pero la muestra entera', async () => {
    await renderChat();
    const long = 'a'.repeat(4000);
    fetchMock.mockResolvedValueOnce(reply(long));
    await sendWithEnter('explícame todo');
    fetchMock.mockResolvedValueOnce(reply('ok'));
    await sendWithEnter('gracias');

    expect(chatBodies()[1].history[1].content).toHaveLength(1000);
    expect(screen.getByText(long)).toBeTruthy();
  });

  it('Shift+Enter hace un salto de línea y no envía', async () => {
    await renderChat();
    type('primera línea');

    fireEvent.keyDown(textarea(), { key: 'Enter', shiftKey: true });
    await settle();

    expect(chatBodies()).toHaveLength(0);
  });

  it('mientras escribe la respuesta no permite un segundo envío', async () => {
    await renderChat();
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);

    await sendWithEnter('hola');
    expect(screen.getByRole('status').textContent).toBe('Escribiendo respuesta…');
    expect((screen.getByRole('button', { name: 'Enviando…' }) as HTMLButtonElement).disabled).toBe(true);

    await sendWithEnter('otra vez');
    fireEvent.submit(textarea().closest('form')!);
    await settle();
    expect(chatBodies()).toHaveLength(1);

    pending.resolve(reply('hola, ¿en qué te ayudo?'));
    await settle();
    expect(screen.queryByText('Escribiendo respuesta…')).toBeNull();
  });

  it('dos Enter seguidos, antes de que React redibuje, mandan un solo mensaje', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(reply('una sola respuesta'));
    type('hola');

    await act(async () => {
      fireEvent.keyDown(textarea(), { key: 'Enter' });
      fireEvent.keyDown(textarea(), { key: 'Enter' });
    });
    await settle();

    expect(chatBodies()).toHaveLength(1);
    expect(conversation()).toHaveLength(2);
  });

  it('anuncia la respuesta nueva al lector de pantalla', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(reply('El PEN es el sol peruano.'));

    await sendWithEnter('¿Qué es el PEN?');

    const live = document.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toBe('Studelyx AI respondió: El PEN es el sol peruano.');
  });

  it.each([
    ['CHAT_UNAVAILABLE', 503, /no está disponible por ahora/],
    ['CHAT_RESPONSE_BLOCKED', 422, /reformularlo/],
  ])('con %s avisa, conserva el texto y no guarda el mensaje fallido', async (code, status, message) => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(failure(code, status));

    await sendWithEnter('mi pregunta');

    expect(screen.getByRole('alert').textContent).toMatch(message);
    expect(textarea().value).toBe('mi pregunta');
    expect(conversation()).toEqual([]);

    // El mensaje fallido no va en el historial del siguiente envío.
    fetchMock.mockResolvedValueOnce(reply('ahora sí'));
    await sendWithEnter('mi pregunta');
    expect(chatBodies()[1].history).toEqual([]);
  });

  it('mientras se envía, el campo queda de solo lectura y el mensaje fallido vuelve a él', async () => {
    await renderChat();
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);
    textarea().focus();

    await sendWithEnter('primer mensaje');

    expect(textarea().readOnly).toBe(true);
    expect(textarea().disabled).toBe(false);
    expect(document.activeElement).toBe(textarea());

    pending.resolve(failure('CHAT_UNAVAILABLE', 503));
    await settle();

    expect(textarea().readOnly).toBe(false);
    expect(textarea().value).toBe('primer mensaje');
  });

  it('si falla una pregunta sugerida, el borrador no se toca', async () => {
    await renderChat();
    type('mi borrador');
    fetchMock.mockResolvedValueOnce(failure('CHAT_UNAVAILABLE', 503));

    fireEvent.click(screen.getByRole('button', { name: '¿Qué es un tipo de cambio?' }));
    await settle();

    expect(screen.getByRole('alert').textContent).toMatch(/no está disponible/);
    expect(textarea().value).toBe('mi borrador');
    // La pregunta sigue a la vista para volver a tocarla.
    expect(screen.getByRole('button', { name: '¿Qué es un tipo de cambio?' })).toBeTruthy();
  });

  it('con demasiados mensajes espera lo que pide el servidor', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(
      failure('RATE_LIMIT_EXCEEDED', 429, { 'Retry-After': '30' }),
    );

    await sendWithEnter('hola');

    expect((screen.getByRole('button', { name: 'Espera 30 s' }) as HTMLButtonElement).disabled).toBe(true);
    expect(textarea().value).toBe('hola');

    fireEvent.keyDown(textarea(), { key: 'Enter' });
    await settle();
    expect(chatBodies()).toHaveLength(1);
  });

  it('con un error de red conserva el texto y permite reintentar', async () => {
    await renderChat();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await sendWithEnter('¿qué es una tasa?');

    expect(screen.getByRole('alert').textContent).toMatch(/vuelve a enviarlo/);
    expect(textarea().value).toBe('¿qué es una tasa?');

    fetchMock.mockResolvedValueOnce(reply('Es un precio entre monedas.'));
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await settle();

    expect(screen.queryByRole('alert')).toBeNull();
    expect(conversation()).toHaveLength(2);
  });

  it('no envía un mensaje vacío ni uno de más de 1000 caracteres', async () => {
    await renderChat();

    await sendWithEnter('    ');
    expect(chatBodies()).toHaveLength(0);

    await sendWithEnter('😀'.repeat(1001));
    expect(screen.getByText(/1001 de 1000 caracteres/)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toMatch(/el máximo es 1000/);
    expect((screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled).toBe(true);
    expect(chatBodies()).toHaveLength(0);
    expect(textarea().value).toBe('😀'.repeat(1001));

    // 1000 caracteres de 2 unidades cada uno sí entran.
    fetchMock.mockResolvedValueOnce(reply('ok'));
    await sendWithEnter('😀'.repeat(1000));
    expect(chatBodies()).toHaveLength(1);
  });

  it('una pregunta sugerida se envía con un clic', async () => {
    await renderChat();
    const suggestions = within(
      screen.getByRole('region', { name: 'Puedes empezar con una de estas preguntas' }),
    ).getAllByRole('button');
    expect(suggestions).toHaveLength(4);
    fetchMock.mockResolvedValueOnce(reply('Es el precio de una moneda en otra.'));

    fireEvent.click(screen.getByRole('button', { name: '¿Qué es un tipo de cambio?' }));
    await settle();

    expect(chatBodies()).toEqual([{ message: '¿Qué es un tipo de cambio?', history: [] }]);
    expect(conversation()).toHaveLength(2);
  });

  it('"Nueva conversación" descarta una respuesta que llega tarde', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(reply('primera respuesta'));
    await sendWithEnter('primera');
    const pending = deferred<Response>();
    fetchMock.mockImplementationOnce(() => pending.promise);
    await sendWithEnter('segunda');

    fireEvent.click(screen.getByRole('button', { name: 'Nueva conversación' }));
    pending.resolve(reply('respuesta vieja'));
    await settle();

    expect(conversation()).toEqual([]);
    expect(screen.queryByText('respuesta vieja')).toBeNull();
    expect(screen.queryByText('Escribiendo respuesta…')).toBeNull();

    fetchMock.mockResolvedValueOnce(reply('nueva'));
    await sendWithEnter('otra');
    expect(chatBodies()[2].history).toEqual([]);
  });

  it('la conversación se mantiene al ir al dashboard y volver, sin guardarse en el navegador', async () => {
    const router = await renderChat();
    fetchMock.mockResolvedValueOnce(reply('respuesta guardada en memoria'));
    await sendWithEnter('hola');
    type('borrador a medias');

    fetchMock.mockResolvedValueOnce(wallet());
    fireEvent.click(screen.getByRole('link', { name: 'Mi billetera' }));
    await settle();
    expect(router.state.location.pathname).toBe('/dashboard');

    fireEvent.click(screen.getByRole('link', { name: 'Abrir el asistente' }));
    await settle();

    expect(router.state.location.pathname).toBe('/chat');
    expect(screen.getByText('respuesta guardada en memoria')).toBeTruthy();
    expect(textarea().value).toBe('borrador a medias');
    expect(sessionStorage.length).toBe(0);
    expect(JSON.stringify({ ...localStorage })).not.toContain('respuesta');
  });

  it('se borra al cerrar sesión', async () => {
    const router = await renderChat();
    fetchMock.mockResolvedValueOnce(reply('algo privado'));
    await sendWithEnter('hola');

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await settle();
    expect(router.state.location.pathname).toBe('/login');

    fetchMock.mockResolvedValueOnce(
      json(
        { data: { user: user('ana', 'Ana'), accessToken: 'L2', expiresIn: 900, tokenType: 'Bearer' } },
        200,
      ),
    );
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'ana@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'una frase larga y segura' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await settle();
    await act(() => router.navigate('/chat'));
    await settle();

    expect(screen.queryByText('algo privado')).toBeNull();
    expect(conversation()).toEqual([]);
  });

  it('se borra si otra pestaña entra con otra cuenta', async () => {
    await renderChat();
    fetchMock.mockResolvedValueOnce(reply('respuesta de Ana'));
    await sendWithEnter('hola');

    fetchMock.mockResolvedValueOnce(session('R-beto')).mockResolvedValueOnce(me('beto', 'Beto'));
    await act(async () => {
      new FakeChannel('studelyx-auth').postMessage({ type: 'signed-in' });
      await new Promise((done) => setTimeout(done, 0));
    });
    await settle();

    expect(screen.getByLabelText('Tu mensaje')).toBeTruthy();
    expect(screen.queryByText('respuesta de Ana')).toBeNull();
    expect(conversation()).toEqual([]);
  });

  it('el dashboard tiene una tarjeta que lleva a /chat', async () => {
    vi.resetModules();
    const { appRoutes } = await import('../app/router');
    fetchMock
      .mockResolvedValueOnce(session('R1'))
      .mockResolvedValueOnce(me('ana'))
      .mockResolvedValueOnce(wallet());
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/dashboard'] });
    render(<RouterProvider router={router} />);
    await settle();

    expect(
      screen.getByRole('link', { name: 'Abrir el asistente' }).getAttribute('href'),
    ).toBe('/chat');
    expect(
      within(screen.getByRole('navigation', { name: 'Secciones' }))
        .getByRole('link', { name: 'Mi billetera' })
        .getAttribute('aria-current'),
    ).toBe('page');
  });
});
