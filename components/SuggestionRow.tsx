import type { ReactNode } from "react";

/** A heading with product cards: 2 in a row on phones, 4 on bigger screens. */
export default function SuggestionRow({ title, highlight, text, children }: {
  title: string;
  highlight: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-6 border-t border-[#D4AF37]/25 pt-6 font-outfit">
      <h2 className="text-center text-2xl uppercase tracking-wider text-[#1A1A1A] sm:text-3xl">
        {title} <span className="text-[#9c7d23]">{highlight}</span>
      </h2>
      <p className="mt-1.5 text-center text-sm text-[#1A1A1A]/70">{text}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3 sm:gap-4 [&>*]:!h-auto [&>*]:w-[calc((100%-12px)/2)] md:[&>*]:w-[calc((100%-48px)/4)]">
        {children}
      </div>
    </section>
  );
}
