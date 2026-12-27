import {onLive} from "./live";
import { Loader } from "./Loader";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { Send, MessageCircle, ArrowRight, X } from "lucide-react";
import { api, date, digits, number } from "./api";
import { Pager } from "./Pager";
import "./chat.css";
type Thread = {
  id: number;
  product_name: string;
  product_id: number;
  last: string;
  updated_at: string;
  unread: number;
};
type Message = {
  notified?: boolean;
  id: number;
  from_seller: boolean;
  created_at: string;
  body: string;
};
type GuestInfo = { number: number };
type Batch = { guest?: GuestInfo | null; away?: boolean; messages: Message[]; more: boolean };
type Topic = { id: number; name: string; draft?: string };
type Props = {
  slug?: string;
  initial?: Topic;
  close?: () => void;
  token?: string;
};
export function ChatLogin({
  login,
  orders,
  favorites,
  purpose,
  follow,
}: {
  follow?: boolean;
  orders?: boolean;
  favorites?: boolean;
  purpose?:"account"|"delivery";
  login: (value: string) => void;
}) {
  const [phone, set] = useState("");
  const [sent, send] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    wait(true);
    warn("");
    try {
      if (!sent) {
        await api("auth/send-otp", "POST", { mobile: phone }, "buyer");
        send(true);
      } else {
        const data = await api<{ token: string }>(
          "auth/verify-otp",
          "POST",
          { mobile: phone, code: digits(String(form.get("code"))) },
          "buyer",
        );
        sessionStorage.setItem("buyer", data.token);
        login(data.token);
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={submit} className="chatLogin">
      <p>
        {follow ? (
          "برای دنبال کردن فروشگاه‌ها و دیدن تازه‌ترین محصولات و استوری‌هایشان، شماره موبایلت را تأیید کن."
        ) : purpose==="delivery" ? (
          "برای ارسال رایگان، شماره تحویل‌گیرنده را تأیید کنید. با تأیید کد، با همین شماره وارد می‌شوید و خرید را ادامه می‌دهید."
        ) : purpose==="account" ? (
          "برای دسترسی به سفارش‌ها و علاقه‌مندی‌های همه فروشگاه‌ها، شماره موبایلتان را تأیید کنید."
        ) : favorites ? (
          "با تأیید شماره، علاقه‌مندی‌های این مرورگر به فهرست حسابت اضافه می‌شوند."
        ) : orders ? (
          "برای دیدن سفارش‌ها، همان شماره‌ای را که با آن خرید کرده‌اید تأیید کنید."
        ) : (
          <>
            برای گفت‌وگو و دریافت پاسخ فروشنده، شماره خود را تأیید کنید. شماره
            شما در چت نمایش داده نمی‌شود.
          </>
        )}
      </p>
      {sent ? (
        <label>
          کد پیامک‌شده به {phone}
          <input
            key="code"
            name="code"
            autoComplete="one-time-code"
            inputMode="numeric"
            required
            maxLength={6}
          />
        </label>
      ) : (
        <label>
          شماره همراه
          <input
            key="phone"
            type="tel"
            dir="ltr"
            value={phone}
            pattern="09[0-9]{9}"
            required
            onChange={(e) => set(digits(e.target.value))}
            placeholder="09xxxxxxxxx"
            maxLength={11}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy}>
        {sent ? "تأیید و ورود" : "دریافت کد ورود"}
      </button>
      {sent && (
        <button
          type="button"
          className="light"
          disabled={busy}
          onClick={() => send(false)}
        >
          تغییر شماره یا ارسال مجدد
        </button>
      )}
    </form>
  );
}
export function ProductChat({ slug, initial, close, token }: Props) {
  const [topic, open] = useState(initial);
  const [page, go] = useState(1);
  const [list, set] = useState<{ data: Thread[]; more: boolean }>();
  const [error, warn] = useState("");
  const [deviceOnly, switchInbox] = useState(false);
  const guest = !!slug && (!token || deviceOnly);
  const path = slug ? "shops/" + encodeURIComponent(slug) + (guest ? "/guest/chats" : "/chats") : "chats";
  const session = slug ? "buyer" : "seller";

  useEffect(() => {
    if (topic) return;
    let active = true,
      loading = false;
    async function load(poll = false) {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const data = await api<{ data: Thread[]; more: boolean }>(
          path + "?page=" + page + (poll ? "&poll=1" : ""),
          "GET",
          undefined,
          session,
        );
        if (active) {
          set(data);
          warn("");
        }
      } catch (e) {
        if (active) warn((e as Error).message);
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = onLive("chat read",()=>load(true));
    return () => {
      active = false;
      timer();
    };
  }, [topic, page, path, session]);
  const content = (
    <div className="chatBox">
      <header>
        {topic && (
          <button
            aria-label="همه گفت‌وگوها"
            className="light"
            onClick={() => {
              if (!slug) history.replaceState(null, "", "#chats");
              open(undefined);
            }}
          >
            <ArrowRight size={20} />
          </button>
        )}
        <div>
          <strong>{topic?.name ?? "گفت‌وگوهای محصولات"}</strong>
          {topic && (
            <small>
              {slug
                ? "گفت‌وگو با فروشنده"
                : "مشتری · گفت‌وگوی " + number(topic.id)}
            </small>
          )}
        </div>
        {close && (
          <button aria-label="بستن گفتگو" className="light" onClick={close}>
            <X size={20} />
          </button>
        )}
      </header>
      {guest && <small className="guestNote">بدون شماره · پاسخ را تا ۳۰ روز پس از آخرین پیام خود در همین مرورگر ببینید. با پاک شدن کوکی دسترسی از بین می‌رود.</small>}
      {slug && token && !topic && <button className="light" onClick={()=>{set(undefined);go(1);switchInbox(!deviceOnly)}}>{guest ? "پیام‌های حساب من" : "پیام‌های مهمان این دستگاه"}</button>}
      {topic ? (
        <Conversation
          key={topic.id}
          draft={topic.draft}
          path={path + "/" + topic.id}
          session={session}
        />
      ) : (
        <div className="chatList">
          {error && <p role="alert">{error}</p>}
          {!list && !error && <Loader label="دریافت پیام‌ها" />}
          {list && !list.data.length && (
            <div className="chatBlank">
              <MessageCircle size={36} />
              {slug
                ? "برای شروع، در صفحهٔ محصول «گفت‌وگو با فروشنده» را بزنید."
                : "هنوز پیامی از مشتری‌ها ندارید."}
            </div>
          )}
          {list?.data.map((t) => (
            <button
              key={t.id}
              onClick={() =>
                open({ id: slug ? t.product_id : t.id, name: t.product_name })
              }
            >
              <strong>
                {t.product_name}
                {!slug && " · " + number(t.id)}
              </strong>
              {t.unread > 0 && <b>{number(t.unread)}</b>}
              <small>{date(t.updated_at)}</small>
              <span dir="auto">{t.last}</span>
            </button>
          ))}
          <Pager page={page} go={go} more={!!list?.more} />
        </div>
      )}
    </div>
  );
  return close ? (
    <dialog
      className="chatDialog"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onClose={close}
    >
      {content}
    </dialog>
  ) : (
    content
  );
}
function Conversation({ path, session, draft }: { path: string; session: string; draft?: string }) {
  const [messages, set] = useState<Message[]>([]);
  const [loaded, ready] = useState(false);
  const [more, older] = useState(false);
  const [text, write] = useState(draft ?? "");
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [offline, fail] = useState("");
  const feed = useRef<HTMLDivElement>(null);
  const bottom = useRef(true);
  const seller = session === "seller";
  const general = !seller && path.endsWith("/0");
  const [guestInfo, setGuestInfo] = useState<GuestInfo | null>();
  const [away, setAway] = useState(false);
  const [notified, confirmRequest] = useState(false);
  useEffect(() => {
    let active = true,
      loading = false,
      after = 0,
      seen = 0,
      first = true;
    async function refresh() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const result = await api<Batch>(
          path + (first ? "" : "?after=" + after),
          "GET",
          undefined,
          session,
        );
        if (!active) return;
        if (first) {
          older(result.more);
          first = false;
        }
        setGuestInfo(result.guest);
        setAway(!!result.away);
        ready(true);
        fail("");
        if (result.messages.length) {
          after = result.messages.at(-1)!.id;
          set((prev) => merge(prev, result.messages));
        }
        if (after > seen && !document.hidden) {
          await api(path + "/read", "POST", { through: after }, session);
          seen = after;
          window.dispatchEvent(new Event("chat-read"));
        }
      } catch (e) {
        if (active) fail((e as Error).message);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = onLive("chat",()=>refresh());
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      timer();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path, session]);
  useEffect(() => {
    const el = feed.current;
    if (el && bottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);
  async function previous() {
    const el = feed.current;
    if (!el || busy) return;
    wait(true);
    warn("");
    try {
      const data = await api<Batch>(
        path + "?before=" + messages[0].id,
        "GET",
        undefined,
        session,
      );
      const old = el.scrollHeight;
      bottom.current = false;
      older(data.more);
      set((prev) => merge(prev, data.messages));
      requestAnimationFrame(() => {
        el.scrollTop += el.scrollHeight - old;
      });
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    wait(true);
    warn("");
    try {
      const m = await api<Message>(
        path,
        "POST",
        { body: text.trim() },
        session,
      );
      bottom.current = true;
      set((prev) => merge(prev, [m]));
      confirmRequest(!!m.notified);
      write("");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {seller && guestInfo && <small className="guestNote">گفت‌وگوی مهمان شماره {number(guestInfo.number)}</small>}
      {!seller && (general || away || notified) && (
        <div className="chatHint" role="status">
          {notified
            ? "درخواست ثبت شد و برای فروشنده اعلان رفت. پاسخ را در «گفت‌وگوهای من» ببینید."
            : away
              ? "فروشنده فعلاً در دسترس نیست. پیام شما به‌عنوان درخواست ثبت می‌شود."
              : "درخواست شما برای فروشنده ارسال می‌شود."}
        </div>
      )}
      <div
        className="chatFeed"
        role="log"
        ref={feed}
        onScroll={(e) => {
          const el = e.currentTarget;
          bottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
      >
        {more && (
          <button className="light" disabled={busy} onClick={previous}>
            پیام‌های قبلی
          </button>
        )}
        {!loaded && !offline && <Loader label="دریافت پیام‌ها" />}
        {loaded && !messages.length && (
          <div className="chatBlank">
            <MessageCircle size={36} />
            {general
              ? "بنویسید چه چیزی نیاز دارید."
              : "اولین سؤال خود را دربارهٔ این محصول بپرسید."}
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={"chatBubble " + (m.from_seller === seller ? "mine" : "")}
          >
            <p dir="auto">{m.body}</p>
            <small>{date(m.created_at)}</small>
          </div>
        ))}
      </div>
      {(error || offline) && <p role="alert">{error || offline}</p>}
      <form className="chatCompose" onSubmit={submit}>
        <textarea
          placeholder={
            general || (!seller && away)
              ? "درخواستتان را بنویسید…"
              : "پیام خود را بنویسید…"
          }
          aria-label="متن پیام"
          rows={2}
          maxLength={2000}
          value={text}
          disabled={busy}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing &&
              matchMedia("(pointer:fine)").matches
            ) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <button
          disabled={busy || !loaded || !text.trim()}
          aria-label={
            general || (!seller && away) ? "ثبت درخواست" : "ارسال پیام"
          }
        >
          <Send size={20} />
        </button>
      </form>
    </>
  );
}
function merge(previous: Message[], incoming: Message[]) {
  return [
    ...new Map([...previous, ...incoming].map((m) => [m.id, m])).values(),
  ].sort((a, b) => a.id - b.id);
}
