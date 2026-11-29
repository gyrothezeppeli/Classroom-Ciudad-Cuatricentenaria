'use client';

import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';

import { AuthPageShell } from '@/components/auth/AuthPageShell';

type VerificationState = 'checking' | 'sent' | 'verified' | 'invalid' | 'error';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<VerificationMessage message="Cargando..." />}>
      <VerifyEmailContent />
    </Suspense>
  );
}

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [state, setState] = useState<VerificationState>(token ? 'checking' : 'sent');
  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');
  const [verifiedRole, setVerifiedRole] = useState<string>('');
  const [verifiedAprobado, setVerifiedAprobado] = useState<boolean | undefined>();
  const verificationStarted = useRef(false);

  useEffect(() => {
    if (!token || verificationStarted.current) return;
    verificationStarted.current = true;

    const verify = async () => {
      try {
        const response = await fetch('/api/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });

        if (response.ok) {
          const result = await response.json() as { role?: string; aprobado?: boolean };
          setVerifiedRole(result.role || '');
          setVerifiedAprobado(result.aprobado);
          setState('verified');
        } else {
          setState('invalid');
        }
      } catch (error) {
        console.error('Error verificando correo desde la página:', error);
        setState('error');
      }
    };

    void verify();
  }, [token]);

  const handleResend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setResending(true);
    setResendMessage('');
    setResendError('');

    try {
      const response = await fetch('/api/auth/verification/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const result = (await response.json()) as { message?: string; error?: string };

      if (!response.ok) {
        setResendError(result.error || 'No se pudo reenviar el correo.');
        return;
      }

      setResendMessage(
        `${result.message || 'Solicitud procesada'} Espera al menos un minuto antes de solicitar otro.`,
      );
    } catch (error) {
      console.error('Error solicitando reenvío del correo:', error);
      setResendError('No se pudo reenviar el correo. Intenta nuevamente.');
    } finally {
      setResending(false);
    }
  };

  const messages: Record<VerificationState, string> = {
    checking: 'Estamos validando tu enlace...',
    sent: 'Te enviamos un enlace de verificación. Revisa tu bandeja de entrada y spam.',
    verified: verifiedRole === 'ESTUDIANTE' && verifiedAprobado === false
      ? 'Tu correo quedó verificado. La solicitud quedó pendiente de aprobación por Control de Estudios.'
      : 'Tu correo quedó verificado. Ya puedes iniciar sesión.',
    invalid: 'El enlace no es válido o venció. Puedes solicitar uno nuevo.',
    error: 'Ocurrió un problema al verificar el correo. Intenta nuevamente.',
  };

  return (
    <AuthPageShell>
      <section className="liquid-login-card rounded-[40px] p-8 text-white sm:p-10">
        <div className="liquid-login-content">
          <h1 className="mb-4 text-3xl font-bold">Verificación de correo</h1>
          <p className="mb-6 text-sm text-white/85">{messages[state]}</p>

          {state !== 'verified' && state !== 'checking' && (
            <form onSubmit={handleResend} className="mb-6 space-y-3 text-left">
              <label htmlFor="verification-email" className="block text-sm text-white/90">
                Correo electrónico
              </label>
              <input
                id="verification-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full h-14 rounded-2xl border border-white/30 bg-white/15 px-5 text-white outline-none transition-all placeholder:text-white/75 focus:border-white/60 focus:bg-white/20"
              />
              <button
                type="submit"
                disabled={resending}
                className="w-full h-14 rounded-2xl bg-white/90 font-semibold text-[#1a2e26] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resending ? 'Enviando...' : 'Reenviar verificación'}
              </button>
              {resendMessage && <p className="text-sm text-emerald-300">{resendMessage}</p>}
              {resendError && <p role="alert" className="text-sm text-red-300">{resendError}</p>}
            </form>
          )}

          <Link href="/" className="text-sm font-semibold text-white/90 underline-offset-2 hover:text-emerald-300 hover:underline">
            Volver al inicio de sesión
          </Link>
        </div>
      </section>
    </AuthPageShell>
  );
}

function VerificationMessage({ message }: { message: string }) {
  return (
    <AuthPageShell>
      <div className="liquid-login-card rounded-[40px] p-8 text-white sm:p-10">
        <p>{message}</p>
      </div>
    </AuthPageShell>
  );
}
