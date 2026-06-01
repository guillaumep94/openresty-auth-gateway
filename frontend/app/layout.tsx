import type { Metadata } from "next";
import { headers } from "next/headers";
import ToastProvider from "./components/ToastProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Store Locator",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const headersList = headers();
  const userName  = headersList.get("x-user-name")  || null;
  const userEmail = headersList.get("x-user-email") || null;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html:
          `if(window.matchMedia('(prefers-color-scheme: dark)').matches){document.documentElement.classList.add('dark')}`
        }} />
      </head>
      <body className="bg-gray-50 dark:bg-gray-900 min-h-screen">
        <nav className="bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <span className="font-semibold text-gray-900 dark:text-white">Store Locator</span>
            {userName ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{userName}</p>
                  {userEmail && <p className="text-xs text-gray-500 dark:text-gray-400">{userEmail}</p>}
                </div>
                <a
                  href="/auth/logout"
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                  Sign out
                </a>
              </div>
            ) : (
              <a
                href="/auth/login"
                className="text-sm font-medium text-gray-900 dark:text-white hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                Login
              </a>
            )}
          </div>
        </nav>
        <ToastProvider>
          <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
