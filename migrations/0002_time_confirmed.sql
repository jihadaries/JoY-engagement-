-- 18 Dec 2026: the couple confirmed the 3:00 PM start time, so guests no longer see it as provisional.
-- Only applies while the time is still the original 15:00; any later change in Event details is kept.
UPDATE event_config SET time_is_final = 1 WHERE id = 1 AND start_time = '15:00';
