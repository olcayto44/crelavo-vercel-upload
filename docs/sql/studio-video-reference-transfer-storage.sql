-- Test-only; bucket itself must be created through the supported Storage API.
create policy studio_video_reference_test_server_only on storage.objects
as restrictive for all to anon,authenticated
using(bucket_id<>'studio-video-reference-test-private')
with check(bucket_id<>'studio-video-reference-test-private');
