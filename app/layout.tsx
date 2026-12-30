import type { Metadata } from 'next';
import {
  Be_Vietnam_Pro,
  Cormorant_Garamond,
  Inter,
  Noto_Serif,
  Playfair_Display,
} from 'next/font/google';
import './globals.css';
import { AppProvider } from '../src/components/AppContext';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const notoSerif = Noto_Serif({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '600', '700'],
  variable: '--font-noto-serif',
  display: 'swap',
});

const playfair = Playfair_Display({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '600', '700'],
  variable: '--font-playfair',
  display: 'swap',
});

const cormorant = Cormorant_Garamond({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Minh Kính — Huyền Học Đông Tây · Neuro-Symbolic Platform',
  description:
    'Self-hosted Neuro-Symbolic Eastern & Western metaphysics sanctuary uniting Zi Wei Dou Shu (UTC+7), BaZi Four Pillars, Western Natal Chart, 12 Zodiac Signs, and 78-card 3D Tarot.',
  openGraph: {
    title: 'Minh Kính — Eastern & Western Metaphysics',
    description:
      'Self-hosted Neuro-Symbolic platform for Zi Wei Dou Shu, BaZi Four Pillars, Western Natal Chart, Zodiac Signs, and 78-card 3D Tarot.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Minh Kính — Eastern & Western Metaphysics',
    description:
      'Five classical Eastern & Western metaphysics systems powered by deterministic engines and Hybrid RAG.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      data-theme="eastern-paper"
      className={`${beVietnamPro.variable} ${inter.variable} ${notoSerif.variable} ${playfair.variable} ${cormorant.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning className="min-h-screen antialiased">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
