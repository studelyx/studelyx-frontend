import { useRef, useState } from 'react';

import { useCountdown } from '../../hooks/useCountdown';
import { ApiError } from '../../services/api-client';
import { readCommonFailure } from './auth.errors';
import { resendVerification } from './auth.service';

// Pide otro enlace de verificación. El backend responde lo mismo exista o no
// la cuenta, así que el mensaje de éxito nunca revela si el correo existe.
export function useResendVerification() {
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  // El servidor rechazó el formato del correo.
  const [invalidEmail, setInvalidEmail] = useState(false);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useCountdown();
  // El ref bloquea el doble envío antes de que React vuelva a dibujar.
  const sendingRef = useRef(false);

  function clearMessages() {
    setNotice('');
    setFailure('');
    setInvalidEmail(false);
  }

  // Al corregir el correo se borra solo el error del campo.
  function clearInvalidEmail() {
    setInvalidEmail(false);
  }

  async function send(email: string) {
    if (sendingRef.current || cooldown > 0) return;

    clearMessages();
    sendingRef.current = true;
    setSending(true);

    try {
      const data = await resendVerification(email.trim());
      setNotice(data.message);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
        setInvalidEmail(true);
      } else {
        const result = readCommonFailure(error);
        setFailure(result.message);
        if (result.retryAfter) setCooldown(result.retryAfter);
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return {
    send,
    clearMessages,
    clearInvalidEmail,
    sending,
    cooldown,
    notice,
    failure,
    invalidEmail,
  };
}
