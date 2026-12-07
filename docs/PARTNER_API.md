# Partner API — keys, scopes and webhooks

The partner API is read-only. Nothing reachable with a partner key can move a
point, a chip or a balance, and no endpoint in it touches deposits,
withdrawals or payouts.

## Keys

A key is created from **/admin/partners → المفاتيح**. It is shown in full once,
at creation. Only a SHA-256 hash is stored, so a lost key is replaced, never
recovered.

Every key carries scopes. A call is refused unless the key has the scope the
endpoint needs.

| Scope | Grants |
| --- | --- |
| `partner.read` | The partner's own account: code, level, status, totals |
| `agents.read` | The downline tree |
| `commissions.read` | The partner's commission rows |
| `reports.read` | The partner's own reports |

A suspended partner cannot be given a key, and a key issued before a suspension
stops working.

## Endpoints

| Method | Path | Scope | Returns |
| --- | --- | --- | --- |
| GET | `/api/partner/v1/me` | `partner.read` | Code, level, status, totals |
| GET | `/api/partner/v1/auth` | `partner.read` | Whether the key works, and its scopes |
| GET | `/api/partner/v1/agents` | `agents.read` | The downline tree, each child with clicks, signups, points |
| GET | `/api/partner/v1/commissions` | `commissions.read` | Commission rows, newest first (`?status=`, `?limit=`) |
| GET | `/api/partner/v1/referrals` | `reports.read` | Daily clicks and signups (`?days=`, max 90) |
| GET | `/api/partner/v1/reports` | `reports.read` | Totals and dues in one answer |

Every endpoint is read-only. There is no write path, no way to approve a
commission, and nothing that touches a balance.

## Calling the API

```bash
curl https://fortress-play.vercel.app/api/partner/v1/me \
  -H "x-api-key: fp_live_..."
```

`Authorization: Bearer fp_live_...` works the same way.

The response:

```json
{
  "partner": { "code": "QA123", "level": "AGENT", "status": "ACTIVE" },
  "stats": { "clicks": 0, "signups": 0, "pendingPoints": 0, "paidPoints": 0 },
  "scopes": ["partner.read"]
}
```

Answers: `401` for a missing, unknown or revoked key, `403` for a missing scope
or a suspended partner, `429` once a key passes 120 calls a minute. The limit is
per key, so one integration cannot spend another partner's budget.

Every call is logged in `PartnerApiLog` with method, path, status, duration and
a hashed IP. Request bodies are never logged.

## Webhooks

A webhook endpoint is added from the same screen. It must be `https`, and
loopback, private ranges and `.internal` / `.local` names are refused before
anything is sent.

Events: `partner.approved`, `agent.joined`, `commission.created`,
`commission.paid`.

Each delivery is a POST with:

```
content-type: application/json
x-fortress-event: commission.paid
x-fortress-signature: t=1700000000,v1=<hex hmac>
```

The signature is `HMAC-SHA256(secret, "<t>.<raw body>")`. Verify it against the
raw body before parsing, reject anything older than five minutes, and compare in
constant time. A delivery that fails is counted on the webhook row so the desk
can see a partner endpoint that stopped answering. Events fire from the desk
actions that cause them: `partner.approved` on activation, `agent.joined` to
the parent when a sub-agent goes live, `commission.paid` when the desk approves
a batch.

## Exports

The partner report is available three ways from `/admin/partners`:
CSV (`?format=` default), Excel (`?format=xlsx`, a real workbook with numeric
cells) and a print view (`?format=print`), which is laid out for A4 landscape
and is how a PDF is produced today: the desk prints it and saves as PDF, so the
Arabic is shaped by the browser.

Known follow-up: a server-side PDF (for a scheduled or emailed report) needs an
embedded Arabic font and a shaping library. It is deliberately not built yet.
