CREATE TABLE companies (
    company_id SERIAL PRIMARY KEY,
    company_name VARCHAR(255) NOT NULL UNIQUE,
    company_enabled BOOLEAN DEFAULT FALSE,
    company_home_photo VARCHAR(255),
    company_brand_colour VARCHAR(50),
    company_brand_logo VARCHAR(255),
    company_brand_favicon VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- role_level: 1=super_admin, 2=admin, 3=manager/driver
-- role_scope: 'system' for super_admin (not tied to a company), 'tenant' for others
CREATE TABLE user_roles (
    user_role_id SERIAL PRIMARY KEY,
    user_role_name VARCHAR(255) NOT NULL UNIQUE,
    user_role_level INTEGER,
    role_scope VARCHAR(10) NOT NULL DEFAULT 'tenant' CHECK (role_scope IN ('system', 'tenant')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
    user_id UUID PRIMARY KEY,
    user_role_id INTEGER NOT NULL,
    user_first_name VARCHAR(100),
    user_last_name VARCHAR(100),
    user_email VARCHAR(255) UNIQUE,
    user_phone VARCHAR(50),
    -- NULL for super_admin (not company-scoped)
    user_company_id INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    FOREIGN KEY (user_role_id) REFERENCES user_roles(user_role_id) ON DELETE RESTRICT,
    FOREIGN KEY (user_company_id) REFERENCES companies(company_id) ON DELETE RESTRICT
);

CREATE TABLE sites_group (
    sites_group_id SERIAL PRIMARY KEY,
    sites_group_company_id INTEGER NOT NULL,
    sites_group_name VARCHAR(255) NOT NULL,
    sites_group_enabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(sites_group_company_id, sites_group_name),
    FOREIGN KEY (sites_group_company_id) REFERENCES companies(company_id) ON DELETE RESTRICT
);

-- Cross-company integrity: service layer must assert site.site_company_id == sites_group.sites_group_company_id
-- before inserting or updating a site, since no composite FK can enforce this at the DB level.
CREATE TABLE sites (
    site_id SERIAL PRIMARY KEY,
    site_company_id INTEGER NOT NULL,
    site_enabled BOOLEAN DEFAULT FALSE,
    site_name VARCHAR(255) NOT NULL,
    site_group_id INTEGER NOT NULL,
    site_address VARCHAR(255),
    site_city VARCHAR(100),
    site_region VARCHAR(100),
    site_country VARCHAR(100),
    site_zip_code VARCHAR(20),
    site_latitude NUMERIC(9, 6),
    site_longitude NUMERIC(10, 6),
    site_tax_rate NUMERIC(5, 2),
    site_contact_name VARCHAR(255),
    site_contact_phone VARCHAR(50),
    site_contact_email VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(site_company_id, site_name),
    FOREIGN KEY (site_company_id) REFERENCES companies(company_id) ON DELETE RESTRICT,
    FOREIGN KEY (site_group_id) REFERENCES sites_group(sites_group_id) ON DELETE RESTRICT
);

CREATE TABLE sites_group_managers (
    sites_group_manager_id SERIAL PRIMARY KEY,
    site_group_id INTEGER NOT NULL,
    manager_user_id UUID NOT NULL,
    sites_group_manager_is_active BOOLEAN DEFAULT TRUE,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_group_manager UNIQUE (site_group_id, manager_user_id),
    FOREIGN KEY (site_group_id) REFERENCES sites_group(sites_group_id) ON DELETE CASCADE,
    FOREIGN KEY (manager_user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- tariffs first — no upstream dependencies
CREATE TABLE tariffs (
    tariffs_id                   SERIAL PRIMARY KEY,
    tariffs_company_id           INTEGER NOT NULL,
    tariffs_enabled              BOOLEAN DEFAULT FALSE,
    tariffs_name                 VARCHAR(255) NOT NULL,
    tariffs_type                 VARCHAR(50) CHECK (tariffs_type IN ('time_based', 'energy_based', 'flat', 'hybrid')),
    tariffs_per                  VARCHAR(50) CHECK (tariffs_per IN ('kwh', 'minute', 'hour', 'session')),
    tariffs_rate_daytime         NUMERIC(10,2),
    tariffs_rate_nighttime       NUMERIC(10,2),
    tariffs_daytime_from         TIME,
    tariffs_daytime_to           TIME,
    tariffs_nighttime_from       TIME,
    tariffs_nighttime_to         TIME,
    tariffs_fixed_start_fee      NUMERIC(10,2),
    tariffs_idle_charging_fee    NUMERIC(10,2),
    tariffs_idle_apply_after_sec INTEGER,
    created_at                   TIMESTAMPTZ DEFAULT NOW(),
    updated_at                   TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tariffs_company_id, tariffs_name),
    FOREIGN KEY (tariffs_company_id) REFERENCES companies(company_id) ON DELETE RESTRICT
);

-- drivers_group second — depends on tariffs
CREATE TABLE drivers_group (
    drivers_group_id         SERIAL PRIMARY KEY,
    drivers_group_company_id INTEGER NOT NULL,
    drivers_group_name       VARCHAR(255) NOT NULL,
    drivers_group_enabled    BOOLEAN DEFAULT FALSE,
    drivers_group_tariff_id  INTEGER,
    created_at               TIMESTAMPTZ DEFAULT NOW(),
    updated_at               TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(drivers_group_company_id, drivers_group_name),
    FOREIGN KEY (drivers_group_company_id) REFERENCES companies(company_id) ON DELETE RESTRICT,
    FOREIGN KEY (drivers_group_tariff_id) REFERENCES tariffs(tariffs_id) ON DELETE SET NULL
);

-- drivers last — depends on users + drivers_group
-- user fields (name, email, phone, company) are on users; join via driver_user_id
CREATE TABLE drivers (
    driver_id             SERIAL PRIMARY KEY,
    driver_user_id        UUID NOT NULL UNIQUE,
    driver_group_id       INTEGER,
    driver_notif_actions  BOOLEAN DEFAULT FALSE,
    driver_notif_payments BOOLEAN DEFAULT FALSE,
    driver_notif_system   BOOLEAN DEFAULT FALSE,
    created_at            TIMESTAMPTZ DEFAULT NOW(),
    updated_at            TIMESTAMPTZ DEFAULT NOW(),
    FOREIGN KEY (driver_user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (driver_group_id) REFERENCES drivers_group(drivers_group_id) ON DELETE SET NULL
);

-- Each row is one (resource, operation) pair
CREATE TABLE permissions (
    permission_id  SERIAL PRIMARY KEY,
    resource_name  VARCHAR(50)  NOT NULL,
    operation      VARCHAR(10)  NOT NULL,
    permission_key VARCHAR(100) NOT NULL UNIQUE,
    CONSTRAINT chk_resource CHECK (resource_name IN (
        'company', 'user_role', 'user', 'site', 'site_group', 'site_group_manager',
        'driver', 'driver_group', 'tariff', 'charger', 'connector', 'charging_session',
        'billing_profile', 'payment_method', 'payment'
    )),
    CONSTRAINT chk_operation CHECK (operation IN ('create', 'read', 'update', 'delete')),
    CONSTRAINT uq_resource_operation UNIQUE (resource_name, operation)
);

-- Static mapping: which permissions each role holds
-- Scope enforcement (company isolation) is handled in the application layer, not here
CREATE TABLE role_permissions (
    role_permission_id SERIAL PRIMARY KEY,
    user_role_id       INTEGER NOT NULL REFERENCES user_roles(user_role_id) ON DELETE CASCADE,
    permission_id      INTEGER NOT NULL REFERENCES permissions(permission_id) ON DELETE CASCADE,
    CONSTRAINT uq_role_permission UNIQUE (user_role_id, permission_id)
);

CREATE TABLE chargers (
    charger_id               INTEGER NOT NULL,
    charger_company_id       INTEGER NOT NULL,
    charger_site_id          INTEGER NOT NULL,
    charger_name             VARCHAR(255) NOT NULL,
    charger_latitude         NUMERIC(9, 6),
    charger_longitude        NUMERIC(10, 6),
    charger_brand            VARCHAR(100),
    charger_model            VARCHAR(100),
    charger_type             VARCHAR(50),
    charger_serial           VARCHAR(100) UNIQUE,
    charger_meter            VARCHAR(100),
    charger_meter_serial     VARCHAR(100),
    charger_pincode          VARCHAR(20),
    charger_ws_url           VARCHAR(255),
    charger_iccid            VARCHAR(100),
    charger_availability     BOOLEAN DEFAULT TRUE,
    charger_is_online        BOOLEAN DEFAULT TRUE,
    charger_enabled          BOOLEAN DEFAULT TRUE,
    charger_access_type      VARCHAR(50),
    charger_active_24x7      BOOLEAN DEFAULT TRUE,
    charger_mon_from         TIME,
    charger_mon_to           TIME,
    charger_tue_from         TIME,
    charger_tue_to           TIME,
    charger_wed_from         TIME,
    charger_wed_to           TIME,
    charger_thu_from         TIME,
    charger_thu_to           TIME,
    charger_fri_from         TIME,
    charger_fri_to           TIME,
    charger_sat_from         TIME,
    charger_sat_to           TIME,
    charger_sun_from         TIME,
    charger_sun_to           TIME,
    charger_last_conn        TIMESTAMPTZ,
    charger_last_disconn     TIMESTAMPTZ,
    charger_last_heartbeat   TIMESTAMPTZ,
    charger_photo            VARCHAR(255),
    charger_firmware_version VARCHAR(50),
    created_at               TIMESTAMPTZ DEFAULT NOW(),
    updated_at               TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (charger_id, charger_company_id, charger_site_id),
    UNIQUE(charger_company_id, charger_site_id, charger_name),
    FOREIGN KEY (charger_company_id) REFERENCES companies(company_id) ON DELETE RESTRICT,
    FOREIGN KEY (charger_site_id) REFERENCES sites(site_id) ON DELETE RESTRICT
);

CREATE TABLE connectors (
    connector_id         INTEGER NOT NULL,
    connector_company_id INTEGER NOT NULL,
    connector_site_id    INTEGER NOT NULL,
    connector_charger_id INTEGER NOT NULL,
    connector_type       VARCHAR(50),
    connector_enabled    BOOLEAN DEFAULT TRUE,
    connector_status     VARCHAR(50),
    connector_max_volt   NUMERIC(10,2),
    connector_max_amp    NUMERIC(10,2),
    created_at           TIMESTAMPTZ DEFAULT NOW(),
    updated_at           TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (connector_id, connector_company_id, connector_site_id, connector_charger_id),
    FOREIGN KEY (connector_company_id) REFERENCES companies(company_id) ON DELETE RESTRICT,
    FOREIGN KEY (connector_site_id) REFERENCES sites(site_id) ON DELETE RESTRICT,
    FOREIGN KEY (connector_charger_id, connector_company_id, connector_site_id)
        REFERENCES chargers(charger_id, charger_company_id, charger_site_id) ON DELETE RESTRICT
);

-- charging_session_rfid_card: FK to rfidcards(rfid_card_id) — add when rfidcards table is created
-- charging_session_discount_id: FK to discounts(discount_id) — add when discounts table is created
-- charging_session_duration: INTERVAL stores h/m/s natively; use EXTRACT(hour/minute/second FROM ...) to read components
CREATE TABLE charging_sessions (
    charging_session_id              SERIAL PRIMARY KEY,
    charging_session_company_id      INTEGER NOT NULL,
    charging_session_site_id         INTEGER NOT NULL,
    charging_session_charger_id      INTEGER NOT NULL,
    charging_session_connector_id    INTEGER NOT NULL,
    charging_session_driver_id       INTEGER,
    charging_session_rfid_card       VARCHAR(100),
    charging_session_start_time      TIMESTAMPTZ,
    charging_session_end_time        TIMESTAMPTZ,
    charging_session_duration        INTERVAL,
    charging_session_stop_reason     VARCHAR(255),
    charging_session_status          VARCHAR(50),
    charging_session_energy_kwh      NUMERIC(10,2),
    charging_session_tariff_id       INTEGER,
    charging_session_cost            NUMERIC(10,2), -- calculated cost before discounts
    charging_session_discount_id     INTEGER,
    charging_session_payment_amount  NUMERIC(10,2), -- final amount charged after discounts
    created_at                       TIMESTAMPTZ DEFAULT NOW(),
    updated_at                       TIMESTAMPTZ DEFAULT NOW(),
    FOREIGN KEY (charging_session_company_id) REFERENCES companies(company_id),
    FOREIGN KEY (charging_session_site_id) REFERENCES sites(site_id),
    FOREIGN KEY (charging_session_charger_id, charging_session_company_id, charging_session_site_id)
        REFERENCES chargers(charger_id, charger_company_id, charger_site_id),
    FOREIGN KEY (charging_session_connector_id, charging_session_company_id, charging_session_site_id, charging_session_charger_id)
        REFERENCES connectors(connector_id, connector_company_id, connector_site_id, connector_charger_id),
    FOREIGN KEY (charging_session_driver_id) REFERENCES drivers(driver_id),
    FOREIGN KEY (charging_session_tariff_id) REFERENCES tariffs(tariffs_id)
);

-- ─── PAYMENT MODULE ──────────────────────────────────────────────────────────

-- Stores the mapping between a platform user and their Stripe Customer object.
-- One row per user; created on-demand when the driver first saves a payment method.
CREATE TABLE billing_profiles (
    billing_profile_id            SERIAL PRIMARY KEY,
    billing_profile_user_id       UUID NOT NULL UNIQUE,
    billing_profile_stripe_cus_id TEXT NOT NULL UNIQUE,           -- cus_xxx
    billing_profile_deleted_at    TIMESTAMPTZ,
    created_at                    TIMESTAMPTZ DEFAULT NOW(),
    updated_at                    TIMESTAMPTZ DEFAULT NOW(),
    FOREIGN KEY (billing_profile_user_id) REFERENCES users(user_id) ON DELETE RESTRICT
);

-- Stores saved Stripe PaymentMethod objects (currently cards only; type column is forward-compatible).
CREATE TABLE payment_methods (
    payment_method_id             SERIAL PRIMARY KEY,
    payment_method_profile_id     INTEGER NOT NULL,
    payment_method_stripe_pm_id   TEXT NOT NULL UNIQUE,           -- pm_xxx
    payment_method_type           VARCHAR(30) NOT NULL DEFAULT 'card',
    payment_method_brand          TEXT,
    payment_method_last4          TEXT,
    payment_method_exp_month      INTEGER,
    payment_method_exp_year       INTEGER,
    payment_method_fingerprint    TEXT,                           -- deduplicates same physical card
    payment_method_is_default     BOOLEAN NOT NULL DEFAULT FALSE,
    payment_method_deleted_at     TIMESTAMPTZ,
    created_at                    TIMESTAMPTZ DEFAULT NOW(),
    updated_at                    TIMESTAMPTZ DEFAULT NOW(),
    FOREIGN KEY (payment_method_profile_id) REFERENCES billing_profiles(billing_profile_id) ON DELETE RESTRICT
);

-- Only one non-deleted default per billing profile
CREATE UNIQUE INDEX uq_one_default_payment_method
    ON payment_methods (payment_method_profile_id)
    WHERE payment_method_is_default = TRUE AND payment_method_deleted_at IS NULL;

-- Prevents saving the same physical card twice under the same profile
CREATE UNIQUE INDEX uq_pm_fingerprint_per_profile
    ON payment_methods (payment_method_profile_id, payment_method_fingerprint)
    WHERE payment_method_deleted_at IS NULL AND payment_method_fingerprint IS NOT NULL;

-- Stores one payment record per charging session.
-- Amounts are in the smallest currency unit (cents for USD) to match Stripe's wire format exactly.
CREATE TABLE payments (
    payment_id                    SERIAL PRIMARY KEY,
    payment_driver_id             INTEGER,
    payment_company_id            INTEGER NOT NULL,
    payment_site_id               INTEGER NOT NULL,
    payment_charger_id            INTEGER NOT NULL,
    payment_session_id            INTEGER UNIQUE,                 -- one payment per session; NULL allowed
    payment_profile_id            INTEGER NOT NULL,
    payment_method_id             INTEGER,                        -- nullable: PM may be deleted later
    payment_amount_minor          BIGINT NOT NULL,                -- amount in minor units (e.g. cents)
    payment_currency              CHAR(3) NOT NULL DEFAULT 'usd',
    payment_status                VARCHAR(40) NOT NULL,
    payment_stripe_intent_id      TEXT UNIQUE,                    -- pi_xxx; populated after Stripe call
    payment_stripe_charge_id      TEXT UNIQUE,                    -- ch_xxx; from latest_charge on the intent
    payment_idempotency_key       TEXT NOT NULL UNIQUE,           -- deterministic key to prevent double-charges
    payment_failure_code          VARCHAR(100),
    payment_failure_message       TEXT,
    payment_next_action_type      VARCHAR(50),                    -- e.g. 'use_stripe_sdk' when 3DS is needed
    payment_receipt_url           TEXT,
    payment_charged_at            TIMESTAMPTZ,
    created_at                    TIMESTAMPTZ DEFAULT NOW(),
    updated_at                    TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT chk_payment_status CHECK (payment_status IN (
        'requires_payment_method', 'requires_confirmation', 'requires_action',
        'processing', 'requires_capture', 'canceled', 'succeeded', 'failed'
    )),
    FOREIGN KEY (payment_driver_id)   REFERENCES drivers(driver_id),
    FOREIGN KEY (payment_company_id)  REFERENCES companies(company_id),
    FOREIGN KEY (payment_site_id)     REFERENCES sites(site_id),
    FOREIGN KEY (payment_charger_id, payment_company_id, payment_site_id)
        REFERENCES chargers(charger_id, charger_company_id, charger_site_id),
    FOREIGN KEY (payment_session_id)  REFERENCES charging_sessions(charging_session_id),
    FOREIGN KEY (payment_profile_id)  REFERENCES billing_profiles(billing_profile_id),
    FOREIGN KEY (payment_method_id)   REFERENCES payment_methods(payment_method_id) ON DELETE SET NULL
);

CREATE INDEX idx_payments_profile ON payments (payment_profile_id);
CREATE INDEX idx_payments_status  ON payments (payment_status);

-- Idempotency store for incoming Stripe webhook events.
-- INSERT on first receipt; unique constraint on stripe_event_id short-circuits retries.
CREATE TABLE stripe_webhook_events (
    stripe_webhook_event_id   SERIAL PRIMARY KEY,
    stripe_event_id           TEXT NOT NULL UNIQUE,               -- evt_xxx
    stripe_event_type         VARCHAR(100) NOT NULL,
    stripe_event_api_version  VARCHAR(20),
    stripe_event_livemode     BOOLEAN NOT NULL,
    stripe_event_payload      JSONB NOT NULL,
    stripe_event_processed_at TIMESTAMPTZ,
    stripe_event_error        TEXT,
    stripe_event_attempts     INTEGER NOT NULL DEFAULT 0,
    created_at                TIMESTAMPTZ DEFAULT NOW(),
    updated_at                TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_webhook_events_type ON stripe_webhook_events (stripe_event_type);

-- ─── SEED DATA ───────────────────────────────────────────────────────────────

INSERT INTO user_roles (user_role_name, user_role_level, role_scope) VALUES
    ('super_admin', 1, 'system'),
    ('admin',       2, 'tenant'),
    ('manager',     3, 'tenant'),
    ('driver',      3, 'tenant');

INSERT INTO permissions (resource_name, operation, permission_key) VALUES
    ('company',    'create', 'company:create'),
    ('company',    'read',   'company:read'),
    ('company',    'update', 'company:update'),
    ('company',    'delete', 'company:delete'),
    ('user_role',  'create', 'user_role:create'),
    ('user_role',  'read',   'user_role:read'),
    ('user_role',  'update', 'user_role:update'),
    ('user_role',  'delete', 'user_role:delete'),
    ('user',       'create', 'user:create'),
    ('user',       'read',   'user:read'),
    ('user',       'update', 'user:update'),
    ('user',       'delete', 'user:delete'),
    ('site',       'create', 'site:create'),
    ('site',       'read',   'site:read'),
    ('site',       'update', 'site:update'),
    ('site',       'delete', 'site:delete'),
    ('site_group',         'create', 'site_group:create'),
    ('site_group',         'read',   'site_group:read'),
    ('site_group',         'update', 'site_group:update'),
    ('site_group',         'delete', 'site_group:delete'),
    ('site_group_manager', 'create', 'site_group_manager:create'),
    ('site_group_manager', 'read',   'site_group_manager:read'),
    ('site_group_manager', 'update', 'site_group_manager:update'),
    ('site_group_manager', 'delete', 'site_group_manager:delete'),
    ('driver',       'create', 'driver:create'),
    ('driver',       'read',   'driver:read'),
    ('driver',       'update', 'driver:update'),
    ('driver',       'delete', 'driver:delete'),
    ('driver_group', 'create', 'driver_group:create'),
    ('driver_group', 'read',   'driver_group:read'),
    ('driver_group', 'update', 'driver_group:update'),
    ('driver_group', 'delete', 'driver_group:delete'),
    ('tariff',            'create', 'tariff:create'),
    ('tariff',            'read',   'tariff:read'),
    ('tariff',            'update', 'tariff:update'),
    ('tariff',            'delete', 'tariff:delete'),
    ('charger',           'create', 'charger:create'),
    ('charger',           'read',   'charger:read'),
    ('charger',           'update', 'charger:update'),
    ('charger',           'delete', 'charger:delete'),
    ('connector',         'create', 'connector:create'),
    ('connector',         'read',   'connector:read'),
    ('connector',         'update', 'connector:update'),
    ('connector',         'delete', 'connector:delete'),
    ('charging_session',  'create', 'charging_session:create'),
    ('charging_session',  'read',   'charging_session:read'),
    ('charging_session',  'update', 'charging_session:update'),
    ('charging_session',  'delete', 'charging_session:delete'),
    ('billing_profile',   'create', 'billing_profile:create'),
    ('billing_profile',   'read',   'billing_profile:read'),
    ('billing_profile',   'update', 'billing_profile:update'),
    ('billing_profile',   'delete', 'billing_profile:delete'),
    ('payment_method',    'create', 'payment_method:create'),
    ('payment_method',    'read',   'payment_method:read'),
    ('payment_method',    'update', 'payment_method:update'),
    ('payment_method',    'delete', 'payment_method:delete'),
    ('payment',           'create', 'payment:create'),
    ('payment',           'read',   'payment:read'),
    ('payment',           'update', 'payment:update'),
    ('payment',           'delete', 'payment:delete');

-- super_admin gets all permissions
INSERT INTO role_permissions (user_role_id, permission_id)
SELECT r.user_role_id, p.permission_id
FROM user_roles r, permissions p
WHERE r.user_role_name = 'super_admin';

-- admin: full CRUD on all resources within their company
INSERT INTO role_permissions (user_role_id, permission_id)
SELECT r.user_role_id, p.permission_id
FROM user_roles r, permissions p
WHERE r.user_role_name = 'admin'
  AND p.permission_key IN (
      'company:read', 'company:update',
      'user_role:read',
      'user:create', 'user:read', 'user:update', 'user:delete',
      'site:create', 'site:read', 'site:update', 'site:delete',
      'site_group:create', 'site_group:read', 'site_group:update', 'site_group:delete',
      'site_group_manager:create', 'site_group_manager:read', 'site_group_manager:update', 'site_group_manager:delete',
      'driver:create', 'driver:read', 'driver:update', 'driver:delete',
      'driver_group:create', 'driver_group:read', 'driver_group:update', 'driver_group:delete',
      'tariff:create', 'tariff:read', 'tariff:update', 'tariff:delete',
      'charger:create', 'charger:read', 'charger:update', 'charger:delete',
      'connector:create', 'connector:read', 'connector:update', 'connector:delete',
      'charging_session:create', 'charging_session:read', 'charging_session:update', 'charging_session:delete',
      'billing_profile:read',
      'payment_method:read',
      'payment:create', 'payment:read', 'payment:update', 'payment:delete'
  );

-- manager: read-only on most resources; read+update on users and company
INSERT INTO role_permissions (user_role_id, permission_id)
SELECT r.user_role_id, p.permission_id
FROM user_roles r, permissions p
WHERE r.user_role_name = 'manager'
  AND p.permission_key IN (
      'company:read',
      'user:read', 'user:update',
      'site:read',
      'site_group:read',
      'site_group_manager:read',
      'driver:read',
      'driver_group:read',
      'tariff:read',
      'charger:read',
      'connector:read',
      'charging_session:read',
      'billing_profile:read',
      'payment_method:read',
      'payment:read'
  );

-- driver: read their own profile, their group, and the applied tariff
INSERT INTO role_permissions (user_role_id, permission_id)
SELECT r.user_role_id, p.permission_id
FROM user_roles r, permissions p
WHERE r.user_role_name = 'driver'
  AND p.permission_key IN (
      'company:read',
      'user:read', 'user:update',
      'site:read',
      'driver:read', 'driver:update',
      'driver_group:read',
      'tariff:read',
      'charger:read',
      'connector:read',
      'charging_session:read',
      'payment_method:create', 'payment_method:read', 'payment_method:update', 'payment_method:delete',
      'payment:read'
  );
