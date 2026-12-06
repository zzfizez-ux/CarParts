-- Additional vehicles with a public manufacturer application in the catalogue batches.
with additions(make, model) as (
  values ('Alpina', 'D3'), ('Borgward', 'Isabella'), ('DKW', 'F12'), ('Ford', 'EcoSport'), ('Ford', 'Transit Custom'),
    ('Isdera', 'Imperator 108i'), ('MAN', 'TGE'), ('Maybach', '57'), ('Maybach', '62'),
    ('Mercedes-AMG', 'S-Class'), ('Mercedes-Benz', 'CLA Shooting Brake'), ('NSU', 'Ro 80'), ('Trabant', '601'),
    ('Wartburg', '1.3'), ('Wiesmann', 'Roadster')
)
insert into public.car_brands(name)
  select distinct make from additions
  on conflict (name) do nothing;

with additions(make, model) as (
  values ('Alpina', 'D3'), ('Borgward', 'Isabella'), ('DKW', 'F12'), ('Ford', 'EcoSport'), ('Ford', 'Transit Custom'),
    ('Isdera', 'Imperator 108i'), ('MAN', 'TGE'), ('Maybach', '57'), ('Maybach', '62'),
    ('Mercedes-AMG', 'S-Class'), ('Mercedes-Benz', 'CLA Shooting Brake'), ('NSU', 'Ro 80'), ('Trabant', '601'),
    ('Wartburg', '1.3'), ('Wiesmann', 'Roadster')
)
insert into public.car_models(brand_id, name)
  select b.id, a.model from additions a join public.car_brands b on b.name = a.make
  on conflict (brand_id, name) do nothing;

-- Bring the original W 7015 pilot vehicle into the reviewed Focus III range.
update public.car_engines e set year_from = 2012, year_to = 2018
  from public.car_models m, public.car_brands b
  where e.model_id = m.id and m.brand_id = b.id and b.name = 'Ford' and m.name = 'Focus'
    and e.designation = 'Focus III 1.0 EcoBoost 100 PS (10FDOX Fox)' and e.engine_code = '10FDOX'
    and e.series_keys = array['focus iii'] and e.year_from = 2013 and e.year_to = 2016;
