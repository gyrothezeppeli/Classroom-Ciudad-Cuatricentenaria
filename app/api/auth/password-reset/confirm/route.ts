import { NextResponse } from 'next/server';

import { passwordResetService } from '@/lib/services/password-reset-service';

export async function POST(request: Request) {
  try {
    const payload: unknown = await request.json();
    const token =
      typeof payload === 'object' &&
      payload !== null &&
      'token' in payload &&
      typeof payload.token === 'string'
        ? payload.token
        : null;
    const password =
      typeof payload === 'object' &&
      payload !== null &&
      'password' in payload &&
      typeof payload.password === 'string'
        ? payload.password
        : '';

    if (!/^(?=.*[a-zA-Z])(?=.*\d).{6,}$/.test(password)) {
      return NextResponse.json(
        { error: 'Usa al menos 6 caracteres, con una letra y un número.' },
        { status: 400 },
      );
    }

    if (!(await passwordResetService.resetPassword(token, password))) {
      return NextResponse.json(
        { error: 'El enlace no es válido, ya fue usado o venció. Solicita uno nuevo.' },
        { status: 400 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error cambiando contraseña:', error);
    return NextResponse.json(
      { error: 'No se pudo cambiar la contraseña. Intenta nuevamente.' },
      { status: 500 },
    );
  }
}
