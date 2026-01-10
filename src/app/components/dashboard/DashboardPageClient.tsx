"use client"
import { useEffect, useState } from "react"
import { useAuth } from "../login/UserContext"
import AddressSection from "./AddressSection"
export default function DashboardPageClient() {
    const { user } = useAuth()
    const [orders, setOrders] = useState<any[]>([])
    useEffect(() => {
        if (!user?.bcCustomer) return;

        fetch("/api/orders")
            .then((res) => res.json())
            .then((data) => setOrders(data.orders))
            .catch(console.error);
    }, [user]);
    const handleClick = async () => {
        const res1 = await fetch("/api/customer/getallcustomers")
        const data1 = await res1.json();
        console.log("All customers:", data1);
    }
    return (
        <>
            <div>
                Welcome {user?.firstName}
                <h2>Your Orders</h2>
                <div>
                    {orders &&
                        <ul>
                            {orders.map((order) => (
                                <li key={order.id}>
                                    Order #{order.id} — {order.status} — ${order.total_inc_tax}
                                </li>
                            ))}
                        </ul>
                    }
                </div>
                <div>{orders.length === 0 ? <div>You have no orders.</div> : <></>}</div>
            </div>
            <div>
                <button onClick={()=> handleClick()}>Click</button>
                <AddressSection />
            </div>
        </>
    )
}