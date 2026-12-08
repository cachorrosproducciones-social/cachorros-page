import { Brand } from "@/components/brand";
import { LinkButton } from "@/components/ui";
import { archivo } from "./fonts";
import "./(site)/disco.css";

export default function NotFound() {
  return (
    <div className={`shell ${archivo.variable}`}>
      <header className="appbar"><Brand /></header>
      <main id="contenido" className="page" style={{ maxWidth: 560 }}>
        <h1 className="display d-l">No encontramos esa página</h1>
        <p className="mute">Puede que el enlace esté viejo o que la fecha ya no esté publicada.</p>
        <div><LinkButton href="/eventos" icon="arrow">Ver próximas fechas</LinkButton></div>
      </main>
    </div>
  );
}
