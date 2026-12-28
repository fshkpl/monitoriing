// Scheduled daily. Only chat media older than two calendar months are removed.
// Task, submission and feedback files are never selected by this function.
const url = Deno.env.get('SUPABASE_URL') || '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const cronToken = Deno.env.get('CHAT_CLEANUP_TOKEN') || '';

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});
const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' };

Deno.serve(async request => {
  if (request.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  if (!url || !serviceKey || cronToken.length < 32) return reply({ error: 'Cleanup is not configured' }, 503);
  if (request.headers.get('x-cleanup-token') !== cronToken) return reply({ error: 'Forbidden' }, 403);

  // The database selects only chat files older than two calendar months, or files
  // belonging to messages already deleted for everyone. No task files are selected.
  try {
    const list = await fetch(`${url}/rest/v1/rpc/chat_retention_candidates`, {
      method: 'POST', headers, body: '{}',
    });
    if (!list.ok) throw new Error(`Could not list expired attachments: ${list.status} ${await list.text()}`);
    const rows: { id: string; storage_path: string }[] = await list.json();
    if (!rows.length) return reply({ deleted: 0 });
    let removed = 0;
    for (let i = 0; i < rows.length; i += 50) {
      const chunk = rows.slice(i, i + 50);
      const storage = await fetch(`${url}/storage/v1/object/college-files`, {
        method: 'DELETE', headers, body: JSON.stringify({ prefixes: chunk.map(row => row.storage_path) }),
      });
      if (!storage.ok) throw new Error(`Storage removal failed: ${storage.status} ${await storage.text()}`);
      // Remove metadata only after Storage confirms deletion, so an error can be retried.
      const ids = chunk.map(row => row.id).join(',');
      const database = await fetch(`${url}/rest/v1/attachments?id=in.(${ids})&context=eq.chat`, {
        method: 'DELETE', headers,
      });
      if (!database.ok) throw new Error(`Metadata removal failed: ${database.status} ${await database.text()}`);
      removed += chunk.length;
    }
    return reply({ deleted: removed, more: rows.length === 500 });
  } catch (error) {
    console.error('Chat retention:', error);
    return reply({ error: 'Cleanup failed. Check function logs and retry.' }, 500);
  }
});
