import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { UiPreferencesBoot } from "@/app/_components/UiPreferencesBoot";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MCP 를 통한 대화하기",
  description: "AI와 대화하며 메모를 정리하는 채팅 어시스턴트",
  appleWebApp: {
    capable: true,
    title: "MCP Chat",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="h-full overflow-hidden">
        <UiPreferencesBoot />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
