import React, { useEffect, useState } from 'react';
import { api, apiJwt } from '../api';
import { defaultServerConnection, ServerConnection } from '../utils/serverConnection';

export default function ServerConnectionSettings() {
  const [settings, setSettings] = useState(defaultServerConnection);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api.get<ServerConnection | null>('/api/server-connection', { signal: controller.signal })
      .then(({ data }) => {
        if (data) setSettings(data);
        setLoading(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage('Could not load server settings.');
      });
    return () => controller.abort();
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const { data } = await apiJwt.put<ServerConnection>('/api/server-connection', settings);
      setSettings(data);
      setMessage('Server settings saved.');
    } catch {
      setMessage('Could not save server settings. Check the address and ports and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="server-connection-form">
      <fieldset disabled={loading || saving} className="server-connection-settings">
        <legend>Server connection</legend>
        <label>
          Server address
          <input required maxLength={253} value={settings.address}
            onChange={event => setSettings({ ...settings, address: event.target.value })} />
        </label>
        <label>
          Java port
          <input required type="number" min={1} max={65535} value={settings.javaPort || ''}
            onChange={event => setSettings({ ...settings, javaPort: Number(event.target.value) })} />
        </label>
        <label>
          Bedrock port
          <input required type="number" min={1} max={65535} value={settings.bedrockPort || ''}
            onChange={event => setSettings({ ...settings, bedrockPort: Number(event.target.value) })} />
        </label>
        <button type="submit">Save connection settings</button>
      </fieldset>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
