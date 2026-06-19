import { Plus_Jakarta_Sans } from 'next/font/google';
import { AuthProvider } from '@/lib/AuthContext';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({ 
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jakarta', 
});

export const metadata = {
  title: 'UCampus | Food Ordering',
  description: 'Campus food ordering system for Chitkara University',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${jakarta.variable}`} suppressHydrationWarning>
      <body className="font-sans min-h-screen flex flex-col" suppressHydrationWarning>
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}