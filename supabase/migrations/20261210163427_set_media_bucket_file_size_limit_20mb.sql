update storage.buckets
 set file_size_limit = 20971520
 where id = 'media'
   and file_size_limit is distinct from 20971520;