import unittest

from pydantic import ValidationError

from app.core.config import PLACEHOLDER_DATABASE_URL, Settings


class ProductionSettingsTests(unittest.TestCase):
    def valid_development_settings(self):
        return Settings(
            _env_file=None,
            app_env="development",
            jwt_secret="x" * 40,
            database_url=PLACEHOLDER_DATABASE_URL,
            cors_origins="http://localhost:3000,http://127.0.0.1:3000",
        )

    def production_settings(self, **overrides):
        values = {
            "app_env": "production",
            "jwt_secret": "x" * 40,
            "database_url": "postgresql+psycopg://db.example.com:5432/cybershield?sslmode=require",
            "cors_origins": "https://app.example.com",
            "ai_api_key": "",
            "_env_file": None,
        }
        values.update(overrides)
        return Settings(**values)

    def test_development_defaults_and_placeholder_database_remain_allowed(self):
        settings = self.valid_development_settings()
        self.assertEqual(settings.app_env, "development")
        self.assertEqual(settings.database_url, PLACEHOLDER_DATABASE_URL)
        self.assertIn("localhost", settings.cors_origins)

    def test_missing_ai_key_does_not_prevent_startup(self):
        settings = self.production_settings(ai_api_key="")
        self.assertEqual(settings.ai_api_key, "")

    def test_production_accepts_explicit_https_cors_origins(self):
        settings = self.production_settings(cors_origins="https://app.example.com, https://admin.example.com")
        self.assertIn("app.example.com", settings.cors_origins)

    def test_app_env_normalizes_and_rejects_unknown_values(self):
        settings = Settings(
            _env_file=None,
            app_env="  StAgInG  ",
            jwt_secret="x" * 40,
        )
        self.assertEqual(settings.app_env, "staging")
        for app_env in ("", "prod", "production-test", "unknown"):
            with self.subTest(app_env=app_env), self.assertRaises(ValidationError):
                Settings(_env_file=None, app_env=app_env, jwt_secret="x" * 40)

    def test_production_rejects_missing_or_wildcard_cors_origins(self):
        for cors_origins in (
            "",
            "*",
            "https://app.example.com,*",
            "https://*.example.com",
        ):
            with self.subTest(cors_origins=cors_origins), self.assertRaises(ValidationError):
                self.production_settings(cors_origins=cors_origins)

    def test_production_rejects_http_and_malformed_cors_origins(self):
        for cors_origins in (
            "http://app.example.com",
            "https://app.example.com/path",
            "https://app.example.com?x=1",
            "https://app.example.com#section",
            "https://user:password@app.example.com",
        ):
            with self.subTest(cors_origins=cors_origins), self.assertRaises(ValidationError):
                self.production_settings(cors_origins=cors_origins)

    def test_production_rejects_missing_placeholder_or_non_postgresql_database_url(self):
        for database_url in (
            "",
            PLACEHOLDER_DATABASE_URL,
            "mysql+pymysql://db.example.com/cybershield",
        ):
            with self.subTest(database_url=database_url), self.assertRaises(ValidationError):
                self.production_settings(database_url=database_url)

    def test_production_database_requires_supported_explicit_ssl_configuration(self):
        for database_url in (
            "postgresql+psycopg://db.example.com:5432/cybershield",
            "postgresql+psycopg://db.example.com:5432/cybershield?sslmode=disable",
        ):
            with self.subTest(database_url=database_url), self.assertRaises(ValidationError):
                self.production_settings(database_url=database_url)

    def test_production_accepts_provider_specific_ssl_configuration(self):
        for database_url in (
            "postgresql+psycopg://db.example.com:5432/cybershield?sslmode=require",
            "postgresql+psycopg://db.example.com:5432/cybershield?sslmode=verify-full",
            "postgresql+psycopg://db.example.com:5432/cybershield?ssl=true",
            "postgresql+psycopg://db.example.com:5432/cybershield?sslrootcert=/secure/provider-ca.pem",
            "postgresql+psycopg://db.example.com:5432/cybershield?options=sslmode%3Dverify-ca",
        ):
            with self.subTest(database_url=database_url):
                settings = self.production_settings(database_url=database_url)
                self.assertEqual(settings.app_env, "production")

    def test_production_rejects_missing_and_placeholder_jwt_secrets(self):
        for jwt_secret in ("", "x" * 31, "change-me-change-me-change-me-change-me", "replace-me-with-secure-value"):
            with self.subTest(jwt_secret=jwt_secret), self.assertRaises(ValidationError):
                self.production_settings(jwt_secret=jwt_secret)


if __name__ == "__main__":
    unittest.main()
