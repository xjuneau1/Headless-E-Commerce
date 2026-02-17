// "use client";

// import { useEffect, useState } from "react";
// import { useAuth } from "@/app/components/login/UserContext";
// import { Address } from "@/interfaces/Address";
// import { US_STATES } from "@/app/lib/utils/States";
// export default function AddressSection() {
//     const { user, refreshUser } = useAuth();
//     const [addresses, setAddresses] = useState<Address[]>([]);
//     const [loading, setLoading] = useState(true);
//     const [success, setSuccess] = useState(false);
//     const [error, setError] = useState<string | null>(null);
//     const [submitting, setSubmitting] = useState(false);
//     const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
//     const [showDeleteModal, setShowDeleteModal] = useState(false);
//     const [form, setForm] = useState({
//         firstName: "",
//         lastName: "",
//         address1: "",
//         city: "",
//         state: "",
//         zip: "",
//         country: "US",
//         phone: "",
//     });
//     function normalizeState(input: string): string | null {
//         if (!input) return null;

//         const trimmed = input.trim();

//         // If user typed abbreviation
//         const upper = trimmed.toUpperCase();
//         if (US_STATES[upper]) {
//             return US_STATES[upper];
//         }

//         // If user typed full name (case-insensitive)
//         const match = Object.values(US_STATES).find(
//             (state) => state.toLowerCase() === trimmed.toLowerCase()
//         );

//         return match ?? null;
//     }
//     // Load addresses
//     const loadAddresses = async () => {
//         try {
//             setLoading(true);
//             setError(null);
//             const res = await fetch("/api/customer/address");
//             const data = await res.json();
//             console.log("Fetched addresses:", data);
//             if (res.ok) setAddresses(data.addresses ?? []);
//             else setError(data.error || "Failed to load addresses");
//         } catch (err) {
//             console.error("Failed to fetch addresses:", err);
//             setError("Failed to load addresses");
//         } finally {
//             setLoading(false);
//         }
//     };

//     useEffect(() => {
//         loadAddresses();
//     }, []);

//     // Submit new address
//     const submitAddress = async () => {
//         setError(null);

//         // Normalize & validate state before submitting
//         const normalizedState = normalizeState(form.state);

//         if (!normalizedState) {
//             setError("Please enter a valid US state (e.g. FL or Florida)");
//             return;
//         }

//         setSubmitting(true);

//         try {
//             const res = await fetch("/api/customer/address", {
//                 method: "POST",
//                 headers: { "Content-Type": "application/json" },
//                 body: JSON.stringify({
//                     ...form,
//                     state: normalizedState,
//                 }),
//             });

//             const data = await res.json();
//             setSuccess(true);
//             if (!res.ok || data.error) {
//                 console.error("BC Address POST Error:", data);
//                 setError(
//                     data.error?.title ||
//                     data.error?.message ||
//                     JSON.stringify(data.error) ||
//                     "Failed to save address"
//                 );
//                 return;
//             }

//             // Clear form
//             setForm({
//                 firstName: "",
//                 lastName: "",
//                 address1: "",
//                 city: "",
//                 state: "",
//                 zip: "",
//                 country: "US",
//                 phone: "",
//             });

//             // Reload addresses & refresh user
//             await loadAddresses();
//             await refreshUser();
//         } catch (err) {
//             console.error("Error submitting address:", err);
//             setError("Unexpected error saving address");
//         } finally {
//             setSubmitting(false);
//             setSuccess(false);
//         }
//     };
//     const deleteAddress = async (addressId: number) => {
//         try {
//             setError(null);

//             const res = await fetch(`/api/customer/address`, {
//                 method: "DELETE",
//                 headers: { "Content-Type": "application/json" },
//                 body: JSON.stringify({ addressId }),
//             });

//             const data = await res.json();

//             if (!res.ok) {
//                 setError(data.error || "Failed to delete address");
//                 return;
//             }

//             setAddresses(prev => prev.filter(addr => addr.id !== addressId));
//             await refreshUser();
//         } catch (err) {
//             console.error("Failed to delete address:", err);
//             setError("Failed to delete address");
//         }
//     };

