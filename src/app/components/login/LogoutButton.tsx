// "use client";
// import { useAuth } from "../login/UserContext"
// import { useRouter } from "next/navigation";
// export default function LogoutButton() {
//   const { refreshUser } = useAuth();
//   const router = useRouter();
//   const handleLogout = async () => {
//     try {
//       await fetch("/api/auth/logout", { method: "POST" });
//       refreshUser();
//       router.push("/");
//     } catch (err) {
//       console.error("Logout failed:", err);
//     }
//   };

//   return (
//     <button
//       onClick={handleLogout}
//       className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition"
//     >
//       Logout
//     </button>
//   );
// }
