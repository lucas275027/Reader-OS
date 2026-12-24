/** Independent from the existing, explicitly triggered notes import setting. */
export interface WeReadPocSettings {
  enabled: boolean;
  experimentalWebViewer: boolean;
}

export function loadWeReadPocSettings(data: unknown): WeReadPocSettings {
  const value = data && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, unknown>).weReadPoc : null;
  const fields = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return { enabled: fields.enabled === true, experimentalWebViewer: fields.experimentalWebViewer === true };
}
