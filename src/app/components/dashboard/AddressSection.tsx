"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/components/login/UserContext";
import { Address } from "@/interfaces/Address";

export default function AddressSection() {
    const { user, refreshUser } = useAuth();
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({
        firstName: "",
        lastName: "",
        address1: "",
        city: "",
        state: "",
        zip: "",
        country: "US",
        phone: "",
        customer_id: user?.bcCustomer?.bcCustomerId || "",
    });

    // Load addresses
    const loadAddresses = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await fetch("/api/customer/address");
            const data = await res.json();

            if (res.ok) setAddresses(data.addresses ?? []);
            else setError(data.error || "Failed to load addresses");
        } catch (err) {
            console.error("Failed to fetch addresses:", err);
            setError("Failed to load addresses");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAddresses();
    }, []);

    // Submit new address
    const submitAddress = async () => {
        setError(null);
        setSubmitting(true);

        try {
            const res = await fetch("/api/customer/address", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            
            const data = await res.json();

            if (!res.ok || data.error) {
                console.error("BC Address POST Error:", data);
                setError(
                    data.error?.title || data.error?.message || JSON.stringify(data.error) || "Failed to save address"
                );
                return;
            }

            // Clear form
            setForm({
                firstName: "",
                lastName: "",
                address1: "",
                city: "",
                state: "",
                zip: "",
                country: "US",
                phone: "",
                customer_id: user?.bcCustomer?.bcCustomerId || "",
            });

            // Reload addresses & refresh user
            await loadAddresses();
            await refreshUser();
        } catch (err) {
            console.error("Error submitting address:", err);
            setError("Unexpected error saving address");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <p>Loading addresses…</p>;

    return (
        <div className="border rounded-lg p-6 space-y-6">
            <h2 className="text-xl font-bold">Shipping Addresses</h2>

            {/* Existing Addresses */}
            {addresses.length === 0 ? (
                <p className="text-gray-600">No addresses saved.</p>
            ) : (
                <div className="grid md:grid-cols-2 gap-4">
                    {addresses.map((addr) => (
                        <div key={addr.id} className="border rounded p-4">
                            <p className="font-semibold">
                                {addr.first_name} {addr.last_name}
                            </p>
                            <p>{addr.address1}</p>
                            <p>
                                {addr.city}, {addr.state_or_province} {addr.postal_code}
                            </p>
                            <p>{addr.country_code}</p>
                            {addr.phone && <p>{addr.phone}</p>}
                        </div>
                    ))}
                </div>
            )}

            {/* Add Address Form */}
            <div className="border-t pt-6 space-y-4">
                <h3 className="font-semibold">Add New Address</h3>

                <div className="grid md:grid-cols-2 gap-4">
                    {[
                        ["firstName", "First Name"],
                        ["lastName", "Last Name"],
                        ["address1", "Address"],
                        ["city", "City"],
                        ["state", "State"],
                        ["zip", "ZIP"],
                        ["phone", "Phone"],
                    ].map(([key, label]) => (
                        <input
                            key={key}
                            placeholder={label}
                            className="border rounded p-2 disabled:opacity-50"
                            value={(form as any)[key]}
                            disabled={submitting}
                            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                        />
                    ))}
                </div>

                <button
                    onClick={submitAddress}
                    disabled={submitting}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                >
                    {submitting ? "Saving…" : "Save Address"}
                </button>

                {error && <p className="text-red-600">{error}</p>}
            </div>
        </div>
    );
}
