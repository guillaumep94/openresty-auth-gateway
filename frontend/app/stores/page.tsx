import { headers } from "next/headers";
import StoreList from "./StoreList";

interface OpeningHours {
  [day: string]: string;
}

interface Store {
  id: number;
  name: string;
  address: string;
  postal_code: string;
  city: string;
  phone: string | null;
  opening_hours: OpeningHours | null;
}

async function fetchStores(authHeader: string): Promise<{ stores: Store[]; fetchError: boolean }> {
  const backendUrl    = process.env.BACKEND_URL    ?? "http://backend:8000";
  const internalToken = process.env.INTERNAL_TOKEN ?? "";
  try {
    const res = await fetch(`${backendUrl}/api/stores`, {
      headers: {
        Authorization:      authHeader,
        "X-Internal-Token": internalToken,
      },
      cache: "no-store", // always fresh — auth context and store data can change between requests
    });
    if (!res.ok) return { stores: [], fetchError: true };
    const json = await res.json();
    return { stores: json.data ?? [], fetchError: false };
  } catch {
    return { stores: [], fetchError: true };
  }
}

export default async function StoresPage() {
  const headersList = headers();
  const authHeader  = headersList.get("authorization") || "";
  const rolesHeader = headersList.get("x-user-roles")  || "";
  const isManager   = rolesHeader.split(",").map((r) => r.trim()).includes("store-manager");
  const { stores, fetchError } = await fetchStores(authHeader);

  return <StoreList stores={stores} isManager={isManager} fetchError={fetchError} />;
}
