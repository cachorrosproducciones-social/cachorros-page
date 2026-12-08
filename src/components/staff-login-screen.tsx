import Image from "next/image";
import Link from "next/link";
import { StaffLoginForm } from "./staff-login-form";

/**
 * Pantalla de ingreso del personal (cookie del panel, aparte de la del sitio). La usan el ingreso del panel (/admin/ingresar)
 * y el de la puerta (/puerta): la cuenta es la misma y el rol decide adónde lleva después.
 */
export function StaffLoginScreen({ next, tag, claim, detail, cta, door = false }: { next: string; tag: string; claim: string; detail: string; cta: string; door?: boolean }) {
  return (
    <div className="door-in">
      <div className="door-in__brand">
        <div className="door-in__mark">
          <Image src="/brand/huella.png" alt="Cachorros Producciones" width={120} height={108} unoptimized priority />
          <Image src="/brand/lettering.png" alt="" width={420} height={58} unoptimized priority />
        </div>
        <div className="door-in__claim">
          <span className="door-in__tag">{tag}</span>
          <p aria-hidden="true">{claim}</p>
          <small>{detail}</small>
        </div>
      </div>
      <div className="door-in__form">
        <div className="door-in__card">
          <h1>Ingreso del personal</h1>
          <p>Entrá con tu cuenta del equipo. Esta sesión es aparte de la del sitio: no cierra ni abre la de comprador.</p>
          <StaffLoginForm next={next} cta={cta} door={door} />
          <p className="door-in__aside">¿Buscás tus entradas? <Link prefetch={false} href="/ingresar">Ingresá desde el sitio</Link> con tu cuenta de comprador.</p>
        </div>
      </div>
    </div>
  );
}
