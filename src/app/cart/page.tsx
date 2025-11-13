"use client"
import { useCart } from "../components/cart/CartContext";
export default function CartPage() {
    const { cart } = useCart();
    const handleLogCart = () => {
        console.log(cart);
    }
    return (
        <div className="p-4">
            <h1 className="text-2xl font-bold mb-4">Shopping Cart</h1>
            {cart.length > 0 ? (
                <ul>
                    {cart.map((item) => (
                        <li key={item.id} className="mb-4">
                            <h2 className="text-xl font-semibold">{item.name}</h2>
                            <p>Price: ${item.price}</p>
                            <p>Quantity: {item.quantity}</p>
                        </li>
                    ))}
                </ul>
            ) : (
                <p>Your cart is currently empty.</p>
            )}
            <div onClick={handleLogCart}>log</div>
        </div>
    );
}