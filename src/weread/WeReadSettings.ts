export function normalizeWeReadSecretId(value:unknown):string {return typeof value==='string'?value.trim().slice(0,200):'';}

export const WEREAD_API_KEY_SECRET_ID = "reader-center-weread-api-key";

export interface WeReadSettings {
  enabled: boolean;
  apiKeySecretId?: string;
}

export const DEFAULT_WEREAD_SETTINGS: WeReadSettings = Object.freeze({
  enabled: false,
  apiKeySecretId: WEREAD_API_KEY_SECRET_ID,
});

export interface WeReadSecretStorage {
  getSecret(id: string): string | null;
  setSecret(id: string, secret: string): void;
}

export function loadWeReadSettings(data: unknown): WeReadSettings {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ...DEFAULT_WEREAD_SETTINGS };
  }
  const weRead = (data as Record<string, unknown>).weRead;
  if (!weRead || typeof weRead !== "object" || Array.isArray(weRead)) {
    return { ...DEFAULT_WEREAD_SETTINGS };
  }
  return {
    enabled: (weRead as Record<string, unknown>).enabled === true,
    apiKeySecretId: typeof (weRead as Record<string,unknown>).apiKeySecretId === 'string'
      ? String((weRead as Record<string,unknown>).apiKeySecretId).slice(0,200) : WEREAD_API_KEY_SECRET_ID,
  };
}

export class WeReadCredentialStore {
  private sessionKey: string | null = null;
  constructor(private readonly storage?: WeReadSecretStorage, private readonly secretId:()=>string=()=>WEREAD_API_KEY_SECRET_ID) {}

  getApiKey(): string | null {
    const id=this.secretId().trim();if(!id)return null;
    const value = this.storage?.getSecret(id)?.trim() ?? this.sessionKey;
    return value || null;
  }

  setApiKey(value: string): void {
    if(this.storage)this.storage.setSecret(this.secretId(), value.trim());else this.sessionKey=value.trim();
  }
}
