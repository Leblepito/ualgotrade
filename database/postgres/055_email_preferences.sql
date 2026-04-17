-- Email preference columns on app_user
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='app_user' AND column_name='email_marketing') THEN
        ALTER TABLE app_user ADD COLUMN email_marketing BOOLEAN NOT NULL DEFAULT true;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='app_user' AND column_name='email_signals') THEN
        ALTER TABLE app_user ADD COLUMN email_signals BOOLEAN NOT NULL DEFAULT true;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='app_user' AND column_name='email_digest') THEN
        ALTER TABLE app_user ADD COLUMN email_digest BOOLEAN NOT NULL DEFAULT true;
    END IF;
END $$;
