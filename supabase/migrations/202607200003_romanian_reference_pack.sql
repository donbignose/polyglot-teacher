insert into public.reference_notes (id, city_key, note) values
(
  'ro-fr-cognate-familie-0001',
  '*',
  '{
    "id": "ro-fr-cognate-familie-0001",
    "languages": ["ro", "fr"],
    "category": "cognate",
    "claim": "Romanian «familie» and French «famille» share the central meaning family and both derive from Latin familia. This is a useful lexical bridge, though spelling and pronunciation differ.",
    "source": "DEX 2009 via dexonline, familie, https://dexonline.ro/definitie/familie; Académie française 9e édition via CNRTL, famille, https://www.cnrtl.fr/definition/academie9/famille. Accessed 2026-07-20.",
    "verificationStatus": "verified",
    "nativeReview": "pending"
  }'::jsonb
),
(
  'ro-en-false-friend-eventual-0001',
  '*',
  '{
    "id": "ro-en-false-friend-eventual-0001",
    "languages": ["ro", "en"],
    "category": "false_friend",
    "claim": "Romanian «eventual» means possible, probable, or dependent on circumstances; English «eventual» means occurring later or in the end. Treating them as equivalent can change the time or certainty being expressed.",
    "source": "DEX 2009 and MDA2 2010 via dexonline, eventual, https://dexonline.ro/intrare/eventual/19499; Cambridge Advanced Learner’s Dictionary, eventual, https://dictionary.cambridge.org/dictionary/english/eventual. Accessed 2026-07-20.",
    "verificationStatus": "verified",
    "nativeReview": "pending"
  }'::jsonb
)
on conflict (id) do update set city_key = excluded.city_key, note = excluded.note;

