import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'

/** Runs every night. The database decides which videos are due; this only removes those files and records the date. */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const headers = { ...corsHeaders, 'Content-Type': 'application/json' }
  try {
    const url = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !serviceKey) throw new Error('Clean-up is not configured')
    const admin = createClient(url, serviceKey)
    const { data: due, error } = await admin.rpc('due_content_videos')
    if (error) throw error
    let removed = 0
    for (const v of (due ?? []) as { id: string; path: string }[]) {
      // Only mark it deleted once the file is really gone, so a failure is tried again the next night.
      const gone = await admin.storage.from('content-videos').remove([v.path])
      if (gone.error) { console.error('Video not removed', v.id, gone.error.message); continue }
      const { error: markError } = await admin.from('content_videos').update({ deleted_at: new Date().toISOString() }).eq('id', v.id)
      if (markError) console.error('Video removed but not marked', v.id, markError.message)
      else removed++
    }
    return new Response(JSON.stringify({ removed }), { headers })
  } catch (e) {
    console.error('Video clean-up failed', (e as Error).message)
    return new Response(JSON.stringify({ error: 'Clean-up failed' }), { status: 500, headers })
  }
})
