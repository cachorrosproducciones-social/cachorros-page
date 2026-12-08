import { NextResponse, type NextRequest } from "next/server";
import { endDoorSession } from "@/lib/door-station-auth";
import { isSameOrigin, requestOrigin } from "@/lib/origin";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers, request.nextUrl.protocol)) return new NextResponse("Origen no permitido", { status: 403 });
  if (!(await endDoorSession())) return new NextResponse("No se pudo cerrar la sesión. Probá de nuevo.", { status: 503 });
  const base = requestOrigin(request.headers, request.nextUrl.protocol) ?? request.nextUrl.origin;
  return NextResponse.redirect(new URL("/puerta", base), 303);
}
