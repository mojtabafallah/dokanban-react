import { useEffect, useState, type FormEvent } from "react";
import { api, digits, number, type Store, type Product } from "./api";
import { Photo } from "./Photo";

function Login() {
  const [mobile, setMobile] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = digits(String(new FormData(e.currentTarget).get("code")));
    setBusy(true);
    setError("");
    try {
      if (sent) {
        const result = await api<{ token: string; has_store: boolean }>(
          "auth/verify-otp",
          "POST",
          { mobile, code },
        );
        if (!result.has_store)
          throw Error("فروشگاهی برای این شماره ثبت نشده است.");
        sessionStorage.setItem("seller", result.token);
        location.reload();
      } else {
        await api("auth/send-otp", "POST", { mobile });
        setSent(true);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="login" onSubmit={submit}>
      <h1>مدیریت فروشگاه</h1>
      <p>
        {sent
          ? "کد پیامک‌شده به " + mobile + " را وارد کنید."
          : "با شماره موبایل مالک فروشگاه وارد شوید."}
      </p>
      {sent ? (
        <label>
          کد ۶ رقمی
          <input
            key="code"
            name="code"
            dir="ltr"
            autoComplete="one-time-code"
            inputMode="numeric"
            autoFocus
            required
            maxLength={6}
          />
        </label>
      ) : (
        <label>
          شماره موبایل
          <input
            type="tel"
            dir="ltr"
            placeholder="09……"
            autoComplete="tel"
            value={mobile}
            required
            maxLength={11}
            onChange={(e) => setMobile(digits(e.target.value))}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>
        {busy ? "لطفاً صبر کنید…" : sent ? "ورود به فروشگاه" : "دریافت کد ورود"}
      </button>
      {sent && (
        <button
          type="button"
          className="light"
          onClick={() => {
            setSent(false);
            setError("");
          }}
        >
          تغییر شماره یا ارسال مجدد
        </button>
      )}
    </form>
  );
}

function Products() {
  const [store, setStore] = useState<Store>();
  const [items, setItems] = useState<Product[]>([]);
  const [editing, edit] = useState<Product | null>();
  const [error, setError] = useState("");
  const [query, search] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api<{ store: Store }>("store")
      .then(async (result) => {
        if (active) setStore(result.store);
        const items = await api<Product[]>("products");
        if (active) setItems(items);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function change(path: string, method: string, data?: object) {
    setError("");
    setBusy(true);
    try {
      await api(path, method, data);
      edit(undefined);
      search("");
      setItems(await api<Product[]>("products"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const value = (key: string) =>
      digits(String(fields.get(key))).replace(/[,٬]/g, "");
    const body = new FormData();
    if (editing) body.append("_method", "PUT");
    for (const file of fields.getAll("photos"))
      if (file instanceof File && file.size) body.append("uploads[]", file);
    body.append(
      "payload",
      JSON.stringify({
        name: fields.get("name"),
        description: fields.get("description"),
        revision: editing?.revision,
        is_available: fields.has("visible"),
        price: editing?.variants.length ? null : value("price"),
        stock: editing?.variants.length ? null : value("stock"),
        discount_price: editing?.variants.length ? null : value("old") || null,
        variants: editing?.variants.map((v) => ({
          ...v,
          stock: value("stock" + v.id),
          price: value("price" + v.id),
        })),
      }),
    );
    void change(editing ? "products/" + editing.id : "products", "POST", body);
  }
  function amounts(id: number | string = "", price?: number, stock = 1) {
    return (
      <div className="pair">
        <label>
          قیمت (تومان)
          <input
            inputMode="numeric"
            name={"price" + id}
            required
            defaultValue={price}
          />
        </label>
        <label>
          تعداد
          <input
            inputMode="numeric"
            name={"stock" + id}
            required
            defaultValue={stock}
          />
        </label>
      </div>
    );
  }
  return (
    <>
      <div className="row">
        <h1>{store?.name || "مدیریت فروشگاه"}</h1>
        {store && (
          <a href={"/shop/" + store.slug} target="_blank" rel="noopener">
            دیدن ویترین ↗
          </a>
        )}
        <button
          className="light"
          onClick={async () => {
            try {
              await api("auth/logout", "POST");
            } finally {
              sessionStorage.removeItem("seller");
              location.reload();
            }
          }}
        >
          خروج
        </button>
      </div>
      {store && (
        <>
          <div className="row">
            <h2>محصولات من</h2>
            <button
              onClick={() => {
                edit(null);
                setError("");
              }}
            >
              ＋ افزودن محصول
            </button>
          </div>
          <input
            type="search"
            value={query}
            placeholder="جستجوی محصول"
            onChange={(e) => search(e.target.value)}
          />
          {!items.length && !error && (
            <p>اولین محصول را با نام، قیمت و تعداد ثبت کنید.</p>
          )}
          {items
            .filter((p) => p.name.includes(query.trim()))
            .map((p) => (
              <article key={p.id} className="row">
                <Photo item={p} />
                <div>
                  <strong>{p.name}</strong>
                  <div>
                    {number(p.price)} تومان · {number(p.stock)} عدد
                  </div>
                  {!p.is_available && <small>پنهان از ویترین</small>}
                </div>
                <button
                  className="light"
                  onClick={() => {
                    edit(p);
                    setError("");
                  }}
                >
                  ویرایش
                </button>
              </article>
            ))}
        </>
      )}
      {editing === undefined ? (
        error && <p role="alert">{error}</p>
      ) : (
        <dialog
          ref={(el) => {
            el?.showModal();
          }}
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
          onClose={() => edit(undefined)}
        >
          <form onSubmit={save}>
            <div className="row">
              <h2>{editing ? "ویرایش محصول" : "محصول جدید"}</h2>
              <button
                type="button"
                className="light"
                disabled={busy}
                onClick={() => {
                  edit(undefined);
                  setError("");
                }}
              >
                بستن ×
              </button>
            </div>
            <label>
              نام محصول
              <input
                name="name"
                defaultValue={editing?.name}
                required
                maxLength={150}
              />
            </label>
            {editing?.variants.length ? (
              editing.variants.map((v) => (
                <div key={v.id}>
                  {Object.values(v.options).join(" / ")}
                  {amounts(v.id, v.price, v.stock)}
                </div>
              ))
            ) : (
              <>
                {amounts("", editing?.price, editing?.stock)}
                <label>
                  قیمت قبل از تخفیف (اختیاری)
                  <input
                    name="old"
                    inputMode="numeric"
                    defaultValue={editing?.discount_price ?? ""}
                  />
                </label>
              </>
            )}
            <label>
              افزودن عکس (هر عکس تا ۲ مگابایت)
              <input
                type="file"
                name="photos"
                accept="image/jpeg,image/png,image/webp"
                multiple
              />
            </label>
            <label>
              توضیحات
              <textarea
                name="description"
                defaultValue={editing?.description ?? ""}
              />
            </label>
            <label>
              <input
                type="checkbox"
                name="visible"
                defaultChecked={editing?.is_available ?? true}
              />{" "}
              نمایش در ویترین
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
              {busy ? "در حال ذخیره…" : "ذخیره محصول"}
            </button>
            {editing && (
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => {
                  if (confirm("محصول «" + editing.name + "» حذف شود؟"))
                    void change("products/" + editing.id, "DELETE");
                }}
              >
                حذف محصول
              </button>
            )}
          </form>
        </dialog>
      )}
    </>
  );
}

export default function Seller() {
  return sessionStorage.getItem("seller") ? <Products /> : <Login />;
}
