// "use client";

// import { useState } from "react";
// import { useRouter } from "next/navigation";
// import {useAuth} from "@/app/components/login/UserContext"
// export default function LoginForm() {
//   const router = useRouter();
//   const {refreshUser} = useAuth()
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");
//   const [error, setError] = useState("");
//   const [success, setSuccess] = useState("");

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     setError("");
//     setSuccess("");
    
//     try {
//       const res = await fetch("/api/auth/login", {
//         method: "POST",
//         headers: { "Content-Type": "application/json" },
//         body: JSON.stringify({ email, password }),
//       });

//       const data = await res.json();

//       if (res.ok && data.success) {
//         setSuccess("Login successful!");
//         setError(""); 
//         await refreshUser()
//         router.push("/products")
//       } else {
//         setError(data.error || "Invalid email or password");
//         setSuccess("");
//       }
//     } catch (err) {
//       console.error(err);
//       setError("Server error");
//       setSuccess("");
//     }
//   };

//   return (
//     <div className="max-w-md mx-auto p-6 bg-white shadow rounded">
//       <h2 className="text-2xl font-bold mb-4">Login</h2>

//       {success && <p className="text-green-600 mb-4">{success}</p>}
//       {error && <p className="text-red-600 mb-4">{error}</p>}

//       <form onSubmit={handleSubmit} className="flex flex-col gap-4">
//         <div>
//           <label htmlFor="email" className="block font-semibold mb-1">Email</label>
//           <input
//             type="email"
//             id="email"
//             value={email}
//             onChange={(e) => setEmail(e.target.value)}
//             className="w-full p-2 border border-gray-300 rounded"
//             required
//           />
//         </div>

//         <div>
//           <label htmlFor="password" className="block font-semibold mb-1">Password</label>
//           <input
//             type="password"
//             id="password"
//             value={password}
//             onChange={(e) => setPassword(e.target.value)}
//             className="w-full p-2 border border-gray-300 rounded"
//             required
//           />
//         </div>

//         <button
//           type="submit"
//           className="bg-blue-600 text-white font-semibold p-2 rounded hover:bg-blue-700 transition"
//         >
//           Login
//         </button>
//       </form>
//     </div>
//   );
// }
