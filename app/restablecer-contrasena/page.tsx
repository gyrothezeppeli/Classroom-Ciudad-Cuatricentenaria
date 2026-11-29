'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

type ResetState = 'form' | 'success' | 'invalid';

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetMessage message="Cargando..." />}>
      <ResetPasswordContent />
    </Suspense>
  );
}

function ResetPasswordContent() {
  const router = useRouter();
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [state, setState] = useState<ResetState>(token ? 'form' : 'invalid');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (state !== 'success') return;
    const timeout = window.setTimeout(() => router.replace('/'), 3000);
    return () => window.clearTimeout(timeout);
  }, [router, state]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!/^(?=.*[a-zA-Z])(?=.*\d).{6,}$/.test(password)) {
      setError('Usa al menos 6 caracteres, con una letra y un número.');
      return;
    }
    if (!token) {
      setState('invalid');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/password-reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error || 'No se pudo cambiar la contraseña.');
        if (response.status === 400) setState('invalid');
        return;
      }

      setState('success');
    } catch (requestError) {
      console.error('Error enviando la nueva contraseña:', requestError);
      setError('No se pudo conectar con el servidor. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <section className="liquid-login-card w-full max-w-lg rounded-[40px] p-8 text-center sm:p-10">
        <div className="liquid-login-content">
          {state === 'success' ? (
            <>
              <h1 className="mb-4 text-2xl font-bold">Contraseña cambiada con éxito</h1>
              <p role="status" className="mb-6 text-muted-foreground">
                Tu contraseña fue actualizada. Te llevaremos al inicio de sesión.
              </p>
              <button
                type="button"
                onClick={() => router.replace('/')}
                className="w-full rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:brightness-110"
              >
                Ir al inicio de sesión
              </button>
            </>
          ) : state === 'invalid' ? (
            <>
              <h1 className="mb-4 text-2xl font-bold">Enlace no válido</h1>
              <p className="mb-6 text-muted-foreground">
                El enlace no es válido, ya fue usado o venció. Solicita uno nuevo desde el inicio de sesión.
              </p>
              <Link href="/" className="font-semibold text-primary hover:brightness-125">
                Volver al inicio de sesión
              </Link>
            </>
          ) : (
            <>
              <h1 className="mb-4 text-2xl font-bold">Crear nueva contraseña</h1>
              <p className="mb-6 text-muted-foreground">
                Elige una contraseña de al menos 6 caracteres, con letras y números.
              </p>
              <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <label htmlFor="new-password" className="block text-sm">
                  Nueva contraseña
                </label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                  className="w-full rounded-lg border border-border bg-white/5 px-4 py-3 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
                />
                <label htmlFor="confirm-password" className="block text-sm">
                  Confirmar contraseña
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  disabled={loading}
                  className="w-full rounded-lg border border-border bg-white/5 px-4 py-3 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
                />
                {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? 'Guardando...' : 'Cambiar contraseña'}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function ResetMessage({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <p className="text-muted-foreground">{message}</p>
    </main>
  );
}
