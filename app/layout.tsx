import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'Trifoglio Stock',
  description: 'Sistema de gestión, control e inventario en tiempo real para bodega y operaciones de Trifoglio EC.',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