//     if (loading) return <p>Loading addresses…</p>;

//     return (
//         <div className="border rounded-lg p-6 space-y-6">
//             <h2 className="text-xl font-bold">Shipping Addresses</h2>

//             {/* Existing Addresses */}
//             {addresses.length === 0 ? (
//                 <p className="text-gray-600">No addresses saved.</p>
//             ) : (
//                 <div className="grid md:grid-cols-2 gap-4">
//                     {addresses.map((addr) => (
//                         <div
//                             key={addr.id}
//                             onClick={() => setSelectedAddress(addr)}
//                             className={`border rounded p-4 cursor-pointer transition
//                                     ${selectedAddress?.id === addr.id
//                                     ? "border-red-500 bg-red-50"
//                                     : "hover:border-gray-400"}
//                                     `}
//                         >
//                             <p className="font-semibold">
//                                 {addr.first_name} {addr.last_name}
//                             </p>
//                             <p>{addr.address1}</p>
//                             <p>
//                                 {addr.city}, {addr.state_or_province} {addr.postal_code}
//                             </p>
//                             <p>{addr.country_code}</p>
//                             {addr.phone && <p>{addr.phone}</p>}
//                         </div>
//                     ))}
//                 </div>
//             )}
//             {selectedAddress && (
//                 <button
//                     onClick={() => setShowDeleteModal(true)}
//                     className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
//                 >
//                     Delete Selected Address
//                 </button>
//             )}

//             {/* Add Address Form */}
//             <div className="border-t pt-6 space-y-4">
//                 {success && <p className="text-green-600">Address added successfully!</p>}
//                 <h3 className="font-semibold">Add New Address</h3>

//                 <div className="grid md:grid-cols-2 gap-4">
//                     {[
//                         ["firstName", "First Name"],
//                         ["lastName", "Last Name"],
//                         ["address1", "Address"],
//                         ["city", "City"],
//                         ["state", "State"],
//                         ["zip", "ZIP"],
//                         ["phone", "Phone"],
//                     ].map(([key, label]) => (
//                         <input
//                             key={key}
//                             placeholder={label}
//                             className="border rounded p-2 disabled:opacity-50"
//                             value={(form as any)[key]}
//                             disabled={submitting}
//                             onChange={(e) => setForm({ ...form, [key]: e.target.value })}
//                         />
//                     ))}
//                 </div>

//                 <button
//                     onClick={submitAddress}
//                     disabled={submitting}
//                     className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
//                 >
//                     {submitting ? "Saving…" : "Save Address"}
//                 </button>

//                 {error && <p className="text-red-600">{error}</p>}
//             </div>
//             {showDeleteModal && selectedAddress && (
//                 <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
//                     <div className="bg-white rounded-lg p-6 max-w-sm w-full space-y-4">
//                         <h3 className="text-lg font-bold text-gray-900">
//                             Delete Address?
//                         </h3>

//                         <p className="text-gray-600">
//                             Are you sure you want to delete this address?
//                         </p>

//                         <div className="text-sm text-gray-700 border rounded p-3">
//                             <p className="font-semibold">
//                                 {selectedAddress.first_name} {selectedAddress.last_name}
//                             </p>
//                             <p>{selectedAddress.address1}</p>
//                             <p>
//                                 {selectedAddress.city}, {selectedAddress.state_or_province}{" "}
//                                 {selectedAddress.postal_code}
//                             </p>
//                         </div>

//                         <div className="flex justify-end gap-3 pt-4">
//                             <button
//                                 onClick={() => setShowDeleteModal(false)}
//                                 className="px-4 py-2 border rounded hover:bg-gray-100"
//                             >
//                                 Cancel
//                             </button>

//                             <button
//                                 onClick={async () => {
//                                     await deleteAddress(selectedAddress.id);
//                                     setShowDeleteModal(false);
//                                     setSelectedAddress(null);
//                                 }}
//                                 className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
//                             >
//                                 Delete
//                             </button>
//                         </div>
//                     </div>
//                 </div>
//             )}

//         </div>
//     );
// }
