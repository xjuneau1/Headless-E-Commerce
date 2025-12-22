import type { Metadata } from "next";
import "./globals.css";
import Navbar from "./components/navbar/navbar";
import Footer from "./components/banner/footer";
import TopBanner from "./components/banner/topbanner";
import { AuthProvider } from "./components/auth/AuthContext";
export const metadata: Metadata = {
  title: "Atlantic Compressor",
  description: "Industrial Air Compressors, Air Dryer, Air Tools, Air Accessories, Air Fittings, Air Hose, Air Filters, Air Pumps, Vacuum Pumps, Air Compressor Parts",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AuthProvider>
          <TopBanner />
          <Navbar />
          {children}
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}