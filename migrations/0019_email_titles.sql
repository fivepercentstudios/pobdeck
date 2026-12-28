-- The log of an email used to end with the title of the item it was about, which stayed there after
-- the item was permanently deleted. New entries leave it out, so this takes it out of the old ones.
UPDATE activity
SET summary = substr(summary, 1, instr(summary, ' about ') - 1)
WHERE command = 'agent_email_send' AND instr(summary, ' about ') > 0;
