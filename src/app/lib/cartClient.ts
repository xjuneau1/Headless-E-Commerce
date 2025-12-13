export async function addToCart({
  productId,
  quantity = 1,
  variantId,
}: {
  productId: number;
  quantity?: number;
  variantId?: number;
}) {
  if (!productId) throw new Error("productId is required");

  try {
    const existingCartId = localStorage.getItem("cartId");
    let cartData: any = null;

    // 1️⃣ Load existing cart
    if (existingCartId) {
      const getRes = await fetch(`/api/cart/get?cartId=${existingCartId}`);
      if (getRes.ok) {
        cartData = await getRes.json();
      }
    }

    // 2️⃣ Create a new cart if none exists
    if (!cartData?.data?.id) {
      const newCartRes = await fetch(`/api/cart/create`, { method: "POST" });
      if (!newCartRes.ok) throw new Error("Failed to create new cart");
      cartData = await newCartRes.json();
      localStorage.setItem("cartId", cartData.data.id);
    }

    const cartId = cartData.data.id;

    // 3️⃣ Flatten all line items
    const physical = cartData.data.line_items?.physical_items || [];
    const digital = cartData.data.line_items?.digital_items || [];
    const allItems = [...physical, ...digital];

    // 4️⃣ Check if the product+variant already exists
    const existingItem = allItems.find((item: any) => {
      const sameProduct = item.product_id === productId;
      const sameVariant = variantId ? item.variant_id === variantId : !item.variant_id;
      return sameProduct && sameVariant;
    });

    // 5️⃣ Update quantity if it exists
    if (existingItem) {
      const updatedQuantity = Number(existingItem.quantity) + Number(quantity);

      // Required fields check
      if (!cartId || !existingItem.id || !existingItem.product_id) {
        throw new Error("Missing required fields to update cart item");
      }

      const updateRes = await fetch(`/api/cart/update`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId,
          lineItemId: existingItem.id,
          quantity: updatedQuantity,
          product_id: existingItem.product_id,
          variant_id: existingItem.variant_id || undefined,
        }),
      });

      if (!updateRes.ok) {
        const errorText = await updateRes.text();
        console.error("Update line item failed:", errorText);
        throw new Error("Failed to update line item");
      }

      return await updateRes.json();
    }

    // 6️⃣ Add as a new item if not existing
    const addRes = await fetch(`/api/cart/add-item`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cartId,
        productId,
        quantity: Number(quantity),
        variantId,
      }),
    });

    if (!addRes.ok) {
      const errorText = await addRes.text();
      console.error("Add new item failed:", errorText);
      throw new Error("Failed to add item to cart");
    }

    return await addRes.json();
  } catch (err) {
    console.error("addToCart error:", err);
    throw err;
  }
}




export async function clearCart() {
  try {
    const cartId = localStorage.getItem("cartId");
    if (!cartId) return { message: "No cart to clear" };

    // Fetch current cart
    const cartRes = await fetch(`/api/cart/get?cartId=${cartId}`);
    if (!cartRes.ok) throw new Error("Failed to fetch cart");

    const cartData = await cartRes.json();

    const allItems = [
      ...(cartData.data.line_items.physical_items || []),
      ...(cartData.data.line_items.digital_items || []),
    ];

    if (allItems.length === 0) return { message: "Cart is already empty" };

    // Remove all items
    const removePromises = allItems.map((item: any) =>
      fetch(`/api/cart/update`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId,
          lineItemId: item.id,
          line_item: { quantity: 0 }, // will remove the item
        }),
      })
    );

    await Promise.all(removePromises);

    // Optional: reset cartId so next add creates new cart
    localStorage.removeItem("cartId");

    return { message: "Cart cleared" };
  } catch (err: any) {
    console.error("clearCart error:", err);
    throw err;
  }
}

