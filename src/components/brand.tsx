import Image from "next/image";
import Link from "next/link";

export function Brand({ href = "/", prefetch }: { href?: string; prefetch?: boolean }) {
  return (
    <Link href={href} prefetch={prefetch} className="brand" aria-label="Cachorros Producciones, inicio">
      <Image className="huella" src="/brand/huella-sm.png" alt="" width={34} height={31} unoptimized priority />
      <Image className="letras" src="/brand/lettering-sm.png" alt="" width={116} height={16} unoptimized priority />
    </Link>
  );
}
