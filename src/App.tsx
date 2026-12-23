import { BuyerOrders } from "./BuyerOrders";
import { ProductChat } from "./ProductChat";
import { useChatCount } from "./useChatCount";
import { MessageCircle } from "lucide-react";
import { useCart } from "./cart";
import { ShoppingBag } from "lucide-react";
import { SaleCountdown } from "./SaleCountdown";
import { syncClock, serverTime } from "./saleClock";
import { VariantColors } from "./VariantColors";
import { colorName } from "./colors";
import { Phone, Store as StoreIcon, RefreshCw } from "lucide-react";
import { Pay } from "./Pay";
import type { Offer } from "./Festivals";
import { saving } from "./saving";
import { date } from "./api";
import { useStoreTheme } from "./theme";
import { Buy, type Shipping } from "./Buy";
import { useEffect, useState, useRef } from "react";
import {
  api,
  imageUrl,
  number,
  type Category,
  type Product,
  type Store,
} from "./api";
import Seller from "./Seller";

import { Photo } from "./Photo";
const queryParams = new URLSearchParams(location.search);
const viaQR = queryParams.get("source") === "qr";
function visit(slug: string, product_id?: number) {
  const buyer = sessionStorage.getItem("buyer");
  void fetch("/api/public/stores/" + encodeURIComponent(slug) + "/visits", {
    method: "POST",
    credentials: "omit",
    keepalive: true,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(buyer ? { Authorization: "Bearer " + buyer } : {}),
    },
    body: JSON.stringify({ product_id, via_qr: viaQR }),
  }).catch(() => {});
}
function Shop({ slug }: { slug: string }) {
  const cart = useCart(slug);
  const [tracking, track] = useState<number | null>(null);
  const [buyer, login] = useState(sessionStorage.getItem("buyer") || "");
  const [chat, openChat] = useState<{ id: number; name: string } | null>();
  const unread = useChatCount(
    "shops/" + encodeURIComponent(slug) + "/chats",
    "buyer",
    !!buyer,
  );
  const [data, setData] = useState<{
    store: Store;
    expired: boolean;
    valid_for?: number;
    server_time?: string;
    refresh_at?: string;
    products: Product[];
    festivals: Offer[];
    next_start: string | null;
    categories: Category[];
    shipping_methods: Shipping[];
  }>();
  useStoreTheme(data?.store);
  const [error, setError] = useState("");
  const entered = useRef(false);
  const opened = useRef(false);
  const [query, search] = useState("");
  const [cat, filter] = useState(0);
  const [selection, pick] = useState<Product["variants"][number]>();
  const [photo, select] = useState(0);
  const [chosen, show] = useState<Product>();
  const detail = data?.products.find((p) => p.id === chosen?.id);
  const variant = detail?.variants.find((v) => v.id === selection?.id);
  const [expanded, expand] = useState<number>();
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (!data) return;
    const next = Math.min(
      data.refresh_at ? Date.parse(data.refresh_at) : Infinity,
      ...data.festivals.map((f) => Date.parse(f.ends_at)),
      data.next_start ? Date.parse(data.next_start) : Infinity,
    );
    const delay = Math.min(
      data.expired ? 30000 : (data.valid_for ?? 2147483) * 1000,
      Math.max(500, next - serverTime() + 50),
    );
    const update = () => refresh((n) => n + 1);
    const timer = setTimeout(
      update,
      Math.min(2147483647, error ? 10000 : delay),
    );
    function resume() {
      if (!document.hidden && serverTime() >= next) update();
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [data, error]);
  useEffect(() => {
    let active = true;
    api<{
      store: Store;
      expired: boolean;
      valid_for?: number;
      server_time?: string;
      refresh_at?: string;
      products: Product[];
      festivals: Offer[];
      next_start: string | null;
      categories: Category[];
      shipping_methods: Shipping[];
    }>("public/stores/" + encodeURIComponent(slug))
      .then((result) => {
        if (!active) return;
        setError("");
        syncClock(result.server_time);
        setData(result);
        document.title = result.store.name;
        if (!entered.current) {
          entered.current = true;
          if (viaQR) visit(slug);
        }
        if (!result.expired && !opened.current) {
          opened.current = true;
          const product = result.products.find(
            (p) => p.id === Number(queryParams.get("product")),
          );
          if (product) {
            show(product);
            const first =
              product.variants.find((v) => v.stock) ?? product.variants[0];
            pick(first);
            select(first?.photo ? first.photo - 1 : 0);
            visit(slug, product.id);
          }
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [slug, revision]);
  if (!data) return <p>{error || "در حال دریافت ویترین…"}</p>;
  const { store, products } = data;
  const historyEntry = (
    <BuyerOrders
      slug={slug}
      token={buyer}
      login={login}
      phone={store.mobile}
      tracking={tracking}
      track={track}
    />
  );
  if (data.expired)
    return (
      <article className="closedShop">
        {store.logo ? (
          <img src={imageUrl(store.logo)} alt="" />
        ) : (
          <StoreIcon size={42} />
        )}
        <strong>{store.name}</strong>
        {historyEntry}
        <h1>اشتراک این فروشگاه به پایان رسیده است</h1>
        <p>
          برای خرید، با فروشنده تماس بگیرید و از او بخواهید اشتراک فروشگاه را
          تمدید کند.
        </p>
        {store.mobile && (
          <a className="button" href={"tel:" + store.mobile}>
            <Phone size={19} />
            تماس با فروشنده <bdi>{store.mobile}</bdi>
          </a>
        )}
        <button className="light" onClick={() => refresh((n) => n + 1)}>
          <RefreshCw size={17} />
          بررسی مجدد اشتراک
        </button>
        {error && <p role="alert">{error}</p>}
      </article>
    );
  const items = products.filter(
    (p) => (!cat || p.category_id === cat) && p.name.includes(query.trim()),
  );
  function card(p: Product) {
    return (
      <button
        className="card"
        key={p.id}
        onClick={() => {
          const first = p.variants.find((v) => v.stock) ?? p.variants[0];
          pick(first);
          select(first?.photo ? first.photo - 1 : 0);
          show(p);
          visit(slug, p.id);
        }}
      >
        <Photo item={p} />
        <strong>{p.name}</strong>
        {p.discount_price && <del>{number(p.discount_price)}</del>}
        {p.special_until && <SaleCountdown compact until={p.special_until} />}
        <span>
          {p.stock
            ? (p.variants.length ? "از " : "") + number(p.price) + " تومان"
            : "ناموجود"}
        </span>
      </button>
    );
  }
  return (
    <>
      {chat !== undefined && (
        <ProductChat
          slug={slug}
          initial={chat ?? undefined}
          close={() => openChat(undefined)}
          token={buyer}
          login={login}
        />
      )}
      <Buy
        track={track}
        token={buyer}
        login={login}
        cart={cart}
        slug={slug}
        methods={data.shipping_methods ?? []}
        products={products}
        phone={store.mobile}
      />
      <header className="hero">
        {store.logo && <img src={imageUrl(store.logo)} alt="" />}
        <div>
          <h1>{store.name}</h1>
          {store.description}
          <div>{store.address}</div>
        </div>
        {store.mobile && (
          <a className="button" href={"tel:" + store.mobile}>
            تماس با فروشنده
          </a>
        )}
        <button
          className="chatEntry"
          onClick={() => openChat({ id: 0, name: "ثبت درخواست از فروشگاه" })}
        >
          <MessageCircle size={19} />
          ثبت درخواست
        </button>
        {historyEntry}
        <button className="light chatEntry" onClick={() => openChat(null)}>
          <MessageCircle size={19} />
          گفت‌وگوهای من{unread > 0 && <b>{number(unread)}</b>}
        </button>
      </header>
      {store.chat_away && (
        <p className="chatHint">
          فروشنده فعلاً در دسترس نیست. درخواستتان را ثبت کنید و پاسخ را در
          «گفت‌وگوهای من» ببینید.
        </p>
      )}
      {store.announcement && <p>{store.announcement}</p>}
      {data.festivals.map((f) => {
        const collection = products.filter((p) =>
          p.festival_ids?.includes(f.id),
        );
        if (!collection.length) return null;
        const all = expanded === f.id;
        return (
          <section className="festival" key={f.id} aria-label={f.name}>
            <div className="row">
              <b>{saving(f)}</b>
              <button
                aria-expanded={all}
                onClick={() => expand(all ? undefined : f.id)}
              >
                {all
                  ? "نمایش کمتر"
                  : "نمایش همه (" + number(collection.length) + ")"}
              </button>
            </div>
            <h2>{f.name}</h2>
            {f.description && <p>{f.description}</p>}
            <small>تا {date(f.ends_at)}</small>
            <div
              className={all ? "grid" : "festival-track"}
              id={"festival-" + f.id}
            >
              {collection.map(card)}
            </div>
            {!all && collection.length > 1 && (
              <div className="row">
                {["قبلی", "بعدی"].map((title, i) => (
                  <button
                    key={title}
                    className="light"
                    onClick={() => {
                      const track = document.getElementById(
                        "festival-" + f.id,
                      )!;
                      track.scrollBy({
                        left:
                          (i ? -1 : 1) *
                          ((track.firstElementChild?.clientWidth ?? 160) + 12),
                        behavior: "smooth",
                      });
                    }}
                  >
                    {title}
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })}
      <div className="row">
        <h2>محصولات</h2>
        <small>{number(items.length)} کالا</small>
      </div>
      {products.length > 0 && (
        <input
          type="search"
          placeholder="جستجو در این فروشگاه"
          aria-label="جستجوی محصول"
          onChange={(e) => search(e.target.value)}
        />
      )}
      {data.categories.length > 0 && (
        <div className="chips">
          {[{ id: 0, name: "همه" }, ...data.categories].map((c) => (
            <button
              key={c.id}
              className={cat === c.id ? "" : "light"}
              onClick={() => filter(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}
      <div className="grid">{items.map((p) => card(p))}</div>
      {!items.length && (
        <p>
          {query || cat ? "محصولی پیدا نشد." : "هنوز محصولی در ویترین نیست."}
        </p>
      )}
      {detail && (
        <dialog
          ref={(el) => {
            el?.showModal();
          }}
          onClose={() => show(undefined)}
        >
          <button className="light" onClick={() => show(undefined)}>
            بستن ×
          </button>
          <h2>{detail.name}</h2>
          {detail.images[photo] && (
            <img
              className="featured"
              src={imageUrl(detail.images[photo].image_path)}
              alt={detail.name}
            />
          )}
          <div className="chips">
            {detail.images.map((img, i) => (
              <button
                className="thumb"
                key={img.image_path}
                aria-pressed={i === photo}
                onClick={() => select(i)}
              >
                <img src={imageUrl(img.image_path)} alt={"تصویر " + (i + 1)} />
              </button>
            ))}
          </div>
          <p>{detail.description}</p>
          {variant && detail.variants.some(colorName) ? (
            <VariantColors
              variants={detail.variants}
              current={variant}
              choose={(v) => {
                pick(v);
                select(v.photo ? v.photo - 1 : 0);
              }}
            />
          ) : detail.variants.length ? (
            detail.variants.map((v) => (
              <button
                className="option light"
                key={v.id}
                aria-pressed={variant?.id === v.id}
                onClick={() => {
                  if (v.stock) pick(v);
                  select(v.photo ? v.photo - 1 : 0);
                }}
              >
                {v.photo && detail.images[v.photo - 1] && (
                  <img
                    alt=""
                    src={imageUrl(detail.images[v.photo - 1].image_path)}
                  />
                )}
                {Object.entries(v.options)
                  .map(([k, val]) => k + " " + val)
                  .join(" / ")}{" "}
                ·{" "}
                {v.original_price != null && (
                  <del>{number(v.original_price)}</del>
                )}{" "}
                {v.stock ? number(v.price) + " تومان" : "ناموجود"}
                {v.stock > 0 && v.special_until && (
                  <SaleCountdown until={v.special_until} />
                )}
              </button>
            ))
          ) : (
            <strong>
              {detail.discount_price != null && (
                <del>{number(detail.discount_price)} </del>
              )}{" "}
              {detail.stock ? number(detail.price) + " تومان" : "ناموجود"}
              {detail.special_until && (
                <SaleCountdown until={detail.special_until} />
              )}
            </strong>
          )}
          <button
            className="addCart light chatEntry"
            onClick={() => openChat({ id: detail.id, name: detail.name })}
          >
            <MessageCircle size={20} />
            گفت‌وگو با فروشنده
          </button>
          <button
            className="addCart"
            disabled={
              !(variant?.stock ?? detail.stock) ||
              (!!detail.variants.length && !variant)
            }
            onClick={() => {
              if (cart.add(detail, variant)) show(undefined);
            }}
          >
            <ShoppingBag size={20} />
            {(variant?.stock ?? detail.stock)
              ? "افزودن به سبد خرید"
              : "ناموجود"}
          </button>
        </dialog>
      )}
    </>
  );
}

export default function App() {
  const token = location.pathname.match(/^\/pay\/([a-zA-Z0-9]{48})$/)?.[1];
  if (token) return <Pay token={token} />;
  const slug = location.pathname.match(/^\/shop\/([\w-]+)/)?.[1];
  if (!slug && sessionStorage.getItem("seller")) return <Seller />;
  return (
    <main>
      <div className="brand">
        <i /> دکان‌بان
      </div>
      {slug ? <Shop slug={slug} /> : <Seller />}
    </main>
  );
}
