const ALLOWED_ORIGIN = "https://rare-roster-website.onrender.com";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (request.method === "GET") {
      return Response.json({ service: "RARE ROSTER enquiry API", status: "ready" }, { headers });
    }

    if (request.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405, headers });
    }

    if (origin !== ALLOWED_ORIGIN) {
      return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
    }

    try {
      const form = await request.formData();
      if (String(form.get("_gotcha") || "").trim()) {
        return Response.json({ ok: true }, { status: 200, headers });
      }

      const type = String(form.get("_form") || "").trim();
      const allowedTypes = ["Brand enquiry", "Creator application", "Message"];
      if (!allowedTypes.includes(type)) {
        return Response.json({ error: "Invalid enquiry type" }, { status: 400, headers });
      }

      const fields = {};
      for (const [key, value] of form.entries()) {
        if (key === "_gotcha" || key === "_form") continue;
        fields[key] = String(value).slice(0, 10000);
      }

      if (!fields.email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fields.email)) {
        return Response.json({ error: "A valid email address is required" }, { status: 400, headers });
      }

      await env.DB.prepare(
        "CREATE TABLE IF NOT EXISTS enquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, enquiry_type TEXT NOT NULL, name TEXT, company TEXT, email TEXT NOT NULL, phone TEXT, fields_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))"
      ).run();

      const name = fields.name || fields.contact || "";
      const company = fields.company || "";
      const phone = fields.phone || "";

      const result = await env.DB.prepare(
        "INSERT INTO enquiries (enquiry_type, name, company, email, phone, fields_json) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(type, name, company, fields.email, phone, JSON.stringify(fields)).run();

      return Response.json({ ok: true, id: result.meta?.last_row_id ?? null, message: "Enquiry saved successfully." }, { status: 201, headers });
    } catch (error) {
      return Response.json({ error: "Unable to save enquiry. Please try again." }, { status: 500, headers });
    }
  }
};