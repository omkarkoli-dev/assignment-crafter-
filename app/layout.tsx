import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import './globals.css';
import { ErrorBoundary, ToastProvider } from '@/components/ui';
import { PwaProvider } from '@/components/pwa/PwaProvider';

export const metadata: Metadata = {
  title: 'AssignCraft — Print-Ready A4 Assignment & Worksheet Formatter',
  description:
    'Turn pasted or uploaded raw assignments into formatted A4 DOCX and PDF worksheets. Runs 100% offline on your device with zero tracking.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.svg',
    apple: '/icons/icon-192.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#2F4DB0',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ErrorBoundary>
          <ToastProvider>
            <PwaProvider>{children}</PwaProvider>
          </ToastProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
