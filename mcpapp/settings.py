import logging
from pathlib import Path
from typing import Optional, Dict
import yaml
from pydantic import BaseModel, Field, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


LOGGER = logging.getLogger("CognizEDA")


class ProxySettings(BaseModel):
    """Proxy configuration settings."""
    http_proxy: Optional[str] = Field(None, description="HTTP proxy URL")
    
    @computed_field
    @property
    def proxies(self) -> Optional[Dict[str, str]]:
        """Returns proxy dict for requests library."""
        if self.http_proxy:
            return {
                "http://": self.http_proxy,
                "https://": self.http_proxy,
            }
        return None


class BackendSettings(BaseModel):
    """Backend service configuration."""
    base_url: str = Field(
        default="http://localhost:5050",
        description="Root URL for the CognizEDA backend (without API prefix)."
    )
    api_prefix: str = Field(
        default="/api/v1",
        description="REST API prefix appended to the base URL."
    )
    timeout: float = Field(
        default=30.0,
        description="Default HTTP timeout (seconds) for backend calls."
    )

    @computed_field
    @property
    def api_base_url(self) -> str:
        """Normalize the base API URL for API calls."""
        base = self.base_url.rstrip("/")
        prefix = "/" + self.api_prefix.lstrip("/")
        return f"{base}{prefix}"


class ServerSettings(BaseModel):
    host: str = Field(default="127.0.0.1", description="HTTP host for the MCP server")
    port: int = Field(default=8000, description="HTTP port for the MCP server")


class Settings(BaseSettings):
    """Application settings loaded from YAML with environment overrides."""

    model_config = SettingsConfigDict(
        env_nested_delimiter="__",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    proxy: ProxySettings = Field(default_factory=ProxySettings)
    backend: BackendSettings = Field(default_factory=BackendSettings)
    server: ServerSettings = Field(default_factory=ServerSettings)

    @classmethod
    def load_from_yaml(cls, yaml_path: str = "config.yaml") -> "Settings":
        """Load settings from config.yaml if present, otherwise defaults."""
        config_file = Path(yaml_path)
        if config_file.exists():
            data = yaml.safe_load(config_file.read_text()) or {}
            return cls(**data)

        LOGGER.warning("config.yaml not found at %s; using default settings", config_file.resolve())
        return cls()


settings = Settings.load_from_yaml()
