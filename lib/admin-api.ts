import "server-only";

export function denied(message = "You do not have permission to access this resource.") {
  return Response.json({ error: message }, { status: 403 });
}

export function doctorNotLinked() {
  return Response.json(
    { error: "This doctor account is not linked to a doctor profile. Ask an administrator to configure it." },
    { status: 403 }
  );
}

export function bodyError(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

export async function readJsonObject(request: Request) {
  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return { response: bodyError("A JSON object is required.") } as const;
    }
    return { body: body as Record<string, unknown> } as const;
  } catch {
    return { response: bodyError("Invalid JSON request body.") } as const;
  }
}
