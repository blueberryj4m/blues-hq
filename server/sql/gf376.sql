-- Server 376's guides forum in every language (server/discord/forum.ts): copies the guides once, then carries new posts and replies. Does nothing until gfstep says so.
select cron.schedule('gf376-tick', '*/2 * * * *', $$select private.lang_op('{"a":"gftick"}')$$);
