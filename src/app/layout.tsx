import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import type { PropsWithChildren } from "react";
import { Providers } from "@/frontend/providers/providers";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    variable: "--font-jakarta",
    display: "swap",
});
const fraunces = Fraunces({
    subsets: ["latin"],
    variable: "--font-fraunces",
    display: "swap",
});

export const metadata: Metadata = {
    title: "Hotel Luxor · SCI",
    description: "Sistema de Control Interno (PMS) del Hotel Luxor",
};

export default function RootLayout({ children }: PropsWithChildren) {
    return (
        <html
            lang="es"
            className={`light ${jakarta.variable} ${fraunces.variable}`}
            style={{ colorScheme: "light" }}
        >
            <body className="min-h-svh antialiased">
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
