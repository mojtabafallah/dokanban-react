import { Loader } from "./Loader";
import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { api } from "./api";
import { Wallet } from "./Wallet";
import { Tickets } from "./Tickets";
import "./account.css";

import { date } from "./api";
import { Pager } from "./Pager";
type Notice = {
  id: string;
  title: string;
  body: string;
  html?: string | null;
  created_at: string;
  read: boolean;
  ticket_id?: number;
  chat_id?: number;
};
type InboxData = { items: Notice[]; unread: number; more: boolean };
function Inbox({
  count,
  ticket,
}: {
  count: (n: number) => void;
  ticket: (id: number) => void;
}) {
  const [page, go] = useState(1);
  const [data, set] = useState<InboxData>();
  const [error, warn] = useState("");
  useEffect(() => {
    let live = true;
    api<InboxData>("announcements?page=" + page)
      .then((d) => {
        if (live) {
          set(d);
          count(d.unread);
        }
      })
      .catch((e) => warn(e.message));
    return () => {
      live = false;
    };
  }, [page, count]);
  async function read(item: Notice) {
    if (item.read || !data) return;
    try {
      await api("announcements/" + item.id + "/read", "PATCH");
      const unread = Math.max(0, data.unread - 1);
      count(unread);
      set({
        ...data,
        unread,
        items: data.items.map((i) =>
          i.id === item.id ? { ...i, read: true } : i,
        ),
      });
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <Loader label="دریافت اعلان‌ها" />}
      {data && !data.items.length && <p>هنوز اعلانی ندارید.</p>}
      {data?.items.map((i) => (
        <section className={"note " + (i.read ? "" : "unread")} key={i.id}>
          <small>
            {date(i.created_at)} {!i.read && " · جدید"}
          </small>
          <h3>{i.title}</h3>
          {i.html ? (
            <div
              className="announcementContent"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(i.html, {
                  ALLOWED_TAGS: [
                    "p", "br", "strong", "em", "u", "s", "sub", "sup", "b", "i",
                    "h2", "h3", "ul", "ol", "li", "blockquote", "a", "img",
                    "table", "thead", "tbody", "tfoot", "tr", "th", "td",
                  ],
                  ALLOWED_ATTR: ["href", "rel", "src", "alt", "colspan", "rowspan"],
                  ALLOW_DATA_ATTR: false,
                }),
              }}
            />
          ) : (
            <p>{i.body}</p>
          )}
          <div className="chips">
            {i.chat_id && (
              <button
                onClick={async () => {
                  await read(i);
                  location.hash = "chats/" + i.chat_id;
                }}
              >
                پاسخ به مشتری
              </button>
            )}
            {i.ticket_id && (
              <button
                onClick={async () => {
                  await read(i);
                  ticket(i.ticket_id!);
                }}
              >
                مشاهده تیکت
              </button>
            )}
            {!i.read && (
              <button className="light" onClick={() => read(i)}>
                خواندم
              </button>
            )}
          </div>
        </section>
      ))}
      <Pager page={page} more={!!data?.more} go={go} />
    </>
  );
}
export function Account({
  tab,
  count,
}: {
  tab: "wallet" | "inbox" | "tickets";
  count: (n: number) => void;
}) {
  const [id, select] = useState<number>();
  return (
    <div className="editor account">
      {tab === "wallet" ? (
        <Wallet />
      ) : tab === "inbox" && !id ? (
        <Inbox count={count} ticket={select} />
      ) : (
        <>
          {id && (
            <button className="light" onClick={() => select(undefined)}>
              بازگشت به اعلان‌ها
            </button>
          )}
          <Tickets initial={id} />
        </>
      )}
    </div>
  );
}
