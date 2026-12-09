-- Secure ConfigKit Coin transfers between verified ConfigKit accounts.
alter table public.configkit_coin_ledger drop constraint if exists configkit_coin_ledger_reason_check;
alter table public.configkit_coin_ledger add constraint configkit_coin_ledger_reason_check
 check(reason in ('achievement','daily_visit','weekly_visit','promo_code','purchase','sale','admin_adjustment','transfer_sent','transfer_received'));

create or replace function public.configkit_transfer_coins(
 p_recipient_display_name text,
 p_recipient_email text,
 p_amount integer
)
returns table(transfer_id uuid, amount_sent integer, balance integer, recipient_display_name text)
language plpgsql security definer set search_path=''
as $$
declare
 uid uuid:=auth.uid(); recipient uuid; recipient_name text; recipient_count integer;
 ref uuid:=gen_random_uuid(); sender_name text; current_balance integer; lock_key text;
begin
 if uid is null then raise exception 'Sign in to transfer ConfigKit Coins.'; end if;
 if not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null)
    or not private.email_2fa_access_allowed() then
   raise exception 'Verify your email and complete your account security check first.';
 end if;
 if p_amount is null or p_amount<1 or p_amount>10000 then raise exception 'Enter an amount from 1 to 10,000 CKC.'; end if;
 if p_recipient_display_name is null or length(btrim(p_recipient_display_name))<1
    or p_recipient_email is null or length(btrim(p_recipient_email))<5 then
   raise exception 'Enter the recipient’s ConfigKit display name and email.';
 end if;
 select count(*)::integer into recipient_count
 from public.community_profiles cp join auth.users u on u.id=cp.user_id
 where cp.user_id<>uid and lower(btrim(cp.display_name))=lower(btrim(p_recipient_display_name))
   and lower(btrim(u.email))=lower(btrim(p_recipient_email)) and u.email_confirmed_at is not null;
 if recipient_count<>1 then raise exception 'No matching verified ConfigKit account found. Check the display name and ConfigKit email.'; end if;
 select cp.user_id,cp.display_name into recipient,recipient_name
 from public.community_profiles cp join auth.users u on u.id=cp.user_id
 where cp.user_id<>uid and lower(btrim(cp.display_name))=lower(btrim(p_recipient_display_name))
   and lower(btrim(u.email))=lower(btrim(p_recipient_email)) and u.email_confirmed_at is not null limit 1;
 for lock_key in select x from unnest(array[uid::text,recipient::text]) as t(x) order by x loop
   perform pg_advisory_xact_lock(hashtextextended(lock_key,0));
 end loop;
 select coalesce(sum(l.amount),0)::integer into current_balance from public.configkit_coin_ledger l where l.user_id=uid;
 if current_balance<p_amount then raise exception 'You do not have enough ConfigKit Coins.'; end if;
 select coalesce(cp.display_name,'A ConfigKit member') into sender_name from public.community_profiles cp where cp.user_id=uid;
 sender_name:=coalesce(sender_name,'A ConfigKit member');
 insert into public.configkit_coin_ledger(user_id,amount,reason,reference,description)
 values(uid,-p_amount,'transfer_sent',ref::text,'Sent '||p_amount||' CKC to '||recipient_name);
 insert into public.configkit_coin_ledger(user_id,amount,reason,reference,description)
 values(recipient,p_amount,'transfer_received',ref::text,'Received '||p_amount||' CKC from '||sender_name);
 select coalesce(sum(l.amount),0)::integer into current_balance from public.configkit_coin_ledger l where l.user_id=uid;
 transfer_id:=ref; amount_sent:=p_amount; balance:=current_balance; recipient_display_name:=recipient_name; return next;
end;
$$;
revoke all on function public.configkit_transfer_coins(text,text,integer) from public,anon;
grant execute on function public.configkit_transfer_coins(text,text,integer) to authenticated;
