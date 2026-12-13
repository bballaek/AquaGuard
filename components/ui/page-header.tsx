import type { ReactNode } from "react";

/** The top of a page: an icon tile, the title, a line of description and a rule below. */
export default function PageHeader({
  description,
  icon,
  title,
}: {
  description?: string;
  icon?: ReactNode;
  title: string;
}) {
  return (
    <div className="flex w-full flex-col gap-1 border-b border-line pb-8">
      <div className="flex items-center gap-3">
        {icon && (
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-raised text-ink-secondary shadow-custom [&_svg]:size-5">
            {icon}
          </div>
        )}
        <h1 className="text-2xl font-semibold text-ink-primary">{title}</h1>
      </div>
      {description && <p className="text-ink-secondary">{description}</p>}
    </div>
  );
}
