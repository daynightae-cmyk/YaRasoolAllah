import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getDatabasePoolOptions } from "../server/db.js";

const TEST_CA = `-----BEGIN CERTIFICATE-----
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

describe("Supabase PostgreSQL TLS configuration", () => {
  it("fails closed when the CA certificate is missing", () => {
    assert.throws(
      () => getDatabasePoolOptions({ SUPABASE_DATABASE_URL: "postgresql://user:pass@localhost:5432/postgres" }),
      /SUPABASE_CA_CERT is required/,
    );
  });

  it("requires a PostgreSQL URL and a valid CA certificate", () => {
    assert.throws(
      () => getDatabasePoolOptions({ SUPABASE_DATABASE_URL: "https://example.com", SUPABASE_CA_CERT: TEST_CA }),
      /PostgreSQL protocol/,
    );
    assert.throws(
      () => getDatabasePoolOptions({ SUPABASE_DATABASE_URL: "postgresql://user:pass@localhost/postgres", SUPABASE_CA_CERT: "not-a-certificate" }),
      /valid CA certificate/,
    );
  });

  it("uses the Supabase CA, strict verification, and removes conflicting URL SSL flags", () => {
    const options = getDatabasePoolOptions({
      SUPABASE_DATABASE_URL: "postgresql://user:pass@pooler.supabase.com:6543/postgres?sslmode=require&sslrootcert=wrong.pem&application_name=yarasoolallah",
      SUPABASE_CA_CERT: TEST_CA,
    });

    const url = new URL(options.connectionString);
    assert.equal(url.searchParams.has("sslmode"), false);
    assert.equal(url.searchParams.has("sslrootcert"), false);
    assert.equal(url.searchParams.get("application_name"), "yarasoolallah");
    assert.equal(options.ssl.rejectUnauthorized, true);
    assert.equal(options.ssl.ca, TEST_CA);
    assert.equal(options.max, 1);
  });

  it("requires a database URL at all", () => {
    assert.throws(() => getDatabasePoolOptions({}), /SUPABASE_DATABASE_URL is required/);
  });

  it("prefers SUPABASE_DATABASE_URL over the legacy DATABASE_URL", () => {
    const options = getDatabasePoolOptions({
      SUPABASE_DATABASE_URL: "postgresql://user:pass@pooler.supabase.com:6543/postgres",
      SUPABASE_CA_CERT: TEST_CA,
      DATABASE_URL: "postgresql://user:pass@legacy.example.com:5432/postgres",
    });
    assert.match(options.connectionString, /pooler\.supabase\.com/);
  });

  it("verifies the legacy DATABASE_URL against the platform trust store without disabling TLS", () => {
    const options = getDatabasePoolOptions({
      DATABASE_URL: "postgresql://user:pass@legacy.example.com:5432/postgres?sslmode=require",
    });
    const url = new URL(options.connectionString);
    assert.equal(url.searchParams.has("sslmode"), false);
    assert.deepEqual(options.ssl, { rejectUnauthorized: true });
  });
});
