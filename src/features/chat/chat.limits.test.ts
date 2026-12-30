import { describe, expect, it } from 'vitest';

import {
  buildChatRequest,
  countCharacters,
  normalizeMessage,
  type ChatTurn,
} from './chat.limits';

function bytes(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

const turn = (n: number): ChatTurn => ({
  user: `pregunta ${n}`,
  assistant: `respuesta ${n}`,
});

describe('Mensaje', () => {
  it('normaliza a NFC y quita los espacios exteriores', () => {
    // "e" + acento combinado se vuelve "é" en NFC.
    expect(normalizeMessage('  cafe\u0301 \n')).toBe('café');
  });

  it('cuenta caracteres Unicode, no unidades de JavaScript', () => {
    expect(countCharacters('😀😀')).toBe(2);
    expect(countCharacters('café')).toBe(4);
  });
});

describe('Historial', () => {
  it('sin conversación previa manda history vacío', () => {
    expect(buildChatRequest('  hola ', [])).toEqual({
      message: 'hola',
      history: [],
    });
  });

  it('manda pares user/assistant, empezando por user', () => {
    expect(buildChatRequest('¿y el COP?', [turn(1)]).history).toEqual([
      { role: 'user', content: 'pregunta 1' },
      { role: 'assistant', content: 'respuesta 1' },
    ]);
  });

  it('manda como máximo los 3 pares más nuevos', () => {
    const { history } = buildChatRequest('hola', [1, 2, 3, 4, 5].map(turn));

    expect(history).toHaveLength(6);
    expect(history[0]).toEqual({ role: 'user', content: 'pregunta 3' });
    expect(history[5]).toEqual({ role: 'assistant', content: 'respuesta 5' });
    expect(history.map((item) => item.role)).toEqual([
      'user', 'assistant', 'user', 'assistant', 'user', 'assistant',
    ]);
  });

  it('recorta a 1000 caracteres lo que envía de una respuesta larga', () => {
    const long = 'ñ'.repeat(3999) + '😀';
    const turns = [{ user: 'explícame', assistant: long }];

    const { history } = buildChatRequest('gracias', turns);

    expect(countCharacters(history[1].content)).toBe(1000);
    // Lo que se muestra no cambia.
    expect(turns[0].assistant).toBe(long);
  });

  it('no parte un emoji al recortar', () => {
    const { history } = buildChatRequest('hola', [
      { user: 'a', assistant: '😀'.repeat(1500) },
    ]);

    expect(history[1].content).toBe('😀'.repeat(1000));
  });

  it('si el cuerpo supera 10 KiB quita los pares más viejos', () => {
    // 1000 caracteres de 4 bytes cada uno: cada par ocupa unos 8 KB.
    const big = (n: number): ChatTurn => ({
      user: `${n}${'😀'.repeat(999)}`,
      assistant: `${n}${'😀'.repeat(999)}`,
    });

    const body = buildChatRequest('hola', [big(1), big(2), big(3)]);

    expect(bytes(body)).toBeLessThanOrEqual(10 * 1024);
    // Quedó solo el par más nuevo, entero.
    expect(body.history).toHaveLength(2);
    expect(body.history[0].content.startsWith('3')).toBe(true);
  });

  it('cuenta los bytes del JSON, incluidos los escapes', () => {
    // Cada comilla ocupa 2 bytes en JSON: 3 pares de ~4000 bytes (12 KB) no
    // entran, aunque sean solo 6000 caracteres. Se quita el par más viejo.
    const quotes = (n: number): ChatTurn => ({
      user: `${n}${'"'.repeat(999)}`,
      assistant: `${n}${'"'.repeat(999)}`,
    });

    const body = buildChatRequest('hola', [quotes(1), quotes(2), quotes(3)]);

    expect(bytes(body)).toBeLessThanOrEqual(10 * 1024);
    expect(body.history).toHaveLength(4);
    expect(body.history[0].content.startsWith('2')).toBe(true);
  });

  it('si entra, no quita pares', () => {
    const body = buildChatRequest('hola', [1, 2, 3].map(turn));
    expect(body.history).toHaveLength(6);
  });
});
