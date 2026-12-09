import './style.css';

export const metadata = {
  title: 'River Lab',
  description: 'A no-limit Texas Hold’em practice room with live coaching.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
