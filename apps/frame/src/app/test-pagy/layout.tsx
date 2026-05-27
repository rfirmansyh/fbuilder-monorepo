import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
// import '@workspace/ui/globals.css';
// import './app.scss';
import './app-pagy.scss';

const fontSans = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
});

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Fbuilder - Test pagy',
  description: 'Frame content of the builder',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="site">{children}</body>
    </html>
  );
}
