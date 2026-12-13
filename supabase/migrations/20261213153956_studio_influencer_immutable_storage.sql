create policy studio_influencer_artifacts_server_only on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'studio-private' or split_part(name,'/',2) not in ('influencer-training','influencer-model'))
with check (bucket_id <> 'studio-private' or split_part(name,'/',2) not in ('influencer-training','influencer-model'));
