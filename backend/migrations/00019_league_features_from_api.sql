-- +goose Up
-- League features are written by the API only: planFeatures() on create and
-- on a plan change, or the super admin's own choice from the features editor.
-- The baseline trigger rewrote features on every INSERT and on every UPDATE
-- that set product_mode, with a list that lacks the finance keys. That hid
-- Finanzas in the mobile app for every league created from the panel, and
-- undid every change saved from the features editor (it saves through the
-- same product-mode endpoint).
DROP TRIGGER IF EXISTS trigger_set_default_features ON public.leagues;
DROP FUNCTION IF EXISTS public.set_default_features_for_mode();

-- Rows inserted without features (tests, manual SQL) get the full plan,
-- the same as planFeatures("full").
ALTER TABLE public.leagues ALTER COLUMN features SET DEFAULT
  '{"ai_agent": true, "qr_codes": true, "mobile_app": true, "statistics": true, "manual_entry": true, "public_portal": true, "realtime_updates": true, "facial_recognition": true, "finance": true, "finance_auto_fines": true, "finance_payments": true}'::jsonb;

-- Complete the leagues the trigger left without some keys: each missing key
-- gets its plan default; every value already stored is kept.
UPDATE public.leagues
SET features = (CASE WHEN product_mode = 'web_only'
    THEN '{"ai_agent": true, "qr_codes": false, "mobile_app": false, "statistics": true, "manual_entry": true, "public_portal": true, "realtime_updates": false, "facial_recognition": false, "finance": true, "finance_auto_fines": false, "finance_payments": false}'
    ELSE '{"ai_agent": true, "qr_codes": true, "mobile_app": true, "statistics": true, "manual_entry": true, "public_portal": true, "realtime_updates": true, "facial_recognition": true, "finance": true, "finance_auto_fines": true, "finance_payments": true}'
  END)::jsonb
  || CASE WHEN jsonb_typeof(features) = 'object' THEN features ELSE '{}'::jsonb END
WHERE features IS NULL
   OR jsonb_typeof(features) <> 'object'
   OR NOT features ?& ARRAY['ai_agent', 'qr_codes', 'mobile_app', 'statistics', 'manual_entry',
       'public_portal', 'realtime_updates', 'facial_recognition', 'finance', 'finance_auto_fines', 'finance_payments'];

-- +goose Down
-- Restores the baseline default and trigger. Keys added by Up stay: they
-- were already the plan defaults.
ALTER TABLE public.leagues ALTER COLUMN features SET DEFAULT
  '{"ai_agent": true, "qr_codes": true, "mobile_app": true, "statistics": true, "manual_entry": true, "public_portal": true, "realtime_updates": true, "facial_recognition": true}'::jsonb;

-- +goose StatementBegin
CREATE FUNCTION public.set_default_features_for_mode() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  -- Set features based on product_mode
  IF NEW.product_mode = 'web_only' THEN
    NEW.features := jsonb_build_object(
      'qr_codes', false,
      'facial_recognition', false,
      'mobile_app', false,
      'realtime_updates', false,
      'manual_entry', true,
      'public_portal', true,
      'statistics', true,
      'ai_agent', true
    );
  ELSIF NEW.product_mode = 'full' THEN
    NEW.features := jsonb_build_object(
      'qr_codes', true,
      'facial_recognition', true,
      'mobile_app', true,
      'realtime_updates', true,
      'manual_entry', true,
      'public_portal', true,
      'statistics', true,
      'ai_agent', true
    );
  END IF;

  -- Track mode changes
  IF TG_OP = 'UPDATE' AND OLD.product_mode IS DISTINCT FROM NEW.product_mode THEN
    NEW.mode_updated_at := NOW();
  END IF;

  RETURN NEW;
END;
$$;
-- +goose StatementEnd

CREATE TRIGGER trigger_set_default_features BEFORE INSERT OR UPDATE OF product_mode ON public.leagues
    FOR EACH ROW EXECUTE FUNCTION public.set_default_features_for_mode();
