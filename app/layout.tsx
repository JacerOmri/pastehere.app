// The real document shell (<html>/<body>, fonts, providers) lives in
// app/[locale]/layout.tsx so the <html lang> attribute can reflect the active
// locale. Next.js still requires a root layout, so this is a pass-through.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
