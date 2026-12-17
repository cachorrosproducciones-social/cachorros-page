import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckoutFlow } from "@/components/checkout-flow";
import { requireBuyer } from "@/lib/auth";
import { getEventBySlug } from "@/lib/catalog";
import { eventLong } from "@/lib/format";
import { getOffer } from "@/lib/orders";

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = { title: "Sacá tu entrada" };
export const dynamic = "force-dynamic";

export default async function BuyPage({ params }: Props) {
  const { slug } = await params;
  const e = await getEventBySlug(slug);
  if (!e) notFound();
  // Cuenta con correo verificado y aceptación vigente (REQ-02). Sin sesión, vuelve acá después de ingresar.
  const { supabase } = await requireBuyer(`/comprar/${slug}`);
  await supabase.rpc("expire_stale_orders"); // libera reservas vencidas antes de mostrar cupo (idempotente)

  const offer = e.saleStatus === "a_la_venta" ? await getOffer(slug) : null;
  if (!offer) {
    const msg =
      e.saleStatus === "agotado" ? "Se agotaron las entradas. Si se libera alguna, la vas a ver en la ficha."
      : e.saleStatus === "pausada" ? "La venta está pausada por el momento."
      : e.saleStatus === "cancelado" ? "Esta fecha se canceló."
      : e.saleStatus === "finalizado" ? "Esta fecha ya pasó."
      : e.saleStatus === "a_la_venta" ? "Se agotaron las entradas. Si se libera alguna, la vas a ver en la ficha."
      : "Todavía no empezó la venta de esta fecha.";
    return (
      <div className="page" style={{ maxWidth: 640 }}>
        <h1 className="display d-l">{e.title}</h1>
        <p className="lead">{msg}</p>
        <Link className="btn btn--ghost" href={`/eventos/${e.slug}`}>Volver al evento</Link>
      </div>
    );
  }
  return (
    <div className="page">
      <p className="crumbs"><Link href={`/eventos/${e.slug}`}>← {e.title}</Link></p>
      <CheckoutFlow
        event={{ title: e.title, when: eventLong(e.startsAt), place: [e.venue, e.city].join(", "), photo: e.photo, photoAlt: e.photoAlt, photoPosition: e.photoPosition }}
        eventId={offer.eventId} batchId={offer.batchId} batchLabel={`${offer.typeName} · ${offer.batchName}`} unitCents={offer.priceCents} maxQty={offer.maxQty} available={offer.available}
      />
    </div>
  );
}
