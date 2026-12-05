-- Fixed public legacy assets only. Idempotent, never UPDATE or overwrite an existing row.
begin;
create temporary table mvp_legacy_seed(id text primary key,no integer,name text,sha text,bytes integer) on commit drop;
insert into mvp_legacy_seed values
 ('01',1,'蜜糖三花','364cb5a01089c2a35e553ccb859f096c55e3777ce93accf363e2905e187d9752',60445),
 ('02',2,'焦糖奶茶','e6578cc6ac02d4598b89c8b6671ead86bf59f1c9291c238c6ae899c29e3b2fc6',63190),
 ('03',3,'霧藍','82c962ae3607797ac21c85cd34ac97829bfa27a7f8bf2e900a586604399d7f69',57038),
 ('04',4,'奶茶粉杏','954007a7ac452da819a53a2ade73ee75f57a3a130272fcf0a272306a4b41cf27',58728),
 ('05',5,'粉杏雙耳','ec3c45ca66e0f5bc9a36a253e3d1228ae142d8006601f8f1aca3ab4ca284ad48',59138),
 ('06',6,'黑蜜糖','6dd9a0958c31f1e40b8d87a55236a27b11a5016245530f7d756a3b4c7349fc8a',63128),
 ('07',7,'奶茶小斑','96d5e1267fb07d670eb6b710cab2f1a2058504f8dfeaa0de72bd18270c53a8a8',56413),
 ('08',8,'蜜糖焦糖','adf45da573db84c68e5aa8176390730f68cba4562276377307270101e523a41f',57368),
 ('09',9,'霧藍奶茶','abaf30852e9fa002858548f7cf0fc05d71838445737169e8b03ff10f6eba026b',57969),
 ('10',10,'雙色奶茶','0a0ca03559d904f65e083a70edf74123e4987f7f5d322c61a1dcf460ab157a37',58646),
 ('11',11,'藍灰虎斑','b86cc883f8680e58076329ca35dc7555f97fde32ba41174fba58484dbf94720a',60855),
 ('12',12,'深色八字','069fcc2ac995b0d2ba96173cf0be1111b4056dd5b46ad1a2cd027ff4ff8a88fb',68441),
 ('13',13,'蜜糖奶茶','1ed82cdf1b6fee63707d23889363dff6d43e7288c3754036e581df1c0fffd07c',59522),
 ('14',14,'奶茶虎斑','c615e85555ab35cc0afe104c7b041cc022b6aab7d07d0ceaedddda6626f1b0de',60718),
 ('15',15,'霧藍雙耳','11e35c3517bd47e350261cdd62cc6c9e6d7c863ef945bbdb7d2ca636c5f21359',59812),
 ('16',16,'霧藍小斑','874744ff412e2c2b94c0f841619f72f5e4652781ae6f963b7597d36ab3be9b15',68332),
 ('17',17,'焦糖小斑','ff71002812bee7cd83b9f94eb6b66b2c054c2011d2b4ccf685f881298069afed',70889),
 ('18',18,'淺奶茶雙耳','e627c5bc921c2fc08808e87fd94ea2aea6f27bec941cfaeef7eb39bca035cfc4',70864),
 ('19',19,'蜜糖虎斑','90804778c27beb356f09ffcf165b31006a26c035274876501e6c0cc37fdca8fa',74995);
insert into public.studio_physical_works(display_no,name,legacy_id,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes)
 select no,name,id,sha,sha,'image/png',bytes,256,280,bytes from mvp_legacy_seed order by no on conflict do nothing;
do $$begin
 if (select count(*) from public.studio_physical_works w join mvp_legacy_seed s on w.legacy_id=s.id and w.display_no=s.no and w.name=s.name and w.source_sha=s.sha and w.normalized_sha=s.sha and w.source_mime='image/png' and w.source_bytes=s.bytes and w.normalized_bytes=s.bytes and w.source_width=256 and w.source_height=280 and w.source_key is null and w.normalized_key is null)<>19 then raise exception 'MVP legacy manifest conflict; no rows changed';end if;
end $$;
commit;
