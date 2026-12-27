import {onLive} from "./live";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Pause, Play, ShoppingBag, Trash2, X } from "lucide-react";
import { api, date, number, type Product } from "./api";
import { preparePhoto } from "./preparePhoto";
import "./stories.css";

type Story = {
  id: number;
  views?: number;
  name: string;
  slug: string;
  caption: string | null;
  expires_at: string;
  product_id: number | null;
  product: string | null;
};
type Feed = { stories: Story[]; now: string };
const image = (story: Story) => "/api/public/stories/" + story.id + "/image";

function useStories(path: string, session = "buyer") {
  const [stories, set] = useState<Story[]>([]);
  const [error, fail] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let request = 0;
    async function load() {
      const current = ++request;
      try {
        const feed = await api<Feed>(path, "GET", undefined, session);
        if (!active || current !== request) return;
        fail("");
        set(feed.stories);
        clearTimeout(timer);
        const first = feed.stories.reduce((end, story) => Math.min(end, Date.parse(story.expires_at)), Infinity);
        const delay = Math.max(100, first - Date.parse(feed.now));
        if (delay < Infinity) timer = setTimeout(() => {
          set(rows => rows.filter(s => Date.parse(s.expires_at) > first));
          void load();
        }, delay);
      } catch (e) {
        if (active && current === request) fail((e as Error).message);
      }
    }
    function resume() { if (!document.hidden) void load(); }
    void load();
    const poll = onLive("story",()=>resume());
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false;
      clearTimeout(timer);
      poll();
      document.removeEventListener("visibilitychange", resume);
    };
  }, [path, session, revision]);
  return { stories, error, reload: () => refresh(n => n + 1) };
}

function recordView(id: number) {
  let guest: string | undefined;
  if (!sessionStorage.getItem("buyer")) {
    try {
      guest = localStorage.getItem("storyGuest") ?? undefined;
      if (!guest) {
        guest = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
        localStorage.setItem("storyGuest", guest);
      }
    } catch { return; }
  }
  void api("stories/" + id + "/view", "POST", { guest }, "buyer").catch(() => {});
}

function StoryViewer({ rows, id, choose, preview = false }: { rows: Story[]; id: number; choose: (id?: number) => void; preview?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [paused, pause] = useState(false);
  const [loaded, ready] = useState<number>();
  const [missing, fail] = useState<number>();
  const index = rows.findIndex(s => s.id === id);
  const story = rows[index];
  const next = rows[index + 1]?.id;
  const previous = rows[index - 1]?.id;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (preview || loaded !== id) return;
    function count() {
      if (!document.hidden) {
        recordView(id);
        document.removeEventListener("visibilitychange", count);
      }
    }
    document.addEventListener("visibilitychange", count);
    count();
    return () => document.removeEventListener("visibilitychange", count);
  }, [preview, loaded, id]);
  if (!story) return null;
  return (
    <dialog className="storyViewer" ref={dialog} onClose={() => choose()}
      aria-label={"استوری " + story.name}
      onKeyDown={e => {
        if (e.key === "ArrowLeft") choose(next);
        if (e.key === "ArrowRight" && previous) choose(previous);
      }}>
      <div className="storyProgress" key={id}>
        {rows.map((row, i) => <span key={row.id}><i
          className={i < index ? "complete" : i === index && loaded === id ? "running" : ""}
          style={{ animationPlayState: paused ? "paused" : "running" }}
          onAnimationEnd={() => { if (i === index) choose(next); }}
        /></span>)}
      </div>
      <header>
        <strong>{story.name}</strong>
        <button aria-label={paused ? "ادامه" : "مکث"} onClick={() => pause(!paused)}>
          {paused ? <Play size={19} /> : <Pause size={19} />}
        </button>
        <button aria-label="بستن استوری" onClick={() => choose()}><X /></button>
      </header>
      <div className="storyPhoto">
        {missing === id ? <p>تصویر در دسترس نیست.</p> :
          <img key={id} src={image(story)} alt={story.caption || story.name}
            onLoad={() => ready(id)} onError={() => fail(id)} />}
        {previous && <button className="storyPrev" aria-label="استوری قبلی" onClick={() => choose(previous)}><ChevronRight /></button>}
        <button className="storyNext" aria-label={next ? "استوری بعدی" : "پایان نمایش"} onClick={() => choose(next)}><ChevronLeft /></button>
      </div>
      <footer>
        {story.caption && <p dir="auto">{story.caption}</p>}
        <a href={"/shop/" + encodeURIComponent(story.slug) + (story.product_id ? "?product=" + story.product_id : "")}>
          <ShoppingBag size={18} />{story.product ? "مشاهده " + story.product : "ورود به فروشگاه"}
        </a>
      </footer>
    </dialog>
  );
}

