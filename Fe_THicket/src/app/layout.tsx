import type { Metadata } from 'next';
import { AppProviders } from '@/components/app-providers';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import '@fontsource/be-vietnam-pro/900.css';
import './globals.css';
import './booking.css';
import './cart.css';

export const metadata: Metadata = {
  title: 'THicket | Vé bóng đá Thanh Hóa',
  description: 'Lịch thi đấu, vé vào sân và tin tức bóng đá Thanh Hóa.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body><AppProviders>{children}</AppProviders></body></html>;
}
