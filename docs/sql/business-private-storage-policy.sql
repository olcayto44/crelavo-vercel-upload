-- Restricts ONLY the Business bucket; other existing policies remain unchanged.
create policy business_private_server_only on storage.objects as restrictive for all to anon,authenticated
using (bucket_id <> 'business-creative-private')
with check (bucket_id <> 'business-creative-private');
