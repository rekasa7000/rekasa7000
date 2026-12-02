import Link from "next/link";
import { FileText } from "lucide-react";
import { Carlos } from "@/components/carlos";

/** 404: Carlos knocked the pot over. A front (Carlos) over a plain back (where to go instead). */
export default function NotFound() {
  return (
    <main id="main" className="hp lost">
      <div className="lost-inner">
        <Carlos pose="oops" size={200} className="lost-carlos" />
        <h1 className="hp-title">Carlos knocked it over.</h1>
        <p className="hp-lead lost-lead">
          This page was never planted, or it was on a shelf Carlos could reach. He says it wasn&apos;t him.
        </p>
        <div className="doors lost-doors">
          <Link href="/" className="door door-primary">
            Back home
          </Link>
          <Link href="/#work" className="door">
            Selected work
          </Link>
          <Link href="/resume" className="door">
            <FileText className="w-4 h-4" aria-hidden="true" /> Résumé
          </Link>
        </div>
      </div>
    </main>
  );
}
