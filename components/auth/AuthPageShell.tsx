import type { ReactNode } from 'react';

export function AuthPageShell({
  children,
  lightMode = false,
  themeToggle,
}: {
  children: ReactNode;
  lightMode?: boolean;
  themeToggle?: ReactNode;
}) {
  return (
    <div
      className={`auth-page-shell min-h-screen flex flex-col items-center justify-center relative p-5${lightMode ? ' auth-page-shell-light' : ''}`}
      style={{ fontFamily: "'Montserrat', sans-serif" }}
    >
      <div className="absolute inset-0 z-0">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url("/assets/img/pc.jpg")' }}
        />
        <div className={`auth-page-overlay absolute inset-0 ${lightMode ? 'bg-white/80' : 'bg-black/30'}`} />
      </div>
      {themeToggle && <div className="absolute right-5 top-5 z-20">{themeToggle}</div>}
      <main className="relative z-10 w-full max-w-md">{children}</main>
    </div>
  );
}
