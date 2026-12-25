import { MobileDock } from "./MobileDock";
import { Loader } from "./Loader";
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ArrowRight, LocateFixed, MapPin, Navigation, Search, ShoppingBag, Store } from "lucide-react";
import { api, imageUrl, number, digits } from "./api";
import { distanceKm, parsePlace, type Place, type Point } from "./geo";
import "./nearby.css";

type Shop = { goods?: {id:number;variant:number|null;name:string;label:string;price:number;image?:string}[]; slug: string; name: string; logo: string | null; address: string | null; count: number; map: string | null };
type Marker = { slug: string; name: string; place?: Place };
const empty: Marker[] = [];

function MapView({ point, stores = empty, select, focus, onShop }: {
  point?: Point; stores?: Marker[]; select: (p: Point) => void; focus?: Place; onShop?: (slug: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const [tileError, setError] = useState(false);
  const initial = useRef(false);
  useEffect(() => {
    const view = L.map(root.current!, { scrollWheelZoom: false }).setView([32.4, 53.7], 5);
    map.current = view;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(view).on("tileerror", () => setError(true));
    const observer = new ResizeObserver(() => view.invalidateSize());
    observer.observe(root.current!);
    return () => { observer.disconnect(); view.remove(); map.current = null; initial.current = false; };
  }, []);
  useEffect(() => {
    const view = map.current!;
    const click = (e: L.LeafletMouseEvent) => {
      const {lat, lng} = e.latlng.wrap();
      select([lat, lng]);
    };
    view.on("click", click);
    return () => { view.off("click", click); };
  }, [select]);
  useEffect(() => {
    const view = map.current!;
    const layer = L.layerGroup().addTo(view);
    const points: Point[] = [];
    for (const shop of stores) {
      if (!shop.place) continue;
      const { point: position, approximate } = shop.place;
      points.push(position);
      const label = document.createElement("span");
      label.textContent = shop.name + (approximate ? " · محدوده تقریبی" : "");
      const marker = L.marker(position, {
        icon: L.divIcon({ className: "shopMarker" + (approximate ? " estimated" : ""), html: "●", iconSize: [32,32] }),
        title: label.textContent, alt: label.textContent,
      }).addTo(layer).bindTooltip(label, { direction: "top", offset: [0,-15] });
      marker.on("click", () => onShop?.(shop.slug));
    }
    if (!initial.current && points.length && !point) {
      view.fitBounds(points, { maxZoom: 14, padding: [36,36] });
      initial.current = true;
    }
    if (point) L.circleMarker(point, {
      radius: 9, weight: 3, color: "white", fillColor: "#1755eb", fillOpacity: 1, interactive: false,
    }).addTo(layer);
    return () => { layer.remove(); };
  }, [stores, point, onShop]);
  useEffect(() => {
    if (focus) map.current!.setView(focus.point, focus.approximate ? 14 : 17);
    else if (point) map.current!.setView(point, Math.max(map.current!.getZoom(), 14));
  }, [point, focus]);
  return <>
    <div className="nearMap" dir="ltr" ref={root} aria-label="نقشه و انتخاب نقطه" />
    {tileError && <small role="status">بخشی از نقشه بارگیری نشد. اتصال اینترنت را بررسی کنید.</small>}
  </>;
}

function Locate({ choose }: { choose: (p: Point) => void }) {
  const [message, set] = useState("");
  const [busy, wait] = useState(false);
  function locate() {
    if (!window.isSecureContext || !navigator.geolocation) {
      set("برای دریافت خودکار موقعیت، صفحه را با HTTPS باز کنید یا روی نقشه بزنید.");
      return;
    }
    wait(true);
    set("");
    navigator.geolocation.getCurrentPosition(({coords}) => {
      wait(false);
      choose([coords.latitude, coords.longitude]);
      set("دقت تقریبی دستگاه " + number(Math.round(coords.accuracy)) + " متر");
    }, () => {
      wait(false);
      set("موقعیت دریافت نشد. دسترسی مکان را بررسی کنید یا روی نقشه بزنید.");
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }
  return <div className="locate">
    <button type="button" onClick={locate} disabled={busy}>
      {busy ? <Loader size="compact" label="دریافت موقعیت" /> : <><LocateFixed size={19} />موقعیت فعلی من</>}
    </button>
    {message && <small role="status">{message}</small>}
  </div>;
}

export function StoreLocation({ url }: { url?: string | null }) {
  const [value, set] = useState(url ?? "");
  const place = useMemo(() => parsePlace(value), [value]);
  function pin([lat,lng]: Point) {
    set("https://maps.google.com/?q=" + lat.toFixed(6) + "," + lng.toFixed(6));
  }
  return <div className="shopLocation">
    <label>موقعیت عمومی مغازه
      <input type="url" name="map_url" dir="ltr" maxLength={255} value={value}
        onChange={e => set(e.target.value)} placeholder="https://maps.google.com/?q=..." />
    </label>
    <details>
      <summary>انتخاب محل مغازه روی نقشه</summary>
      <small>روی ورودی مغازه بزنید و تغییرات را ذخیره کنید. این نقطه برای مشتریان نمایش داده می‌شود.</small>
      <Locate choose={pin} />
      <MapView point={place?.point} select={pin} />
    </details>
    {value && !place && <small>این لینک مختصات قابل خواندن ندارد. نقطه مغازه را روی نقشه انتخاب کنید.</small>}
    {place?.approximate && <small>فقط محدوده محله مشخص است. برای مسیریابی، نقطه دقیق مغازه را انتخاب کنید.</small>}
  </div>;
}

export default function Nearby() {
  const [point, setPoint] = useState<Point>();
  const [query, search] = useState("");
  const [radius, setRadius] = useState(5);
  const [focus, show] = useState<Place>();
  const [selected, highlight] = useState("");
  const [data, set] = useState<{query: string; shops: Shop[]}>();
  const [error, fail] = useState("");
  const [retry, refresh] = useState(0);
  const [goods,findGoods]=useState(false);
  const [limit,cap]=useState("");
  const term = new URLSearchParams({q:query.trim(),...(goods?{goods:"1",max:limit}:{})}).toString();
  const back = new URLSearchParams(location.search).get("from");
  useEffect(() => { document.title = "اطراف من | دکان‌بان"; }, []);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      api<Shop[]>("public/nearby?" + term).then(shops => {
        if (active) { set({query: term, shops}); fail(""); }
      }).catch(e => { if (active) fail(e.message); });
    }, term ? 350 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [term, retry]);
  const all = useMemo(() => (data?.shops ?? []).map(shop => {
    const place = parsePlace(shop.map);
    return { ...shop, place, distance: point && place ? distanceKm(point, place.point) : undefined };
  }).sort((a,b) => (a.distance ?? Infinity) - (b.distance ?? Infinity)), [data, point]);
  const results = useMemo(() => all.filter(shop => !point || !radius ||
    (shop.distance !== undefined && shop.distance <= radius)), [all, point, radius]);
  function choose(p: Point) {
    setPoint(p); show(undefined); highlight("");
  }
  function selectShop(slug: string) {
    highlight(slug);
    document.getElementById("near-" + slug)?.scrollIntoView({block:"center", behavior:"smooth"});
  }
  return <main className="nearby">
    <MobileDock page="nearby" from={back} query={query} onSearch={search} />
    <header>
      <a aria-label="بازگشت" href={back && /^[\w-]+$/.test(back) ? "/shop/" + back : "/explore"}><ArrowRight /></a>
      <h1>اطراف من</h1><a href="/explore">اکسپلور</a>
    </header>
    <div className="chips">
      <button aria-pressed={!goods} className={goods?"light":""} onClick={()=>findGoods(false)}>فروشگاه‌ها</button>
      <button aria-pressed={goods} className={goods?"":"light"} onClick={()=>findGoods(true)}>کجا پیدا می‌شه؟</button>
    </div>
    {goods && <label>سقف قیمت به تومان (اختیاری)<input inputMode="numeric" placeholder="بدون محدودیت" value={limit?number(+limit):""} onChange={e=>cap(digits(e.target.value).replace(/\D/g,"").slice(0,12))}/></label>}
    <div className="shopSearch"><Search size={20} /><input type="search" maxLength={80} aria-label="جستجوی مغازه" placeholder={goods?"مثلاً کفش نایک ۴۱":"نام مغازه، محله یا محصول"} value={query} onChange={e => search(e.target.value)} /></div>
    <section className="locationBox">
      <Locate choose={choose} />
      <p>{point ? "نقطه آبی مبنای فاصله‌هاست. برای تغییر، روی نقشه بزنید." : "موقعیتتان را بگیرید یا محل دلخواه را روی نقشه انتخاب کنید."}</p>
      <MapView point={point} stores={results} select={choose} focus={focus} onShop={selectShop} />
      {point && <div className="rangeOptions" aria-label="شعاع جستجو">
        {[1,3,5,10,0].map(r => <button key={r} className={r === radius ? "" : "light"} aria-pressed={r === radius} onClick={() => setRadius(r)}>{r ? number(r) + " کیلومتر" : "همه"}</button>)}
      </div>}
      <small>فاصله‌ها مستقیم‌اند. موقعیت شما در دکان‌بان ذخیره نمی‌شود. نقشه از OpenStreetMap بارگیری می‌شود.</small>
      {point && <button className="light clearLocation" onClick={() => { setPoint(undefined); show(undefined); setRadius(5); }}>پاک کردن موقعیت</button>}
    </section>
    <div id="nearbyResults" />
    {error ? <p role="alert">{error} <button onClick={() => { fail(""); refresh(n=>n+1); }}>تلاش مجدد</button></p>
      : data?.query !== term ? <Loader label="جستجوی فروشگاه‌ها" /> : <>
        <h2>{point && radius ? "مغازه‌های نزدیک" : "همه مغازه‌ها"} · {number(results.length)}</h2>
        {!!point && !!radius && all.some(s => !s.place) && <button className="light" onClick={() => setRadius(0)}>نمایش همه، شامل مغازه‌های بدون موقعیت</button>}
        {!results.length && <p role="status">مغازه‌ای پیدا نشد. {point && !!radius && <button className="light" onClick={() => setRadius(0)}>حذف محدودیت فاصله</button>}</p>}
        <div className="nearList">
          {results.map(shop => <article id={"near-" + shop.slug} key={shop.slug} className={selected === shop.slug ? "selected" : ""}>
            <header>
              {shop.logo ? <img src={imageUrl(shop.logo)} alt="" /> : <Store size={32} />}
              <div><strong>{shop.name}</strong><small>{number(shop.count)} محصول</small></div>
              {shop.distance !== undefined && <b>{shop.place?.approximate && "حدود "}{shop.distance < 1 ? number(Math.round(shop.distance*1000)) + " متر" : number(+shop.distance.toFixed(1)) + " کیلومتر"}</b>}
            </header>
            <p>{shop.address || "نشانی ثبت نشده"}</p>
            {shop.goods && <div className="goodsStrip">{shop.goods.map(g=>
              <a key={g.id} href={"/shop/"+shop.slug+"?product="+g.id+(g.variant?"&variant="+g.variant:"")}>
                {g.image && <img loading="lazy" src={imageUrl(g.image)} alt=""/>}
                <strong>{g.name}</strong><small>{g.label}</small><b>{number(g.price)} تومان</b>
              </a>)}</div>}
            {shop.place ? <div className="placeActions">
              <button className="light" onClick={() => {
                highlight(shop.slug); show({...shop.place!});
                document.querySelector(".nearMap")?.scrollIntoView({block:"center",behavior:"smooth"});
              }}><MapPin size={17} />{shop.place.approximate ? "محدوده تقریبی محله" : "نمایش روی نقشه"}</button>
              {!shop.place.approximate && <a target="_blank" rel="noopener noreferrer" href={"https://www.google.com/maps/dir/?api=1&destination=" + shop.place.point.join(",")}><Navigation size={17} />مسیریابی</a>}
            </div> : <small>موقعیت ثبت نشده</small>}
            <a className="button" href={"/shop/" + encodeURIComponent(shop.slug)}><ShoppingBag size={18} />ورود به فروشگاه و خرید</a>
          </article>)}
        </div>
      </>}
  </main>;
}
