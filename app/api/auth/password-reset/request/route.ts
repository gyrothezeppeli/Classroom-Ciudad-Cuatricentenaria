import { NextResponse } from 'next/server';

import { GmailConfigurationError, GmailDeliveryError } from '@/lib/email/gmail';
import { passwordResetService } from '@/lib/services/password-reset-service';
import {
  TurnstileConfigurationError,
  verifyTurnstileToken,
} from '@/lib/turnstile';

export async function POST(request: Request) {
  try {
    const payload: unknown = await request.json();
    const email =
      typeof payload === 'object' &&
      payload !== null &&
      'email' in payload &&
      typeof payload.email === 'string'
        ? payload.email.trim()
        : '';
    const turnstileToken =
      typeof payload === 'object' &&
      payload !== null &&
      'turnstileToken' in payload &&
      typeof payload.turnstileToken === 'string'
        ? payload.turnstileToken
        : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Ingresa un correo válido.' }, { status: 400 });
    }

    if (!turnstileToken) {
      return NextResponse.json(
        { error: 'Completa la verificación de seguridad.' },
        { status: 400 },
      );
    }
    if (!(await verifyTurnstileToken(turnstileToken, 'password-reset'))) {
      return NextResponse.json(
        { error: 'La verificación de seguridad expiró o no es válida.' },
        { status: 400 },
      );
    }

    await passwordResetService.requestReset(email);
    return NextResponse.json({
      success: true,
      message: 'Si el correo está registrado, recibirás un enlace para cambiar tu contraseña.',
    });
  } catch (error) {
    console.error('Error solicitando cambio de contraseña:', error);
    if (error instanceof TurnstileConfigurationError) {
      return NextResponse.json(
        { error: 'La verificación de seguridad no está configurada.' },
        { status: 503 },
      );
    }
    if (error instanceof GmailConfigurationError) {
      return NextResponse.json(
        {
          error:
            'El correo no está configurado en este entorno. Configura GMAIL_USER y GMAIL_APP_PASSWORD en .env.local.',
        },
        { status: 503 },
      );
    }
    if (error instanceof GmailDeliveryError) {
      return NextResponse.json(
        { error: 'Gmail rechazó el envío. Revisa la contraseña de aplicación y los permisos de la cuenta.' },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: 'No se pudo procesar la solicitud. Intenta nuevamente.' },
      { status: 500 },
    );
  }
}
