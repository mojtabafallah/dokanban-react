import {ScanCode} from "./ScanCode";
import { Loader } from "./Loader";
import { preparePhoto } from "./preparePhoto";
import { isColor, palette, colorCode } from "./colors";
import { PersianDate } from "./PersianDate";
import { PriceInput } from "./PriceInput";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, digits, imageUrl, number, type Product, type Category } from "./api";
import { Categories } from "./Categories";

type Pic = { key: string; file?: File };
type Sale = { sale?: string; start?: string; end?: string };
function SaleFields({
  value,
  change,
  variant = false,
}: {
  value: Sale;
  change: (patch: Sale) => void;
  variant?: boolean;
}) {
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={value.sale !== undefined}
          onChange={(e) =>
            change({
              sale: e.target.checked ? "" : undefined,
              start: undefined,
              end: undefined,
            })
          }
        />{" "}
        {variant ? "فروش ویژه این تنوع" : "فروش ویژه محصول"}
      </label>
      {value.sale !== undefined && (
        <>
          <label>
            قیمت ویژه (تومان)
            <PriceInput
              value={value.sale}
              onPrice={(sale) => change({ sale })}
            />
          </label>
          <PersianDate
            label="شروع فروش ویژه به وقت تهران"
            name="starts_at"
            initial={value.start}
            onChange={(start) => change({ start })}
          />
          <PersianDate
            label="پایان فروش ویژه به وقت تهران"
            name="ends_at"
            initial={value.end}
            onChange={(end) => change({ end })}
          />
          <small>در صورت هم‌زمانی با جشنواره، قیمت کمتر اعمال می‌شود.</small>
        </>
      )}
    </>
  );
}
function invalidSale({ sale, start, end }: Sale, regular: string) {
  return (
    sale !== undefined &&
    (!Number(sale) ||
      Number(sale) >= Number(regular) ||
      !start ||
      !end ||
      Date.parse(start) >= Date.parse(end))
  );
}
type Row = Sale & {
  color?: string;
  key: string;

  id?: number;
  sku?: string | null;
  props: string[][];
  price: string;
  stock: string;
  pic?: string;
};
function Thumb({ pic }: { pic: Pic }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!pic.file) return;
    const url = URL.createObjectURL(pic.file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [pic]);
  return (
    <img
      ref={image}
      src={pic.file ? undefined : imageUrl(pic.key)}
      alt="عکس محصول"
    />
  );
}
const numeric = (s: string) => digits(s).replace(/[,٬]/g, "").trim();
export function Editor({
  vision,
  item,
  categories,
  updateCategories,
  close,
  change,
  error,
  busy,
}: {
  vision?:boolean;
  item: Product | null;
  categories: Category[];
  updateCategories: (list: Category[]) => void;
  close: () => void;
  change: (path: string, method: string, data?: object) => Promise<void>;
  error: string;
  busy: boolean;
}) {
  const [category, choose] = useState(item?.category_id ?? 0);
  const [manage, open] = useState(false);
  const [pics, setPics] = useState<Pic[]>(
    () => item?.images.map((i) => ({ key: i.image_path })) ?? [],
  );
  const serial = useRef(0);
  const barcodeField=useRef<HTMLInputElement>(null);
  const title=useRef<HTMLInputElement>(null);
  const description=useRef<HTMLTextAreaElement>(null);
  async function suggest(){
    const photo=pics.find(p=>p.file)?.file;
    if(!photo||!title.current||!description.current)return;
    if((title.current.value||description.current.value)&&!confirm("نام و توضیحات فعلی با پیشنهاد عکس جایگزین شود؟"))return;
    const data=new FormData();data.append("photo",photo);
    prepare(true);warn("");
    try{
       const r=await api<{name:string;description:string;category?:string}>("catalog/suggest","POST",data);
       title.current.value=r.name;
       description.current.value=r.description;
       const match=categories.find(c=>c.name===r.category);
       if(match)choose(match.id);
    }catch(e){warn((e as Error).message)}finally{prepare(false)}
  }
  const [issue, warn] = useState("");
  const [simple, setSimple] = useState<Sale>({
    sale: item?.sale_price != null ? String(item.sale_price) : undefined,
    start: item?.sale_starts_at ?? undefined,
    end: item?.sale_ends_at ?? undefined,
  });
  const [oldPrice, setOldPrice] = useState(String(item?.discount_price ?? ""));
  const [price, setPrice] = useState(String(item?.price ?? ""));
  const [stock, setStock] = useState(String(item?.stock ?? 1));
  const [rows, setRows] = useState<Row[]>(
    () =>
      item?.variants.map((v,index) => ({
        key: "variant-" + index,
        color: v.color_hex ?? undefined,
        sale: v.sale_price != null ? String(v.sale_price) : undefined,
        start: v.sale_starts_at ?? undefined,
        end: v.sale_ends_at ?? undefined,
        id: v.id,
        sku: v.sku,
        props: Object.entries(v.options),
        price: String(v.price),
        stock: String(v.stock),
        pic: v.photo ? pics[v.photo - 1]?.key : undefined,
      })) ?? [],
  );
  function patch(i: number, values: Partial<Row>) {
    setRows(rows.map((r, j) => (i === j ? { ...r, ...values } : r)));
  }
  const [preparing, prepare] = useState(false);
  async function upload(files: FileList | null, i?: number) {
    if (!files?.length) return;
    if (files.length + pics.length > 12)
      return warn("حداکثر ۱۲ عکس برای هر محصول مجاز است.");
    prepare(true);
    try {
      const added: Pic[] = [];
      for (const file of Array.from(files))
        added.push({
          file: await preparePhoto(file),
          key: "local:" + serial.current++,
        });
      setPics([...pics, ...added]);
      if (i !== undefined) patch(i, { pic: added[0].key });
      warn("");
    } catch {
      warn("خواندن عکس ممکن نشد. یک عکس دیگر انتخاب کنید.");
    } finally {
      prepare(false);
    }
  }
  function picker(i?: number) {
    return (
      <label className="pick">
        ＋ {i === undefined ? "افزودن عکس" : "عکس جدید"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={i === undefined}
          onChange={(e) => {
            upload(e.target.files, i);
            e.target.value = "";
          }}
        />
      </label>
    );
  }
  function amounts(p: string, s: string, i?: number) {
    return (
      <div className="pair">
        <label>
          قیمت (تومان)
          <PriceInput
            value={p}
            onPrice={(price) =>
              i === undefined ? setPrice(price) : patch(i, { price })
            }
          />
        </label>
        <label>
          تعداد
          <input
            required
            inputMode="numeric"
            value={s}
            onChange={(e) =>
              i === undefined
                ? setStock(e.target.value)
                : patch(i, { stock: e.target.value })
            }
          />
        </label>
      </div>
    );
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    warn("");
    const f = new FormData(e.currentTarget);
    const body = new FormData();
    if (item?.id) body.append("_method", "PUT");
    for (const p of pics) if (p.file) body.append("uploads[]", p.file);
    if (!rows.length && invalidSale(simple, price))
      return warn(
        "قیمت ویژه باید کمتر از قیمت عادی باشد و تاریخ پایان بعد از شروع باشد. هر دو تاریخ را انتخاب کنید.",
      );
    const variants = [];
    for (const [i, row] of rows.entries()) {
      const pairs = row.props.map(([k, v]) => [k.trim(), v.trim()]);
      if (
        pairs.some(([k, v]) => !k || !v) ||
        new Set(pairs.map(([k]) => k)).size !== pairs.length
      )
        return warn(
          "نام و مقدار ویژگی‌های تنوع " +
            number(i + 1) +
            " را کامل کنید. نام تکراری مجاز نیست.",
        );
      if (invalidSale(row, row.price))
        return warn(
          "برای تنوع " +
            number(i + 1) +
            " قیمت ویژه کمتر از قیمت عادی و تاریخ شروع و پایان معتبر وارد کنید.",
        );
      variants.push({
        sale_starts_at: row.start ?? null,
        sale_price: row.sale ?? null,
        sale_ends_at: row.sale !== undefined ? row.end : null,
        id: row.id || undefined,
        sku: row.sku,
        options: Object.fromEntries(pairs),
        color_hex: pairs.some(([k]) => isColor(k)) ? (row.color ?? null) : null,
        price: numeric(row.price),
        stock: numeric(row.stock),
        photo: pics.findIndex((p) => p.key === row.pic) + 1 || null,
      });
    }
    body.append(
      "payload",
      JSON.stringify({
        name: f.get("name"),
        barcode: String(f.get("barcode")??"").trim()||null,
        description: f.get("description"),
        category_id: category || null,
        revision: item?.revision,
        is_available: ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null)?.value === "publish",
        sale_price: rows.length ? null : (simple.sale ?? null),
        sale_starts_at: rows.length ? null : (simple.start ?? null),
        sale_ends_at: rows.length ? null : (simple.end ?? null),
        price: rows.length ? null : numeric(price),
        stock: rows.length ? null : numeric(stock),
        discount_price: rows.length
          ? null
          : numeric(String(f.get("old") ?? "")) || null,
        variants,
        gallery: pics.filter((p) => !p.file).map((p) => p.key),
      }),
    );
    void change(item?.id ? "products/" + item.id : "products", "POST", body);
  }
  return (
    <dialog
      className="editor"
      ref={(el) => {
        el?.showModal();
      }}
      onClose={close}
      onCancel={(e) => {
        if (busy || preparing) e.preventDefault();
      }}
    >
      {preparing && <Loader size="full" label="آماده‌سازی عکس" />}
      <form inert={busy || preparing} onSubmit={save}>
        <div className="row">
          <h2>{item?.id ? "ویرایش محصول" : "محصول جدید"}</h2>
          <button
            type="button"
            className="light"
            disabled={busy}
            onClick={close}
          >
            بستن ×
          </button>
        </div>
        <label>بارکد محصول (اختیاری)<input ref={barcodeField} name="barcode" dir="ltr" maxLength={64} defaultValue={item?.barcode??""}/></label>
        <ScanCode accept={value=>{if(barcodeField.current)barcodeField.current.value=value}}/>
        <label>نام محصول
          <input
            ref={title} name="name"
            required
            maxLength={150}
            defaultValue={item?.name}
          />
        </label>
        <div className="line">
          <select
            aria-label="دسته‌بندی"
            value={category}
            onChange={(e) => choose(Number(e.target.value))}
          >
            <option value={0}>بدون دسته‌بندی</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="button" className="light" onClick={() => open(true)}>
            ＋ دسته
          </button>
        </div>
        <div>
          <div className="row">
            <strong>گالری · {number(pics.length)} از ۱۲</strong>
            {picker()}
            {vision && pics.some(p=>p.file) && <button className="light" type="button" onClick={suggest}>پیشنهاد نام و توضیح از عکس · پیش از ثبت بررسی کنید</button>}
          </div>
          <small>
            عکس اول تصویر اصلی است. عکس‌های بزرگ خودکار کوچک می‌شوند.
          </small>
          <div className="chips">
            {pics.map((p, i) => (
              <div className="tile" key={p.key}>
                <Thumb pic={p} />
                <button
                  type="button"
                  aria-label={"حذف عکس " + (i + 1)}
                  onClick={() => {
                    setPics(pics.filter((a) => a !== p));
                    setRows(
                      rows.map((r) =>
                        r.pic === p.key ? { ...r, pic: undefined } : r,
                      ),
                    );
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
        {!rows.length && (
          <>
            {amounts(price, stock)}
            <SaleFields
              value={simple}
              change={(patch) => setSimple((prev) => ({ ...prev, ...patch }))}
            />
            {item?.discount_price != null && (
              <label>
                قیمت قبل از تخفیف (اختیاری)
                <PriceInput name="old" value={oldPrice} onPrice={setOldPrice} />
              </label>
            )}
          </>
        )}
        {rows.map((r, i) => (
          <section className="variant" key={r.key}>
            <div className="row">
              <strong>تنوع {number(i + 1)}</strong>
              <button
                className="danger"
                type="button"
                onClick={() => {
                  if (confirm("این تنوع حذف شود؟"))
                    setRows(rows.filter((_, j) => i !== j));
                }}
              >
                حذف تنوع
              </button>
            </div>
            {!r.props.some(([k]) => isColor(k)) && r.props.length < 12 && (
              <button
                type="button"
                className="light"
                onClick={() =>
                  patch(i, {
                    props: [...r.props.filter(([k, v]) => k || v), ["رنگ", ""]],
                    color: undefined,
                  })
                }
              >
                ＋ انتخاب رنگ
              </button>
            )}
            {r.props.map((pair, j) => (
              <div className="line" key={j}>
                {pair.map((text, k) => (
                  <input
                    key={k}
                    required
                    maxLength={k ? 80 : 50}
                    aria-label={k ? "مقدار ویژگی" : "نام ویژگی"}
                    placeholder={k ? "مثلاً آبی" : "مثلاً رنگ"}
                    value={text}
                    onChange={(e) =>
                      patch(i, {
                        ...(isColor(pair[0])
                          ? {
                              color:
                                k === 1
                                  ? (colorCode(e.target.value) ??
                                    (pair[1].startsWith("#") ||
                                    !colorCode(pair[1])
                                      ? r.color
                                      : undefined))
                                  : undefined,
                            }
                          : {}),
                        props: r.props.map((p, n) =>
                          n === j
                            ? p.map((v, m) => (m === k ? e.target.value : v))
                            : p,
                        ),
                      })
                    }
                  />
                ))}
                {r.props.length > 1 && (
                  <button
                    type="button"
                    className="light"
                    aria-label="حذف ویژگی"
                    onClick={() =>
                      patch(i, { props: r.props.filter((_, n) => n !== j) })
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            {r.props.map(([key, name], j) => {
              if (!isColor(key)) return null;
              const selected = r.color ?? colorCode(name);
              function choose(hex: string, title: string) {
                patch(i, {
                  color: hex,
                  props: r.props.map((pair, n) =>
                    j === n ? [key, title] : pair,
                  ),
                });
              }
              return (
                <div key={j}>
                  <div
                    className="colorDots"
                    role="group"
                    aria-label="رنگ‌های آماده"
                  >
                    {palette.map(([title, hex]) => (
                      <button
                        key={title}
                        type="button"
                        title={title}
                        aria-label={title}
                        aria-pressed={selected?.toUpperCase() === hex}
                        onClick={() => choose(hex, title)}
                      >
                        <span style={{ backgroundColor: hex }} />
                      </button>
                    ))}
                  </div>
                  <label className="customColor">
                    <input
                      aria-label="انتخاب رنگ دلخواه"
                      type="color"
                      value={selected ?? "#000000"}
                      onChange={(e) =>
                        choose(
                          e.target.value,
                          !name ||
                            name.startsWith("#") ||
                            palette.some(([title]) => title === name)
                            ? e.target.value
                            : name,
                        )
                      }
                    />
                    رنگ دلخواه {selected && <bdi>{selected}</bdi>}
                  </label>
                  <small>
                    نام رنگ را می‌توانید در کادر مقدار ویژگی تغییر دهید.
                  </small>
                </div>
              );
            })}
            {r.props.length < 12 && (
              <button
                className="light"
                type="button"
                onClick={() => patch(i, { props: [...r.props, ["", ""]] })}
              >
                ＋ ویژگی دیگر
              </button>
            )}
            {amounts(r.price, r.stock, i)}
            <SaleFields
              variant
              value={r}
              change={(values) => patch(i, values)}
            />
            <small>عکس این تنوع (اختیاری) · برای لغو دوباره لمس کنید</small>
            <div className="chips">
              {pics.map((p, j) => (
                <button
                  type="button"
                  key={p.key}
                  className="thumb"
                  aria-label={"انتخاب عکس " + (j + 1)}
                  aria-pressed={p.key === r.pic}
                  onClick={() =>
                    patch(i, { pic: r.pic === p.key ? undefined : p.key })
                  }
                >
                  <Thumb pic={p} />
                </button>
              ))}
              {picker(i)}
            </div>
          </section>
        ))}
        {rows.length < 100 && (
          <button
            type="button"
            className="light"
            onClick={() => {
              const last = rows.at(-1);
              setRows([
                ...rows,
                {
                  key: "new-" + serial.current++,
                  props: last ? last.props.map(([k]) => [k, ""]) : [["", ""]],
                  price: last?.price ?? price,
                  stock: last?.stock ?? stock,
                },
              ]);
            }}
          >
            {rows.length
              ? "＋ تنوع بعدی"
              : "＋ افزودن تنوع (رنگ، سایز، جنس و …)"}
          </button>
        )}
        <label>
          توضیحات
          <textarea ref={description} name="description" defaultValue={item?.description ?? ""} />
          <button type="button" className="light" onClick={()=>{
            if(!description.current || !title.current?.value)return;
            if(description.current.value && !confirm("توضیحات فعلی جایگزین شود؟"))return;
            const options=new Map<string,Set<string>>();
            rows.filter(r=>Number(numeric(r.stock))>0).forEach(r=>r.props.forEach(([key,value])=>{
              if(key&&value)options.set(key,new Set([...(options.get(key)??[]),value]));
            }));
            description.current.value=[title.current.value,...Array.from(options,([k,values])=>k+"‌های موجود · "+[...values].join("، ")),"برای راهنمایی بیشتر از گفت‌وگو با فروشنده استفاده کنید."].join("\n").slice(0,2000);
          }}>ساخت توضیح از ویژگی‌ها</button>
        </label>

        {!!item?.id && (
          <button className="danger"
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm("محصول به سطل زباله منتقل شود؟ بعداً می‌توانید آن را بازیابی کنید."))
                void change("products/" + item.id, "DELETE", {revision:item.revision});
            }}
          >
            انتقال به سطل زباله
          </button>
        )}
        <footer>
          {(issue || error) && <p role="alert">{issue || error}</p>}
          <div className="saveProduct">
            <button disabled={busy} value={item?.is_available?"publish":"draft"}>{busy?<Loader size="compact" label="ذخیره محصول"/>:item?.is_available?"ذخیره تغییرات":"ذخیره پیش‌نویس"}</button>
            <button disabled={busy} className={item?.is_available?"light":""} value={item?.is_available?"draft":"publish"}>{item?.is_available?"تبدیل به پیش‌نویس":"انتشار"}</button>
          </div>
        </footer>
      </form>
      {manage && (
        <Categories
          items={categories}
          close={() => open(false)}
          changed={(list, selected) => {
            updateCategories(list);
            if (selected) {
              choose(selected);
              open(false);
            } else if (!list.some((c) => c.id === category)) choose(0);
          }}
        />
      )}
    </dialog>
  );
}
