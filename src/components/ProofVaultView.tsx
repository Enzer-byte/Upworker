"use client";

import React, { useMemo, useState } from "react";
import type { KnowledgeBase } from "@/lib/types";
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  SearchIcon,
  ShieldCheckIcon,
} from "@/components/Icons";

interface ProofVaultViewProps {
  knowledge: KnowledgeBase | null;
  isLoading: boolean;
  error: string | null;
}

export function ProofVaultView({
  knowledge,
  isLoading,
  error,
}: ProofVaultViewProps) {
  const [query, setQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const filteredCaseStudies = useMemo(() => {
    if (!knowledge) return [];
    const q = query.trim().toLowerCase();
    if (!q) return knowledge.case_studies;
    return knowledge.case_studies.filter((cs) =>
      [cs.title, cs.client ?? "", cs.esp ?? "", ...cs.metrics]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [knowledge, query]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-[#E5E3DC] bg-white p-8 text-center text-sm text-[#575652]">
        Loading verified proof vault...
      </div>
    );
  }

  if (error || !knowledge) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-sm text-[#B91C1C]">
        {error ?? "Unable to load the freelancer's knowledge base from /api/knowledge."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Freelancer Snapshot & Search */}
      <section className="rounded-xl border border-[#E5E3DC] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 font-mono text-[11px] font-medium text-[#0F766E]">
                <ShieldCheckIcon className="h-3.5 w-3.5" />
                Verified Source
              </span>
              <span className="font-mono text-xs text-[#575652] tabular-nums">
                {knowledge.freelancer.total_earnings} earned ·{" "}
                {knowledge.freelancer.completed_jobs} completed jobs
              </span>
            </div>
            <h2 className="mt-2 font-serif text-2xl tracking-tight text-[#141413]">
              {knowledge.freelancer.name} — Proof Vault
            </h2>
            <p className="mt-0.5 text-xs text-[#575652]">
              {knowledge.freelancer.headline}
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C8A82]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter case studies, metrics..."
              className="min-h-[40px] w-full rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#8C8A82] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]/25"
            />
          </div>
        </div>
      </section>

      {/* Case Studies */}
      <section aria-label="Verified Case Studies" className="space-y-3">
        <div className="flex items-baseline gap-2">
          <h3 className="font-serif text-xl tracking-tight text-[#141413]">
            Case Studies
          </h3>
          <span className="font-mono text-xs text-[#8C8A82] tabular-nums">
            ({filteredCaseStudies.length})
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filteredCaseStudies.map((cs) => (
            <article
              key={cs.id}
              className="flex flex-col justify-between rounded-xl border border-[#E5E3DC] bg-white p-4 transition-colors hover:border-[#D4D1C8]"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                    {cs.client ?? "Verified Client"}
                  </span>
                  {cs.esp && (
                    <span className="rounded border border-[#E5E3DC] bg-[#F2F0EB] px-2 py-0.5 font-mono text-[11px] text-[#141413]">
                      {cs.esp}
                    </span>
                  )}
                </div>
                <h4 className="mt-1.5 text-sm font-semibold text-[#141413]">
                  {cs.title}
                </h4>

                <ul className="mt-3 space-y-1.5">
                  {cs.metrics.map((metric, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-2 rounded-md border border-[#E5E3DC] bg-[#F9F8F6] px-2.5 py-1.5 text-xs text-[#141413]"
                    >
                      <span className="font-mono leading-relaxed">{metric}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(metric, `${cs.id}-m-${idx}`)}
                        title="Copy metric"
                        className="shrink-0 rounded p-1 text-[#575652] transition-colors hover:bg-white hover:text-[#141413]"
                      >
                        {copiedKey === `${cs.id}-m-${idx}` ? (
                          <CheckIcon className="h-3.5 w-3.5 text-[#0F766E]" />
                        ) : (
                          <CopyIcon className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              {(cs.contract_amount || cs.portfolio_url) && (
                <div className="mt-3 flex items-center justify-between border-t border-[#E5E3DC] pt-2.5 text-xs text-[#8C8A82]">
                  <span className="font-mono tabular-nums">
                    {cs.contract_amount ?? cs.dates ?? ""}
                  </span>
                  {cs.portfolio_url && (
                    <a
                      href={cs.portfolio_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
                    >
                      Portfolio
                      <ExternalLinkIcon className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Certifications */}
      <section aria-label="Verified Certifications" className="space-y-3">
        <div className="flex items-baseline gap-2">
          <h3 className="font-serif text-xl tracking-tight text-[#141413]">
            Certifications
          </h3>
          <span className="font-mono text-xs text-[#8C8A82] tabular-nums">
            ({knowledge.certifications.length})
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {knowledge.certifications.map((cert) => (
            <div
              key={cert.certification_id}
              className="flex items-start justify-between gap-3 rounded-xl border border-[#E5E3DC] bg-white p-4 transition-colors hover:border-[#D4D1C8]"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#0F766E]">
                  {cert.provider}
                </div>
                <h4 className="mt-0.5 text-sm font-semibold text-[#141413]">
                  {cert.name}
                </h4>
                <p className="mt-1 font-mono text-[11px] text-[#8C8A82] tabular-nums">
                  Issued {cert.issued} · Expires {cert.expires}
                </p>
              </div>
              {cert.credential_url && (
                <a
                  href={cert.credential_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#F9F8F6] px-2.5 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#D4D1C8] hover:bg-white"
                >
                  Verify
                  <ExternalLinkIcon className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Brand Experience */}
      <section aria-label="Brand Experience" className="space-y-3">
        <div className="flex items-baseline gap-2">
          <h3 className="font-serif text-xl tracking-tight text-[#141413]">
            Brand Experience
          </h3>
          <span className="font-mono text-xs text-[#8C8A82] tabular-nums">
            ({knowledge.brand_experience.length})
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {knowledge.brand_experience.map((brand, idx) => (
            <div
              key={`${brand.brand}-${idx}`}
              className="rounded-xl border border-[#E5E3DC] bg-white p-4 transition-colors hover:border-[#D4D1C8]"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#141413]">
                  {brand.brand}
                </h4>
                {brand.region && (
                  <span className="font-mono text-[11px] text-[#8C8A82]">
                    {brand.region}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#575652]">{brand.vertical}</p>
              <div className="mt-2.5 flex flex-wrap gap-1">
                {brand.stack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-[#E5E3DC] bg-[#F2F0EB] px-1.5 py-0.5 font-mono text-[10px] text-[#141413]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Client Testimonials */}
      <section aria-label="Client Testimonials" className="space-y-3">
        <div className="flex items-baseline gap-2">
          <h3 className="font-serif text-xl tracking-tight text-[#141413]">
            Client Testimonials
          </h3>
          <span className="font-mono text-xs text-[#8C8A82] tabular-nums">
            ({knowledge.testimonials.length})
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {knowledge.testimonials.map((t, idx) => (
            <blockquote
              key={idx}
              className="rounded-xl border border-[#E5E3DC] bg-white p-4 transition-colors hover:border-[#D4D1C8]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
                  {t.rating.toFixed(1)} ★ · {t.amount}
                </span>
                <span className="font-mono text-[11px] text-[#8C8A82]">
                  {t.dates}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-[#141413]">
                {t.job_title}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#575652]">
                &ldquo;{t.quote}&rdquo;
              </p>
              {t.endorsements.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {t.endorsements.map((e) => (
                    <span
                      key={e}
                      className="rounded-md border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 text-[11px] font-medium text-[#0F766E]"
                    >
                      {e}
                    </span>
                  ))}
                </div>
              )}
            </blockquote>
          ))}
        </div>
      </section>
    </div>
  );
}
