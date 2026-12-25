export type Category = { id: number; name: string };
export type Product = {
  barcode?: string|null;
  likes?: number;
  comments?: number;
  id: number;
  name: string;
  description: string;
  price: number;
  sale_price?: number | null;
  sale_starts_at?: string | null;
  sale_ends_at?: string | null;
  special_until?: string;
  festival_ids?: number[];
  discount_price: number | null;
  reserved?: number; stock: number;
  category_id: number | null;
  revision: number;
  is_available: boolean;
  images: { image_path: string }[];
  variants: {
    id: number;
    sale_price?: number | null;
    sale_starts_at?: string | null;
    sale_ends_at?: string | null;
    special_until?: string;
    original_price?: number;
    photo: number | null;
    sku: string | null;
    color_hex?: string | null;
    options: Record<string, string>;
    reserved?: number; stock: number;
    price: number;
  }[];
};
export type Store = {
  vision?:boolean; hours?:{open:string;close:string}; business_hours?:{open:string;close:string}; store_url?:string;
  verified?:boolean; delivery_note?:string; return_policy?:string; support_phone?:string;
  logo_url?: string | null;
  map_url?: string | null;
  chat_away?: boolean;
  chat_sms?: boolean;
  chat_sms_ready?: boolean;
  phone?: string;
  primaryColor?: string;
  primary_color?: string;
  name: string;
  slug: string;
  mobile: string;
  description: string;
  logo: string;
  address: string;
  announcement: string;
};

export const number = (n: number) => n.toLocaleString("fa-IR");
export const digits = (s: string) =>
  s.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16));
export const imageUrl = (s: string) =>
  /^(https?:|\/|data:image)/.test(s) ? s : "/storage/" + s;

export async function api<T>(
  path: string,
  method = "GET",
  data?: object,
  session = "seller",
): Promise<T> {
  const token = sessionStorage.getItem(session);
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token && !path.startsWith("public/"))
    headers.Authorization = "Bearer " + token;
  if (data && !(data instanceof FormData))
    headers["Content-Type"] = "application/json";
  const response = await fetch("/api/" + path, {
    method,
    headers,
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
  if (response.status === 401 && token) {
    sessionStorage.removeItem(session);
    location.reload();
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const trace = response.headers.get("X-Request-ID");
    const message =
      response.status >= 500
        ? "خطای سرور"
        : response.status === 403
          ? "این شماره دسترسی فروشندگی ندارد."
          : response.status === 404
            ? "فروشگاه در دسترس نیست."
            : json.message || "درخواست انجام نشد.";
    throw Error(trace ? message + " — کد پیگیری " + trace : message);
  }
  return json;
}

export function date(value: string) {
  return new Date(value).toLocaleString("fa-IR-u-ca-persian", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
}
