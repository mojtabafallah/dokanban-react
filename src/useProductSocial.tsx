import { useEffect, useState } from "react";
import { Heart, MessageCircle } from "lucide-react";
import { api, number, type Product } from "./api";
import { Discussion } from "./Explore";

export function useProductSocial(
  buyer: string,

  updateCount: (id: number, count: number) => void,
) {
  const [discussion, open] = useState<Product>();

  const [state, set] = useState<{ buyer: string; ids: Set<number> }>();
  const [busy, lock] = useState(false);
  const [failed, fail] = useState<number>();
  const [revision, retry] = useState(0);
  useEffect(() => {

    let active = true;
    api<{ ids: number[] }>("explore/liked", "GET", undefined, "buyer")
      .then(({ ids }) => { if (active) set({ buyer, ids: new Set(ids) }); })
      .catch(() => { if (active) fail(-1); });
    return () => { active = false; };
  }, [buyer, revision]);

  async function like(product: Product) {

    const id = product.id;
    const liked = !state?.ids.has(id);
    lock(true);
    fail(undefined);
    try {
      const { likes } = await api<{ likes: number }>("explore/" + id + "/like", "PUT", { liked }, "buyer");
      updateCount(id, likes);
      {
        const ids = new Set(state?.ids);
        if (liked) ids.add(id);
        else ids.delete(id);
        set({ buyer, ids });
      }
    } catch {
      fail(id);
    } finally {
      lock(false);

    }
  }

  function actions(p: Product, full = false) {
    const liked = state?.buyer === buyer && state.ids.has(p.id);
    return (
      <div className="productSocial">
        <button aria-pressed={liked} aria-label={"لایک " + p.name}
          disabled={busy || (!!buyer && state?.buyer !== buyer)} onClick={() => like(p)}>
          <Heart size={19} fill={liked ? "currentColor" : "none"} />
          {number(p.likes ?? 0)}{full && " لایک"}
        </button>
        <button aria-label={"نظرات " + p.name} onClick={() => open(p)}>
          <MessageCircle size={19} />{number(p.comments ?? 0)}{full && " نظر"}
        </button>
        {failed === p.id && <small role="alert">لایک ذخیره نشد. دوباره تلاش کنید.</small>}
        {failed === -1 && (
          <button onClick={() => { fail(undefined); retry(n => n + 1); }}>دریافت دوباره لایک‌ها</button>
        )}
      </div>
    );
  }
  const dialog = discussion ? (
    <Discussion product={discussion} close={() => open(undefined)} />
  ) : null;
  return { actions, dialog };
}
