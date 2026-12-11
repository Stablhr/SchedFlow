import type {Metadata} from 'next';
import {Geist, Geist_Mono, JetBrains_Mono} from 'next/font/google';
import './globals.css';
import {cn} from '@/lib/utils';
import ReactQueryProvider from '@/lib/provider/ReactQueryProvider';

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono'
});

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin']
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin']
});

const description = 'Assign work, track progress and review submissions in one calm place.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {default: 'SchedFlow', template: '%s · SchedFlow'},
  description,
  icons: {
    icon: [
      {url: '/assets/logo.png', type: 'image/png', sizes: '32x32'},
      {url: '/assets/logo.png', type: 'image/png', sizes: '192x192'}
    ],
    apple: '/assets/logo.png'
  },
  openGraph: {
    title: 'SchedFlow',
    description,
    type: 'website',
    images: [{url: '/assets/logo.png', width: 1200, height: 630, alt: 'SchedFlow'}]
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn(
        'h-full',
        'antialiased',
        geistSans.variable,
        geistMono.variable,
        jetbrainsMono.variable
      )}
    >
      <body className="min-h-full flex flex-col">
        <ReactQueryProvider>{children}</ReactQueryProvider>
      </body>
    </html>
  );
}
