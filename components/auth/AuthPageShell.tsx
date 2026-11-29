import type { ReactNode } from 'react';

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center relative p-5"
      style={{ fontFamily: "'Montserrat', sans-serif" }}
    >
      <div className="absolute inset-0 z-0">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url("/assets/img/pc.jpg")' }}
        />
        <div className="absolute inset-0 bg-black/30" />
      </div>
      <main className="relative z-10 w-full max-w-md">{children}</main>
    </div>
  );
}
