import { imageUrl, type Product } from "./api";
export function Photo({ item, index = 0 }: { item: Product; index?: number }) {
  const path = (item.images[index] ?? item.images[0])?.image_path;
  return path ? (
    <img className="photo" src={imageUrl(path)} alt={item.name} />
  ) : (
    <div className="photo blank">{item.name.slice(0, 1)}</div>
  );
}
