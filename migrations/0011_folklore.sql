-- Elenco do folclore (0.6): os 10 heróis humanos que eram 5★ passam a 4★ de nascença.
-- Quem já tem algum deles continua com 5 estrelas (vira evolução), sem perder nada.
UPDATE heroes SET stars = 5
  WHERE stars < 5 AND hero_key IN ('ventania','mc','cangaceira','folia','violeiro','curandeira','arpoador','muralista','porta_bandeira','lanceiro');
