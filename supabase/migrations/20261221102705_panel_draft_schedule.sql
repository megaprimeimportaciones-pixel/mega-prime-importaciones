do $schedule$
begin
 if to_regnamespace('cron') is not null and to_regnamespace('net') is not null and to_regnamespace('vault') is not null then
  perform cron.schedule('mpi-panel-draft-cleanup','17 * * * *',$job$
   select net.http_post(
    url:='https://cwjzokilpccpaziaoktv.supabase.co/functions/v1/panel-draft-cleanup',
    headers:=jsonb_build_object('Content-Type','application/json','x-mpi-retention-token',
     (select decrypted_secret from vault.decrypted_secrets where name='mpi-media-retention-token')),
    body:='{}'::jsonb,timeout_milliseconds:=55000)
  $job$);
 end if;
end
$schedule$;
