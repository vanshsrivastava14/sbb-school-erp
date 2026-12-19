-- Ensure all Half-Yearly and Annual max marks that were 50 (e.g. G.K.) are updated to 100
UPDATE class_subjects
SET max_half_yearly = 100
WHERE max_half_yearly = 50;

UPDATE class_subjects
SET max_annual = 100
WHERE max_annual = 50;
