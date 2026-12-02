const twilio = require("twilio");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }
  try {
    const { token, messages } = JSON.parse(event.body || "{}");

    if (!process.env.STAFF_TOKEN || token !== process.env.STAFF_TOKEN) {
      return { statusCode: 401, body: JSON.stringify({ error: "Wrong staff text code" }) };
    }
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 60) {
      return { statusCode: 400, body: JSON.stringify({ error: "Send between 1 and 60 messages" }) };
    }

    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    const results = [];

    for (const m of messages) {
      const digits = String(m.phone || "").replace(/\D/g, "");
      const to = digits.length === 10 ? "+1" + digits
               : (digits.length === 11 && digits[0] === "1") ? "+" + digits
               : null;
      if (!to || !m.body) { results.push({ name: m.name, ok: false, error: "Bad phone number" }); continue; }
      try {
        await client.messages.create({
          body: String(m.body).slice(0, 500),
          from: process.env.TWILIO_PHONE_NUMBER,
          to: to,
        });
        results.push({ name: m.name, ok: true });
      } catch (e) {
        results.push({ name: m.name, ok: false, error: e.message });
      }
    }
    return { statusCode: 200, body: JSON.stringify({ results: results }) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e.message }) };
  }
};
