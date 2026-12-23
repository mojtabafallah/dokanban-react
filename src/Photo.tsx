import { imageUrl, type Product } from "./api";
export function Photo({ item }: { item: Product }) {
  const path = item.images[0]?.image_path;
  return path ? (
    <img className="photo" src={imageUrl(path)} alt={item.name} />
  ) : (
    <div className="photo blank">{item.name.slice(0, 1)}</div>
  );
}
