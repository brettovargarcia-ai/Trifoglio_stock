import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#0F172A',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: {
    default: 'Trifoglio Stock',
    template: '%s | Trifoglio Stock',
  },
  description: 'Sistema de gestión, control e inventario en tiempo real para bodega y operaciones de Trifoglio EC.',
  manifest: '/manifest.json',
  applicationName: 'Trifoglio Stock',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Trifoglio',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/icon-192x192.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="dark bg-[#0F172A] text-slate-100" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

