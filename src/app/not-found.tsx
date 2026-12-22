import Link from "next/link";
import { Container } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <Container className="py-24 text-center">
      <p className="font-display text-8xl font-black text-f1">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold">Off track</h1>
      <p className="mt-2 text-mute">We couldn&apos;t find that page, athlete or team.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/" className="rounded-xl bg-f1 px-5 py-2.5 font-semibold text-white hover:bg-red-600">Home</Link>
        <Link href="/search" className="rounded-xl border border-ink-500 px-5 py-2.5 font-semibold hover:bg-ink-800">Search</Link>
      </div>
    </Container>
  );
}
