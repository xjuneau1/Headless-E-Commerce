// app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";
import Navbar from "./components/navbar/navbar";
import Footer from "./components/banner/footer";
import TopBanner from "./components/banner/topbanner";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
// import { UserProvider } from "./components/login/UserContext";

export const metadata: Metadata = {
  title: "Atlantic Compressor",
  description:
    "Industrial Air Compressors, Air Dryer, Air Tools, Air Accessories, Air Fittings, Air Hose, Air Filters, Air Pumps, Vacuum Pumps, Air Compressor Parts",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let user: { email: string } | null = null;

  // try {
  //   // cookies() is a synchronous function in the App Router
  //   const cookieStore = await cookies();
  //   const token = cookieStore.get("auth_token")?.value;

  //   if (token) {
  //     // verify JWT
  //     user = jwt.verify(token, process.env.JWT_SECRET!) as { email: string };
  //   }
  // } catch (err) {
  //   console.error("JWT verification failed:", err);
  //   user = null;
  // }

  return (
    <html lang="en">
      <body className="antialiased">
        {/* <UserProvider> */}
          <div className="sticky top-0 z-50">
            <TopBanner />
            <Navbar />
          </div>
          {children}
          <Footer />
        {/* </UserProvider> */}
      </body>
    </html>
  );
}
