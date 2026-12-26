import { scriptSupabase } from './supabase-admin'

/** Creates the public bucket exercise clips are uploaded to. MEDIA_BUCKET in lib/admin/media.ts. */
const BUCKET = 'exercise-media'

async function main(): Promise<void> {
  const { data: buckets, error: listError } = await scriptSupabase.storage.listBuckets()
  if (listError) throw listError
  if (buckets.some((bucket) => bucket.name === BUCKET)) return

  const { error } = await scriptSupabase.storage.createBucket(BUCKET, { public: true })
  if (error) throw error
  console.log(`Created the ${BUCKET} bucket.`)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
