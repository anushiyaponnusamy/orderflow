interface PagePlaceholderProps {
  title: string;
  description: string;
}

export function PagePlaceholder({
  title,
  description,
}: PagePlaceholderProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-indigo-600">
        OrderFlow
      </p>

      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        {title}
      </h1>

      <p className="mt-3 text-slate-600">{description}</p>

      <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
        This page will be implemented in the upcoming development phase.
      </p>
    </section>
  );
}
