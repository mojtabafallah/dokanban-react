import {onLive} from "./live";
import { useEffect, useState } from "react";
import { api } from "./api";
import { ChatLogin } from "./ProductChat";
import { Sheet } from "./Sheet";
type Followed = { slug: string; name: string; latest_product: number | null; latest_story: number | null };

export function useFollowing(buyer: string, login: (token: string) => void) {
  const [list, set] = useState<{ owner: string; stores: Followed[] }>();
  const [prompt, ask] = useState<string>();
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const [revision, retry] = useState(0);
  const stores = buyer && list?.owner === buyer ? list.stores : undefined;
  useEffect(() => {
    if (!buyer || busy) return;
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const data = await api<{ stores: Followed[] }>("following", "GET", undefined, "buyer");
        if (active) {
          set({ owner: buyer, stores: data.stores });
          fail("");
        }
      } catch {
        if (active) fail("فهرست فروشگاه‌ها دریافت نشد.");
      }
    }
    void refresh();
    const timer = onLive("catalog story",()=>refresh());
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      timer();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [buyer, busy, revision]);

  async function update(slug: string, following: boolean) {
    lock(true);
    fail("");
    try {
      await api("following/" + encodeURIComponent(slug), "PUT", { following }, "buyer");
      const data = await api<{ stores: Followed[] }>("following", "GET", undefined, "buyer");
      set({ owner: sessionStorage.getItem("buyer") ?? "", stores: data.stores });
    } catch {
      fail("تغییر وضعیت دنبال کردن انجام نشد.");
    } finally { lock(false); }
  }
  function button(slug: string, name: string) {
    const following = !!stores?.some(s => s.slug === slug);
    return (
      <button className="followShop" aria-pressed={following} disabled={busy || (!!buyer && !stores)}
        aria-label={(following ? "لغو دنبال کردن " : "دنبال کردن ") + name}
        onClick={() => buyer ? update(slug, !following) : ask(slug)}>
        {following ? "دنبال می‌کنید" : "+ دنبال کردن"}
      </button>
    );
  }
  const feedback = <>
    {error && <p role="alert">{error} <button onClick={() => retry(n => n + 1)}>تلاش مجدد</button></p>}
    {prompt && <Sheet title="دنبال کردن فروشگاه" close={() => ask(undefined)}>
      <ChatLogin follow login={token => {
        ask(undefined);
        login(token);
        void update(prompt, true);
      }} />
    </Sheet>}
  </>;
  return { button, feedback, stores };
}

