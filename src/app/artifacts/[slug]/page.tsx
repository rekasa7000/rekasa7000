import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { Piano } from "@/components/artifacts/piano";
import { Matrix } from "@/components/artifacts/matrix";
import { Snake } from "@/components/artifacts/snake";
import { Farm } from "@/components/artifacts/farm";

const artifacts: Record<string, React.ComponentType> = {
  piano: Piano,
  matrix: Matrix,
  snake: Snake,
  farm: Farm,
};

export function generateStaticParams() {
  return Object.keys(artifacts).map((slug) => ({ slug }));
}

export default async function ArtifactPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const Component = artifacts[slug];
  if (!Component) notFound();

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-primary)", color: "var(--text-primary)" }}>
      <div
        className="flex items-center justify-between px-6 py-4 border-b"
        style={{ borderColor: "var(--border-color)" }}
      >
        <Link href="/" className="flex items-center gap-3 group">
          <Image src="/logo.svg" alt="Regee Casaña logo" width={28} height={28} className="brand-logo" unoptimized />
          <span className="nav-link meta-label inline-flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Back home
          </span>
        </Link>
        <span className="meta-label">Playground / {slug}</span>
      </div>
      <Component />
    </div>
  );
}
