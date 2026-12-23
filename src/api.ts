export type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
  discount_price: number | null;
  stock: number;
  revision: number;
  is_available: boolean;
  images: { image_path: string }[];
  variants: {
    id: number;
    options: Record<string, string>;
    stock: number;
    price: number;
  }[];
};
export type Store = {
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
): Promise<T> {
  const token = sessionStorage.getItem("seller");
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
    sessionStorage.removeItem("seller");
    location.reload();
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Error(
      response.status === 403
        ? "این شماره دسترسی فروشندگی ندارد."
        : response.status === 404
          ? "فروشگاه در دسترس نیست."
          : json.message || "درخواست انجام نشد.",
    );
  return json;
}
