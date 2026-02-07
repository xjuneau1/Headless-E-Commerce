// "use client";

// import { useState } from "react";
// import LoginForm from "../components/login/LoginForm";
// import RegisterForm from "../components/login/RegisterForm";
// import RegisterModal from "../components/login/RegisterModal";


// export default function Page() {
//   const [showRegister, setShowRegister] = useState(false);

//   return (
//     <div className="p-6">
//       <LoginForm />

//       <p className="mt-4 text-center">
//         Don't have an account?{" "}
//         <button
//           className="text-blue-600 underline"
//           onClick={() => setShowRegister(true)}
//         >
//           Register
//         </button>
//       </p>

//       <RegisterModal
//         isOpen={showRegister}
//         onClose={() => setShowRegister(false)}
//       >
//         <RegisterForm onClose={() => setShowRegister(false)} />
//       </RegisterModal>
//     </div>
//   );
// }
