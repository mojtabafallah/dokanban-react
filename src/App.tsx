import { useEffect, useState } from "react";
import { api, imageUrl, number, type Product, type Store } from "./api";
import Seller from "./Seller";

import { Photo } from "./Photo";
function Shop({ slug }: { slug: string }) {
  const [data, setData] = useState<{ store: Store; products: Product[] }>();
  const [error, setError] = useState("");
  const [query, search] = useState("");
  const [detail, show] = useState<Product>();
  useEffect(() => {
    api<{ store: Store; products: Product[] }>(
      "public/stores/" + encodeURIComponent(slug),
    )
      .then((result) => {
        setData(result);
        document.title = result.store.name;
      })
      .catch((e) => setError(e.message));
  }, [slug]);
  if (!data) return <p>{error || "در حال دریافت ویترین…"}</p>;
  const { store, products } = data;
  const items = products.filter((p) => p.name.includes(query.trim()));
  return (
    <>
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
      </header>
      {store.announcement && <p>{store.announcement}</p>}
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
      <div className="grid">
        {items.map((p) => (
          <button className="card" key={p.id} onClick={() => show(p)}>
            <Photo item={p} />
            <strong>{p.name}</strong>
            {p.discount_price && <del>{number(p.discount_price)}</del>}
            <span>
              {p.stock
                ? (p.variants.length ? "از " : "") + number(p.price) + " تومان"
                : "ناموجود"}
            </span>
          </button>
        ))}
      </div>
      {!items.length && (
        <p>{query ? "محصولی پیدا نشد." : "هنوز محصولی در ویترین نیست."}</p>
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
          <div className="gallery">
            {detail.images.map((i) => (
              <img
                key={i.image_path}
                src={imageUrl(i.image_path)}
                alt={detail.name}
              />
            ))}
          </div>
          <p>{detail.description}</p>
          {detail.variants.length ? (
            detail.variants.map((v) => (
              <p key={v.id}>
                {Object.values(v.options).join(" / ")} ·{" "}
                {v.stock ? number(v.price) + " تومان" : "ناموجود"}
              </p>
            ))
          ) : (
            <strong>
              {detail.stock ? number(detail.price) + " تومان" : "ناموجود"}
            </strong>
          )}
        </dialog>
      )}
    </>
  );
}

export default function App() {
  const slug = location.pathname.match(/^\/shop\/([\w-]+)/)?.[1];
  return (
    <main>
      <div className="brand">
        <i /> دکان‌بان
      </div>
      {slug ? <Shop slug={slug} /> : <Seller />}
    </main>
  );
}
