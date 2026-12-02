"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SessionProvider } from "next-auth/react";
import { Moon, Sun } from "lucide-react";

interface ThemeContextValue {
  lightMode: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getThemeSnapshot() {
  return document.documentElement.dataset.theme === "light";
}

function getThemeServerSnapshot() {
  return false;
}

function subscribeToTheme(onChange: () => void) {
  window.addEventListener("classroom-theme-change", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("classroom-theme-change", onChange);
    window.removeEventListener("storage", onChange);
  };
}

function setTheme(lightMode: boolean, persist = false) {
  document.documentElement.dataset.theme = lightMode ? "light" : "dark";
  document.documentElement.classList.toggle("dark", !lightMode);
  if (persist) {
    window.localStorage.setItem("classroom-theme", lightMode ? "light" : "dark");
  }
  window.dispatchEvent(new Event("classroom-theme-change"));
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme debe usarse dentro de Providers");
  }
  return context;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const lightMode = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("classroom-theme");
    setTheme(savedTheme === "light");
  }, []);

  const toggleTheme = () => {
    setTheme(!lightMode, true);
  };

  return (
    <SessionProvider>
      <ThemeContext.Provider value={{ lightMode, toggleTheme }}>
        {children}
        {pathname !== "/" && (
          <button
            type="button"
            className="app-theme-toggle fixed bottom-5 right-5 z-[100] inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold shadow-lg backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            aria-label={lightMode ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
            aria-pressed={lightMode}
            onClick={toggleTheme}
          >
            {lightMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {lightMode ? "Modo oscuro" : "Modo claro"}
          </button>
        )}
      </ThemeContext.Provider>
    </SessionProvider>
  );
}