-- Suscripciones compradas en App Store o Google Play. store_ref = originalTransactionId (Apple) o purchaseToken (Google).
ALTER TABLE orgs ADD COLUMN store_ref TEXT;
CREATE UNIQUE INDEX orgs_store ON orgs(store_ref) WHERE store_ref IS NOT NULL;
