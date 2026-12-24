import { Loader } from "./Loader";
import { useEffect, useState, type FormEvent } from "react";
import { api, number } from "./api";
import { date } from "./api";
import { Pager } from "./Pager";
const statuses = {
  open: "باز",
  answered: "پاسخ پشتیبانی",
  in_progress: "در حال بررسی",
  closed: "بسته",
};
const categories = {
  technical: "مشکل فنی",
  account: "حساب کاربری",
  subscription: "اشتراک و پرداخت",
  other: "سایر",
};
const priorities = { low: "کم", normal: "عادی", high: "زیاد", urgent: "فوری" };
type Ticket = {
  id: number;
  subject: string;
  status: keyof typeof statuses;
  priority: keyof typeof priorities;
  category: keyof typeof categories;
  updated_at: string;
  unread: number;
};
type Message = {
  id: number;
  message: string;
  is_admin: boolean;
  has_file: boolean;
  created_at: string;
};
type Thread = { ticket: Ticket; messages: Message[] };
type List = { data: Ticket[]; last_page: number };
function choices(items: Record<string, string>) {
  return Object.entries(items).map(([v, label]) => (
    <option key={v} value={v}>
      {label}
    </option>
  ));
}
export function Tickets({ initial }: { initial?: number }) {
  const [id, select] = useState<number | null | undefined>(initial);
  const [page, go] = useState(1);
  const [list, show] = useState<List>();
  const [thread, view] = useState<Thread>();
  const [version, reload] = useState(0);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  useEffect(() => {
    let live = true;
    if (id === null) return;
    const load = id
      ? api<Thread>("tickets/" + id).then((data) => {
          if (live) view(data);
        })
      : api<List>("tickets?page=" + page).then((data) => {
          if (live) show(data);
        });
    load.catch((e) => {
      if (live) warn(e.message);
    });
    return () => {
      live = false;
    };
  }, [id, page, version]);
  function navigate(target?: number | null) {
    warn("");
    view(undefined);
    select(target);
  }
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("attachment");
    if (file instanceof File && !file.size) data.delete("attachment");
    if (file instanceof File && file.size > 2097152) {
      warn("حجم پیوست باید حداکثر ۲ مگابایت باشد.");
      return;
    }
    wait(true);
    warn("");
    try {
      const result = await api<{ id: number }>(
        id ? "tickets/" + id + "/messages" : "tickets",
        "POST",
        data,
      );
      form.reset();
      navigate(result.id);
      reload((n) => n + 1);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function status(closed: boolean) {
    if (!closed && !confirm("تیکت بسته شود؟")) return;
    wait(true);
    warn("");
    try {
      await api("tickets/" + id, "PATCH", {
        status: closed ? "open" : "closed",
      });
      reload((n) => n + 1);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function download(msg: Message) {
    try {
      const res = await fetch(
        "/api/tickets/" + id + "/messages/" + msg.id + "/file",
        {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("seller"),
            Accept: "application/json",
          },
        },
      );
      if (!res.ok) throw Error("دریافت پیوست ممکن نشد.");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download =
        "ticket-" + msg.id + "." + (blob.type.split("/")[1] || "bin");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      warn((e as Error).message);
    }
  }
  const closed = thread?.ticket.status === "closed";
  return (
    <>
      <div className="row">
        {id === undefined ? (
          <button onClick={() => navigate(null)}>＋ تیکت جدید</button>
        ) : (
          <button className="light" disabled={busy} onClick={() => navigate()}>
            همه تیکت‌ها
          </button>
        )}
        {id !== null && (
          <button
            className="light"
            disabled={busy}
            onClick={() => reload((v) => v + 1)}
          >
            به‌روزرسانی
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {id === undefined ? (
        <>
          {list && !list.data.length && <p>هنوز تیکتی ثبت نکرده‌اید.</p>}
          {list?.data.map((t) => (
            <button
              key={t.id}
              className={"note ticket " + (t.unread ? "unread" : "")}
              onClick={() => navigate(t.id)}
            >
              <small>
                شماره {number(t.id)} · {statuses[t.status]}{" "}
                {t.unread > 0 && " · " + number(t.unread) + " پیام جدید"}
              </small>
              <h3>{t.subject}</h3>
              <small>
                {date(t.updated_at)} · {categories[t.category]}
              </small>
            </button>
          ))}
          <Pager page={page} more={page < (list?.last_page ?? 1)} go={go} />
        </>
      ) : (
        <>
          {thread && (
            <>
              <h3>
                #{number(thread.ticket.id)} · {thread.ticket.subject}
              </h3>
              <small>
                {statuses[thread.ticket.status]} ·{" "}
                {categories[thread.ticket.category]} · اولویت{" "}
                {priorities[thread.ticket.priority]}
              </small>
              {thread.messages.map((m) => (
                <section
                  className={"note " + (m.is_admin ? "unread" : "")}
                  key={m.id}
                >
                  <strong>{m.is_admin ? "پشتیبانی" : "شما"}</strong>{" "}
                  <small>{date(m.created_at)}</small>
                  <p>{m.message}</p>
                  {m.has_file && (
                    <button className="light" onClick={() => download(m)}>
                      دریافت پیوست
                    </button>
                  )}
                </section>
              ))}
            </>
          )}
          {(id === null || (thread && !closed)) && (
            <form onSubmit={send} key={id ?? "new"}>
              {id === null && (
                <>
                  <label>
                    موضوع
                    <input name="subject" required maxLength={255} />
                  </label>
                  <div className="pair">
                    <label>
                      دسته‌بندی
                      <select name="category">{choices(categories)}</select>
                    </label>
                    <label>
                      اولویت
                      <select name="priority" defaultValue="normal">
                        {choices(priorities)}
                      </select>
                    </label>
                  </div>
                </>
              )}
              <label>
                {id ? "پاسخ شما" : "شرح درخواست"}
                <textarea rows={4} name="message" required maxLength={5000} />
              </label>
              <label>
                عکس یا PDF اختیاری، تا ۲ مگابایت
                <input
                  type="file"
                  name="attachment"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                />
              </label>
              <button disabled={busy}>
                {busy ? <Loader size="compact" label="ارسال تیکت" /> : id ? "ارسال پاسخ" : "ثبت تیکت"}
              </button>
            </form>
          )}
          {thread && (
            <button
              className="light"
              disabled={busy}
              onClick={() => status(closed)}
            >
              {closed ? "بازگشایی تیکت" : "بستن تیکت"}
            </button>
          )}
        </>
      )}
    </>
  );
}
