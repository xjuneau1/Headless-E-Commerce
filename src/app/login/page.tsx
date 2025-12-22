"use client";

import { useState } from "react";
import LoginForm from "../components/login/LoginForm";
import RegisterForm from "../components/login/RegisterForm";
import RegisterModal from "../components/login/RegisterModal";
import { useAuth } from "../components/auth/AuthContext";

export default function Page() {
  const { user } = useAuth();
  const [showRegister, setShowRegister] = useState(false);

  if (user) {
    return <p>Welcome, {user.first_name} {user.last_name}!</p>;
  }

  return (
    <div className="p-6">
      <LoginForm />

      <p className="mt-4 text-center">
        Don't have an account?{" "}
        <button
          className="text-blue-600 underline"
          onClick={() => setShowRegister(true)}
        >
          Register
        </button>
      </p>

      <RegisterModal
        isOpen={showRegister}
        onClose={() => setShowRegister(false)}
      >
        <RegisterForm onClose={() => setShowRegister(false)} />
      </RegisterModal>
    </div>
  );
}
