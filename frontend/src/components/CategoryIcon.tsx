import { Dynamic } from "solid-js/web";
import { categoryIconBackground } from "../lib/format";
import { getCategoryIcon } from "../lib/category-icons";

export default function CategoryIcon(props: {
  label?: string;
  icon?: string;
  colour?: string;
  size?: number;
}) {
  const icon = () => getCategoryIcon(props.icon, props.label);
  return (
    <span
      class="category-icon"
      style={{ "--category-colour": categoryIconBackground(props.colour) }}
      role="img"
      aria-label={props.label ?? "Category"}
      title={props.label}
    >
      <Dynamic component={icon()} size={props.size ?? 17} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}
