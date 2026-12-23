-- 앱에서 본인 계정으로 가입한 뒤, 아래 이메일을 바꿔 SQL Editor에서 실행합니다.
update public.profiles set status = 'approved', is_admin = true
where id = (select id from auth.users where email = lower('내이메일@example.com'))
returning name, status, is_admin;
