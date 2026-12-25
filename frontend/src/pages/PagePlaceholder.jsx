export default function PagePlaceholder({ title }) {
  return (
    <section className="page-shell section-space">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="muted mt-2">This page is being prepared.</p>
    </section>
  );
}
