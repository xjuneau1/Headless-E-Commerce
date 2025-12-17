import { cookies } from "next/headers";

const STOREFRONT_API_URL = `https://store-${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/graphql`;
const STOREFRONT_API_TOKEN = process.env.BIGCOMMERCE_ACCESS_TOKEN!;

export async function checkBigCommerceSession() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map(c => `${c.name}=${c.value}`)
    .join("; ");

  const res = await fetch(STOREFRONT_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${STOREFRONT_API_TOKEN}`,
      "Cookie": cookieHeader,
    },
    body: JSON.stringify({
      query: `
        query {
          customer {
            entityId
            email
            firstName
            lastName
          }
        }
      `,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    return { loggedIn: false };
  }

  const json = await res.json();
  const customer = json?.data?.customer;

  if (!customer) {
    return { loggedIn: false };
  }

  return {
    loggedIn: true,
    customer: {
      customerId: customer.entityId,
      email: customer.email,
      name: `${customer.firstName} ${customer.lastName}`,
    },
  };
}
