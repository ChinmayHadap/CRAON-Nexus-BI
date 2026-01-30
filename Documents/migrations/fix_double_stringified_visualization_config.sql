-- T1.2 One-time DB cleanup script to fix double-stringified visualization_config
-- Fixes rows where visualization_config is like "{""type"":""pivot""}"

UPDATE reports
SET visualization_config = JSON_VALUE(visualization_config, '$')
WHERE visualization_config LIKE '"{%"';
