import Image from "next/image";

/**
 * La foto de un evento suele ser un flyer con texto: se muestra SIEMPRE entera, con su proporción real, sin recortes,
 * velos ni sellos encima. La caja toma la forma de la imagen; el tope de alto lo pone CSS (`.flyer`).
 * `width`/`height` solo son el requisito de next/image: el tamaño final sale del archivo.
 */
export function EventPhoto({ src, alt, priority, className = "" }: { src: string; alt: string; priority?: boolean; className?: string }) {
  return (
    <div className={`flyer ${className}`.trim()}>
      <Image src={src} alt={alt} width={900} height={1600} unoptimized priority={priority} />
    </div>
  );
}