export function StoryStrip({ slug, following = false }: { slug?: string; following?: boolean }) {
  const { stories, error, reload } = useStories(following ? "following/stories" :
    "public/stories" + (slug ? "?store=" + encodeURIComponent(slug) : ""));
  const [current, choose] = useState<number>();
  if (following && error) return <button className="light" onClick={reload}>دریافت دوباره استوری‌ها</button>;
  if (!stories.length) return null;
  const groups = new Map<string, Story[]>();
  for (const story of stories) {
    const group = groups.get(story.slug) ?? [];
    group.push(story);
    groups.set(story.slug, group);
  }
  const rows = [...groups.values()].flat();
  return (
    <section className="storyStrip" aria-label="استوری‌ها">
      {(slug ? stories : [...groups.values()].map(group => group[0])).map((story, i) => (
        <button key={story.id} onClick={() => choose(story.id)}>
          <img loading="lazy" src={image(story)} alt="" />
          <span>{slug ? story.product || story.caption || "استوری " + number(i + 1) : story.name}</span>
        </button>
      ))}
      {current !== undefined && rows.some(s => s.id === current) &&
        <StoryViewer rows={rows} id={current} choose={choose} />}
    </section>
  );
}

export function StoryManager({ slug, products }: { slug: string; products: Product[] }) {
  const { stories, error, reload } = useStories("stories?store=" + encodeURIComponent(slug), "seller");
  const [picture, pick] = useState<File>();
  const preview = useRef<HTMLImageElement>(null);
  const [caption, write] = useState("");
  const [product, link] = useState("");
  const [busy, wait] = useState(false);
  const [notice, notify] = useState("");
  const [failure, warn] = useState("");
  const [current, choose] = useState<number>();
  const upload = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!picture) return;
    const url = URL.createObjectURL(picture);
    if (preview.current) preview.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [picture]);
  async function publish() {
    if (!picture || busy) return;
    wait(true); warn(""); notify("");
    try {
      const data = new FormData();
      data.append("image", await preparePhoto(picture));
      if (caption.trim()) data.append("caption", caption.trim());
      if (product) data.append("product_id", product);
      await api("stories", "POST", data);
      pick(undefined); write(""); link("");
      if (upload.current) upload.current.value = "";
      notify("استوری منتشر شد و تا ۲۴ ساعت نمایش داده می‌شود.");
      reload();
    } catch (e) {
      warn((e as Error).message || "آماده‌سازی تصویر انجام نشد.");
    } finally { wait(false); }
  }
  async function remove(id: number) {
    if (!window.confirm("این استوری از ویترین و اکسپلور حذف شود؟")) return;
    wait(true); warn(""); notify("");
    try {
      await api("stories/" + id, "DELETE");
      notify("استوری حذف شد.");
      reload();
    } catch (e) { warn((e as Error).message); }
    finally { wait(false); }
  }
  return (
    <div className="editor storyManager">
      <form onSubmit={e => { e.preventDefault(); void publish(); }}>
        <h2>استوری جدید</h2>
        <p>استوری به مدت ۲۴ ساعت در ویترین و اکسپلور دیده می‌شود.</p>
        <label className="storyUpload">
          {picture && <img ref={preview} alt="پیش‌نمایش استوری" />}
          <span><ImagePlus size={21} />{picture ? "تغییر عکس" : "انتخاب عکس"}</span>
          <small>عکس عمودی با نسبت ۹ به ۱۶ پیشنهاد می‌شود · JPG، PNG یا WebP</small>
          <input ref={upload} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
            onChange={e => { pick(e.target.files?.[0]); warn(""); notify(""); }} />
        </label>
        <label>متن استوری (اختیاری)
          <textarea maxLength={300} rows={3} value={caption} onChange={e => write(e.target.value)} disabled={busy} />
        </label>
        <label>لینک خرید
          <select value={product} onChange={e => link(e.target.value)} disabled={busy}>
            <option value="">صفحه فروشگاه</option>
            {products.filter(p => p.is_available).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <button disabled={!picture || busy}>انتشار استوری</button>
        {notice && <p role="status">{notice}</p>}
        {(failure || error) && <p role="alert">{failure || error}</p>}
      </form>
      <section>
        <h2>استوری‌های فعال · {number(stories.length)}</h2>
        <button type="button" className="light" onClick={reload}>به‌روزرسانی بازدیدها</button>
        {!stories.length && <p>در حال حاضر استوری فعالی ندارید.</p>}
        {stories.map(story => (
          <div className="activeStory" key={story.id}>
            <button onClick={() => choose(story.id)}>
              <img src={image(story)} alt="" />
              <span>{story.caption || story.product || story.name}<small>{number(story.views ?? 0)} بازدید یکتا</small><small>تا {date(story.expires_at)}</small></span>
            </button>
            <button className="danger" disabled={busy} aria-label="حذف استوری" onClick={() => remove(story.id)}><Trash2 size={18} /></button>
          </div>
        ))}
      </section>
      {current !== undefined && stories.some(s => s.id === current) &&
        <StoryViewer preview rows={stories} id={current} choose={choose} />}
    </div>
  );
}
