import { Classic } from "loading-dev";

const sizes = { xs: 12, sm: 16, md: 20, lg: 28 };

/**
 * The project's one loading indicator, in the text colour. It is decorative, so
 * say what is loading in text or with `aria-busy` on the control around it.
 */
export default function Spinner({ size = "sm" }: { size?: keyof typeof sizes }) {
  return <Classic size={sizes[size]} />;
}
