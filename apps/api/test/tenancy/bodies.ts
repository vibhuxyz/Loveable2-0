const UNSPLASH_PHOTO = {
  id: "probe-photo",
  description: null,
  width: 10,
  height: 10,
  smallUrl: "https://images.unsplash.com/probe-small",
  regularUrl: "https://images.unsplash.com/probe-regular",
  downloadLocation: "https://api.unsplash.com/photos/probe/download",
  attribution: {
    photographerName: "Probe",
    photographerUrl: "https://unsplash.com/@probe",
    photoUrl: "https://unsplash.com/photos/probe",
  },
};

const BODY_BY_ROUTE: Readonly<Record<string, unknown>> = {
  "POST /approval/:id": { status: "APPROVED" },
  "POST /session/:id/merge/resolve": { resolutions: [{ path: "probe.txt", side: "main" }] },
  "PUT /session/:id": { effort: "low" },
  "POST /asset-requests/:id/slots/:slotId/unsplash": { photo: UNSPLASH_PHOTO },
  "POST /v1/projects/:id/domains": { hostname: "shop.example.com" },
};

export function bodyFor(method: string, path: string): unknown {
  return BODY_BY_ROUTE[`${method.toUpperCase()} ${path}`] ?? {};
}
