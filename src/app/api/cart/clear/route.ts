
import { CartLineItem } from "@/interfaces/Cart";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { cartId } = await req.json();

    if (!cartId) {
      return NextResponse.json(
        { error: "Missing cartId" },
        { status: 400 }
      );
    }

    
    const cartRes = await fetch(`/api/cart/get?cartId=${cartId}`);
    if (!cartRes.ok) throw new Error("Failed to fetch cart");

    const cartData = await cartRes.json();
    const allItems = [
      ...(cartData.data.line_items.physical_items || []),
      ...(cartData.data.line_items.digital_items || []),
    ];

    
    const removePromises = allItems.map((item: CartLineItem) =>
      fetch(`/api/cart/update`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId,
          lineItemId: item.id,
          quantity: 0, 
        }),
      })
    );

    await Promise.all(removePromises);

    return NextResponse.json({ message: "Cart cleared" });
  } catch (err: unknown) {
    console.error("Unexpected ADD ITEM ERROR:", err);

    const message =
      err instanceof Error
        ? err.message
        : typeof err === "string"
          ? err
          : "Unknown error";

    return NextResponse.json(
      { error: message},
      { status: 500 }
    );
  }
}
