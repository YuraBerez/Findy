// Schema v6 (spec 028): why an application was rejected; only in Rejected (plan D-2).
// Never edit after release; add a new migration.
export default `
ALTER TABLE applications ADD COLUMN rejection_reason TEXT
  CHECK (rejection_reason IS NULL OR (stage = 'rejected'
    AND rejection_reason IN ('company','no_response','declined','other')));
`
