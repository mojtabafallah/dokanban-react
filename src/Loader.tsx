import { useContext, useState } from "react";
import { LoadingLogo } from "./loadingLogo";

const brand = "/brand/dokban.svg";
const boot = document.getElementById("bootLogo")?.getAttribute("src");

export function Loader({ size = "", label = "در حال بارگذاری" }: {
  size?: "" | "full" | "compact";
  label?: string;
}) {
  const logo = useContext(LoadingLogo) || boot || brand;
  const [failed, fallback] = useState("");
  return (
    <span className={"logoLoader " + size} role="status" aria-label={label}>
      <img className="loaderMark" src={failed === logo ? brand : logo}
        onError={() => fallback(logo)} alt="" />
    </span>
  );
}
