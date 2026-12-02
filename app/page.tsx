// app/page.tsx
"use client";

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { sileo } from 'sileo';
import { User, Eye, EyeOff, ShieldCheck, Sun, Moon } from 'lucide-react';
import { AuthForm, type AuthFormData, type AuthFormErrors, type AuthFormField, type UserRole } from '@/lib/auth/AuthForm';
import { AuthService } from '@/lib/auth/AuthService';
import { RememberedEmailStore } from '@/lib/auth/RememberedEmailStore';
import { TurnstileCaptcha } from '@/components/auth/TurnstileCaptcha';
import { AuthPageShell } from '@/components/auth/AuthPageShell';
import { useTheme } from './providers';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type ErroresForm = AuthFormErrors;
const authService = new AuthService();
const rememberedEmailStore = new RememberedEmailStore();

const AuthPage: React.FC = () => {
  const router = useRouter();
  const { data: session, status } = useSession();
  const { lightMode, toggleTheme } = useTheme();
  const [userRole, setUserRole] = useState<UserRole>('teacher');
  const [isLogin, setIsLogin] = useState(true);
  const [mostrarRecuperacion, setMostrarRecuperacion] = useState(false);
  const [solicitudEnviada, setSolicitudEnviada] = useState(false);
  const [errorRecuperacion, setErrorRecuperacion] = useState('');
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaVersion, setCaptchaVersion] = useState(0);
  const [loginExitoso, setLoginExitoso] = useState(false);
  const [errores, setErrores] = useState<ErroresForm>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showCodigo, setShowCodigo] = useState(false);
  const rememberedEmail = useSyncExternalStore(
    rememberedEmailStore.subscribe,
    rememberedEmailStore.getSnapshot,
    rememberedEmailStore.getServerSnapshot
  );
  const [rememberMe, setRememberMe] = useState<boolean | null>(null);
  const [emailEdited, setEmailEdited] = useState(false);
  const [formData, setFormData] = useState<AuthFormData>(() => AuthForm.createEmptyData());
  const emailActual = emailEdited ? formData.email : rememberedEmail || formData.email;
  const datosFormulario: AuthFormData = { ...formData, email: emailActual };

  useEffect(() => {
    if (loginExitoso && session?.user) {
      const role = session.user.role;
      if (role === 'DOCENTE') router.push('/editar');
      else if (role === 'ADMIN' || role === 'COORDINACION') router.push('/control_estudios');
      else router.push('/dashboard/estudiante');
    }
  }, [loginExitoso, session, router]);

  useEffect(() => {
    if (status === 'authenticated' && session?.user && !loginExitoso) {
      const role = session.user.role;
      if (role === 'DOCENTE') router.push('/editar');
      else if (role === 'ADMIN' || role === 'COORDINACION') router.push('/control_estudios');
      else router.push('/dashboard/estudiante');
    }
  }, [status, session, router, loginExitoso]);

  const authForm = new AuthForm(datosFormulario, userRole, isLogin);
  const requiereCodigo = authForm.requiresAccessCode;

  const validarCampo = (campo: AuthFormField, valor: string): string | undefined => {
    const data: AuthFormData = { ...formData, [campo]: valor };
    return new AuthForm(data, userRole, isLogin).validateField(campo);
  };

  const validarFormulario = (): ErroresForm => {
    return new AuthForm(datosFormulario, userRole, isLogin).validate();
  };

  const handleBlur = (campo: keyof ErroresForm) => {
    const error = validarCampo(campo, campo === 'email' ? emailActual : formData[campo] || '');
    setErrores((prev) => ({ ...prev, [campo]: error }));
  };

  const handleChange = (campo: AuthFormField, valor: string | null) => {
    if (campo === 'email') setEmailEdited(true);
    setFormData((prev) => ({ ...prev, [campo]: valor ?? '' }));
    if (errores[campo]) {
      setErrores((prev) => ({ ...prev, [campo]: undefined }));
    }
  };

  const handleNumericChange = (
    campo: AuthFormField,
    valor: string,
    permitirLetras: boolean = false,
    permitirGuion: boolean = false,
    permitirMas: boolean = false
  ) => {
    let filtrado = valor;

    if (permitirLetras) {
      if (permitirGuion && permitirMas) {
        filtrado = valor.replace(/[^VEJvej0-9\-+]/g, '');
      } else if (permitirGuion) {
        filtrado = valor.replace(/[^VEJvej0-9\-]/g, '');
      } else if (permitirMas) {
        filtrado = valor.replace(/[^VEJvej0-9+]/g, '');
      } else {
        filtrado = valor.replace(/[^VEJvej0-9]/g, '');
      }
    } else {
      if (permitirGuion && permitirMas) {
        filtrado = valor.replace(/[^0-9\-+]/g, '');
      } else if (permitirGuion) {
        filtrado = valor.replace(/[^0-9\-]/g, '');
      } else if (permitirMas) {
        filtrado = valor.replace(/[^0-9+]/g, '');
      } else {
        filtrado = valor.replace(/[^0-9]/g, '');
      }
    }

    handleChange(campo, filtrado);
  };

  const niveles = [
    { value: 'preescolar', label: 'Preescolar' },
    { value: 'primaria', label: 'Primaria' },
    { value: 'bachillerato', label: 'Bachillerato' }
  ];

  const secciones = [
    { value: 'A', label: 'A' },
    { value: 'B', label: 'B' },
    { value: 'C', label: 'C' }
  ];

  const getOpcionesGrado = () => authForm.getGradeOptions();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nuevosErrores = validarFormulario();
    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores);
      const primerCampo = Object.keys(nuevosErrores)[0];
      sileo.error({
        title: 'Datos incompletos',
        description: nuevosErrores[primerCampo as keyof ErroresForm] || '',
      });
      return;
    }

    if (!captchaToken) {
      sileo.error({
        title: 'Verificación requerida',
        description: 'Completa la verificación de seguridad para continuar.',
      });
      return;
    }

    setErrores({});
    setLoading(true);

    try {
      if (!isLogin) {
        if (authForm.requiresAccessCode && !authForm.hasValidAccessCode()) {
          sileo.error({
            title: 'Código incorrecto',
            description: 'El código de acceso es inválido',
          });
          setLoading(false);
          return;
        }

        const userData = authForm.toRegistrationPayload();

        console.log('📤 Enviando al registro:', userData);

        const result = await authService.register(userData, captchaToken);
        if (result.error) {
          sileo.error({
            title: 'Error al registrar',
            description: result.error,
          });
          setLoading(false);
          return;
        }

        router.push(`/verificar-correo?email=${encodeURIComponent(userData.email)}`);
        return;
      }

      const result = await authService.login(emailActual, formData.password, captchaToken);

      if (result?.error) {
        sileo.error({
          title: 'Credenciales incorrectas',
          description: 'Completa la verificación y verifica tu correo y contraseña.',
        });
        setLoading(false);
        return;
      }

      if (result?.ok) {
        authService.rememberEmail(emailActual, rememberMe ?? Boolean(rememberedEmail));
        setLoginExitoso(true);
      }
    } catch (error) {
      console.error('Error general:', error);
      sileo.error({
        title: 'Error de conexión',
        description: 'Verifica que el servidor esté funcionando',
      });
      setLoading(false);
    } finally {
      setCaptchaToken(null);
      setCaptchaVersion((version) => version + 1);
    }
  };

  const handleSolicitarCambio = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorRecuperacion('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailActual.trim())) {
      setErrorRecuperacion('Ingresa un correo electrónico válido.');
      return;
    }
    if (!captchaToken) {
      setErrorRecuperacion('Completa la verificación de seguridad para continuar.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailActual, turnstileToken: captchaToken }),
      });
      const result = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) {
        setErrorRecuperacion(result.error || 'No se pudo enviar la solicitud.');
        return;
      }

      setSolicitudEnviada(true);
    } catch (error) {
      console.error('Error solicitando cambio de contraseña:', error);
      setErrorRecuperacion('No se pudo conectar con el servidor. Intenta nuevamente.');
    } finally {
      setLoading(false);
      setCaptchaToken(null);
      setCaptchaVersion((version) => version + 1);
    }
  };

  const volverAlInicioSesion = () => {
    setMostrarRecuperacion(false);
    setSolicitudEnviada(false);
    setErrorRecuperacion('');
    setCaptchaToken(null);
    setCaptchaVersion((version) => version + 1);
  };

  const resetFormData = () => {
    setFormData(AuthForm.createEmptyData());
    setEmailEdited(false);
    setErrores({});
  };

  const inputClass = "w-full bg-white/15 border border-white/30 text-white placeholder:text-white/75 rounded-2xl h-14 pl-5 pr-14 outline-none focus:border-white/60 focus:bg-white/20 transition-all backdrop-blur-md text-base";
  const inputNoIconClass = "w-full bg-white/15 border border-white/30 text-white placeholder:text-white/75 rounded-2xl h-14 px-5 outline-none focus:border-white/60 focus:bg-white/20 transition-all backdrop-blur-md text-base";
  const inputErrorClass = "w-full bg-white/15 border border-red-400/70 text-white placeholder:text-white/75 rounded-2xl h-14 pl-5 pr-14 outline-none focus:border-red-400 focus:bg-white/20 transition-all backdrop-blur-md text-base";
  const inputNoIconErrorClass = "w-full bg-white/15 border border-red-400/70 text-white placeholder:text-white/75 rounded-2xl h-14 px-5 outline-none focus:border-red-400 focus:bg-white/20 transition-all backdrop-blur-md text-base";

  const roleIndex = userRole === 'teacher' ? 0 : userRole === 'student' ? 1 : 2;

  return (
    <AuthPageShell
      lightMode={lightMode}
      themeToggle={
        <button
          type="button"
          className="auth-theme-toggle inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/35 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur-md transition-colors hover:bg-black/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-label={lightMode ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
          aria-pressed={lightMode}
          onClick={toggleTheme}
        >
          {lightMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          {lightMode ? 'Modo oscuro' : 'Modo claro'}
        </button>
      }
    >
        <div className="liquid-login-card rounded-[40px] p-8 sm:p-10">
          <div className="liquid-login-content">

            <div className="text-left mb-6">
              <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">
                {mostrarRecuperacion ? 'Recuperar contraseña' : isLogin ? 'Iniciar sesión' : 'Crear cuenta'}
              </h1>
              <p className="text-white/90 text-sm font-medium">
                {mostrarRecuperacion
                  ? 'Te enviaremos un enlace para que puedas elegir una contraseña nueva'
                  : isLogin
                  ? 'Bienvenido de nuevo, ingresa a tu cuenta'
                  : 'Completa tus datos para registrarte'}
              </p>
            </div>

            {mostrarRecuperacion ? (
              <form onSubmit={handleSolicitarCambio} className="flex flex-col gap-4">
                {!solicitudEnviada ? (
                  <>
                    <div>
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="Correo electrónico"
                        value={emailActual}
                        onChange={(e) => handleChange('email', e.target.value)}
                        disabled={loading}
                        className={inputClass}
                        required
                      />
                    </div>
                    <TurnstileCaptcha
                      key={`password-reset-${captchaVersion}`}
                      action="password-reset"
                      onVerify={setCaptchaToken}
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-14 rounded-2xl bg-white/90 font-semibold text-[#1a2e26] disabled:opacity-70"
                    >
                      {loading ? 'Enviando...' : 'Enviar enlace'}
                    </button>
                  </>
                ) : (
                  <p role="status" className="rounded-2xl border border-emerald-300/30 bg-emerald-500/10 p-4 text-sm text-white">
                    Si el correo está registrado, recibirás un enlace para cambiar tu contraseña. Revisa también la carpeta de spam.
                  </p>
                )}
                {errorRecuperacion && (
                  <p role="alert" className="text-sm text-red-200">{errorRecuperacion}</p>
                )}
                <button
                  type="button"
                  onClick={volverAlInicioSesion}
                  disabled={loading}
                  className="text-sm font-semibold text-white/90 hover:text-emerald-300"
                >
                  Volver a iniciar sesión
                </button>
              </form>
            ) : (
            <>
            {!isLogin && (
              <div className="auth-role-switch relative flex gap-2 mb-6 p-1 rounded-2xl bg-black/25 backdrop-blur-md">
                <div
                  className="absolute top-1 bottom-1 rounded-xl transition-all duration-500 pointer-events-none"
                  style={{
                    width: 'calc((100% - 0.5rem - 1rem) / 3)',
                    left: `calc(0.25rem + ${roleIndex} * ((100% - 0.5rem - 1rem) / 3) + ${roleIndex * 0.5}rem)`,
                    background: lightMode
                      ? 'linear-gradient(135deg, #00BB7E, #00d68f)'
                      : 'linear-gradient(135deg, rgba(0, 187, 126, 0.95), rgba(0, 187, 126, 0.75))',
                    boxShadow: lightMode
                      ? '0 4px 20px rgba(0, 187, 126, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.25)'
                      : '0 4px 20px rgba(0, 187, 126, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
                    transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
                  }}
                />

                {[
                  { id: 'teacher' as const, label: 'Docente' },
                  { id: 'student' as const, label: 'Estudiante' },
                  { id: 'control' as const, label: 'Control' }
                ].map((rol) => (
                  <button
                    key={rol.id}
                    onClick={() => {
                      setUserRole(rol.id);
                      resetFormData();
                    }}
                    disabled={loading}
                    className="relative flex-1 py-2 rounded-xl text-[11px] font-semibold transition-colors duration-300 z-10 disabled:cursor-not-allowed"
                    style={{
                      color: userRole === rol.id
                        ? (lightMode ? '#ffffff' : '#0a1f15')
                        : (lightMode ? '#4b5960' : 'rgba(255,255,255,0.6)'),
                    }}
                  >
                    <span
                      className="block transition-transform duration-300"
                      style={{
                        transform: userRole === rol.id ? 'scale(1.08)' : 'scale(1)'
                      }}
                    >
                      {rol.label}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">

              {!isLogin && (
                <>
                  <div>
                    <input
                      type="text"
                      placeholder="Nombres *"
                      value={formData.nombre}
                      onChange={(e) => handleChange('nombre', e.target.value)}
                      onBlur={() => handleBlur('nombre')}
                      disabled={loading}
                      className={errores.nombre ? inputNoIconErrorClass : inputNoIconClass}
                    />
                    {errores.nombre && (
                      <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.nombre}</p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      placeholder="Apellidos"
                      value={formData.apellido}
                      onChange={(e) => handleChange('apellido', e.target.value)}
                      onBlur={() => handleBlur('apellido')}
                      disabled={loading}
                      className={errores.apellido ? inputNoIconErrorClass : inputNoIconClass}
                    />
                    {errores.apellido && (
                      <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.apellido}</p>
                    )}
                  </div>

                  <div>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Cédula de identidad *"
                      value={formData.cedula}
                      onChange={(e) =>
                        handleNumericChange('cedula', e.target.value, true, true, false)
                      }
                      onBlur={() => handleBlur('cedula')}
                      disabled={loading}
                      className={errores.cedula ? inputNoIconErrorClass : inputNoIconClass}
                    />
                    {errores.cedula && (
                      <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.cedula}</p>
                    )}
                  </div>

                  {requiereCodigo && (
                    <div>
                      <div className="relative">
                        <input
                          type={showCodigo ? 'text' : 'password'}
                          placeholder="Código de acceso *"
                          value={formData.codigoAcceso}
                          onChange={(e) => handleChange('codigoAcceso', e.target.value)}
                          onBlur={() => handleBlur('codigoAcceso')}
                          disabled={loading}
                          className={errores.codigoAcceso ? inputErrorClass : inputClass}
                          autoComplete="off"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCodigo(!showCodigo)}
                          className="absolute right-5 top-1/2 -translate-y-1/2 text-white/75 hover:text-white transition-colors"
                          tabIndex={-1}
                        >
                          {showCodigo ? (
                            <EyeOff className="w-5 h-5" />
                          ) : (
                            <ShieldCheck className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                      {errores.codigoAcceso && (
                        <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.codigoAcceso}</p>
                      )}
                      <p className="text-xs text-white/75 mt-1 pl-2">
                        Requerido para docentes y personal de control
                      </p>
                    </div>
                  )}

                  {userRole === 'student' && (
                    <>
                      <div>
                        <Select
                          value={formData.nivel}
                          onValueChange={(value) => {
                            const nivel = value ?? '';
                            setFormData({ ...formData, nivel, grado: '', seccion: '' });
                            setErrores((prev) => ({ ...prev, nivel: undefined, grado: undefined, seccion: undefined }));
                          }}
                          disabled={loading}
                        >
                          <SelectTrigger className={errores.nivel ? `${inputNoIconErrorClass} flex items-center` : `${inputNoIconClass} flex items-center`}>
                            <SelectValue placeholder="Nivel de estudio *" />
                          </SelectTrigger>
                          <SelectContent>
                            {niveles.map((nivel) => (
                              <SelectItem key={nivel.value} value={nivel.value}>
                                {nivel.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errores.nivel && (
                          <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.nivel}</p>
                        )}
                      </div>

                      <div>
                        <Select
                          value={formData.grado}
                          onValueChange={(value) => handleChange('grado', value)}
                          disabled={loading || !formData.nivel}
                        >
                          <SelectTrigger className={errores.grado ? `${inputNoIconErrorClass} flex items-center` : `${inputNoIconClass} flex items-center`}>
                            <SelectValue placeholder={formData.nivel ? 'Grado/Año *' : 'Primero selecciona un nivel'} />
                          </SelectTrigger>
                          <SelectContent>
                            {getOpcionesGrado().map((grado) => (
                              <SelectItem key={grado.value} value={grado.value}>
                                {grado.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errores.grado && (
                          <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.grado}</p>
                        )}
                      </div>

                      {formData.nivel !== 'preescolar' && (
                        <div>
                          <Select
                            value={formData.seccion}
                            onValueChange={(value) => handleChange('seccion', value)}
                            disabled={loading}
                          >
                            <SelectTrigger className={errores.seccion ? `${inputNoIconErrorClass} flex items-center` : `${inputNoIconClass} flex items-center`}>
                              <SelectValue placeholder="Sección *" />
                            </SelectTrigger>
                            <SelectContent>
                              {secciones.map((seccion) => (
                                <SelectItem key={seccion.value} value={seccion.value}>
                                  {seccion.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {errores.seccion && (
                            <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.seccion}</p>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  <div>
                    <input
                      type="text"
                      inputMode="tel"
                      placeholder="Teléfono"
                      value={formData.telefono}
                      onChange={(e) =>
                        handleNumericChange('telefono', e.target.value, false, true, true)
                      }
                      onBlur={() => handleBlur('telefono')}
                      disabled={loading}
                      className={errores.telefono ? inputNoIconErrorClass : inputNoIconClass}
                    />
                    {errores.telefono && (
                      <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.telefono}</p>
                    )}
                  </div>
                </>
              )}

              <div>
                <div className="relative">
                  <input
                    type="email"
                    placeholder="Correo electrónico"
                    value={emailActual}
                    onChange={(e) => handleChange('email', e.target.value)}
                    onBlur={() => handleBlur('email')}
                    disabled={loading}
                    className={errores.email ? inputErrorClass : inputClass}
                  />
                  <User className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/75 pointer-events-none" />
                </div>
                {errores.email && (
                  <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.email}</p>
                )}
              </div>

              <div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Contraseña"
                    value={formData.password}
                    onChange={(e) => handleChange('password', e.target.value)}
                    onBlur={() => handleBlur('password')}
                    disabled={loading}
                    className={errores.password ? inputErrorClass : inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-white/75 hover:text-white transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
                {errores.password && (
                  <p className="text-xs text-red-300 mt-1 font-medium pl-2">{errores.password}</p>
                )}
              </div>

              {isLogin && (
                <div className="flex items-center gap-2 mt-1 pl-2">
                  <label className="flex items-center gap-2.5 cursor-pointer group">
                    <span className="relative flex items-center">
                      <input
                        type="checkbox"
                        checked={rememberMe ?? Boolean(rememberedEmail)}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="peer sr-only"
                      />
                      <span className="w-5 h-5 rounded-md border border-white/30 bg-white/5 backdrop-blur-sm flex items-center justify-center transition-all peer-checked:bg-white/90 peer-checked:border-white/90">
                        {rememberMe && (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            className="w-3.5 h-3.5 text-[#1a2e26]"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </span>
                    </span>
                    <span className="text-white/90 text-sm font-medium group-hover:text-white transition-colors">
                      Recordarme
                    </span>
                  </label>
                </div>
              )}

              <TurnstileCaptcha
                key={`${isLogin ? 'login' : 'register'}-${captchaVersion}`}
                action={isLogin ? 'login' : 'register'}
                onVerify={setCaptchaToken}
              />

              <button
                type="submit"
                disabled={loading}
                className="mt-3 w-full h-14 rounded-2xl font-semibold text-base text-[#1a2e26] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
                style={{
                  background: lightMode
                    ? (loading ? 'rgba(0,187,126,0.55)' : 'linear-gradient(135deg, #00BB7E, #00d68f)')
                    : loading
                      ? 'rgba(255,255,255,0.5)'
                      : 'linear-gradient(135deg, rgba(255,255,255,0.95), rgba(255,255,255,0.85))',
                  color: lightMode ? '#ffffff' : '#1a2e26',
                  boxShadow: lightMode
                    ? '0 10px 30px rgba(0,187,126,0.24), inset 0 1px 0 rgba(255,255,255,0.25)'
                    : '0 10px 40px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.8)'
                }}
                onMouseEnter={(e) => {
                  if (!loading) {
                    e.currentTarget.style.background = lightMode
                      ? 'linear-gradient(135deg, #009f6b, #008f61)'
                      : 'linear-gradient(135deg, #00BB7E, #00d68f)';
                    e.currentTarget.style.boxShadow = lightMode
                      ? '0 15px 40px rgba(0,187,126,0.35), inset 0 1px 0 rgba(255,255,255,0.6)'
                      : '0 15px 50px rgba(0,187,126,0.5), inset 0 1px 0 rgba(255,255,255,0.6)';
                    e.currentTarget.style.color = '#ffffff';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!loading) {
                    e.currentTarget.style.background = lightMode
                      ? 'linear-gradient(135deg, #00BB7E, #00d68f)'
                      : 'linear-gradient(135deg, rgba(255,255,255,0.95), rgba(255,255,255,0.85))';
                    e.currentTarget.style.boxShadow = lightMode
                      ? '0 10px 30px rgba(0,187,126,0.24), inset 0 1px 0 rgba(255,255,255,0.25)'
                      : '0 10px 40px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.8)';
                    e.currentTarget.style.color = lightMode ? '#ffffff' : '#1a2e26';
                  }
                }}
              >
                {loading ? 'Procesando...' : (isLogin ? 'Iniciar sesión' : 'Crear cuenta')}
              </button>

              <p className="text-center text-white/90 text-sm mt-2 font-medium">
                {isLogin ? '¿No tienes una cuenta? ' : '¿Ya tienes una cuenta? '}
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setCaptchaToken(null);
                    setErrores({});
                    resetFormData();
                  }}
                  className="text-white hover:text-emerald-400 font-semibold underline-offset-2 hover:underline transition-all"
                >
                  {isLogin ? 'Regístrate' : 'Inicia sesión'}
                </button>
              </p>
              {isLogin && (
                <p className="text-center text-sm font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setMostrarRecuperacion(true);
                      setSolicitudEnviada(false);
                      setErrorRecuperacion('');
                      setCaptchaToken(null);
                      setCaptchaVersion((version) => version + 1);
                    }}
                    className="text-white/90 underline-offset-2 hover:text-emerald-300 hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </p>
              )}
            </form>
            </>
            )}
          </div>
        </div>
    </AuthPageShell>
  );
};

export default AuthPage;