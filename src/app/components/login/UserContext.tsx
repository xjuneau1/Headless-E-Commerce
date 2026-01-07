"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

// BigCommerce customer type
interface BCCustomer {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
}

// User type
interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  bcCustomer: BCCustomer | null; // always set (null if none)
}

// Auth context type
interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch user data from /api/auth/me
  const fetchUser = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!res.ok) {
        setUser(null);
        return;
      }

      const data: { user: Partial<User> | null } = await res.json();

      // Validate required fields
      const userData = data.user;
      if (!userData || !userData.id || !userData.email) {
        setUser(null);
        return;
      }

      // Set user with bcCustomer defaulted to null
      setUser({
        id: userData.id,
        email: userData.email,
        firstName: userData.firstName ?? "",
        lastName: userData.lastName ?? "",
        bcCustomer: userData.bcCustomer ?? null,
      });
    } catch (err) {
      console.error("Failed to fetch user:", err);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  // Logout
  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      setUser(null);
    }
  };

  // On mount, fetch user
  useEffect(() => {
    fetchUser();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        refreshUser: fetchUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Hook to use auth
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within a UserProvider");
  }
  return context;
};
