// "use client";

// import {
//   createContext,
//   useContext,
//   useEffect,
//   useState,
//   ReactNode,
// } from "react";


// interface BCCustomer {
//   email: string;
//   first_name: string;
//   last_name: string;
//   bcCustomerId: number;
// }


// interface User {
//   id: string;
//   email: string;
//   firstName?: string;
//   lastName?: string;
//   bcCustomer: BCCustomer | null;
// }


// interface AuthContextType {
//   user: User | null;
//   isLoading: boolean;
//   refreshUser: () => Promise<void>;
//   logout: () => Promise<void>;
// }

// const AuthContext = createContext<AuthContextType | undefined>(undefined);

// export function UserProvider({ children }: { children: ReactNode }) {
//   const [user, setUser] = useState<User | null>(null);
//   const [isLoading, setIsLoading] = useState(true);

//   const fetchUser = async () => {
//     setIsLoading(true);
//     try {
//       const res = await fetch("/api/auth/me", {
//         method: "GET",
//         credentials: "include",
//         cache: "no-store",
//       });

//       if (!res.ok) {
//         setUser(null);
//         return;
//       }

//       const data: { user: Partial<User> | null } = await res.json();
//       console.log("Fetched user data:", data);
      
//       const userData = data.user;
//       if (!userData || !userData.id || !userData.email) {
//         setUser(null);
//         return;
//       }

      
//       setUser({
//         id: userData.id,
//         email: userData.email,
//         firstName: userData.firstName ?? "",
//         lastName: userData.lastName ?? "",
//         bcCustomer: userData.bcCustomer ?? null,
//       });
//     } catch (err) {
//       console.error("Failed to fetch user:", err);
//       setUser(null);
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   // Logout
//   const logout = async () => {
//     try {
//       await fetch("/api/auth/logout", {
//         method: "POST",
//         credentials: "include",
//       });
//     } catch (err) {
//       console.error("Logout failed:", err);
//     } finally {
//       setUser(null);
//     }
//   };

//   // On mount, fetch user
//   useEffect(() => {
//     fetchUser();
//   }, []);

//   return (
//     <AuthContext.Provider
//       value={{
//         user,
//         isLoading,
//         refreshUser: fetchUser,
//         logout,
//       }}
//     >
//       {children}
//     </AuthContext.Provider>
//   );
// }


// export const useAuth = () => {
//   const context = useContext(AuthContext);
//   if (!context) {
//     throw new Error("useAuth must be used within a UserProvider");
//   }
//   return context;
// };
