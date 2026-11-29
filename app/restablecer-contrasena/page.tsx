'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';

import { AuthPageShell } from '@/components/auth/AuthPageShell';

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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
    <AuthPageShell>
      <section className="liquid-login-card rounded-[40px] p-8 text-white sm:p-10">
        <div className="liquid-login-content">
          {state === 'success' ? (
            <>
              <h1 className="mb-4 text-3xl font-bold">Contraseña cambiada con éxito</h1>
              <p role="status" className="mb-6 text-sm text-white/85">
                Tu contraseña fue actualizada. Te llevaremos al inicio de sesión.
              </p>
              <button
                type="button"
                onClick={() => router.replace('/')}
                className="w-full h-14 rounded-2xl bg-white/90 font-semibold text-[#1a2e26] transition hover:bg-white"
              >
                Ir al inicio de sesión
              </button>
            </>
          ) : state === 'invalid' ? (
            <>
              <h1 className="mb-4 text-3xl font-bold">Enlace no válido</h1>
              <p className="mb-6 text-sm text-white/85">
                El enlace no es válido, ya fue usado o venció. Solicita uno nuevo desde el inicio de sesión.
              </p>
              <Link href="/" className="font-semibold text-white underline-offset-2 hover:text-emerald-300 hover:underline">
                Volver al inicio de sesión
              </Link>
            </>
          ) : (
            <>
              <h1 className="mb-4 text-3xl font-bold">Crear nueva contraseña</h1>
              <p className="mb-6 text-sm text-white/85">
                Elige una contraseña de al menos 6 caracteres, con letras y números.
              </p>
              <form onSubmit={handleSubmit} className="space-y-4 text-left">
                <label htmlFor="new-password" className="block text-sm">
                  Nueva contraseña
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={loading}
                    className="w-full h-14 rounded-2xl border border-white/30 bg-white/15 pl-5 pr-14 text-white outline-none transition-all placeholder:text-white/75 focus:border-white/60 focus:bg-white/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/75 transition-colors hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                <label htmlFor="confirm-password" className="block text-sm">
                  Confirmar contraseña
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    disabled={loading}
                    className="w-full h-14 rounded-2xl border border-white/30 bg-white/15 pl-5 pr-14 text-white outline-none transition-all placeholder:text-white/75 focus:border-white/60 focus:bg-white/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    aria-label={showConfirmPassword ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/75 transition-colors hover:text-white"
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-14 rounded-2xl bg-white/90 font-semibold text-[#1a2e26] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? 'Guardando...' : 'Cambiar contraseña'}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </AuthPageShell>
  );
}

function ResetMessage({ message }: { message: string }) {
  return (
    <AuthPageShell>
      <div className="liquid-login-card rounded-[40px] p-8 text-white sm:p-10">
        <p>{message}</p>
      </div>
    </AuthPageShell>
  );
}
