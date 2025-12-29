"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import jwt from "jsonwebtoken";

interface User {
  customer_id: number;
  email: string;
  first_name?: string;
  last_name?: string;
}

interface UserContextType {
  user: User | null;
  setUser: (user: User | null) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const cookieString = document.cookie
      .split("; ")
      .find((row) => row.startsWith("auth_token="));
    if (!cookieString) return;

    const token = cookieString.split("=")[1];
    if (!token) return;

    try {
      const decoded = jwt.decode(token) as User;
      if (decoded) setUser(decoded);
    } catch (err) {
      console.error("Failed to decode auth_token:", err);
    }
  }, []);

  return (
    <UserContext.Provider value={{ user, setUser }}>
      {children}
    </UserContext.Provider>
  );
};

// Custom hook for consuming user context
export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) throw new Error("useUser must be used within UserProvider");
  return context;
};
