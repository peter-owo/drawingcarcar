const origin = "https://peter-owo.github.io";
export default {
  async fetch(req, { DB }) {
    const reply = (v, status = 200) =>
      Response.json(v, {
        status,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Cache-Control": "no-store",
        },
      });
    if (new URL(req.url).pathname != "/progress")
      return Response.redirect(origin + "/drawingcarcar/");
    const cols = 'id,done,by_name AS "by",rev';
    if (req.method === "GET")
      return reply(
        (await DB.prepare("SELECT " + cols + " FROM progress").all()).results,
      );
    if (req.method !== "POST" || req.headers.get("Origin") !== origin)
      return reply({}, 403);
    const v = await req.json().catch(() => null);
    if (
      !v ||
      !/^[a-z0-9-]{1,42}$/.test(v.id) ||
      typeof v.id !== "string" ||
      typeof v.done !== "boolean" ||
      typeof v.by !== "string" ||
      v.by.length > 60 ||
      !Number.isSafeInteger(v.rev) ||
      v.rev < 0
    )
      return reply({}, 400);
    const result = await (
      v.rev === 0
        ? DB.prepare(
            "INSERT INTO progress VALUES(?,?,?,1) ON CONFLICT DO NOTHING RETURNING " +
              cols,
          ).bind(v.id, +v.done, v.by.trim())
        : DB.prepare(
            "UPDATE progress SET done=?,by_name=?,rev=rev+1 WHERE id=? AND rev=? RETURNING " +
              cols,
          ).bind(+v.done, v.by.trim(), v.id, v.rev)
    ).first();
    return result
      ? reply(result)
      : reply(
          await DB.prepare("SELECT " + cols + " FROM progress WHERE id=?")
            .bind(v.id)
            .first(),
          409,
        );
  },
};
