export function registryEnv(registryUrl: string): Record<string, string> {
  return {
    npm_config_registry: registryUrl,
    NPM_CONFIG_REGISTRY: registryUrl,
    npm_config_audit: "false",
    pnpm_config_registry: registryUrl,
    PNPM_CONFIG_REGISTRY: registryUrl,
    YARN_REGISTRY: registryUrl,
    YARN_NPM_REGISTRY_SERVER: registryUrl,
    YARN_UNSAFE_HTTP_WHITELIST: "127.0.0.1",
    BUN_CONFIG_REGISTRY: registryUrl,
    COREPACK_NPM_REGISTRY: registryUrl,
  };
}
