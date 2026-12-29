type Props = { titulo: string };

export default function EmConstrucao({ titulo }: Props) {
  return (
    <section className="flex min-h-[50vh] flex-col items-center justify-center gap-2 rounded-xl border border-borda bg-superficie p-6 text-center">
      <h2 className="text-xl font-semibold">{titulo}</h2>
      <p className="text-texto-suave">Em construção.</p>
    </section>
  );
}
