// Official Supabase Root 2021 CA, retrieved from the authenticated project SSL settings.
// SHA-256 fingerprint: 80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA.
// Supabase documents this root for the shared pooler. The public cert is not a secret.
const supabaseRootCA = `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----`;

// Server-side metrics only. Use explicit connection settings, not a caller-supplied DSN.
export function analyticsPoolOptions(env) {
  const ref = env.NEXT_PUBLIC_SUPABASE_URL?.match(/^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/)?.[1];
  const host = env.DRASHX_METRICS_BUDGET_POOL_HOST;
  const password = env.DRASHX_METRICS_BUDGET_PASSWORD;
  if (!ref || !host || !/^aws-[0-9]+-[a-z0-9]+(?:-[a-z0-9]+)+\.pooler\.supabase\.com$/.test(host)
    || !password || password.trim() !== password) return null;
  return {
    host,
    port: 6543,
    user: `drashx_metrics_client.${ref}`,
    database: "postgres",
    password,
    ssl: { rejectUnauthorized: true, ca: supabaseRootCA, servername: host },
    max: 1,
    // These bounds are in milliseconds, and no prepared statement name is used.
    connectionTimeoutMillis: 250,
    statement_timeout: 250,
    query_timeout: 350,
    idleTimeoutMillis: 10000,
    application_name: "drashx_metrics_budget",
    allowExitOnIdle: true,
  };
}

export const metricsIdentityFence = `
select case when current_user = 'drashx_metrics_client'
       and session_user = current_user
       and exists (
         select 1 from pg_catalog.pg_roles r
         where r.rolname = current_user and r.rolcanlogin
           and not r.rolsuper and not r.rolbypassrls and not r.rolcreaterole
           and not r.rolcreatedb and not r.rolreplication
       )
       and pg_catalog.pg_has_role(current_user, 'drashx_metrics_reserver', 'MEMBER')
       and not pg_catalog.pg_has_role(current_user, 'drashx_metrics_budget_owner', 'MEMBER')
       and not pg_catalog.pg_has_role(current_user, 'authenticated', 'MEMBER')
       and not pg_catalog.pg_has_role(current_user, 'service_role', 'MEMBER')
       then private.reserve_public_metrics_attempt()
       else false end as allowed
`;
